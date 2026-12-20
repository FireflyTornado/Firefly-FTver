// tea-room-server fb2fb85 · src/contracts.ts 的纯类型快照。避免引入网关及其 Node 依赖。
export interface RulesRequest {
	rulesVersion: string;
}
export interface TextRequest {
	txn: string;
	text: string;
}
export interface Problem {
	error: string;
	retryMs?: number;
}
export interface Session extends RulesRequest {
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
	id: string;
	channelId: string;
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
