import type { ClientV1, Member, Message, Mode, ServerV1 } from "./contracts";

const str = (v: unknown): v is string => typeof v === "string";
const bool = (v: unknown) => typeof v === "boolean";
const mode = (v: unknown): v is Mode =>
	str(v) && ["online", "away", "dnd", "invisible"].includes(v);
function member(m: Member) {
	return (
		!!m &&
		str(m.mxid) &&
		str(m.name) &&
		str(m.avatar) &&
		["tea", "matrix"].includes(m.source) &&
		["online", "away", "dnd", "offline", "unknown"].includes(m.status) &&
		bool(m.typing)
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
		(str(m.replyTo) || m.replyTo === null) &&
		(m.canRedact === undefined || bool(m.canRedact)) &&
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
