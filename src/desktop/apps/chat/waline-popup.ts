// Official Waline popup login & profile helpers.
// Strictly validates origin, window source reference, and payload structure.
// Never reads/writes/clears main-site WALINE_USER storage and never puts credentials in URLs.

const WALINE_TOKEN_RE = /^[A-Za-z0-9._~+/=-]{1,8192}$/;

export function extractWalinePopupToken(
	event: Pick<MessageEvent, "origin" | "source" | "data">,
	expectedOrigin: string,
	expectedSource: MessageEventSource | null,
): string | null {
	if (!expectedOrigin || !expectedSource) return null;
	if (event.origin !== expectedOrigin) return null;
	if (event.source !== expectedSource) return null;
	const raw = event.data;
	if (!raw || typeof raw !== "object") return null;
	const record = raw as Record<string, unknown>;
	if (record.type !== "userInfo") return null;
	const payload = record.data;
	if (!payload || typeof payload !== "object") return null;
	const tokenRaw = (payload as Record<string, unknown>).token;
	if (typeof tokenRaw !== "string") return null;
	const token = tokenRaw.trim();
	if (!token || !WALINE_TOKEN_RE.test(token)) return null;
	return token;
}

export function walinePopupFeatures(
	win: Pick<Window, "innerWidth" | "innerHeight" | "screenX" | "screenY">,
	width = 1024,
	height = 640,
): string {
	const left = Math.max(
		0,
		Math.round((win.screenX ?? 0) + ((win.innerWidth || width) - width) / 2),
	);
	const top = Math.max(
		0,
		Math.round((win.screenY ?? 0) + ((win.innerHeight || height) - height) / 2),
	);
	return `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes,status=no,location=no,toolbar=no,menubar=no`;
}
