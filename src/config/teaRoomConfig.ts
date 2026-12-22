import type { TeaRoomConfig } from "../types/teaRoomConfig";
import { resolveTeaRoomConfig } from "../utils/tea-room-config-utils";

// 茶室生产环境配置
// 独立控制生产构建中 /os/chat/ 与 /chat/ 是否开放正式茶室服务
// 站长可随时将 enable 改为 false 并重新构建，或在部署平台设置环境变量 PUBLIC_TEA_ROOM_ENABLE=false 重新关闭茶室

export const teaRoomConfig: TeaRoomConfig = resolveTeaRoomConfig({
	// ── 生产开放总开关 ──────────────────────────────────────────
	// true：向所有用户开放站内茶室（公开 Beta，支持游客只读、Waline 登录与首次规则确认）
	// false：关闭生产茶室，访客访问 /os/chat/ 时展示下方关闭提示，且不向后端发起请求
	// 部署平台环境变量 PUBLIC_TEA_ROOM_ENABLE 优先级更高（true/1/on/yes 开启，false/0/off/no 关闭）
	enable: true,

	// ── 公开测试标识 ────────────────────────────────────────────
	// 简洁展示于茶室顶栏与身份栏，留空字符串 "" 可隐藏
	betaBadge: "公开 Beta",

	// ── 生产直连端点 ────────────────────────────────────────────
	// 独立服务器跨源同站直连，不经原主站反向代理；仅允许规范的 https:// 源地址
	// （开发模式的本地联调覆盖仍严格受 import.meta.env.DEV 与 PUBLIC_TEA_LOCAL=1 双重守卫）
	endpoints: {
		// 正式 API（/api/v1/）与 WSS（wss://.../api/v1/realtime）源站
		apiOrigin: "https://chat.nightbugclub.cn",
		// 正式 Waline 身份服务源站
		walineOrigin: "https://waline.nightbugclub.cn",
	},

	// ── 关闭提示文案 ────────────────────────────────────────────
	// 当 enable 为 false（或 PUBLIC_TEA_ROOM_ENABLE=false）时展示给访客
	closedNotice: {
		title: "茶室暂未开放",
		description: "聊天服务当前已关闭或正在维护，请稍后再来。",
	},
});
