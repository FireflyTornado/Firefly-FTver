// 茶室生产环境配置类型

export type TeaRoomEndpointsConfig = {
	// 正式茶室后端 API / WSS 源站（不含路径，须为 https:// 源地址）
	apiOrigin: string;
	// 正式 Waline 身份服务源站（不含路径，须为 https:// 源地址）
	walineOrigin: string;
};

export type TeaRoomClosedNoticeConfig = {
	// 关闭状态下的标题
	title: string;
	// 关闭状态下的说明文案
	description: string;
};

export type TeaRoomConfig = {
	// 生产环境茶室总开关
	// true：向所有访客开放正式站内茶室（不设邀请码、白名单或人工审批）
	// false：关闭生产茶室，访客进入时仅展示 closedNotice，不向后端发起请求
	enable: boolean;
	// 公开测试标识（如 "公开 Beta"，留空字符串则隐藏）
	betaBadge: string;
	// 生产环境直连端点配置（仅生产模式生效；开发模式覆盖仍受 import.meta.env.DEV 守卫）
	endpoints: TeaRoomEndpointsConfig;
	// 生产关闭时展示的提示文案
	closedNotice: TeaRoomClosedNoticeConfig;
};
