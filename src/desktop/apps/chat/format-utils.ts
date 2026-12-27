import type { Badge, Member, SiteAccent } from "./contracts";

const segmenter = new Intl.Segmenter("zh-Hans", { granularity: "grapheme" });

export function countGraphemes(text: string): number {
	let n = 0;
	for (const _ of segmenter.segment(text)) n++;
	return n;
}

export function validateBioInput(raw: string): {
	ok: boolean;
	error: string;
	count: number;
	normalized: string;
} {
	const trimmed = raw.trim();
	const count = countGraphemes(trimmed);
	if (!trimmed) return { ok: true, error: "", count: 0, normalized: "" };
	if (/\p{Cs}/u.test(trimmed))
		return { ok: false, error: "包含无效字符", count, normalized: trimmed };
	if (/[\r\n\t\p{Cc}]/u.test(trimmed))
		return {
			ok: false,
			error: "签名仅支持单行纯文本",
			count,
			normalized: trimmed,
		};
	if (/[\u202a-\u202e\u2066-\u2069\u200b\u200c\ufeff]/u.test(trimmed))
		return {
			ok: false,
			error: "包含不允许的隐藏格式字符",
			count,
			normalized: trimmed,
		};
	if (/<\/?[a-z][^>]*>/i.test(trimmed))
		return {
			ok: false,
			error: "不支持 HTML 标签",
			count,
			normalized: trimmed,
		};
	if (count > 80 || trimmed.length > 320)
		return {
			ok: false,
			error: "最多 80 个可见字符",
			count,
			normalized: trimmed,
		};
	return { ok: true, error: "", count, normalized: trimmed };
}

export function safeExternalUrl(raw?: string | null): string {
	if (!raw) return "";
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > 512 || /[\s\p{Cc}\p{Cf}]/u.test(trimmed))
		return "";
	try {
		const u = new URL(trimmed);
		if (
			(u.protocol !== "https:" && u.protocol !== "http:") ||
			u.username ||
			u.password ||
			!u.hostname
		)
			return "";
		return u.href;
	} catch {
		return "";
	}
}

export function relativeTime(
	ts?: number | null,
	now: number = Date.now(),
): string {
	if (!ts || !Number.isFinite(ts) || ts <= 0) return "未知";
	const diff = Math.max(0, now - ts);
	const sec = Math.floor(diff / 1000);
	if (sec < 60) return "刚刚";
	const min = Math.floor(sec / 60);
	if (min < 60) return `${min} 分钟前`;
	const hour = Math.floor(min / 60);
	if (hour < 24) return `${hour} 小时前`;
	const day = Math.floor(hour / 24);
	if (day < 30) return `${day} 天前`;
	const month = Math.floor(day / 30);
	if (month < 12) return `${month} 个月前`;
	return new Date(ts).toLocaleDateString("zh-CN");
}

export function statusIndex(status: Member["status"]): 0 | 1 | 2 | 3 {
	if (status === "online" || status === "dnd") return 0;
	if (status === "away") return 1;
	if (status === "offline") return 2;
	return 3;
}

export function statusLabel(status: Member["status"]): string {
	switch (status) {
		case "online":
			return "在线";
		case "dnd":
			return "勿扰";
		case "away":
			return "暂离";
		case "offline":
			return "离线";
		default:
			return "状态未知";
	}
}

export const GROUP_LABELS = ["在线", "暂离", "离线", "状态未知"] as const;

export interface MemberGroup {
	index: 0 | 1 | 2 | 3;
	label: string;
	items: Member[];
}

export function groupRoster(
	roster: Member[],
	query: string,
): {
	groups: MemberGroup[];
	onlineCount: number;
	totalCount: number;
	filteredCount: number;
} {
	const dedup = new Map<string, Member>();
	for (const m of roster) dedup.set(m.mxid, m);
	const all = [...dedup.values()];
	const onlineCount = all.filter((m) => statusIndex(m.status) === 0).length;
	const q = query.trim().toLowerCase();
	const matched = q
		? all.filter((m) =>
				[m.name, m.mxid, m.siteName ?? "", m.siteKey ?? ""]
					.join(" ")
					.toLowerCase()
					.includes(q),
			)
		: all;
	const buckets: Member[][] = [[], [], [], []];
	for (const m of matched) buckets[statusIndex(m.status)].push(m);
	for (const list of buckets) {
		list.sort(
			(a, b) =>
				a.name.localeCompare(b.name, "zh-Hans-CN") ||
				a.mxid.localeCompare(b.mxid),
		);
	}
	const groups: MemberGroup[] = ([0, 1, 2, 3] as const).map((index) => ({
		index,
		label: GROUP_LABELS[index],
		items: buckets[index],
	}));
	return {
		groups,
		onlineCount,
		totalCount: all.length,
		filteredCount: matched.length,
	};
}

export function badgeTone(kind: Badge["kind"]): string {
	switch (kind) {
		case "owner":
			return "badge-owner";
		case "admin":
			return "badge-admin";
		case "federated_owner":
			return "badge-fed";
		case "bot":
			return "badge-bot";
		default:
			return "badge-custom";
	}
}

export function accentVar(accent?: SiteAccent | null): string {
	switch (accent) {
		case "amber":
			return "#d9923b";
		case "indigo":
			return "#6c84d6";
		case "rose":
			return "#d06d88";
		case "sage":
			return "#5c9e78";
		case "slate":
			return "#7387a0";
		default:
			return "#2b9c8f";
	}
}
