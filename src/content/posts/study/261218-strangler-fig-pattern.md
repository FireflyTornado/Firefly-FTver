---
title: 代码森林中的“绞杀者”
description: 在广袤的热带雨林里，有一种叫“绞杀榕”的植物，不和地面上的幼苗抢微弱阳光，而是直接落脚在参天大树的枝杈上发芽、垂根，花上几十年把宿主包住并取而代之。有人受此启发，把这种思路应用到了软件工程领域，称为“绞杀者模式”。
published: 2026-12-18
tags: [软件架构, 重构, 工程实践]
category: 学习
slug: strangler-fig-pattern
---

<style>
/* =========================================================
 * 图片布局
 * ========================================================= */

/* ---------- [基础块] 默认一般图片 ----------
 * 用途：统一普通居中图片的最大宽度、边距与图注行高。
 * 用法：整块原样复制，不改参数；下方移动端规则须随块保留。
 */
.custom-md {
  --post-photo-max-width: 38rem;
}

.custom-md center {
  display: block;
}

.custom-md center > figure {
  width: 100%;
  max-width: var(--post-photo-max-width);
  margin: 1.5rem auto;
}

.custom-md center > figure > img {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  margin: 0 auto;
}

.custom-md center > figure > figcaption {
  margin-top: 0.5rem;
  line-height: 1.5;
}

/* 基础块移动端适配（随块保留） */
@media (max-width: 640px) {
  .custom-md center > figure {
    max-width: 100%;
    margin: 1.25rem auto;
  }
}

/* ---------- [按需模块] 单独纵向人物肖像 / 竖图：桌面端右浮 ----------
 * 用途：桌面端右侧图文环绕，已内置排除 .image-grid、清除浮动与移动端单列回退。
 * 用法：仅按文章增删文件名匹配项（勿填已在 [grid] 中的图），清浮动与移动端规则须随块保留。
 */
.custom-md center:not(:where(.image-grid *)):has(
  > figure > img:is(
    [src*="Ficus-watkinsiana-Lamington-Queensland."],
    [src*="Martin-Fowler-portrait."]
  )
) {
  --post-portrait-width: 14rem;
  --post-portrait-mobile-width: 18rem;
  float: right;
  width: min(34%, var(--post-portrait-width));
  margin: 0.35rem 0 1.15rem 1.5rem;

  & > figure {
    max-width: none;
    margin: 0;
  }

  & img {
    width: 100%;
    max-height: 20rem;
    object-fit: contain;
  }

  & figcaption {
    font-size: 0.82rem;
    line-height: 1.45;
  }

  @media (max-width: 640px) {
    float: none;
    width: min(100%, var(--post-portrait-mobile-width));
    margin: 1.25rem auto;
  }
}

/* 清除浮动（随右浮模块保留，确保后续独立图片/图表/表格/代码块/标题/引用/分隔线与 [grid] 避开前方右浮图） */
.custom-md center:not(:where(.image-grid *)):has(> figure > img),
.custom-md blockquote,
.custom-md .callout,
.custom-md h1,
.custom-md h2,
.custom-md h3,
.custom-md hr,
.custom-md table,
.custom-md .horizontal-scroll-container,
.custom-md .diagram-container,
.custom-md .expressive-code,
.custom-md .image-grid {
  clear: both;
}
</style>

热带雨林的地面上，远没有看起来这般平静。上方层层叠叠的树冠遮天蔽日，把绝大部分阳光挡得严严实实，一棵刚冒头的普通幼苗想在阴暗潮湿的泥土里从零长成参天大树，往往熬不过头几年就会枯死。

