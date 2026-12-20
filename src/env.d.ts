/// <reference types="astro/client" />
/// <reference path="../.astro/types.d.ts" />

declare global {
	interface ImportMetaEnv {
		readonly MEILI_MASTER_KEY: string;
		// 视图设置面板总开关，可在部署平台配置（true / 1 / on / yes 开启）
		readonly PUBLIC_DISPLAY_SETTINGS?: string;
		// UAPI 天气接口的兜底 API Key：仅当访客（匿名）额度触发 429 限流时才携带重试。
		// 只从部署平台环境变量注入，禁止写进 src/config 等会提交到仓库的文件。
		readonly PUBLIC_UAPI_KEY?: string;
		// 高德开放平台「Web端(JS API)」Key 与安全密钥，用于 /places/ 足迹地图。
		// 只从部署平台环境变量注入，禁止写进 src/config 等会提交到仓库的文件。
		readonly PUBLIC_AMAP_KEY?: string;
		readonly PUBLIC_AMAP_SECURITY_CODE?: string;
		// 音乐播放器自定义 Meting 接口鉴权 Token（可选）。
		readonly PUBLIC_METING_AUTH?: string;
		// MyAnimeList Client ID（构建期私有变量，不带 PUBLIC_ 前缀，不会进入前端产物）。
		readonly MAL_CLIENT_ID?: string;
		// VNDB 私密列表访问令牌（构建期私有变量，不带 PUBLIC_ 前缀，不会进入前端产物）。
		readonly VNDB_API_TOKEN?: string;
	}

	interface ITOCManager {
		init: () => void;
		render: () => void;
		attach: () => void;
		cleanup: () => void;
	}

	interface Window {
		SidebarTOC: {
			manager: ITOCManager | null;
		};
		FloatingTOC: {
			btn: HTMLElement | null;
			panel: HTMLElement | null;
			manager: ITOCManager | null;
			isPostPage: () => boolean;
		};
		toggleFloatingTOC: () => void;
		tocInternalNavigation: boolean;
		ImmersiveReading: {
			btn: HTMLElement | null;
			tocBtn: HTMLElement | null;
			toc: HTMLElement | null;
			manager: ITOCManager | null;
			prevScroll: number;
			isImmersive: boolean;
		};
		toggleImmersiveReading: () => void;
		enterImmersiveReading: () => void;
		exitImmersiveReading: () => void;
		toggleImmersiveTOC: () => void;
		__immersiveReadingInit?: boolean;
		// swup is defined in global.d.ts
		// biome-ignore lint/suspicious/noExplicitAny: External library without types
		spine: any;
		closeAnnouncement: () => void;
		// __fireflyMusic type is defined in global.d.ts
		semifullScrollHandler?: (() => void) | undefined;
		initSemifullScrollDetection?: () => void;
	}
}

export {};
