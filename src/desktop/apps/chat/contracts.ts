// tea-room-server v0.1.0-dev.16 · src/contracts.ts 的纯类型快照。避免引入网关及其 Node 依赖。
export interface Capabilities {
	owner: boolean;
	moderate: boolean;
	reports: boolean;
	reverifiedUntil: number | null;
}
export type SanctionKind = "mute" | "ban";
export type SanctionScope = "site" | "channel";
export interface SanctionRecord {
	id: number;
	targetMxid: string;
	kind: SanctionKind;
	scope: SanctionScope;
	channel: string;
	reason: string;
	actorMxid: string;
	createdAt: number;
	expiresAt: number | null;
	revokedAt: number | null;
}
export interface MemberSanctionSummary {
	mxid: string;
	isLocal: boolean;
	isRemoteBlocked: boolean;
	siteMuted: boolean;
	siteMuteExpiresAt: number | null;
	channelMuted: boolean;
	channelMuteExpiresAt: number | null;
	effectiveMuted: boolean;
	siteBanned: boolean;
	siteBanExpiresAt: number | null;
	channelBanned: boolean;
	channelBanExpiresAt: number | null;
	effectiveBanned: boolean;
	activeSanctions: SanctionRecord[];
}
export interface EmergencySwitchesView {
	pauseNewJoins: boolean;
	pauseUploads: boolean;
	siteReadonly: boolean;
	pauseInterconnect: boolean;
	pausedChannels: Record<string, boolean>;
	updatedAt: number;
}
export interface AuditLogEntry {
	id: number;
	actor: string;
	actorKind: string;
	action: string;
	target: string;
	scope: string;
	channel: string | null;
	reason: string;
	result: string;
	detail: string | null;
	createdAt: number;
}
export interface MailStatusView {
	configured: boolean;
	unavailableReason: string | null;
	pendingEvents: number;
	failedEvents: number;
	overflowCount: number;
	lastSentAt: number;
	dayKey: string;
	dayCount: number;
	dailyLimit: number;
	windowSeconds: number;
}
export type ReportCategory =
	| "spam"
	| "harassment"
	| "illegal"
	| "privacy"
	| "other";
export type ReportStatus = "pending" | "resolved" | "dismissed";
export interface ReportRecord {
	id: number;
	channel: string;
	eventId: string;
	targetMxid: string;
	reporterMxid: string;
	category: ReportCategory;
	note: string;
	status: ReportStatus;
	createdAt: number;
	updatedAt: number;
	handledAt: number | null;
	handledBy: string | null;
	resolutionNote: string | null;
	expiresAt: number;
}
export interface ReportSubmitResult {
	id: number;
	status: ReportStatus;
	deduplicated: boolean;
	createdAt: number;
	expiresAt: number;
}
export interface OwnerReportSummary {
	pendingCount: number;
	mailConfigured: boolean;
	latest?: {
		id: number;
		channel: string;
		eventId: string;
		category: ReportCategory;
		createdAt: number;
	};
}
export interface ReportRequest {
	eventId: string;
	category: ReportCategory;
	note?: string;
}
export interface SanctionRequest {
	targetMxid: string;
	action: "mute" | "unmute" | "ban" | "unban";
	scope: "site" | "channel";
	channel?: string;
	durationSec?: number | null;
	reason: string;
}
export interface AdminStatusView {
	ownerValid: boolean;
	webHighRiskEnabled?: boolean;
	switches: EmergencySwitchesView;
	mail: MailStatusView;
	pendingReports: number;
	reverifiedUntil: number | null;
}
export interface MediaConfig {
	filesEnabled: boolean;
	fileMaxBytes: number;
	fileAllowedExts: string[];
	fileAllowedMimes: string[];
	voiceEnabled: boolean;
	voiceMaxBytes: number;
	voiceMaxDurationMs: number;
	imageMaxBytes: number;
	retentionDays: {
		image: number;
		voice: number;
		file: number;
		tempHours: number;
		remoteIdleDays: number;
	};
}
export type BadgeKind =
	| "owner"
	| "admin"
	| "federated_owner"
	| "bot"
	| "custom";
export interface Badge {
	kind: BadgeKind;
	label: string;
	scope?: string;
}
export type SiteAccent =
	| "teal"
	| "amber"
	| "indigo"
	| "rose"
	| "sage"
	| "slate";
