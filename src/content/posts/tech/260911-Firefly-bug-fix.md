---
title: Firefly bug修复：由 localStorage 引发的配置失效bug
published: 2026-09-11
pinned: false
description: 记录 Firefly 全屏壁纸 Hero 布局被旧 localStorage 值覆盖的问题，以及从配置读取链路入手定位并修复问题的过程。
tags: [Firefly, 前端]
category: 技术
---

> [!NOTE]
> 本文记录的修复已通过 [PR #632](https://github.com/CuteLeaf/Firefly/pull/632) 提交至 Firefly 项目，并已由原作者合并。

调整博客全屏壁纸时，撞见了一件颇为蹊跷的事。

我在 `src/config/backgroundWallpaper.ts` 里把壁纸模式设成了 `fullscreen`，同时把全屏布局切到了 `hero`：

```ts title="src/config/backgroundWallpaper.ts" {2,5}
export const backgroundWallpaper: BackgroundWallpaperConfig = {
	mode: "fullscreen",

	fullscreen: {
		layout: "hero",
		position: "center",
	},
};
```

按主题设计，`hero` 布局会把壁纸固定铺满首屏，往下滚动时内容卡片再伴随背景模糊浮现出来。可保存刷新后，页面却纹丝不动，依然死死停在 `classic` 文档流样式上——既没有 TypeScript 报错，开发服务器也跑得顺风顺水。配置本身没写错，问题八成藏在配置被读进去之后的某一段链路里。

---

# 顺藤摸瓜：先查类型、样式与 DOM 属性

我没有盲翻整个仓库，直接全局搜了 `backgroundWallpaper`、`fullscreenLayout`、`data-fullscreen-layout`、`hero` 和 `localStorage` 这几个锚点，很快把范围收拢到六个相关文件：`backgroundWallpaper.ts`、`Layout.astro`、`setting-utils.ts`、`layout-base.css`、`layout-styles.css` 以及设置面板组件 `DisplaySettingsIntegrated.svelte`。

按链路逐层排除，前两层很快洗清了嫌疑：
1. **类型定义无误**：`src/types/backgroundWallpaper.ts` 里 `FullscreenWallpaperLayout` 明确定义为 `"classic" | "hero"`，说明配置名完全合法。
2. **CSS 规则无误**：负责 Hero 首屏固定布局的样式，依赖的是 `<html>` 元素上的两个属性同时就位——`data-wallpaper-mode="fullscreen"` 与 `data-fullscreen-layout="hero"`。

既然静态模板里已经把 `backgroundWallpaper.fullscreen.layout` 写到了 `<html>` 上，页面却依然表现成 `classic`，那就只剩一种可能：**页面在浏览器里初始化时，有人半路把 `data-fullscreen-layout` 偷偷改回了 `classic`。**

---

# 凶手现身：首屏脚本里那条遗留的 `localStorage`

打开 `src/layouts/Layout.astro`，果然在 `<head>` 里那段防止首屏闪烁的同步内联脚本里逮到了元凶：

```js title="src/layouts/Layout.astro" {1-2,5-8}
const storedFullscreenLayout =
	localStorage.getItem("fullscreenLayout");

const resolvedFullscreenLayout =
	storedFullscreenLayout === "hero" ||
	storedFullscreenLayout === "classic"
		? storedFullscreenLayout
		: fullscreenLayout;
```

逻辑一眼看穿：只要浏览器里存过合法的 `fullscreenLayout`，脚本就无条件优先采用旧值，压根不管配置文件里写的是什么。而我早先确实体验过 `classic` 布局，切回控制台一查，浏览器里果然静静躺着一条陈年记录：

```js frame="terminal" title="浏览器控制台"
localStorage.getItem("fullscreenLayout");
// "classic"
```

于是静态 HTML 里明明先输出了 `data-fullscreen-layout="hero"`，可浏览器刚解析到 `<head>` 的内联脚本，转手就把它覆盖成了 `data-fullscreen-layout="classic"`（连带影响 `<body>` 起始脚本对卡片透明类 `wallpaper-transparent` 的判断）。配置没有失效，Hero 样式也没坏，它只是在首帧渲染前就被一条旧缓存劫了胡。

---

# 为什么这是真 Bug，而不是“记住用户偏好”？

如果站点开启了前端显示设置面板、允许访客自己切换全屏布局，优先读 `localStorage` 当然合情合理。

问题在于，Firefly 有一层显示设置开关（`src/config/displaySettingsConfig.ts`）：当总开关 `enable` 或子开关 `fullscreenLayoutSwitchable` 关闭时，`resolveDisplaySettingsConfig()` 会把相关切换项统一收口为 `false`，前台根本不渲染切换入口。此时再无条件读取历史缓存，就会卡进一个死胡同：站长改了配置文件想切 `hero`，设置面板又关着，访客（和站长自己）在界面上没有任何按钮可以切回或重置，只能永远被一条看不见的旧 `localStorage` 锁死在 `classic`。

顺手对比旁边 `wallpaperMode` 的实现，立刻印证了这个判断——`src/utils/setting-utils.ts` 早就为壁纸模式补好了同一套兜底：

```ts title="src/utils/setting-utils.ts" {1-4}
if (!isSwitchable) {
	localStorage.removeItem("wallpaperMode");
	return backgroundWallpaper.mode;
}
```

壁纸模式在禁止切换时，会主动删掉旧缓存并强制以配置文件为准；`fullscreenLayout` 唯独漏掉了这几行。

---

# 对齐规则：工具函数与首屏脚本双端同步修复

修复原则非常干净：允许切换时继续尊重用户缓存；禁止切换时立刻清掉过期缓存，让项目配置拥有绝对优先权。

```mermaid
flowchart LR
    classDef cfg fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef dec fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef act fill:#dcfce7,stroke:#16a34a,color:#14532d

    CFG["backgroundWallpaper 配置 + localStorage"]:::cfg --> SW{"fullscreenLayoutSwitchable？"}:::dec
    SW -- "开启（true）" --> READ["优先读合法 localStorage，缺失则回退默认配置"]:::act
    SW -- "关闭（false）" --> CLEAN["removeItem 清除旧值，强制使用默认配置"]:::act
    READ --> DOM["写入 html[data-fullscreen-layout] → 应用最终 CSS"]:::cfg
    CLEAN --> DOM
```

因为 Firefly 同时在客户端工具模块和首屏同步脚本两处读取布局，两边必须步调一致。

先补齐 `src/utils/setting-utils.ts` 里的 `getStoredFullscreenLayout()`：

```diff lang="ts" title="src/utils/setting-utils.ts"
 export function getStoredFullscreenLayout(): FullscreenWallpaperLayout {
 	const defaultLayout = getDefaultFullscreenLayout();

 	if (
 		typeof localStorage === "undefined" ||
 		typeof localStorage.getItem !== "function"
 	) {
 		return defaultLayout;
 	}

+	const isSwitchable =
+		displaySettingsConfig.fullscreenLayoutSwitchable;
+
+	if (!isSwitchable) {
+		localStorage.removeItem("fullscreenLayout");
+		return defaultLayout;
+	}
+
 	const stored = localStorage.getItem("fullscreenLayout");

 	return stored === "hero" || stored === "classic"
 		? stored
 		: defaultLayout;
 }
```

紧接着同步修改 `src/layouts/Layout.astro`。先把 `isFullscreenLayoutSwitchable` 通过 `define:vars` 注入内联脚本，再按同样规则守住首屏初始化：

```diff lang="astro" title="src/layouts/Layout.astro"
 <script
 	is:inline
 	define:vars={{
 		defaultWallpaperMode: backgroundWallpaper.mode,
 		isWallpaperSwitchable:
 			displaySettingsConfig.wallpaperModeSwitchable,
+		isFullscreenLayoutSwitchable:
+			displaySettingsConfig.fullscreenLayoutSwitchable,
 		fullscreenLayout,
 	}}
 >
```

```diff lang="js" title="src/layouts/Layout.astro"
-// 初始化全屏布局：优先使用设置面板保存的运行时选择
-const storedFullscreenLayout =
-	localStorage.getItem("fullscreenLayout");
+// 仅在允许切换时使用设置面板保存的运行时选择；否则配置值始终生效
+const storedFullscreenLayout = isFullscreenLayoutSwitchable
+	? localStorage.getItem("fullscreenLayout")
+	: null;
+
+if (!isFullscreenLayoutSwitchable) {
+	localStorage.removeItem("fullscreenLayout");
+}

 const resolvedFullscreenLayout =
 	storedFullscreenLayout === "hero" ||
 	storedFullscreenLayout === "classic"
 		? storedFullscreenLayout
 		: fullscreenLayout;
```

---

# 复现与回归验证

为了稳定复现旧问题，先在浏览器控制台手动埋回脏数据：

```js frame="terminal" title="浏览器控制台"
localStorage.setItem("fullscreenLayout", "classic");
```

保持配置文件为 `mode: "fullscreen"`、`fullscreen.layout: "hero"`，且关闭 `fullscreenLayoutSwitchable` 后刷新页面。修复前，页面依旧卡在 `classic`；修复后逐项核验通过：
- 首屏立即切入 Hero 布局，`<html>` 上的 `data-fullscreen-layout` 为 `"hero"`；
- 浏览器 `localStorage` 中残留的 `fullscreenLayout` 键已被自动清理，再次刷新依然稳定；
- 重新打开 `fullscreenLayoutSwitchable` 后，通过设置面板切换并持久化用户偏好的原有能力完全不受影响。

---

# 事后复盘

这趟排查真正耗时间的并不是那十几行改动，而是跳出“CSS 没生效”的第一直觉，把整条数据流从头追到尾：**项目默认配置 → 浏览器持久化缓存 → 首屏内联脚本解析 → DOM 属性 → 最终样式**。

凡是同时存在“代码默认配置”和“用户运行时持久化”的功能，都值得提前钉死三条优先级约定：允许用户调整时以用户选择优先；关闭切换入口时以项目配置优先；已经失去入口的陈年缓存要顺手清理，别留着暗地里和配置打架。这次不用动一行 CSS，只把 `fullscreenLayout` 对齐到 `wallpaperMode` 的既有状态规则，问题就解决了。

---

# 参考资料

1. **CuteLeaf/Firefly — Pull Request #632**  
   本文记录的完整修复提交与代码审查记录，现已合入 Firefly 主仓库。  
   [GitHub：CuteLeaf/Firefly#632](https://github.com/CuteLeaf/Firefly/pull/632)

2. **Astro Documentation — Scripts and Event Handling（`is:inline` 与 `define:vars`）**  
   说明 Astro 如何在 `<head>` 中通过同步内联脚本注入构建期配置变量，以在首帧渲染前完成主题与布局属性初始化。  
   [Astro Docs：Scripts and Event Handling](https://docs.astro.build/en/guides/client-side-scripts/)

3. **MDN Web Docs — `Window.localStorage`**  
   Web Storage API 参考文档，涵盖同源持久化存储的读写与 `removeItem()` 清理行为。  
   [MDN：Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
