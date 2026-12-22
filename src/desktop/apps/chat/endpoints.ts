// Centralized Tea Room endpoint resolution for cross-origin same-site direct deployment.
// Production defaults target chat.nightbugclub.cn (API/WSS) and waline.nightbugclub.cn (identity),
// while the production entry switch in Chat.svelte remains closed by default.
// All dev/lab overrides are strictly guarded by import.meta.env.DEV so no test domain
// ever enters production builds.

const PROD_API_ORIGIN = "https://chat.nightbugclub.cn";
const PROD_WALINE_ORIGIN = "https://waline.nightbugclub.cn";

function parseHttpsOrigin(raw: unknown): string {
	if (typeof raw !== "string") return "";
	const trimmed = raw.trim();
	if (!trimmed) return "";
	try {
		const u = new URL(trimmed);
		if (
			u.protocol !== "https:" ||
			u.username ||
			u.password ||
			u.origin !== trimmed
		) {
			return "";
		}
		return u.origin;
	} catch {
		return "";
	}
}

export function teaApiOrigin(): string {
	if (import.meta.env.DEV && import.meta.env.PUBLIC_TEA_LOCAL === "1") {
		const override = parseHttpsOrigin(import.meta.env.PUBLIC_TEA_API_ORIGIN);
		if (override) return override;
		if (typeof location !== "undefined" && location.protocol === "https:") {
			return location.origin;
		}
	}
	return PROD_API_ORIGIN;
}

export function teaWalineOrigin(): string {
	if (import.meta.env.DEV && import.meta.env.PUBLIC_TEA_LOCAL === "1") {
		const override = parseHttpsOrigin(import.meta.env.PUBLIC_TEA_WALINE_ORIGIN);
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
	const configured = parseHttpsOrigin(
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

export function teaFetchInit(init: RequestInit = {}): RequestInit {
	return {
		...init,
		credentials: "include",
		cache: "no-store",
	};
}