export type SiteStatus = "local" | "connected" | "configured";
export interface FriendSite {
	key: string;
	name: string;
	url: string;
	bio: string;
	avatar: string;
	accent: SiteAccent;
	ownerName: string;
	ownerTitle: string;
	ownerMxid: string | null;
	local: boolean;
	status: SiteStatus;
	order: number;
}
export interface Directory {
	sites: FriendSite[];
	joinGuideUrl: string | null;
}
export interface Announcement {
	title: string;
	body: string;
	updatedAt: number;
	link?: { label: string; url: string };
}
export interface InterconnectNotice {
	title: string;
	body: string;
	version: string;
	link?: { label: string; url: string };
}
export interface BioRequest {
	bio: string;
	expectedUpdated?: number;
}
export interface BioResponse {
	bio: string;
	updatedAt: number;
}
export interface LinkPreviewConfig {
	enabled: boolean;
	allowLocalSite: boolean;
	allowedSites: string[];
	extraDomains: string[];
}
export interface LinkPreview {
	url: string;
	domain: string;
	siteName: string;
	title: string;
	description: string;
	hasImage: boolean;
}
export interface PreviewResponse {
	preview: LinkPreview | null;
}
export interface ThreadSummary {
	count: number;
	latestId: string;
	latestSender: string;
	latestName?: string;
	latestTime: number;
	latestText: string;
}
export interface RulesRequest {
	rulesVersion: string;
}
export interface ChannelJoinRequest {
	consentVersion?: string;
}
export interface TextRequest {
	replyTo?: string;
	threadRoot?: string;
	mentions?: string[];
	txn: string;
	text: string;
}
export interface EditRequest {
	eventId: string;
	txn: string;
	text: string;
	mentions?: string[];
	expectedEditId?: string;
}
export interface EditResponse {
	eventId: string;
	editEventId: string;
	editedAt: number;
	text: string;
	formatted?: string;
	mentions?: string[];
	hasSpoiler?: boolean;
	previewUrls?: string[];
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
	bio: string;
	bioUpdatedAt: number;
	homepage: string;
	lastActiveAt: number | null;
	badges: Badge[];
	capabilities: Capabilities;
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
	canMatrixRedact?: boolean;
	consentRequired?: boolean;
	consentConfirmed?: boolean;
	announcement: Announcement | null;
	interconnectNotice?: InterconnectNotice;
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
	file?: {
		name: string;
		ext: string;
		mimetype: string;
		size: number;
		isAudio: boolean;
		remote: boolean;
		expires: number | null;
	};
	voice?: {
		name: string;
		mimetype: string;
		size: number;
		durationMs: number;
		waveform: number[];
		remote: boolean;
		expires: number | null;
	};
	id: string;
	channelId: string;
	localHidden?: boolean;
	canRedact?: boolean;
	canEdit?: boolean;
	mentions?: string[];
	sender: string;
	name?: string;
	avatar?: string;
	type: string;
	text: string | null;
	formatted?: string;
	hasSpoiler?: boolean;
	editedAt?: number;
	editEventId?: string;
	time: number;
	replyTo: string | null;
	threadRoot?: string;
	thread?: ThreadSummary;
	previewUrls?: string[];
}
export interface Page {
	items: Message[];
	before: string | null;
	after: string | null;
	hasMore: boolean;
}
export interface ThreadListItem {
	root: Message & { name: string; avatar: string };
	summary: ThreadSummary;
}
export interface ThreadListResponse {
	items: ThreadListItem[];
	nextCursor: string | null;
	hasMore: boolean;
}
export interface ThreadPage {
	root: (Message & { name: string; avatar: string }) | null;
	rootUnavailable?: boolean;
	items: (Message & { name: string; avatar: string })[];
	before: string | null;
	hasMore: boolean;
}
export interface SearchHit {
	channelId: string;
	id: string;
	sender: string;
	name: string;
	avatar: string;
	time: number;
	editedAt?: number;
	type: string;
	snippet: string;
	threadRoot?: string;
}
export interface SearchChannelStatus {
	channelId: string;
	scanned: number;
	oldestTime: number | null;
	complete: boolean;
	error?: string;
}
export interface SearchResponse {
	items: SearchHit[];
	nextCursor: string | null;
	complete: boolean;
	channels: SearchChannelStatus[];
	scannedEvents: number;
	elapsedMs: number;
}
export type Mode = "online" | "away" | "dnd" | "invisible";
export type Member = {
	mxid: string;
	name: string;
	avatar: string;
	source: "tea" | "matrix";
	status: Exclude<Mode, "invisible"> | "offline" | "unknown";
	typing: boolean;
	bio?: string;
	bioUpdatedAt?: number;
	homepage?: string;
	siteKey?: string;
	siteName?: string;
	siteUrl?: string;
	siteAccent?: SiteAccent;
	joinedAt?: number;
	lastActiveAt?: number;
	badges?: Badge[];
};
export interface MemberList {
	members: Member[];
	onlineCount: number;
	totalCount: number;
}
export type ClientV1 =
	| { type: "subscribe"; channel: string; cursor?: string }
	| { type: "unsubscribe" | "activity"; channel: string }
	| { type: "typing"; channel: string; active: boolean }
	| { type: "read"; channel: string; eventId: string; publish: boolean }
	| { type: "presence"; mode: Mode };
export type ServerV1 =
	| { type: "hello"; version: 1; mode: Mode }
	| { type: "error"; code: string }
	| { type: "capabilities"; capabilities: Capabilities }
	| {
			type: "owner_reports";
			pendingCount: number;
			mailConfigured: boolean;
			latest?: {
				id: number;
				channel: string;
				eventId: string;
				category: ReportCategory;
				createdAt: number;
			};
	  }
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
			| { type: "reaction"; eventIds: string[] }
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
