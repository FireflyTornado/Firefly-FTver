import type {
	Admission,
	Page,
	Problem,
	RulesRequest,
	TextRequest,
	ThreadSummary,
	Transaction,
} from "./contracts";
export type Channel = "local" | "lobby";
export type Member = {
	id: string;
	name: string;
	site: string;
	status: number;
	bio?: string;
	badge?: string;
	art: number;
};
export type Message = {
	media?: import("./contracts").Message["media"];
	file?: import("./contracts").Message["file"];
	voice?: import("./contracts").Message["voice"];
	id: string;
	sender: string;
	time: number;
	text: string;
	formatted?: string;
	hasSpoiler?: boolean;
	reply?: string;
	system?: boolean;
	withdrawn?: boolean;
	localHidden?: boolean;
	edited?: boolean;
	editedAt?: number;
	editEventId?: string;
	image?: string;
	sticker?: boolean;
	reactions?: Record<string, string[]>;
	read?: string[];
	txn?: string;
	canRedact?: boolean;
	canEdit?: boolean;
	mentions?: string[];
	replyable?: boolean;
	threadRoot?: string;
	thread?: ThreadSummary;
	previewUrls?: string[];
	state?:
		| "pending"
		| "failed"
		| "unknown"
		| "conflict"
		| "limited"
		| "cancelled";
	retryAt?: number;
};
export type Room = {
	id: Channel;
	name: string;
	intro: string;
	announcement: string;
	canRead: boolean;
	canSend: boolean;
	canPin: boolean;
	members: Member[];
	items: Message[];
	pins: string[];
	latest?: string;
	unread: number;
	firstUnread?: string;
	before?: string | null;
	after?: string | null;
	membership?: string;
	paused?: boolean;
	resume?: string;
};
export type Update =
	| { kind: "message"; message: Message }
	| { kind: "redact"; id: string }
	| { kind: "access"; read: boolean; send: boolean }
	| { kind: "member"; member: Member }
	| { kind: "receipt"; id: string; read: string[] }
	| { kind: "sync" };
// 传输层状态与业务状态分开。undefined 模拟未收到响应。
export type Result = Transaction | Problem;
export interface Source {
	rooms: Room[];
	rulesVersion: string;
	join(body: RulesRequest): Admission | Problem;
	send(channel: Channel, body: TextRequest): Result | undefined;
	lookup(channel: Channel, txn: string): Result;
	history(channel: Channel, id: string): Page;
	subscribe(listener: (channel: Channel, event: Update) => void): () => void;
}
export function merge(room: Room, m: Message): void {
	const old = room.items.find((x) => x.id === m.id);
	const local = m.txn ? room.items.find((x) => x.txn === m.txn) : undefined;
	if (old && local && local !== old)
		room.items.splice(room.items.indexOf(local), 1);
	if (old?.withdrawn || local?.withdrawn) return;
	if (m.withdrawn) {
		redact(room, m.id);
		return;
	}
	const target = old || local;
	if (target) {
		const preserveTxn = m.localHidden ? undefined : (m.txn ?? target.txn);
		const preserveRead = m.localHidden ? undefined : (m.read ?? target.read);
		const preserveThread = m.localHidden
			? undefined
			: (m.thread ?? target.thread);
		Object.assign(target, m, {
			txn: preserveTxn,
			read: preserveRead,
			thread: preserveThread,
			localHidden: m.localHidden,
			state: m.state,
		});
	} else room.items.push(m);
}
export function redact(room: Room, id: string): void {
	const i = room.items.findIndex((x) => x.id === id);
	const old = room.items[i];
	const tomb = {
		id,
		text: "",
		sender: old?.sender ?? "",
		time: old?.time ?? Date.now(),
		withdrawn: true,
	};
	if (old) room.items[i] = tomb;
	else room.items.push(tomb);
}
export const MAX = 2000;
export function validText(text: string): boolean {
	const withoutCode = text
		.replace(/```[^\n]*\n[\s\S]*?```/g, " ")
		.replace(/`[^`\n]+`/g, " ");
	return (
		!!text.trim() &&
		Array.from(text).length <= MAX &&
		!/\p{Cs}/u.test(text) &&
		!/<\/?[a-z][^>]*>/i.test(withoutCode) &&
		!/\p{Cc}/u.test(text.replace(/[\n\r\t]/g, ""))
	);
}
export function applyPage(
	room: Room,
	page: Page,
	direction: "older" | "newer" | "latest",
): void {
	if (!room.canRead) return;
	if (direction !== "newer") room.before = page.before;
	if (direction !== "older") room.after = page.after;
	const placeholders: Record<string, string> = {
		image: "[图片]",
		sticker: "[贴纸]",
		file: "[文件]",
		voice: "[语音]",
		edit: "[编辑事件]",
	};
	for (const item of page.items) {
		if (item.channelId !== room.id) continue;
		if (item.type === "redacted") {
			redact(room, item.id);
			const tomb = room.items.find((m) => m.id === item.id);
			if (tomb) {
				tomb.time = item.time;
				tomb.sender = item.sender;
			}
			continue;
		}
		if (item.type === "hidden") {
			merge(room, {
				id: item.id,
				sender: item.sender,
				time: item.time,
				text: "",
				formatted: undefined,
				hasSpoiler: undefined,
				media: undefined,
				file: undefined,
				voice: undefined,
				sticker: false,
				reply: undefined,
				canRedact: false,
				canEdit: false,
				mentions: undefined,
				replyable: false,
				threadRoot: undefined,
				thread: undefined,
				previewUrls: undefined,
				localHidden: true,
			});
			continue;
		}
		const text =
			item.type === "text"
				? (item.text ?? "")
				: item.media
					? item.media.expires !== null && item.media.expires <= Date.now()
						? "图片已过期"
						: item.media.alt
					: item.file
						? item.file.expires !== null && item.file.expires <= Date.now()
							? "文件已过期"
							: `${item.file.isAudio ? "[音频附件]" : "[文件]"} ${item.file.name}`
						: item.voice
							? item.voice.expires !== null && item.voice.expires <= Date.now()
								? "语音已过期"
								: `[语音] ${Math.max(1, Math.round(item.voice.durationMs / 1000))}″`
							: (placeholders[item.type] ?? "[暂不支持的消息]");
		merge(room, {
			id: item.id,
			sender: item.sender,
			time: item.time,
			text,
			localHidden: false,
			formatted: item.formatted,
			hasSpoiler: item.hasSpoiler,
			edited: Boolean(item.editedAt),
			editedAt: item.editedAt,
			editEventId: item.editEventId,
			media: item.media,
			file: item.file,
			voice: item.voice,
			sticker: item.type === "sticker",
			reply: item.replyTo ?? undefined,
			canRedact: item.canRedact,
			canEdit: item.canEdit,
			mentions: item.mentions,
			replyable: item.type === "text",
			threadRoot: item.threadRoot,
			thread: item.thread,
			previewUrls: item.previewUrls,
		});
	}
	room.items.sort((a, b) => a.time - b.time);
}
