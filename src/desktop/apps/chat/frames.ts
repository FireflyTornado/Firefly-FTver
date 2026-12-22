import type {
	Badge,
	ClientV1,
	Member,
	Message,
	Mode,
	ServerV1,
} from "./contracts";

const str = (v: unknown): v is string => typeof v === "string";
const bool = (v: unknown) => typeof v === "boolean";
const num = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v);
const mode = (v: unknown): v is Mode =>
	str(v) && ["online", "away", "dnd", "invisible"].includes(v);
const accents = ["teal", "amber", "indigo", "rose", "sage", "slate"];
const badgeKinds = ["owner", "admin", "federated_owner", "bot", "custom"];
const reportCategories = ["spam", "harassment", "illegal", "privacy", "other"];
function badge(b: Badge) {
	return (
		!!b &&
		str(b.kind) &&
		badgeKinds.includes(b.kind) &&
		str(b.label) &&
		b.label.length > 0 &&
		b.label.length <= 24 &&
		(b.scope === undefined || (str(b.scope) && b.scope.length <= 32))
	);
}
function member(m: Member) {
	return (
		!!m &&
		str(m.mxid) &&
		str(m.name) &&
		str(m.avatar) &&
		["tea", "matrix"].includes(m.source) &&
		["online", "away", "dnd", "offline", "unknown"].includes(m.status) &&
		bool(m.typing) &&
		(m.bio === undefined || (str(m.bio) && m.bio.length <= 320)) &&
		(m.bioUpdatedAt === undefined ||
			(num(m.bioUpdatedAt) && m.bioUpdatedAt >= 0)) &&
		(m.homepage === undefined ||
			(str(m.homepage) && m.homepage.length <= 512)) &&
		(m.siteKey === undefined || (str(m.siteKey) && m.siteKey.length <= 32)) &&
		(m.siteName === undefined ||
			(str(m.siteName) && m.siteName.length <= 64)) &&
		(m.siteUrl === undefined || (str(m.siteUrl) && m.siteUrl.length <= 512)) &&
		(m.siteAccent === undefined ||
			(str(m.siteAccent) && accents.includes(m.siteAccent))) &&
		(m.joinedAt === undefined || (num(m.joinedAt) && m.joinedAt > 0)) &&
		(m.lastActiveAt === undefined ||
			(num(m.lastActiveAt) && m.lastActiveAt > 0)) &&
		(m.badges === undefined ||
			(Array.isArray(m.badges) &&
				m.badges.length <= 8 &&
				m.badges.every(badge)))
	);
}
function item(m: Message, c: string) {
	return (
		!!m &&
		m.channelId === c &&
		str(m.id) &&
		str(m.sender) &&
		Number.isFinite(m.time) &&
		str(m.type) &&
		(str(m.text) || m.text === null) &&
		(m.media === undefined ||
			(!!m.media &&
				["image", "sticker"].includes(m.type) &&
				str(m.media.alt) &&
				m.media.alt.length <= 120 &&
				[m.media.w, m.media.h].every(
					(n) => Number.isInteger(n) && n > 0 && n <= 8192,
				) &&
				(m.media.expires === null || Number.isSafeInteger(m.media.expires)))) &&
		(m.file === undefined ||
			(!!m.file &&
				m.type === "file" &&
				str(m.file.name) &&
				m.file.name.length <= 128 &&
				str(m.file.ext) &&
				m.file.ext.length <= 16 &&
				str(m.file.mimetype) &&
				m.file.mimetype.length <= 128 &&
				num(m.file.size) &&
				m.file.size >= 0 &&
				bool(m.file.isAudio) &&
				bool(m.file.remote) &&
				(m.file.expires === null || Number.isSafeInteger(m.file.expires)))) &&
		(m.voice === undefined ||
			(!!m.voice &&
				m.type === "voice" &&
				str(m.voice.name) &&
				m.voice.name.length <= 128 &&
				str(m.voice.mimetype) &&
				m.voice.mimetype.length <= 128 &&
				num(m.voice.size) &&
				m.voice.size >= 0 &&
				num(m.voice.durationMs) &&
				m.voice.durationMs >= 0 &&
				Array.isArray(m.voice.waveform) &&
				m.voice.waveform.length <= 64 &&
				m.voice.waveform.every((w) => num(w) && w >= 0 && w <= 1024) &&
				bool(m.voice.remote) &&
				(m.voice.expires === null || Number.isSafeInteger(m.voice.expires)))) &&
		(str(m.replyTo) || m.replyTo === null) &&
		(m.localHidden === undefined || bool(m.localHidden)) &&
		(m.canRedact === undefined || bool(m.canRedact)) &&
		(m.canEdit === undefined || bool(m.canEdit)) &&
		(m.formatted === undefined || str(m.formatted)) &&
		(m.hasSpoiler === undefined || bool(m.hasSpoiler)) &&
		(m.editedAt === undefined || (num(m.editedAt) && m.editedAt > 0)) &&
		(m.editEventId === undefined || str(m.editEventId)) &&
		(m.threadRoot === undefined || str(m.threadRoot)) &&
		(m.thread === undefined ||
			(!!m.thread &&
				num(m.thread.count) &&
				m.thread.count >= 0 &&
				str(m.thread.latestId) &&
				str(m.thread.latestSender) &&
				(m.thread.latestName === undefined || str(m.thread.latestName)) &&
				num(m.thread.latestTime) &&
				str(m.thread.latestText))) &&
		(m.previewUrls === undefined ||
			(Array.isArray(m.previewUrls) &&
				m.previewUrls.length <= 4 &&
				m.previewUrls.every(str))) &&
		(m.mentions === undefined ||
			(Array.isArray(m.mentions) &&
				m.mentions.length <= 8 &&
				new Set(m.mentions).size === m.mentions.length &&
				m.mentions.every((mx) => str(mx) && /^@[^\s:]+:[^\s]+$/.test(mx)))) &&
		(m.name === undefined || str(m.name)) &&
		(m.avatar === undefined || str(m.avatar))
	);
}
export function serverFrame(raw: unknown): raw is ServerV1 {
	const v = raw as ServerV1;
	if (!v) return false;
	if (v.type === "hello") return v.version === 1 && mode(v.mode);
	if (v.type === "error") return str(v.code);
	if (v.type === "capabilities") {
		const c = v.capabilities;
		return (
			!!c &&
			bool(c.owner) &&
			bool(c.moderate) &&
			bool(c.reports) &&
			(c.reverifiedUntil === null ||
				(num(c.reverifiedUntil) && c.reverifiedUntil > 0))
		);
	}
	if (v.type === "owner_reports") {
		return (
			num(v.pendingCount) &&
			v.pendingCount >= 0 &&
			bool(v.mailConfigured) &&
			(v.latest === undefined ||
				(!!v.latest &&
					num(v.latest.id) &&
					v.latest.id > 0 &&
					str(v.latest.channel) &&
					str(v.latest.eventId) &&
					str(v.latest.category) &&
					reportCategories.includes(v.latest.category) &&
					num(v.latest.createdAt) &&
					v.latest.createdAt > 0))
		);
	}
	if (!str(v.channel)) return false;
	switch (v.type) {
		case "snapshot":
			return (
				str(v.cursor) &&
				Array.isArray(v.members) &&
				v.members.every(member) &&
				bool(v.canSend) &&
				(v.progress === null || str(v.progress))
			);
		case "message":
			return str(v.cursor) && item(v.item, v.channel);
		case "redaction":
			return str(v.cursor) && str(v.eventId);
		case "caught_up":
			return str(v.cursor);
		case "permission":
			return bool(v.canRead) && bool(v.canSend);
		case "member":
			return (
				str(v.mxid) &&
				(v.member === null || (member(v.member) && v.member.mxid === v.mxid))
			);
		case "read":
			return bool(v.private) && str(v.eventId) && str(v.mxid);
		case "reaction":
			return (
				Array.isArray(v.eventIds) &&
				v.eventIds.length > 0 &&
				v.eventIds.length <= 32 &&
				v.eventIds.every(
					(id) => str(id) && id.startsWith("$") && id.length <= 512,
				)
			);
		case "resync_required":
			return str(v.code);
		default:
			return false;
	}
}
export function clientFrame(raw: unknown): raw is ClientV1 {
	const v = raw as ClientV1;
	if (!v) return false;
	if (v.type === "presence") return mode(v.mode);
	if (!str(v.channel)) return false;
	switch (v.type) {
		case "subscribe":
			return v.cursor === undefined || str(v.cursor);
		case "unsubscribe":
		case "activity":
			return true;
		case "typing":
			return bool(v.active);
		case "read":
			return str(v.eventId) && bool(v.publish);
		default:
			return false;
	}
}
