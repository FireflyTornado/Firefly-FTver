// Centralized Tea Room endpoint resolution for cross-origin same-site direct deployment.
// Production defaults are resolved from src/config/teaRoomConfig.ts (defaulting to
// chat.nightbugclub.cn for API/WSS and waline.nightbugclub.cn for Waline identity).
// All dev/lab overrides are strictly guarded by import.meta.env.DEV so no test domain
// or local lab authentication shortcut ever enters production builds.

import { teaRoomConfig } from "@/config/teaRoomConfig";
import { parseStrictHttpsOrigin } from "@/utils/tea-room-config-utils";

const PROD_API_ORIGIN = teaRoomConfig.endpoints.apiOrigin;
const PROD_WALINE_ORIGIN = teaRoomConfig.endpoints.walineOrigin;

export function isLocalTeaLab(): boolean {
	return import.meta.env.DEV && import.meta.env.PUBLIC_TEA_LOCAL === "1";
}

export function teaApiOrigin(): string {
	if (import.meta.env.DEV && import.meta.env.PUBLIC_TEA_LOCAL === "1") {
		const override = parseStrictHttpsOrigin(
			import.meta.env.PUBLIC_TEA_API_ORIGIN,
		);
		if (override) return override;
		if (typeof location !== "undefined" && location.protocol === "https:") {
			return location.origin;
		}
	}
	return PROD_API_ORIGIN;
}

export function teaWalineOrigin(): string {
	if (import.meta.env.DEV && import.meta.env.PUBLIC_TEA_LOCAL === "1") {
		const override = parseStrictHttpsOrigin(
			import.meta.env.PUBLIC_TEA_WALINE_ORIGIN,
		);
		if (override) return override;
		if (typeof location !== "undefined" && location.protocol === "https:") {
			return location.origin;
		}
	}
	return PROD_WALINE_ORIGIN;
}

export function isAllowedLocalTeaOrigin(): boolean {
	if (!import.meta.env.DEV || import.meta.env.PUBLIC_TEA_LOCAL !== "1") {
		return false;
	}
	if (typeof location === "undefined") return false;
	const configured = parseStrictHttpsOrigin(
		import.meta.env.PUBLIC_TEA_FRONTEND_ORIGIN,
	);
	if (configured && location.origin === configured) return true;
	return location.origin === "https://tea.test:19443";
}

export function teaApiUrl(relativePath: string): string {
	const cleaned = relativePath.replace(/^\/+/, "");
	if (
		!cleaned ||
		/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned) ||
		cleaned.startsWith("//") ||
		/(?:^|\/)\.\.(?:\/|\?|$)/.test(cleaned) ||
		/[\r\n]/.test(cleaned)
	) {
		throw Error("Invalid Tea API path");
	}
	return `${teaApiOrigin()}/api/v1/${cleaned}`;
}

export function teaWsUrl(): string {
	const u = new URL(teaApiOrigin());
	return `wss://${u.host}/api/v1/realtime`;
}

export function walineTokenUrl(): string {
	return `${teaWalineOrigin()}/api/token`;
}

export function walineLoginUrl(lang = "zh-CN"): string {
	return `${teaWalineOrigin()}/ui/login?lng=${encodeURIComponent(lang)}`;
}

export function walineProfileUrl(lang = "zh-CN"): string {
	return `${teaWalineOrigin()}/ui/profile?lng=${encodeURIComponent(lang)}`;
}

export function teaFetchInit(init: RequestInit = {}): RequestInit {
	return {
		...init,
		credentials: "include",
		cache: "no-store",
	};
}