![澳大利亚昆士兰拉明顿国家公园里的沃特金斯榕，气生根沿宿主树干交错包裹并向上撑开树冠](https://img.nightbugclub.cn/posts/study/261218-strangler-fig-pattern/Ficus-watkinsiana-Lamington-Queensland.webp)

桑科榕属（*Ficus*）里有一类植物另辟蹊径，演化出了一套近乎冷酷的生存方案——植物学上叫它们 **半附生植物（hemiepiphyte）**，更广为人知的名字是 **绞杀榕（Strangler Fig）**，比如生长在澳大利亚昆士兰雨林里的沃特金斯榕（*Ficus watkinsiana*），或是亚太热带地区常见的白榕（*Ficus virens*）。

它们的开局和普通树苗截然不同。鸟类或果蝠吃下榕果，把细小的种子排泄在某棵高大宿主树的树冠枝杈间。种子直接落在了阳光充沛的高处，靠着积在树皮缝隙里的雨水和腐殖质萌发，先长出叶片稳住阵脚，再顺着宿主树干垂下一根根细长的气生根，一路向下探进地面土壤。一旦根系扎进地底、吸到稳定的水分与养分，绞杀榕便进入加速生长期：气生根不断增粗、彼此融合，像一张越收越紧的网把宿主树干层层包住，顶端的树冠也向外扩张，抢走宿主原本享有的光照。几十年过去，里面的老树渐渐窒息枯死、腐朽中空，而外层那张根网已经木质化成粗壮的支柱，稳稳立在原地，成了一棵独立的新大树。

![从绞杀榕内部向上仰望：原宿主树已完全腐朽消失，只剩外层木质化的根网围成中空树筒](https://img.nightbugclub.cn/posts/study/261218-strangler-fig-pattern/Strangler-fig-inside.webp)

![软件架构师 Martin Fowler 肖像](https://img.nightbugclub.cn/posts/study/261218-strangler-fig-pattern/Martin-Fowler-portrait.webp)

2001 年，软件架构师 Martin Fowler 到澳大利亚昆士兰海岸旅行，在雨林里亲眼见到了这种植物。他盯着那棵“借壳长大、最终取代宿主”的树看了许久，脑子里冒出来的却是软件工程里最让人头疼的日常难题：手里有一套庞大、陈旧、但每天还在正常服务用户的老系统，到底怎么才能安全地把它换成新架构？

三年后的 2004 年 6 月，他在个人博客上写下了一篇短文，把这种渐进式替换旧系统的做法命名为 **Strangler Application**（后来为了避免“strangler”一词显得过于暴力，他把标题改成了更贴近植物原意的 **Strangler Fig Application**，中文圈习惯统称为 **绞杀者模式** 或 **绞杀榕模式**）。

---

# 为什么不直接把老树砍了重种？

面对一套叠床架屋、改一行崩三处的老代码，几乎每个开发者都动过同一个念头：别修修补补了，干脆另起炉灶，用最新技术栈从零重写一个干净漂亮的 2.0 版本，做完一次性切过去。

软件史上最出名的一次“砍树重种”，发生在 1998 年的网景（Netscape）。

1997 年 6 月发布的 Netscape Communicator 4.0，底层是从早期版本一路累加下来的老旧代码，臃肿且越来越难维护，面对微软 Internet Explorer 的步步紧逼显得力不从心。1998 年初，网景高层做了一个极具诱惑力的决定：把浏览器代码开源，抛弃 4.0 的旧包袱，从零打造一套全新的排版引擎（Gecko）和新一代浏览器。

![Netscape Communicator 4.8 浏览器界面截图（4.x 旧代码线的末期维护版本）](https://img.nightbugclub.cn/posts/study/261218-strangler-fig-pattern/Netscape-Communicator-4-8.webp)

结果是灾难性的。从零重写耗时远超预期，网景在将近三年的时间里几乎拿不出有竞争力的新版本，老用户只能守着停滞不前的 4.0 苦等；而微软借着系统捆绑和持续更新一路狂飙。等到 2000 年 11 月，仓促端上桌的 Netscape 6.0 不仅性能堪忧、缺陷频出，此时 IE 的市场份额早已突破 80%，第一次浏览器大战大局已定。（公平地说，这套重写出来的 Gecko 引擎多年后确实成了 Mozilla Firefox 的地基，但在当时，它实打实葬送了网景自己的商业窗口。）

![第一次浏览器大战期间网景、IE 与后来 Firefox 市场份额演变图（1996—2009）](https://img.nightbugclub.cn/posts/study/261218-strangler-fig-pattern/Browser-Wars-en.svg)

就在 Netscape 6.0 发布前几个月，2000 年 4 月，资深程序员 Joel Spolsky 写下了一篇流传至今的经典文章《Things You Should Never Do, Part I》，矛头直指这场重写。他点破了开发者最容易掉进去的心理错觉：**读代码天生比写代码难得多**。当你对着前人留下的混乱代码皱眉头时，大脑会本能地认为“这堆东西没救了，我自己重写一套肯定又快又整洁”。

说了这么多，“从零开始”到底输在了哪里？

1. **你在追一个移动的靶子**。重写动辄需要半年到两年，但业务不会停下来等你。新团队拼命追赶旧系统的功能清单，旧系统那边每天还在上线新需求、修新缺陷，终点线也在前进。
2. **老代码里的“丑陋”，有一大半是当年踩坑换来的经验**。那些看起来莫名其妙的 `if` 分支、奇怪的超时重试、针对某个冷门客户数据的特判，往往对应着过去几年在线上真实爆过的边缘故障。一刀切掉旧代码，等于把这些用事故换来的隐性知识全部清零，新系统上线后大概率要把同样的坑再踩一遍。
3. **风险被全部压缩到了上线那一天**。重写期间看不到真实线上流量的反馈，一切对错都要等到最终“大爆炸切换（Big Bang Cutover）”那一刻才揭晓，一旦崩盘，往往连回退的余地都没有。

用丛林法则来解释：把老树直接砍了原地种新苗，看起来最干净利索，但在新苗长起来的这三年空窗期里，这片林地上的阳光和地盘，早就被旁边的竞争对手占光了。

---

# 把“拆迁”变成“生长”

绞杀者模式的核心思路，恰好反过来：**不碰老树的生存根基，而是在旧系统外围悄悄架起一层拦截边界，让新系统借着现有入口一点点长出来。**

不管后端还是前端，这套模式运转起来都离不开一个关键角色——**路由/代理层（Facade / Router / Proxy）**，它挡在外部请求和具体实现之间，决定某个请求该交给旧系统，还是转给新系统。整个迁移拆成三步循环推进：

```mermaid
flowchart TD
    subgraph S1["阶段一：共存与拦截"]
        direction LR
        U1["外部请求"] --> R1["路由 / 拦截层"]
        R1 -->|"100% 流量"| O1["旧系统"]
    end

    subgraph S2["阶段二：渐进替换"]
        direction LR
        U2["外部请求"] --> R2["路由 / 拦截层"]
        R2 -->|"未迁移路径"| O2["旧系统（逐步萎缩）"]
        R2 -->|"已迁移路径 / 灰度"| N2["新模块（逐步生长）"]
    end

    subgraph S3["阶段三：旧系统下线"]
        direction LR
        U3["外部请求"] --> R3["路由 / 拦截层"]
        R3 -->|"100% 流量"| N3["新系统"]
    end

    S1 --> S2 --> S3
```

看起来确实很直观吧，不过我们还是把它展开说说。

第一步是 **共存与拦截（Coexist）**。先在旧系统前面立起路由层，初期几乎所有流量照旧走老系统，用户完全无感，但你手里多了一根可以随时拨动的流量开关。

第二步是 **增量替换（Transform）**。挑出一个边界清晰的模块，用新架构独立开发并上线，然后在路由层把对应路径的流量切给它。因为每次只动一小块，团队可以放心配合 **灰度发布（Canary Release）**（先放 1% 或内部员工流量试跑）或者 **影子流量 / 并行运行（Parallel Run）**（把真实请求复制一份异步发给新系统，拿新旧返回结果做比对但不影响用户），出了问题改回一条路由规则就能完成回退。

第三步是 **淘汰清理（Eliminate）**。确认新模块完全稳定后，就把旧系统里对应的死代码和旧路由删掉。接着挑下一块继续循环，直到旧系统不再承担任何职责，顺理成章完成退役。

很多人一听“拦截层”“渐进迁移”，第一反应都是大厂后端用 Nginx、API Gateway 把单体拆成微服务。但这套思路的适用范围远不止服务端——放到 Web 应用和前端工程里也是一模一样的，比如说：

- 一个跑了多年的老旧多页应用（MPA）或内容站点，不必推倒全站重做，完全可以通过反向代理或框架自身的路由规则，先划出几条独立路径交给新框架接管；
- 甚至在同一个项目仓库里，也能让老页面继续走原有渲染链路，而在特定路径下独立挂载一套全新的交互运行时，老功能不受干扰，新体验在内部悄悄迭代成熟。

场景变了，底层逻辑一点没变：**通过一层清晰的边界，把一次高危的全局切换，拆成几十次随时可回退的小步演进。**

---

# 四个难题

毕竟是一次重构，原理画在白板上只需要三个方框，落到代码里，才会知道有多麻烦。无论是在服务端拆巨大的单体，还是在 Web 站点里平滑引入新架构，通常都会撞上四道难关。

## 入口怎么切，才能让老系统少受惊动？

理想的拦截层应该像一把锋利的手术刀，对旧系统侵入越少越好。

在服务端，这一步通常交给 Nginx、Envoy 或 API Gateway 按 URL 前缀、HTTP 方法或请求头做分流，老服务本身甚至不需要知道旁边多了一个新邻居。

放到前端和全栈 Web 项目里，坑往往藏在**旧框架的全局接管机制**里。不少老站点带有全局 CSS 重置、无刷新页面切换脚本（如 PJAX 或旧路由容器），如果不把边界划清晰，用户点进新路径时，旧脚本会强行劫持跳转，旧样式表也会把新页面的布局搅得一团糟。

稳妥的做法是在入口处开一个干净的“豁口”：明确让旧路由或无刷新脚本**忽略**新划出来的路径，让新路径拥有完全独立的 HTML 文档壳子、样式作用域和客户端生命周期。老项目往往只需要加一两行忽略配置，原有页面代码一字不动，而新划出来的区域立刻获得 100% 的技术自由度。

以假想把老站的 `/app/` 路径移交给新架构为例，可以这样在入口处分流：

```js title="前端无刷新路由放行新路径"
// 让旧站的无刷新切换脚本直接忽略 /app/，避免强行劫持跳转或套用旧容器
pjaxRouter.init({
  ignore: /^\/app(?:\/|$|[?#])/,
});
```

```nginx title="服务端在 Nginx 层按路径前缀分流"
location ^~ /app/ {
  proxy_pass http://new_app_upstream;
}
location / {
  proxy_pass http://legacy_site_upstream;
}
```

## 新旧共存时，状态如何划分？

边界切干净之后，紧接着就会面对一对矛盾：代码层面你希望新旧系统井水不犯河水，但用户眼里它们依然是同一个网站——谁也不想在老页面刚登完账号、切好暗黑模式，点进一个新页面突然弹出重新登录框，或者屏幕猛地变回刺眼的纯白。

共存期状态处理不好，就容易滑向两个极端：要么完全不管，导致体验割裂；要么图省事让新旧系统互相读写同一堆全局变量和本地存储，没过多久两套代码就重新缠成了一团。

更克制的策略是把状态一分为二：

- **影响体验连续性的基础全局态，采用“统一源头”或“单向只读跟随”**。比如服务端把认证抽成统一会话中心或共享 JWT / Cookie，前端把站点级主题模式（暗黑/浅色）放在约定好的 `localStorage` 键里，新系统只负责监听并同步，不反手去篡改旧系统的内部状态机。
- **新系统专属的业务配置、持久化与运行态，实行硬隔离**。用独立的命名空间、独立的存储键和独立的数据模型管好自己的一亩三分地，确保将来旧系统退役时，新系统不用背任何历史包袱。

落到前端代码里差不多是这样，新站对旧配置进行只读操作，但不会覆写旧配置：

```ts title="新系统只读跟随老站主题并隔离自有配置"
const LEGACY_THEME_KEY = "theme";          // 老站约定键：只读，不回写
const NEW_PREFS_KEY = "new_app:prefs:v1";  // 新系统自有存储：独立命名空间

export function followLegacyTheme(apply: (dark: boolean) => void) {
  const media = matchMedia("(prefers-color-scheme: dark)");
  const sync = () => {
    const mode = localStorage.getItem(LEGACY_THEME_KEY) ?? "system";
    apply(mode === "dark" || (mode === "system" && media.matches));
  };
  sync();
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === LEGACY_THEME_KEY) sync();
  });
  media.addEventListener("change", sync);
}
```

## 代码拆开了，还有数据库呢？

前两步搞定了入口边界和轻量级的客户端/会话状态，但只要迁移触及**持久化数据**，难度就会陡然升级。哪怕是前端改造，也会碰到旧版缓存结构与新数据模型打架的问题；而到了后端单体迁移里，这一层更是真正的深水区——很多老系统之所以拆不动，不是接口分不开，而是几十个业务模块全都挤在同一个关系型数据库里，彼此 `JOIN`、共享外键、共用本地事务。

面对这张盘根错节的大库，通常不会一步到位，而是分阶段过渡：

1. **初期暂时共享库，但立下“表归属权”规矩**：新服务上线初期先连旧库，但在逻辑上划清哪些表归新服务独占，禁止旧代码再往这些表里塞新逻辑，先完成计算层解耦。
2. **引入数据同步把数据搬出来**：真要独立建库时，业界常用的两条路是 **应用层双写** 或 **变更数据捕获（CDC，Change Data Capture）**。双写看似直接，却极难处理一边成功一边失败的一致性问题；相比之下，用 Debezium、Canal 这类工具监听旧库 Binlog，把数据变更异步同步到新库，对旧代码的侵入要小得多。
3. **架一层防腐层（Anti-Corruption Layer, ACL）**：老数据库的字段命名和表结构往往充满历史遗留的怪癖（比如一个 `status` 字段同时定义了各种各样的“状态”）。无论是后端读老表，还是前端消费老接口，在新旧边界处加一层翻译适配代码，把旧模型的脏数据拦在门外，才能避免旧系统的设计缺陷污染新架构。

> [!TIP] 别低估共享库的过渡时长
> 在 Sam Newman 的《Monolith to Microservices》里，花在数据库拆解上的篇幅几乎占了半本书。很多迁移在代码切完 80% 后卡死，根源都是早期没给表归属权划红线，结果旧系统不断长出新的跨表查询，把原本松开的耦合又焊死了。

## 第一刀到底该切在哪？

选对第一个迁移模块，决定整个团队对这套模式的信心。

最忌讳一上来就挑最核心、最复杂、耦合最深的模块（比如订单结算中心或全站首页）开刀——还没等团队摸清路由、监控、回滚怎么配合，一场线上故障就足以让管理层叫停整个改造。

更稳的切入顺序通常是 **先边缘后核心、先只读后写入**，或者直接拿**一个全新的独立需求**作为试验田。先用一个就算出岔子也不会伤及主干的小功能，把新架构的目录规范、部署流水线、自动化测试和监控告警全链路跑顺；等这块新土壤扎稳了根，再把目光转向**业务变更最频繁、开发痛点最大**的旧模块——那些几乎不动、稳如磐石的老古董模块，反而可以留到最后处理，甚至干脆不动。

---

# 并非“万能钥匙”

面对一种好用的方法，又有人会如获至宝一般拿它当“万能钥匙”看待了。遗憾的是，绞杀者模式并不能通吃所有情况，在软件重构的工具箱里，它常和另外两种策略放在一起权衡：

| 策略 | 切入层面 | 核心做法 | 最适合的场景 | 主要代价 |
| :--- | :--- | :--- | :--- | :--- |
| **推倒重写（Big Bang）** | 整套系统 | 另起炉灶全部重做，完成后一次性切换 | 体量极小（几周内可交付）、结构简单，或原有商业模式已完全推翻 | 中间无产出、易追不上旧需求、风险全压在切换日 |
| **绞杀者模式（Strangler Fig）** | 系统 / 路由边界 | 在旧系统外部设路由拦截层，逐步用新服务或新页面替代旧模块 | 不能停机的中大型系统、跨技术栈换代、单体拆微服务、老 Web 站点平滑引入新架构 | 过渡期需维护路由与数据同步，若半途停滞会背负双倍运维成本 |
| **抽象分支（Branch by Abstraction）** | 代码库内部 | 先在代码内抽出一层接口，让调用方改走接口，再实现新组件并切换，最后删旧实现 | 同一个代码库内部替换核心组件（如换 ORM、换底层存储客户端或加密库） | 要求旧代码具备一定可重构性，难以直接跨越异构技术栈 |

其中 **抽象分支（Branch by Abstraction）** 由 Paul Hammant 推广，和绞杀者模式在实战中常常打配合：先在单体代码库内部用抽象分支把某个耦合很紧的旧逻辑剥离干净，再在外围通过绞杀者模式的路由边界把它迁出到独立服务。

如果决定用这种模式，建议也先考虑一下这两点：

- **小项目硬套，纯属自找麻烦**。如果整个系统一共就三五个页面、几千行代码，花一两个周末就能稳稳重写验证完，硬要搭路由分流、搞状态同步、维护两套构建流程，花在“过渡脚手架”上的精力比重写本身还多，本末倒置，弄巧成拙。
- **迁到一半卡住，养出“双倍技术债”**。这是团队实践中最容易翻车的地方：前两个模块迁得顺风顺水，紧接着业务高峰期来了，人力全被抽去赶新功能，剩下 60% 的旧系统没人管了。一年过去，老系统没被“绞杀”，新系统也没长全，团队被迫长期同时伺候两套技术栈、两套部署脚本和一堆脆弱的同步胶水，日子比改造前还痛苦。

> [!WARNING] 本质还是重构，不清理算什么重构？
> 共存只是手段，不是终点。每一次拆出一个新模块，都要把“清理对应旧代码”列进同一轮迭代的验收条件里——否则旧系统的体积永远不会缩小，所谓绞杀，最后只会变成给老房子无限违章加盖。

---

# 参考资料

## 写作参考资料

1. **Martin Fowler** — [Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html)（2004 / 2024 修订）  
   记录作者 2001 年在澳大利亚昆士兰雨林观察绞杀榕的见闻，以及 2004 年正式提出渐进式替换遗留系统架构模式的原始短文与更名缘由。

2. **Joel Spolsky** — [Things You Should Never Do, Part I](https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/)（2000）  
   以网景重写浏览器为核心反例，剖析“读代码比写代码难”的心理偏差，以及推倒重来丢失历史边界修复知识的真实代价。

3. **Martin Fowler** — [Branch By Abstraction](https://martinfowler.com/bliki/BranchByAbstraction.html)（2014）  
   梳理 Paul Hammant 推广的抽象分支技术，说明如何在单一代码库内部通过接口抽象分步替换底层组件，并与系统级迁移形成互补。

4. **Sam Newman** — _Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith_（O'Reilly Media，2019）  
   系统阐述单体向微服务演进的各类工程模式，涵盖绞杀者应用、并行运行、防腐层以及共享数据库解耦与变更数据捕获等实践细节。

5. **Microsoft Learn** — [Strangler Fig pattern](https://learn.microsoft.com/azure/architecture/patterns/strangler-fig)（Azure Architecture Center）  
   面向云原生与现代 Web 架构的官方模式参考文档，给出拦截路由层设计、分阶段替换流程、适用边界与长期共存风险提示。

6. **Wikipedia** — [Strangler fig](https://en.wikipedia.org/wiki/Strangler_fig)  
   概述榕属半附生绞杀植物的生态习性，包括树冠萌发、气生根向下扎土、根网融合包裹宿主及最终形成中空树干的完整生命周期。

7. **Wikipedia** — [Ficus watkinsiana](https://en.wikipedia.org/wiki/Ficus_watkinsiana)  
   介绍原产于澳大利亚昆士兰及新南威尔士雨林的沃特金斯榕形态特征与分布范围。

## 文中配图来源

1. **澳大利亚昆士兰拉明顿国家公园里的沃特金斯榕，气生根沿宿主树干交错包裹并向上撑开树冠**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Ficus_watkinsiana_Lamington_National_Park_Rd_Lamington_National_Park_Queensland_P1310134.jpg)。John Robert McPherson；[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。

2. **从绞杀榕内部向上仰望：原宿主树已完全腐朽消失，只剩外层木质化的根网围成中空树筒**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Strangler_fig_inside.jpg)。Prashanthns；[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)。

3. **软件架构师 Martin Fowler 肖像**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Webysther_20150414193208_-_Martin_Fowler.jpg)。Webysther Nunes；[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。

4. **Netscape Communicator 4.8 浏览器界面截图（4.x 旧代码线的末期维护版本）**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Netscape_Communicator_4.8_Screenshot.png)。Indolering；[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

5. **第一次浏览器大战期间网景、IE 与后来 Firefox 市场份额演变图（1996—2009）**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Browser_Wars_(en).svg)。Wereon；补加白色画布底色以适配深色模式；[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。
