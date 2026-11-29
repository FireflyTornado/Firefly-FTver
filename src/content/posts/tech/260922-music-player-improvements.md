---
title: 歌单没有及时更新——由一次 API 异常引发的音乐播放器改造
description: 看文章的时候没歌听怎么行？记录我如何从一次歌单 API 数据异常出发，修正 Firefly 音乐播放器的一些小问题，以及加入我的一些“小巧思”。
published: 2026-09-22
tags: [Firefly, blog, 组件]
category: 技术
---

起因小得不能再小：我在网易云音乐里往博客歌单添了几首新歌，切回网站强刷了半天，侧边栏的播放器却愣是一首新歌都没多出来。

顺着这条线往下查，本来只是想弄明白“歌单为什么没更新”，结果一路牵出了五个藏在播放器里的老毛病——多接口回退拿到残缺数据、VIP 曲目看得见播不了、随机播放总在同一两首歌间打转且“上一首”不能回退、慢接口把初始化卡死，以及快速切歌时的歌词竞态错乱。干脆趁着这次动手，把 `MusicManager.astro`、`MusicPlayerView.astro` 和配置体系一口气理顺了。

---

# 嫌疑洗清：歌单没更新，锅不在浏览器缓存

第一反应难免怪到缓存头上——播放器是挂在 `document.body` 上配合 Swup 跨页常驻的全局单例，很容易以为它把旧歌单塞进了 `localStorage`。

翻开 `src/components/features/MusicManager.astro` 一看，`localStorage` 里其实只存了一个 `music-player-volume` 键用来记音量，播放列表压根没做持久化；每次整页刷新都会重新向 Meting API 发请求。

真正出岔子的是回退链路。当时配置的主 API 已经返回 `404`，播放器顺次请求备用接口；第一个返回非空数组的备用接口只吐回来 **3 首**旧数据，而源歌单和排在后面的其他接口实际有 **7 首**。可原代码的判定非常粗暴：

```js title="src/components/features/MusicManager.astro（旧逻辑）" {1,11}
if (Array.isArray(data) && data.length > 0) {
	state.playlist = data.map(function (item) {
		return {
			name: item.title || item.name || 'Unknown',
			artist: item.author || item.artist || 'Unknown',
			url: item.url,
			pic: item.pic || item.cover || '',
			lrc: item.lrc
		};
	});
	return;
}
```

只要响应是非空数组，立刻收工 `return`，根本不看后面的接口。于是每次刷新都会稳定拿到同一份残缺歌单。

这件事直接点破了一个常识：**对第三方音乐接口来说，HTTP 200 且返回非空数组，只代表“响应成功”，既不等于歌单完整，也不等于里面的音频地址能放得出来。** 顺手点播验证时还撞上了第二个麻烦——歌单里的 VIP 曲目虽然能返回歌名、歌手和封面，真点播放时却拿不到可用的音频流。

---

# 混合模式 `hybrid`：让在线歌单和本地曲目共存

原版播放器在 `mode` 上只有二选一：`meting` 纯走联网接口，`local` 纯读站内文件。可现实需求恰恰卡在中间——普通歌曲继续交给网易云歌单方便维护，少数 API 播不了的 VIP 曲目或纯音乐直接放到博客的 `public/assets/music/` 里兜底。

于是我在类型与配置中补上第三种模式 **`hybrid`**：先拉 Meting API 歌单，再把 `local.playlist` 里的本地歌曲追加到末尾；更关键的是，如果所有 API 全军覆没，只要本地歌单非空，`hybrid` 会打印一条告警并直接拿本地歌曲完成初始化，不让第三方故障把整块播放器拖垮：

