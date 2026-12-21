// tea-room-server 6d6d407 · src/contracts.ts 的纯类型快照。避免引入网关及其 Node 依赖。
export interface RulesRequest {
	rulesVersion: string;
}
export interface TextRequest {
	replyTo?: string;
	mentions?: string[];
	txn: string;
	text: string;
}
export interface Problem {
	error: string;
	retryMs?: number;
}
export interface Session extends RulesRequest {
	deviceTag: string;
	mxid: string | null;
	name: string;
	avatar: string | null;
	membership: string;
	confirmedAt: number | null;
	joinedAt: number | null;
	expiresAt: number;
	idleUntil: number;
	verifyAt: number;
	refreshRequired: boolean;
	profileAt: number | null;
}
export type Tea = Session | ({ membership: "guest" } & RulesRequest);
export interface ChannelInfo {
	id: string;
	name: string;
	description: string;
	default: boolean;
	order: number;
	type: "local" | "interconnect";
	join: "auto" | "request" | "invite";
	status: string;
	membership: string;
	canRead: boolean;
	canSend: boolean;
	joinError?: string;
}
export type Admission = Session & { channels: ChannelInfo[] };
export interface Transaction {
	txn: string;
	status: string;
	eventId: string | null;
	error: number | null;
}
export interface Message {
	media?: { w: number; h: number; alt: string; expires: number | null };
	id: string;
	channelId: string;
	canRedact?: boolean;
	mentions?: string[];
	sender: string;
	name?: string;
	avatar?: string;
	type: string;
	text: string | null;
	time: number;
	replyTo: string | null;
}
export interface Page {
	items: Message[];
	before: string | null;
	after: string | null;
	hasMore: boolean;
}
export type Mode = "online" | "away" | "dnd" | "invisible";
export type Member = {
	mxid: string;
	name: string;
	avatar: string;
	source: "tea" | "matrix";
	status: Exclude<Mode, "invisible"> | "offline" | "unknown";
	typing: boolean;
};
export type ClientV1 =
	| { type: "subscribe"; channel: string; cursor?: string }
	| { type: "unsubscribe" | "activity"; channel: string }
	| { type: "typing"; channel: string; active: boolean }
	| { type: "read"; channel: string; eventId: string; publish: boolean }
	| { type: "presence"; mode: Mode };
export type ServerV1 =
	| { type: "hello"; version: 1; mode: Mode }
	| { type: "error"; code: string }
	| ({ channel: string } & (
			| {
					type: "snapshot";
					cursor: string;
					members: Member[];
					canSend: boolean;
					progress: string | null;
			  }
			| { type: "caught_up"; cursor: string }
			| { type: "message"; item: Message; cursor: string }
			| { type: "redaction"; eventId: string; cursor: string }
			| { type: "member"; mxid: string; member: Member | null }
			| { type: "permission"; canSend: boolean; canRead: boolean }
			| { type: "read"; mxid: string; eventId: string; private: boolean }
			| { type: "resync_required"; code: string }
	  ));
export type Redaction = { eventId: string; redactionId: string };
export interface PinList {
	version: string;
	canPin: boolean;
	items: {
		id: string;
		sender: string;
		time: number;
		type: string;
		text: string | null;
	}[];
}
export interface Reactions {
	canReact: boolean;
	items: {
		id: string;
		counts: { key: string; count: number; mine: boolean }[];
	}[];
}
