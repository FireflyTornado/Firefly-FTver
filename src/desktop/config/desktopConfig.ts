import type { DesktopConfig } from "../core/preferences";

// 每项 default 为站长默认值，allowUserChange 设为 false 后禁止修改并忽略旧偏好。
export const desktopConfig: DesktopConfig = {
	startup: null, // null 为空桌面，或填写注册应用 ID
	// 个性化。壁纸 ID 见 wallpapers.ts，亮度为 20～100 的整数。
	wallpaper: { default: "b1", allowUserChange: true },
	brightness: { default: 100, allowUserChange: true },
	accent: { default: "靛蓝", allowUserChange: true }, // 颜色见 core/appearance.ts
	// 桌面。auto 自动排列，grid 网格吸附，free 自由排列。
	visible: { default: true, allowUserChange: true },
	layout: { default: "grid", allowUserChange: true },
	positions: { allowUserChange: true }, // 桌面图标拖动
	// 任务栏和开始菜单分别固定。填写注册表中的应用 ID，空数组表示不固定。
	taskPins: { default: ["chat", "settings", "about"], allowUserChange: true },
	order: { allowUserChange: true }, // 任务栏拖动排序
	startPins: { default: ["chat", "settings", "about"], allowUserChange: true },
	animations: { default: true, allowUserChange: true }, // 系统减少动态效果始终优先
	persistence: { enabled: true }, // 关闭后只在本次页面中生效
};