```diff lang="js" title="src/components/features/MusicManager.astro"
 		try {
-			if (config.mode === 'meting' && config.meting) {
-				await fetchMetingData();
-			} else if (config.mode === 'local') {
+			if (config.mode === 'meting' && config.meting) {
+				await fetchMetingData();
+			} else if (config.mode === 'hybrid') {
+				try {
+					if (config.meting) await fetchMetingData();
+				} catch (e) {
+					// 混合模式下 API 不可用时，仍允许本地歌曲正常工作。
+					if (config.localPlaylist.length === 0) throw e;
+					console.warn('Meting APIs failed, using local playlist only', e);
+				}
+
+				state.playlist = state.playlist.concat(config.localPlaylist || []);
+			} else if (config.mode === 'local') {
 				state.playlist = config.localPlaylist || [];
 			}
```

现阶段刻意没做复杂的曲名匹配去重，本地列表直接配置在 `src/config/musicConfig.ts` 的 `local.playlist` 中（音频、封面和歌词放到 `public/assets/music/` 下，通过 `/assets/music/...` 引用），保持清晰直观。

---

# 改造随机播放：Fisher–Yates 洗牌队列 + 环形历史栈

查完歌单来源，我顺手盯上了随机模式。原实现不管切“下一首”还是“上一首”，都是直接抽个随机数：

```js title="src/components/features/MusicManager.astro（旧逻辑）"
nextIndex = Math.floor(Math.random() * state.playlist.length);
prevIndex = Math.floor(Math.random() * state.playlist.length);
```

数学上确实随机，听起来却极其别扭：同一首歌可能刚播完又抽中、某些歌半天轮不到，最反直觉的是点“上一首”不仅回不到刚才那首，还会再抽一首新歌。

为了保留兼容性，我新增了 `randomMode` 配置项：`simple` 保留原版独立抽取，`queue` 则启用**无重复随机队列 + 真实播放历史**。实现上特意照顾了大歌单时的性能细节：
- **Fisher–Yates 原地洗牌 + `pop()` 出队**：每轮洗一次牌（`O(n)`），新一轮排掉当前正在播的曲目防止跨轮连播。取下一首时用数组末尾的 **`pop()`（`O(1)`）** 而不是 `shift()`（`O(n)`），洗匀后的序列从头取和从尾取完全等价，却省掉了大数组反复挪元素的开销；
- **固定容量环形缓冲区记历史**：`randomHistory` 上限锁死为歌单长度，满载后用头指针覆盖最旧记录，同样保持 `O(1)` 且不会无限吃内存；
- **全交互闭环**：点“上一首”时从历史栈弹出上一曲、把当前曲 `push()` 回待播队列顶（若历史为空则把当前进度归零重放）；在歌单抽屉里手动点歌时，也会记录历史并把该曲目从当前轮的待播队列里剔除，防止马上撞重；切换播放模式时自动清空队列状态。

核心切换逻辑与洗牌/环形缓冲区辅助函数如下（辅助函数默认折叠，点击展开查看完整实现）：

```js title="src/components/features/MusicManager.astro" collapse={1-61}
// ── 随机队列与环形历史缓冲区（辅助函数） ────────────────────
var randomQueue = [];
var randomHistory = [];
var randomHistoryStart = 0;
var randomHistoryCount = 0;

function resetRandomState() {
	randomQueue = [];
	randomHistory = [];
	randomHistoryStart = 0;
	randomHistoryCount = 0;
}

function pushRandomHistory(index) {
	var limit = state.playlist.length;
	if (limit === 0) return;

	if (randomHistoryCount < limit) {
		var insertIndex = (randomHistoryStart + randomHistoryCount) % limit;
		randomHistory[insertIndex] = index;
		randomHistoryCount++;
		return;
	}

	// 满容量后覆写最旧位置，避免 shift() 整表搬移
	randomHistory[randomHistoryStart] = index;
	randomHistoryStart = (randomHistoryStart + 1) % limit;
}

function popRandomHistory() {
	if (randomHistoryCount === 0) return null;

	var limit = state.playlist.length;
	var lastIndex = (randomHistoryStart + randomHistoryCount - 1) % limit;
	var index = randomHistory[lastIndex];
	randomHistoryCount--;

	if (randomHistoryCount === 0) {
		randomHistory = [];
		randomHistoryStart = 0;
	}

	return index;
}

function refillRandomQueue(excludeIndex) {
	var indices = [];
	for (var i = 0; i < state.playlist.length; i++) {
		if (i !== excludeIndex) indices.push(i);
	}

	// Fisher-Yates 无偏洗牌
	for (var j = indices.length - 1; j > 0; j--) {
		var swapIndex = Math.floor(Math.random() * (j + 1));
		var temp = indices[j];
		indices[j] = indices[swapIndex];
		indices[swapIndex] = temp;
	}

	randomQueue = indices;
}

function getNextQueueIndex() {
	if (state.playlist.length <= 1) return state.currentIndex;
	if (randomQueue.length === 0) refillRandomQueue(state.currentIndex);
	return randomQueue.pop();
}

// ── 下一首 / 上一首的核心分支 ──────────────────────────────
if (state.playMode === 2 && config.randomMode === 'queue') {
	// 下一首：O(1) 弹出队列并记录历史
	nextIndex = getNextQueueIndex();
	if (nextIndex !== state.currentIndex) pushRandomHistory(state.currentIndex);
}

if (state.playMode === 2 && config.randomMode === 'queue') {
	// 上一首：历史为空则从头重放当前曲，否则回退并把当前曲放回队列顶
	if (randomHistoryCount === 0) {
		audio.currentTime = 0;
		return;
	}
	prevIndex = popRandomHistory();
	randomQueue.push(state.currentIndex);
}
```

---

# 给 API 请求加上策略开关、全链路超时与手动重试

回到最开始的问题：多个 Meting API 返回曲目数不一致时，究竟该追求**快**（拿到第一份非空就停），还是追求**全**（比对全部接口挑曲目最多的）？如果把“每次全量并行请求”写死，平日歌单没更新时又白白多发好几倍请求。

我索性把这件事拆成三个独立配置塞进 `meting`：
- **`requestMode`**：`"sequential"`（依次使用主接口 + `fallbackApis`）或 `"single"`（只请求主接口）；
- **`apiSelectionMode`**：`"first"`（按序串行，首个有效结果即停）或 `"largest"`（`Promise.allSettled` 并行拉全部候选接口，挑歌曲数最多的一份）；
- **`timeoutMs`**：单个 API 请求的超时阈值（默认 10000 ms）。

整条初始化与容错决策流如下：

```mermaid
flowchart LR
    classDef cfg fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef dec fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef err fill:#fee2e2,stroke:#dc2626,color:#7f1d1d

    START["初始化歌单"]:::cfg --> MODE{"mode？"}:::dec
    MODE -- "local" --> LOC["直接加载本地歌单"]:::ok
    MODE -- "meting / hybrid" --> SEL{"largest 且多接口？"}:::dec
    SEL -- "是" --> PAR["Promise.allSettled 并行请求 → 取曲目最多者"]:::cfg
    SEL -- "否" --> SEQ["按序串行请求 → 首个非空即返回"]:::cfg
    PAR --> RES{"API 是否成功？"}:::dec
    SEQ --> RES
    RES -- "成功" --> DONE["应用歌单（hybrid 追加本地曲目）"]:::ok
    RES -- "失败 / 超时" --> HYB{"hybrid 且有本地曲目？"}:::dec
    HYB -- "是" --> FALL["静默降级仅播本地曲目"]:::ok
    HYB -- "否（纯 meting 超时）" --> RETRY["面板显示超时 + [重新获取] 按钮"]:::err
```

这里有三个容易踩坑的实现细节：

1. **超时必须覆盖到 `res.json()` 解析完成**。只包住 `fetch()` 响应头的话，碰上服务器吐完状态行就卡死不发正文，播放器照样无限转圈。因此用同一个 `AbortController` 贯穿 `fetch()` 和 `await res.json()`，并在 `finally` 中清掉定时器。
2. **明确 `requestMode: "single"` 的边界**：它只约束“拉取歌单列表”这一步；某首歌真正播放失败时，`loadTrack()` 仍会独立拼接 `fallbackApis` 里的备用音频地址继续尝试，互不冲突。
3. **超时交互区分 `meting` 与 `hybrid`**：纯 `meting` 超时后确实无歌可播，管理器设置 `state.errorRetryable = config.mode === 'meting' && isTimeout`，广播 `fm:error` 让导航栏和侧边栏面板同步切出“歌单请求超时 + [重新获取]”按钮（点击触发 `window.__fireflyMusic.retry()` → `init(true)` 重置队列并重拉）；而 `hybrid` 模式下只要本地有歌，API 超时绝不弹阻塞面板，直接无缝降级。

核心抓取与超时控制实现如下（辅助函数默认折叠）：

```js title="src/components/features/MusicManager.astro" collapse={1-35}
// ── 单接口全链路超时抓取（覆盖 fetch + res.json） ────────────
async function fetchMetingJson(fetchUrl, timeoutMs) {
	var controller = new AbortController();
	var timeoutId = setTimeout(function () {
		controller.abort();
	}, timeoutMs);

	try {
		var res = await fetch(fetchUrl, { signal: controller.signal });
		if (!res.ok) throw new Error('HTTP ' + res.status);
		return await res.json();
	} catch (e) {
		if (controller.signal.aborted) {
			var timeoutError = new Error('Meting API request timed out');
			timeoutError.isTimeout = true;
			throw timeoutError;
		}
		throw e;
	} finally {
		clearTimeout(timeoutId);
	}
}

async function fetchPlaylistFromApi(baseApi, m, timeoutMs) {
	var fetchUrl = baseApi
		.replace(':server', m.server)
		.replace(':type', m.type)
		.replace(':id', m.id)
		.replace(':r', Math.random());
	if (m.auth) fetchUrl += '&auth=' + m.auth;

	var data = await fetchMetingJson(fetchUrl, timeoutMs);
	if (!Array.isArray(data) || data.length === 0) {
		throw new Error('Meting API returned an empty playlist');
	}
	return data;
}

// ── 多接口并行挑最大 vs 串行取首个 ─────────────────────────
if (m.apiSelectionMode === 'largest' && apis.length > 1) {
	var results = await Promise.allSettled(apis.map(function (baseApi) {
		return fetchPlaylistFromApi(baseApi, m, timeoutMs);
	}));
	var largestPlaylist = null;

	results.forEach(function (result, index) {
		if (result.status === 'fulfilled') {
			if (!largestPlaylist || result.value.length > largestPlaylist.length) {
				largestPlaylist = result.value;
			}
			return;
		}
		if (result.reason && result.reason.isTimeout) hasTimeout = true;
		console.warn('Meting API failed for ' + apis[index], result.reason);
	});

	if (largestPlaylist) {
		applyMetingPlaylist(largestPlaylist);
		return;
	}
	throw createMetingFetchError(hasTimeout);
}
```

---

# 顺手堵住竞态：快速切歌时不再串歌词

最后一个修掉的暗坑在在线歌词加载上。快速连切两首歌时，如果前一首歌的歌词网络请求比后一首慢半拍返回，旧歌词就会一巴掌把当前歌曲的歌词盖掉。

解法是双保险：**`AbortController` 主动掐断旧请求 + 单调递增版本号 `lyricsLoadVersion` 兜底拦截**（顺带补上 `if (!r.ok) throw`，避免把服务端返回的 404/502 HTML 错误页塞进 LRC 解析器）：

```mermaid
sequenceDiagram
    participant U as 用户操作
    participant M as MusicManager
    participant S as 歌词接口

    U->>M: 播放歌曲 A（version = 1）
    M->>S: fetch(A.lrc, signal #1)
    U->>M: 立即切到歌曲 B（version = 2）
    Note over M: abort(signal #1)，主动取消旧请求
    M->>S: fetch(B.lrc, signal #2)
    S-->>M: 返回 B.lrc（version === 2，核验通过）
    Note over M: 写入歌曲 B 歌词
    S-->>M: 晚到的 A 响应或 AbortError（version 1 ≠ 2）
    Note over M: 直接丢弃，不污染当前状态
```

```diff lang="js" title="src/components/features/MusicManager.astro"
+	var lyricsLoadVersion = 0;
+	var lyricsController = null;
+
 	function loadLyrics(track) {
+		var version = ++lyricsLoadVersion;
+		if (lyricsController) {
+			lyricsController.abort();
+			lyricsController = null;
+		}
 		state.lyrics = [];
 		state.currentLrcIndex = -1;
 		// ...
 		if (isLrcUrl) {
+			lyricsController = new AbortController();
+			var controller = lyricsController;
 			emit('fm:lyrics', { lyrics: [], status: 'loading' });
-			fetch(track.lrc)
-				.then(function (r) { return r.text(); })
+			fetch(track.lrc, { signal: controller.signal })
+				.then(function (r) {
+					if (!r.ok) throw new Error('HTTP ' + r.status);
+					return r.text();
+				})
 				.then(function (text) {
+					if (version !== lyricsLoadVersion) return;
 					state.lyrics = parseLRC(text);
 					emit('fm:lyrics', { lyrics: state.lyrics, status: 'loaded' });
 				})
-				.catch(function () {
+				.catch(function (e) {
+					if (version !== lyricsLoadVersion || (e && e.name === 'AbortError')) return;
 					state.lyrics = [];
 					emit('fm:lyrics', { lyrics: [], status: 'failed' });
+				})
+				.finally(function () {
+					if (version === lyricsLoadVersion) lyricsController = null;
 				});
 		}
```

---

# 改造后的完整配置一览

所有新增维度彼此正交解耦，最终在 `src/config/musicConfig.ts` 里一目了然（接口与曲目已替换为通用占位示例）：

```ts title="src/config/musicConfig.ts（示例）"
export const musicPlayerConfig: MusicPlayerConfig = {
	showInNavbar: true,
	showInSidebar: true,
	mode: "hybrid",           // "meting" | "local" | "hybrid"
	volume: 0.7,
	playMode: "random",       // "list" | "one" | "random"
	randomMode: "queue",      // "simple" | "queue"
	showLyrics: false,

	meting: {
		api: "https://music-api.example.com/meting?server=:server&type=:type&id=:id",
		requestMode: "sequential",  // "sequential" | "single"
		apiSelectionMode: "first",  // "first" | "largest"
		timeoutMs: 10000,
		server: "netease",
		type: "playlist",
		id: "你的歌单 ID",
		auth: "",
		fallbackApis: [
			"https://backup-api.example.com/meting?server=:server&type=:type&id=:id",
		],
	},

	local: {
		playlist: [
			{
				name: "本地歌曲",
				artist: "歌手名称",
				url: "/assets/music/song.mp3",
				cover: "/assets/music/cover/song.webp",
				lrc: "/assets/music/lrc/song.lrc",
			},
		],
	},
};
```

回头看，这场折腾从“新加的歌为什么没刷出来”开始，最后摸清的其实全是一类工程问题：**当外部 API、网络延迟和用户连点都不可靠时，前端怎么守住一个可预测的内部状态？** 现在的播放器依然轻巧克制，没有硬塞曲目指纹去重或推荐算法，但该共存的共存了、该兜底的兜底了，看文章的时候总算能安安心心听完整张歌单。

---

# 参考资料

1. **MDN Web Docs — `AbortController`**  
   Web 标准中止信号接口文档，说明如何配合 `fetch()` 实现覆盖完整响应读取周期的超时取消，以及切歌时中止在途异步请求。  
   [MDN：AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

2. **MDN Web Docs — `Promise.allSettled()`**  
   介绍并发等待全部 Promise 落定而不因单个接口失败提前中断的机制，适用于 `apiSelectionMode: "largest"` 的多源歌单比对。  
   [MDN：Promise.allSettled()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)

3. **Donald E. Knuth — *The Art of Computer Programming*, Vol. 2（Fisher–Yates / Knuth Shuffle）**  
   经典的线性时间无偏随机排列算法，保证播放队列在一轮内等概率打乱且零重复。  
   [Wikipedia：Fisher–Yates shuffle](https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle)
