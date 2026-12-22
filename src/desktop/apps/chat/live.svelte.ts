import type {
	AdminStatusView,
	Admission,
	Announcement,
	BioResponse,
	Capabilities,
	ChannelInfo,
	ClientV1,
	Directory,
	EditResponse,
	EmergencySwitchesView,
	InterconnectNotice,
	MailStatusView,
	MediaConfig,
	Member,
	MemberList,
	MemberSanctionSummary,
	Mode,
	OwnerReportSummary,
	Page,
	PinList,
	Reactions,
	Redaction,
	ReportCategory,
	ReportRecord,
	ReportStatus,
	ReportSubmitResult,
	SanctionRequest,
	SearchResponse,
	ServerV1,
	Session,
	ThreadListItem,
	ThreadListResponse,
	ThreadPage,
	Transaction,
} from "./contracts";
import { DraftSlot, forgetDrafts } from "./drafts";
import {
	teaApiUrl,
	teaFetchInit,
	teaWalineOrigin,
	teaWsUrl,
	walineLoginUrl,
	walineTokenUrl,
} from "./endpoints";
import { clientFrame, serverFrame } from "./frames";
import { redactSpoilers } from "./markdown";
import {
	applyPage,
	type Channel,
	type Message,
	type Room,
	redact,
	validText,
} from "./model";
import { extractWalinePopupToken, walinePopupFeatures } from "./waline-popup";

type AdminPostResult<T> = {
	ok: boolean;
	data?: T;
	needsReverify?: boolean;
	error?: string;
};
type Frame = Extract<ServerV1, { channel: string }>;
type LiveRoom = Room & {
	type: "local" | "interconnect";
	ready: boolean;
	canMatrixRedact: boolean;
	consentRequired: boolean;
	consentConfirmed: boolean;
	channelAnnouncement: Announcement | null;
	interconnectNotice: InterconnectNotice | null;
	rosterLoaded: boolean;
	rosterError: string;
	pinList?: PinList;
	pinSeq: number;
	reactSeq: number;
	reactTick: number;
	reactBusy: boolean;
	reactError: string;
	reactAllowed: boolean;
	reactLoaded: Set<string>;
	reactDirty: Set<string>;
	reactFailures: number;
	reactBackoffUntil: number;
	counts: Record<string, Reactions["items"][number]["counts"]>;
	pinBusy: boolean;
	pinError: string;
	cursor?: string;
	roster: Member[];
	progress?: string | null;
	initial?: string;
	waiting?: Frame[];
	unseen: string[];
	version: number;
	subscribed: boolean;
};
function create(id: Channel): LiveRoom {
	return {
		id,
		type: id === "lobby" ? "interconnect" : "local",
		name: "",
		intro: "",
		announcement: "",
		channelAnnouncement: null,
		interconnectNotice: null,
		rosterLoaded: false,
		rosterError: "",
		pins: [],
		items: [],
		members: [],
		canRead: false,
		canSend: false,
		canPin: false,
		canMatrixRedact: false,
		consentRequired: id === "lobby",
		consentConfirmed: false,
		unread: 0,
		ready: false,
		pinList: undefined,
		pinSeq: 0,
		reactBusy: false,
		reactError: "",
		reactAllowed: true,
		reactSeq: 0,
		reactTick: 0,
		reactLoaded: new Set<string>(),
		reactDirty: new Set<string>(),
		reactFailures: 0,
		reactBackoffUntil: 0,
		counts: {},
		pinBusy: false,
		pinError: "",
		roster: [],
		unseen: [],
		version: 0,
		subscribed: false,
	};
}
class Failure extends Error {
	constructor(
		public status: number,
		code: string,
		public retry = 1000,
		public data?: Record<string, unknown>,
	) {
		super(code);
	}
}
// Kept only for the lifetime of this local Waline page, including app reopen.
let credential = "";
let credentialDevice = "";
const logoutFlag = "firefly.tea.explicit-logout";
let loggedOut = false;
function explicitLogout(value?: boolean) {
	try {
		if (value === undefined) return !!localStorage.getItem(logoutFlag);
		loggedOut = value;
		if (value) localStorage.setItem(logoutFlag, "1");
		else localStorage.removeItem(logoutFlag);
	} catch {
		/* With blocked storage keep the intent in this page only. */
	}
	return loggedOut;
}
const path = (r: Room) => `channels/${r.id}`;
const messages = (r: Room) => `${path(r)}/messages`;

const jitter = (ms: number) => ms + Math.ceil(Math.random() * 250);
type Task = {
	txn: string;
	text: string;
	state: string;
	replyTo?: string;
	mentions: string[];
};
export class Live {
	rooms: LiveRoom[] = $state<LiveRoom[]>([]);
	selected: Channel = $state<Channel>("local");
	user: Session | undefined = $state<Session>();
	status: string = $state("正在连接");
	error: string = $state("");
	connectionFailed: boolean = $state(false);
	mode: Mode = $state<Mode>("online");
	drafts: Record<Channel, string> = $state({ local: "", lobby: "" });
	replies: Partial<Record<Channel, string>> = $state({});
	mentions: Record<Channel, string[]> = $state({ local: [], lobby: [] });
	notifications: Partial<Record<Channel, string>> = $state({});
	tasks: { local: Task[]; lobby: Task[] } = $state<{
		local: Task[];
		lobby: Task[];
	}>({ local: [], lobby: [] });
	busy: boolean = $state(false);
	needsLogin: boolean = $state(false);
	loginPending: boolean = $state(false);
	loginHint: string = $state("");
	directory: Directory | null = $state(null);
	directoryLoading: boolean = $state(false);
	directoryError: string = $state("");
	mediaConfig: MediaConfig | null = $state(null);
	ownerReports: OwnerReportSummary | null = $state(null);
	reportList: ReportRecord[] = $state([]);
	reportMailStatus: MailStatusView | null = $state(null);
	adminStatus: AdminStatusView | null = $state(null);
	onOwnerReportNotice?: (summary: OwnerReportSummary) => void;
	get isOwner(): boolean {
		return Boolean(
			this.user?.membership === "active" && this.user.capabilities?.owner,
		);
	}
	threadList: ThreadListItem[] = $state([]);
	threadListCursor: string | null = $state(null);
	threadListLoading: boolean = $state(false);
	threadListError: string = $state("");
	activeThread: {
		channel: Channel;
		rootId: string;
		root: Message | null;
		rootUnavailable: boolean;
		items: Message[];
		before: string | null;
		hasMore: boolean;
		loading: boolean;
		error: string;
	} | null = $state(null);
	threadDraft: string = $state("");
	threadReplyTo: string | undefined = $state(undefined);
	threadSending: boolean = $state(false);
	private threadSlot?: DraftSlot;
	private threadSeq = 0;
	private epoch = 0;
	private slots: Partial<Record<Channel, DraftSlot>> = {};
	conflicts: Partial<Record<Channel, boolean>> = $state({});
	syncDraft(id: Channel, force = false): void {
		const r = this.rooms.find((x) => x.id === id);
		const mx = this.user?.mxid;
		if (
			!mx ||
			this.user?.membership !== "active" ||
			!r?.ready ||
			!r.canRead ||
			r.membership !== "join" ||
			this.needsLogin
		)
			return;
		try {
			let slot = this.slots[id];
			if (!slot) {
				slot = this.slots[id] = new DraftSlot(mx, id);
				const d = slot.load();
				if (d && !this.drafts[id] && !force) {
					this.drafts[id] = d.text;
					this.mentions[id] = d.mentions.filter((m) =>
						r.roster.some((p) => p.mxid === m),
					);
					if (d.reply) {
						const target = d.reply;
						if (
							r.items.some(
								(m) => m.id === target && !m.withdrawn && m.replyable,
							)
						)
							this.replies[id] = target;
						else {
							const v = r.version;
							void this.locate(r, target).then(() => {
								if (
									this.current(r, v) &&
									this.slots[id] === slot &&
									!this.replies[id] &&
									this.drafts[id] === d.text &&
									r.items.some(
										(m) => m.id === target && !m.withdrawn && m.replyable,
									)
								)
									this.replies[id] = target;
							});
						}
					}
				}
			}
			this.conflicts[id] = !slot.save(
				{
					text: this.drafts[id],
					reply: this.replies[id],
					mentions: [...this.mentions[id]],
				},
				force,
			);
		} catch {
			this.error = "草稿存储不可用，本次仅保留在内存";
		}
	}
	clearDraft(id: Channel, reload = false): void {
		this.drafts[id] = "";
		this.mentions[id] = [];
		delete this.replies[id];
		if (reload) delete this.slots[id];
		this.syncDraft(id, !reload);
	}
	storageChanged(key: string | null): void {
		for (const id of ["local", "lobby"] as const)
			if (this.slots[id]?.key === key) this.syncDraft(id);
	}
	private pause(ms: number) {
		const signal = this.controller.signal;
		return new Promise<void>((resolve) => {
			const finish = () => {
				clearTimeout(timer);
				signal.removeEventListener("abort", finish);
				resolve();
			};
			const timer = window.setTimeout(finish, ms);
			signal.addEventListener("abort", finish, { once: true });
		});
	}
	private cycle = 0;
	private controller = new AbortController();
	private ws?: WebSocket;
	private retry = 0;
	private reconnect?: number;
	private verify?: number;
	private stable?: number;
	private hello = false;
	private destroyed = false;
	private renewed = false;
	private popupFlowId = 0;
	private activePopup: Window | null = null;
	private popupCleanup?: () => void;
	private changed = new BroadcastChannel("tea-local-session");
	constructor(
		private clear: (hard?: boolean) => void,
		private notify: (
			id: Channel,
			event: string,
			related: boolean,
			mentioned: boolean,
		) => void,
	) {
		this.changed.onmessage = ({ data }) => {
			if (this.destroyed) return;
			const msg =
				typeof data === "string"
					? { type: data, deviceTag: "" }
					: data && typeof data === "object"
						? (data as { type?: string; deviceTag?: string })
						: null;
			if (!msg?.type) return;
			// Only the tab holding an in-memory credential may renew it.
			if (msg.type === "verify") {
				if (credential && this.user && !this.busy) void this.checkSession();
				return;
			}
			if (msg.type === "verified") {
				if (this.needsLogin && !this.busy) void this.start(this.selected);
				return;
			}
			if (msg.type === "logout") {
				if (!this.user) return;
				if (
					msg.deviceTag &&
					this.user.deviceTag &&
					msg.deviceTag !== this.user.deviceTag
				)
					return;
				const targetChannel = this.selected;
				if (this.user.mxid) forgetDrafts(this.user.mxid);
				this.cancelPopupLogin(true);
				credential = "";
				credentialDevice = "";
				this.reset();
				void this.start(targetChannel);
				return;
			}
			if (msg.type === "account_changed") {
				const targetChannel = this.selected;
				this.cancelPopupLogin(true);
				credential = "";
				credentialDevice = "";
				this.reset();
				this.error = "其他标签页已切换账号，请重新登录";
				void this.start(targetChannel);
			}
		};
	}
	private async api<T>(
		url: string,
		post = false,
		body?: unknown,
		auth = false,
		extraSignal?: AbortSignal,
	): Promise<T> {
		const signal = this.controller.signal;
		const signals = [signal, AbortSignal.timeout(15000)];
		if (extraSignal) signals.push(extraSignal);
		const res = await fetch(
			teaApiUrl(url),
			teaFetchInit({
				method: post ? "POST" : "GET",
				headers: {
					...(this.user ? { "X-Tea-Device": this.user.deviceTag } : {}),
					...(body ? { "Content-Type": "application/json" } : {}),
					...(auth ? { Authorization: `Bearer ${credential}` } : {}),
				},
				body: JSON.stringify(body),
				signal: AbortSignal.any(signals),
			}),
		);
		let data: unknown = null;
		if (res.status !== 204) {
			try {
				data = await res.json();
			} catch {
				signal.throwIfAborted();
				extraSignal?.throwIfAborted();
				if (!res.ok) throw new Failure(res.status, `HTTP_${res.status}`);
				throw new Failure(0, "服务响应异常");
			}
		}
		signal.throwIfAborted();
		extraSignal?.throwIfAborted();
		const payload =
			data && typeof data === "object"
				? (data as Record<string, unknown>)
				: undefined;
		if (!res.ok)
			throw new Failure(
				res.status,
				typeof payload?.error === "string"
					? payload.error
					: `HTTP_${res.status}`,
				typeof payload?.retryMs === "number" ? payload.retryMs : 1000,
				payload,
			);
		return data as T;
	}
	private disconnect(clearRoster = false) {
		this.cycle++;
		clearTimeout(this.reconnect);
		clearTimeout(this.verify);
		clearTimeout(this.stable);
		this.ws?.close();
		this.ws = undefined;
		this.hello = false;
		for (const r of this.rooms) {
			r.version++;
			r.ready = false;
			r.counts = {};
			r.reactLoaded = new Set();
			r.reactDirty = new Set();
			r.reactFailures = 0;
			r.reactBackoffUntil = 0;
			r.reactBusy = false;
			r.pinList = undefined;
			r.pinBusy = false;
			r.canSend = false;
			r.subscribed = false;
			r.initial = undefined;
			r.waiting = undefined;
			if (clearRoster) {
				r.roster = [];
				r.rosterLoaded = false;
				r.rosterError = "";
			}
		}
		this.clear(clearRoster);
	}
	cancelPopupLogin(closeWindow = false): void {
		this.popupFlowId++;
		const cleanup = this.popupCleanup;
		this.popupCleanup = undefined;
		cleanup?.();
		const popup = this.activePopup;
		this.activePopup = null;
		if (closeWindow && popup) {
			try {
				if (!popup.closed) popup.close();
			} catch {}
		}
		this.loginPending = false;
	}
	private reset() {
		this.cancelPopupLogin(true);
		this.epoch++;
		this.controller.abort();
		this.controller = new AbortController();
		this.disconnect(true);
		this.slots = {};
		this.conflicts = {};
		this.user = undefined;
		this.directory = null;
		this.directoryLoading = false;
		this.directoryError = "";
		this.ownerReports = null;
		this.reportList = [];
		this.reportMailStatus = null;
		this.adminStatus = null;
		this.closeThread(true);
		this.threadList = [];
		this.threadListCursor = null;
		this.threadListError = "";
		this.rooms = [];
		this.drafts = { local: "", lobby: "" };
		this.replies = {};
		this.mentions = { local: [], lobby: [] };
		this.notifications = {};
		this.tasks = { local: [], lobby: [] };
		this.busy = false;
		this.needsLogin = false;
		this.loginPending = false;
		this.loginHint = "";
		this.retry = 0;
		this.connectionFailed = false;
		this.error = "";
		this.status = "未登录";
	}
	stop(): void {
		this.destroyed = true;
		this.reset();
		this.changed.close();
	}
	private fail(e: unknown, r?: LiveRoom) {
		if (this.destroyed) return;
		const f = e instanceof Failure ? e : new Failure(0, "网络异常");
		if (f.message === "REVERIFY_REQUIRED" && !this.renewed) {
			this.renewed = true;
			void this.start();
			return;
		}
		if (
			f.status === 401 ||
			[
				"DEVICE_CHANGED",
				"ACCOUNT_CHANGED",
				"ACCOUNT_DISABLED",
				"UPSTREAM_DISABLED",
				"SITE_BANNED",
				"FORCE_LOGOUT",
			].includes(f.message)
		) {
			const hadUser = Boolean(this.user);
			const targetChannel = this.selected;
			credential = "";
			credentialDevice = "";
			this.reset();
			const notice =
				f.message === "SITE_BANNED"
					? "当前账号已被站长全站封禁，无法访问茶室"
					: f.message === "FORCE_LOGOUT"
						? "当前茶室会话已被站长注销，请重新登录"
						: `登录状态已失效，请重新登录 · ${f.message}`;
			this.error = notice;
			if (hadUser) {
				explicitLogout(true);
				void this.start(targetChannel).then(() => {
					if (!this.destroyed && !this.user && !this.error) this.error = notice;
				});
			}
			return;
		}
		this.error = f.message;
		if (f.message === "MENTION_FORBIDDEN") return;
		if (f.status === 403 || f.message === "PAUSED") {
			if (r && f.message === "HISTORY_FORBIDDEN") {
				this.purge(r);
				return;
			}
			if (r) this.resync(r);
			return;
		}
		if (f.status === 409) {
			if (f.message === "RULES_CHANGED") void this.start();
			return;
		}
		if (!f.status || f.status >= 500 || f.status === 429) {
			this.connectionFailed = true;
			if (!f.status || f.status >= 500) {
				this.error = "无法连接到茶室服务，请检查网络或稍后重试";
			}
			this.recover(f.status === 429 ? jitter(f.retry) : 0);
		}
	}
	retryNow(): void {
		if (this.destroyed || this.busy) return;
		this.retry = 0;
		this.connectionFailed = false;
		this.error = "";
		void this.start();
	}
	private recover(min = 0) {
		this.disconnect();
		this.connectionFailed = true;
		this.status = "连接失败，正在重试…";
		if (this.retry >= 8) {
			this.status = "无法连接茶室服务，请点击重试";
			for (const r of this.rooms) {
				if (!r.rosterLoaded) r.rosterError = "无法加载成员列表，请重试";
			}
			return;
		}
		this.reconnect = window.setTimeout(
			() => void this.start(),
			min + Math.random() * Math.min(30000, 1000 * 2 ** this.retry++),
		);
	}
	startWalinePopupLogin(): void {
		if (this.destroyed || this.busy) return;
		if (this.loginPending && this.activePopup && !this.activePopup.closed) {
			try {
				this.activePopup.focus();
			} catch {}
			this.loginHint = "请在已打开的 Waline 弹窗中完成登录";
			return;
		}
		this.cancelPopupLogin(true);
		const expectedOrigin = teaWalineOrigin();
		const popup = window.open(
			walineLoginUrl("zh-CN"),
			"firefly-tea-waline-login",
			walinePopupFeatures(window),
		);
		if (!popup) {
			this.error = "浏览器拦截了 Waline 登录弹窗，请允许本页弹窗后重试";
			this.loginHint = "";
			this.loginPending = false;
			return;
		}
		const flowId = ++this.popupFlowId;
		this.activePopup = popup;
		this.loginPending = true;
		this.error = "";
		this.loginHint = "请在弹出的 Waline 窗口中完成登录";
		let settled = false;
		let timeoutTimer = 0;
		let closePollTimer = 0;
		const cleanup = () => {
			window.removeEventListener("message", onMessage);
			clearTimeout(timeoutTimer);
			clearInterval(closePollTimer);
			if (this.popupCleanup === cleanup) this.popupCleanup = undefined;
		};
		const onMessage = (event: MessageEvent) => {
			if (settled || this.destroyed || flowId !== this.popupFlowId) return;
			const token = extractWalinePopupToken(event, expectedOrigin, popup);
			if (!token) return;
			settled = true;
			cleanup();
			this.activePopup = null;
			try {
				if (!popup.closed) popup.close();
			} catch {}
			this.loginPending = false;
			this.loginHint = "";
			void this.exchangeWalineToken(token, flowId);
		};
		closePollTimer = window.setInterval(() => {
			if (settled || this.destroyed || flowId !== this.popupFlowId) {
				cleanup();
				return;
			}
			let isClosed = false;
			try {
				isClosed = popup.closed;
			} catch {
				isClosed = true;
			}
			if (isClosed) {
				settled = true;
				cleanup();
				this.activePopup = null;
				this.loginPending = false;
				this.loginHint = "已取消 Waline 登录，可随时重试";
			}
		}, 300);
		timeoutTimer = window.setTimeout(() => {
			if (settled || this.destroyed || flowId !== this.popupFlowId) return;
			settled = true;
			cleanup();
			this.activePopup = null;
			try {
				if (!popup.closed) popup.close();
			} catch {}
			this.loginPending = false;
			this.loginHint = "";
			this.error = "Waline 登录已超时，请重新点击登录";
		}, 300_000);
		this.popupCleanup = cleanup;
		window.addEventListener("message", onMessage);
	}
	private async exchangeWalineToken(
		token: string,
		flowId: number,
	): Promise<void> {
		if (this.destroyed || this.busy || flowId !== this.popupFlowId) return;
		const resume = Boolean(this.needsLogin && this.user);
		const targetChannel = this.selected;
		const prevMxid = this.user?.mxid ?? null;
		const prevDeviceTag = this.user?.deviceTag ?? "";
		credential = "";
		this.busy = true;
		this.error = "";
		const gen = this.epoch;
		try {
			await navigator.locks.request("tea-account", async () => {
				if (this.destroyed || gen !== this.epoch || flowId !== this.popupFlowId)
					return;
				if (!resume && this.user) {
					try {
						await this.api("auth/logout", true);
					} catch {}
					if (
						this.destroyed ||
						gen !== this.epoch ||
						flowId !== this.popupFlowId
					)
						return;
					this.changed.postMessage({
						type: "logout",
						deviceTag: prevDeviceTag,
					});
				}
				credential = token;
				const user = await this.api<Session>(
					resume ? "auth/refresh" : "auth/waline",
					true,
					undefined,
					true,
				);
				if (
					this.destroyed ||
					gen !== this.epoch ||
					flowId !== this.popupFlowId
				) {
					credential = "";
					return;
				}
				if (prevMxid && user.mxid && prevMxid !== user.mxid) {
					forgetDrafts(prevMxid);
				}
				credentialDevice = user.deviceTag;
				explicitLogout(false);
				this.needsLogin = false;
				this.loginHint = "";
				this.user = user;
				await this.start(targetChannel);
				this.changed.postMessage({
					type:
						prevDeviceTag && prevDeviceTag !== user.deviceTag
							? "account_changed"
							: "verified",
					deviceTag: user.deviceTag,
				});
			});
		} catch (e) {
			credential = "";
			if (this.destroyed || gen !== this.epoch) return;
			if (e instanceof Failure) {
				if (e.message === "ACCOUNT_CHANGED") {
					this.reset();
					this.error = "检测到切换了 Waline 账号，原会话已退出，请重新点击登录";
					await this.start(targetChannel);
					return;
				}
				if (e.message === "INVALID_CREDENTIAL") {
					this.error = "Waline 登录凭据无效或已过期，请重新点击登录";
					return;
				}
				if (e.message === "WALINE_UNAVAILABLE") {
					this.error = "Waline 身份服务暂不可用，请稍后重试";
					return;
				}
				if (e.message === "SITE_BANNED") {
					this.reset();
					this.error = "当前账号已被站长全站封禁，无法访问茶室";
					await this.start(targetChannel);
					return;
				}
				if (
					e.message === "ACCOUNT_DISABLED" ||
					e.message === "UPSTREAM_DISABLED"
				) {
					this.reset();
					this.error = "当前账号状态受限，无法登录茶室";
					await this.start(targetChannel);
					return;
				}
				if (e.status === 429) {
					this.error = "登录请求过于频繁，请稍后再试";
					return;
				}
			}
			this.fail(e);
		} finally {
			if (gen === this.epoch) this.busy = false;
		}
	}
	async logout(): Promise<{ ok: boolean; error?: string }> {
		if (this.destroyed || this.busy)
			return { ok: false, error: "当前正在处理请求" };
		this.cancelPopupLogin(true);
		const mxid = this.user?.mxid ?? null;
		const deviceTag = this.user?.deviceTag ?? "";
		const targetChannel = this.selected;
		this.busy = true;
		this.error = "";
		const gen = this.epoch;
		try {
			await navigator.locks.request("tea-account", async () => {
				if (this.destroyed || gen !== this.epoch) return;
				try {
					await this.api("auth/logout", true);
				} catch (e) {
					if (
						!(
							e instanceof Failure &&
							e.status === 409 &&
							e.message === "DEVICE_CHANGED"
						)
					)
						throw e;
				}
			});
			if (this.destroyed || gen !== this.epoch)
				return { ok: false, error: "页面状态已变化" };
			if (mxid) forgetDrafts(mxid);
			explicitLogout(true);
			credential = "";
			credentialDevice = "";
			this.reset();
			this.changed.postMessage({ type: "logout", deviceTag });
			await this.start(targetChannel);
			return { ok: true };
		} catch {
			const msg = "退出茶室失败，无法确认服务端注销，请检查网络后重试";
			if (gen === this.epoch) this.error = msg;
			return { ok: false, error: msg };
		} finally {
			if (gen === this.epoch) this.busy = false;
		}
	}
	async checkSession(): Promise<void> {
		const cycle = this.cycle;
		try {
			const user = await this.api<Session>("auth/me");
			if (cycle !== this.cycle) return;
			if (
				user.refreshRequired ||
				user.mxid !== this.user?.mxid ||
				user.rulesVersion !== this.user?.rulesVersion
			)
				await this.start();
		} catch (e) {
			if (cycle === this.cycle) this.fail(e);
		}
	}
	async start(target?: string | null): Promise<void> {
		if (this.destroyed) return;
		this.disconnect();
		const cycle = this.cycle;
		this.status = "正在核验";
		try {
			let restored: Session | undefined;
			if (explicitLogout()) {
				const tea = await this.api<{ membership: string }>("tea");
				if (tea.membership !== "guest") {
					this.status = "已退出，请重新登录";
					return;
				}
			} else {
				try {
					restored = await this.api<Session>("auth/me");
				} catch (e) {
					if (
						!(
							e instanceof Failure &&
							!this.user &&
							[
								"SESSION_REQUIRED",
								"SESSION_UNKNOWN",
								"SESSION_EXPIRED",
								"IDLE_EXPIRED",
								"SESSION_REVOKED",
								"LOGGED_OUT",
							].includes(e.message)
						)
					)
						throw e;
				}
			}
			if (cycle !== this.cycle) return;
			if (restored) {
				let session = restored;
				if (credentialDevice !== session.deviceTag) credential = "";
				if (cycle !== this.cycle) return;
				if (session.refreshRequired || session.verifyAt <= Date.now()) {
					const checked = await navigator.locks.request(
						"tea-account",
						async () => {
							if (cycle !== this.cycle) return;
							const latest = await this.api<Session>("auth/me");
							if (cycle !== this.cycle) return;
							if (latest.deviceTag !== session.deviceTag)
								throw new Failure(409, "DEVICE_CHANGED");
							if (!latest.refreshRequired && latest.verifyAt > Date.now())
								return latest;
							if (!credential) return;
							return this.api<Session>("auth/refresh", true, undefined, true);
						},
					);
					if (cycle !== this.cycle) return;
					if (!checked) {
						this.user = session;
						this.needsLogin = true;
						this.status = "会话复核已到期，请重新验证 Waline";
						this.changed.postMessage({ type: "verify" });
						return;
					}
					session = checked;
					this.changed.postMessage({
						type: "verified",
						deviceTag: session.deviceTag,
					});
				}
				if (this.user?.mxid && this.user.mxid !== session.mxid) {
					if (session.membership !== "rules_changed") {
						credential = "";
						this.reset();
						return;
					}
					for (const r of this.rooms) this.purge(r);
				}
				this.user = session;
				this.needsLogin = false;
				this.renewed = false;
				this.verify = window.setTimeout(
					() => void this.start(),
					Math.max(1000, session.verifyAt - Date.now()),
				);
			}
			const list = await this.api<ChannelInfo[]>("channels");
			if (cycle !== this.cycle) return;
			this.connectionFailed = false;
			if (
				this.error === "网络异常" ||
				this.error === "无法连接到茶室服务，请检查网络或稍后重试"
			)
				this.error = "";
			this.configure(list, target);
			void this.loadDirectory();
			void this.loadMediaConfig();
		} catch (e) {
			if (cycle === this.cycle) this.fail(e);
		}
	}
	async loadMediaConfig(): Promise<void> {
		const gen = this.epoch;
		try {
			const cfg = await this.api<MediaConfig>("media/config");
			if (gen !== this.epoch) return;
			this.mediaConfig = cfg;
		} catch {
			// Fall back to safe defaults if server omits media/config
		}
	}
	async loadDirectory(): Promise<void> {
		const gen = this.epoch;
		this.directoryLoading = true;
		this.directoryError = "";
		try {
			const dir = await this.api<Directory>("directory");
			if (gen !== this.epoch) return;
			this.directory = dir;
		} catch (e) {
			if (gen !== this.epoch) return;
			if (e instanceof Failure && e.status === 401) {
				this.fail(e);
				return;
			}
			this.directoryError = "暂时无法加载互联友站";
		} finally {
			if (gen === this.epoch) this.directoryLoading = false;
		}
	}
	async refreshMembers(r: LiveRoom): Promise<void> {
		if (!r.canRead || r.membership !== "join" || !this.user?.mxid) return;
		const v = r.version;
		r.rosterError = "";
		try {
			const data = await this.api<MemberList>(`${path(r)}/members`);
			if (!this.current(r, v)) return;
			r.roster = data.members;
			r.rosterLoaded = true;
			r.rosterError = "";
		} catch (e) {
			if (!this.current(r, v)) return;
			if (
				e instanceof Failure &&
				(e.status === 401 ||
					e.status === 403 ||
					["PAUSED", "DEVICE_CHANGED"].includes(e.message))
			) {
				this.fail(e, r);
				return;
			}
			r.rosterError = "成员列表加载失败，请重试";
		}
	}
	async saveBio(
		bio: string,
	): Promise<{ ok: boolean; error?: string; conflictBio?: string }> {
		const user = this.user;
		if (!user?.mxid || user.membership !== "active")
			return { ok: false, error: "当前账号不可修改签名" };
		const gen = this.epoch;
		const mx = user.mxid;
		try {
			const result = await this.api<BioResponse>("profile/bio", true, {
				bio,
				expectedUpdated: user.bioUpdatedAt ?? 0,
			});
			if (gen !== this.epoch || this.user?.mxid !== mx)
				return { ok: false, error: "账号已切换" };
			this.user.bio = result.bio;
			this.user.bioUpdatedAt = result.updatedAt;
			for (const r of this.rooms) {
				const target = r.roster.find((m) => m.mxid === mx);
				if (target) {
					target.bio = result.bio || undefined;
					target.bioUpdatedAt = result.updatedAt;
				}
			}
			return { ok: true };
		} catch (e) {
			if (gen !== this.epoch || this.user?.mxid !== mx)
				return { ok: false, error: "账号已切换" };
			if (e instanceof Failure) {
				if (e.status === 409 && e.message === "BIO_CONFLICT") {
					const latestBio =
						typeof e.data?.bio === "string" ? e.data.bio : this.user.bio;
					const latestAt =
						typeof e.data?.updatedAt === "number"
							? e.data.updatedAt
							: this.user.bioUpdatedAt;
					this.user.bio = latestBio;
					this.user.bioUpdatedAt = latestAt;
					for (const r of this.rooms) {
						const target = r.roster.find((m) => m.mxid === mx);
						if (target) {
							target.bio = latestBio || undefined;
							target.bioUpdatedAt = latestAt;
						}
					}
					return {
						ok: false,
						error: "签名已在其他设备更新，已载入最新内容",
						conflictBio: latestBio,
					};
				}
				if (e.status === 429)
					return { ok: false, error: "修改过于频繁，请稍后再试" };
				if (e.status === 400)
					return {
						ok: false,
						error: "签名格式不符合要求（单行纯文本，最多 80 字）",
					};
				if (
					e.status === 401 ||
					["DEVICE_CHANGED", "ACCOUNT_DISABLED", "UPSTREAM_DISABLED"].includes(
						e.message,
					)
				) {
					this.fail(e);
					return { ok: false, error: "登录状态已失效" };
				}
			}
			return { ok: false, error: "签名保存失败，请稍后重试" };
		}
	}
	private configure(list: ChannelInfo[], target?: string | null) {
		const existing = this.rooms;
		this.rooms = list
			.sort((a, b) => a.order - b.order)
			.flatMap((c) =>
				c.id === "local" || c.id === "lobby"
					? [existing.find((r) => r.id === c.id) ?? create(c.id)]
					: [],
			);
		if (!existing.length || !this.rooms.some((r) => r.id === this.selected))
			this.selected =
				this.rooms.find((r) => r.id === target)?.id ??
				this.rooms.find((r) => r.id === list.find((c) => c.default)?.id)?.id ??
				this.rooms[0]?.id ??
				"local";
		for (const r of this.rooms) {
			const info = list.find((c) => c.id === r.id);
			if (info) this.configureRoom(r, info);
		}
		if (this.user?.membership === "active") this.connect();
		else this.status = this.user ? "待确认" : "游客";
	}
	private configureRoom(r: LiveRoom, c: ChannelInfo) {
		if (
			!c.canRead ||
			r.membership !== c.membership ||
			r.consentConfirmed !== Boolean(c.consentConfirmed)
		)
			this.purge(r);
		Object.assign(r, {
			type: c.type,
			name: c.name,
			intro: c.description,
			channelAnnouncement: c.canRead ? c.announcement : null,
			interconnectNotice: c.interconnectNotice ?? null,
			announcement: c.canRead && c.announcement ? c.announcement.body : "",
			canSend: c.canSend,
			canRead: c.canRead,
			canMatrixRedact: Boolean(c.canMatrixRedact),
			consentRequired: Boolean(c.consentRequired ?? c.type === "interconnect"),
			consentConfirmed: Boolean(c.consentConfirmed),
			membership: c.membership,
			paused: c.status === "paused",
		});
		if (!r.canRead) return;
		if (c.membership === "join" && this.user?.membership === "active") {
			if (this.hello) this.subscribe(r);
		} else void this.page(r);
	}
	private purge(r: LiveRoom) {
		Object.assign(r, create(r.id), {
			name: r.name,
			intro: r.intro,
			membership: undefined,
			paused: false,
			cursor: undefined,
			initial: undefined,
			before: null,
			after: null,
			progress: null,
			waiting: undefined,
			version: r.version + 1,
		});
		if (this.slots[r.id]) {
			delete this.slots[r.id];
			this.drafts[r.id] = "";
			delete this.conflicts[r.id];
		}
		this.tasks[r.id] = [];
		delete this.replies[r.id];
		this.mentions[r.id] = [];
		if (this.activeThread?.channel === r.id) this.closeThread(true);
		if (this.selected === r.id) {
			this.threadList = [];
			this.threadListCursor = null;
			this.threadListError = "";
		}
		this.clear(true);
	}
	private current(r: LiveRoom, v: number) {
		return this.rooms.includes(r) && r.version === v;
	}
	private resync(r: LiveRoom) {
		if (r.subscribed) this.write({ type: "unsubscribe", channel: r.id });
		this.purge(r);
		const v = r.version;
		void this.api<ChannelInfo>(path(r))
			.then((c) => {
				if (this.current(r, v)) this.configureRoom(r, c);
			})
			.catch((e) => {
				if (this.current(r, v)) this.fail(e);
			});
	}
	async page(r: LiveRoom, older = false): Promise<void> {
		const v = r.version;
		try {
			const p = await this.api<Page>(
				messages(r) +
					(older && r.before ? `?before=${encodeURIComponent(r.before)}` : ""),
			);
			if (!this.current(r, v) || !r.canRead) return;
			applyPage(r, p, older ? "older" : "latest");
			if (!older) {
				const frames = r.waiting ?? [];
				r.waiting = undefined;
				if (r.initial) {
					r.cursor = r.initial;
					r.initial = undefined;
				}
				for (const f of frames) this.frame(r, f);
				r.ready = true;
			}
		} catch (e) {
			if (this.current(r, v)) this.fail(e, r);
		}
	}
	write(f: ClientV1): void {
		if (this.ws?.readyState === 1 && this.hello && clientFrame(f))
			this.ws.send(JSON.stringify(f));
	}
	private subscribe(r: LiveRoom) {
		if (r.subscribed) return;
		r.subscribed = true;
		this.write({ type: "subscribe", channel: r.id, cursor: r.cursor });
	}
	private connect() {
		const socket = new WebSocket(teaWsUrl());
		this.ws = socket;
		this.stable = window.setTimeout(() => {
			if (!this.hello) socket.close();
		}, 10000);
		socket.onclose = () => {
			if (socket === this.ws) this.recover();
		};
		socket.onmessage = ({ data }) => {
			if (socket !== this.ws) return;
			try {
				const f: unknown = JSON.parse(data);
				if (!serverFrame(f) || (!this.hello && f.type !== "hello"))
					throw Error();
				if (f.type === "hello") {
					if (this.hello) {
						this.mode = f.mode;
						return;
					}
					this.hello = true;
					this.connectionFailed = false;
					this.mode = f.mode;
					this.status = "已连接";
					clearTimeout(this.stable);
					this.stable = window.setTimeout(() => {
						this.retry = 0;
					}, 30000);
					for (const r of this.rooms)
						if (r.canRead && r.membership === "join") this.subscribe(r);
				} else if (f.type === "error") {
					if (f.code !== "READ_REJECTED") this.error = f.code;
				} else if (f.type === "capabilities") {
					if (this.user) {
						this.user = { ...this.user, capabilities: f.capabilities };
					}
					if (!f.capabilities.owner) {
						this.ownerReports = null;
						this.reportList = [];
						this.reportMailStatus = null;
						this.adminStatus = null;
					}
				} else if (f.type === "owner_reports") {
					if (this.isOwner) {
						const prev = this.ownerReports?.pendingCount ?? 0;
						const next: OwnerReportSummary = {
							pendingCount: f.pendingCount,
							mailConfigured: f.mailConfigured,
							...(f.latest ? { latest: f.latest } : {}),
						};
						this.ownerReports = next;
						if (f.pendingCount > prev) {
							this.onOwnerReportNotice?.(next);
						}
					}
				} else {
					const r = this.rooms.find((x) => x.id === f.channel);
					if (r?.subscribed) this.frame(r, f);
				}
			} catch {
				this.disconnect();
				this.status = "实时协议异常，请重连";
			}
		};
	}
	private frame(r: LiveRoom, f: Frame) {
		if (
			f.type === "resync_required" ||
			(f.type === "permission" && !f.canRead)
		) {
			this.resync(r);
			return;
		}
		if (r.waiting && f.type !== "permission") {
			if (r.waiting.length >= 512) {
				this.resync(r);
				return;
			}
			r.waiting.push(f);
			return;
		}
		switch (f.type) {
			case "snapshot": {
				r.roster = f.members;
				r.rosterLoaded = true;
				r.rosterError = "";
				r.progress = f.progress;
				r.canSend = f.canSend;
				const selfMember = f.members.find((m) => m.mxid === this.user?.mxid);
				if (selfMember && this.user) {
					this.user.name = selfMember.name;
					this.user.avatar = selfMember.avatar;
					this.user.bio = selfMember.bio ?? "";
					if (selfMember.bioUpdatedAt !== undefined)
						this.user.bioUpdatedAt = selfMember.bioUpdatedAt;
					if (selfMember.homepage !== undefined)
						this.user.homepage = selfMember.homepage;
					if (selfMember.lastActiveAt !== undefined)
						this.user.lastActiveAt = selfMember.lastActiveAt;
				}
				if (!r.cursor) {
					r.initial = f.cursor;
					r.waiting = [];
					void this.page(r);
				}
				return;
			}
			case "caught_up":
				r.ready = true;
				r.reactLoaded.clear();
				r.reactTick++;
				break;
			case "message": {
				if (f.item.threadRoot) {
					const rootId = f.item.threadRoot;
					const converted = this.toModelMessage(f.item);
					let fresh = true;
					if (
						this.activeThread?.channel === r.id &&
						this.activeThread.rootId === rootId
					) {
						const idx = this.activeThread.items.findIndex(
							(m) => m.id === f.item.id,
						);
						if (idx !== -1) {
							fresh = false;
							Object.assign(this.activeThread.items[idx], converted);
						} else {
							this.activeThread.items = [
								...this.activeThread.items,
								converted,
							].sort((a, b) => a.time - b.time);
						}
					}
					const rootInMain = r.items.find((m) => m.id === rootId);
					if (rootInMain && fresh) {
						const prevCount = rootInMain.thread?.count ?? 0;
						rootInMain.thread = {
							count: prevCount + 1,
							latestId: f.item.id,
							latestSender: f.item.sender,
							latestName: f.item.name,
							latestTime: f.item.time,
							latestText:
								f.item.type === "text"
									? redactSpoilers(f.item.text ?? "").slice(0, 120)
									: (f.item.media?.alt ?? "[媒体]"),
						};
					}
					if (
						fresh &&
						f.item.sender !== this.user?.mxid &&
						f.item.type !== "redacted"
					) {
						if (r.ready) void this.incoming(r, f.item);
					}
					break;
				}
				const fresh = !r.items.some((m) => m.id === f.item.id);
				const { before, after } = r;
				applyPage(
					r,
					{
						items: [f.item],
						before: before ?? null,
						after: after ?? null,
						hasMore: false,
					},
					"newer",
				);
				if (
					this.activeThread?.channel === r.id &&
					this.activeThread.rootId === f.item.id
				) {
					this.activeThread.root = this.toModelMessage(f.item);
				}
				if (!fresh && f.item.editedAt && r.id === this.selected) {
					void this.refreshPins();
				}
				if (
					fresh &&
					f.item.sender !== this.user?.mxid &&
					f.item.type !== "redacted" &&
					f.item.type !== "hidden"
				) {
					r.unseen.push(f.item.id);
					if (r.ready) void this.incoming(r, f.item);
				}
				if (f.item.type === "hidden") {
					delete r.counts[f.item.id];
					r.reactLoaded.delete(f.item.id);
					r.reactDirty.delete(f.item.id);
					if (this.replies[r.id] === f.item.id) delete this.replies[r.id];
					if (this.threadReplyTo === f.item.id) this.threadReplyTo = undefined;
					r.unseen = r.unseen.filter((id) => id !== f.item.id);
					if (r.id === this.selected) void this.refreshPins();
				}
				break;
			}
			case "redaction":
				redact(r, f.eventId);
				if (this.activeThread?.channel === r.id) {
					if (
						this.activeThread.rootId === f.eventId &&
						this.activeThread.root
					) {
						this.activeThread.root = {
							...this.activeThread.root,
							text: "",
							formatted: undefined,
							withdrawn: true,
						};
					}
					const tIdx = this.activeThread.items.findIndex(
						(m) => m.id === f.eventId,
					);
					if (tIdx !== -1) {
						this.activeThread.items[tIdx] = {
							...this.activeThread.items[tIdx],
							text: "",
							formatted: undefined,
							withdrawn: true,
						};
					}
				}
				delete r.counts[f.eventId];
				r.reactLoaded.delete(f.eventId);
				r.reactDirty.delete(f.eventId);
				r.pinList = undefined;
				if (r.id === this.selected) void this.refreshPins();
				if (this.replies[r.id] === f.eventId) delete this.replies[r.id];
				if (this.threadReplyTo === f.eventId) this.threadReplyTo = undefined;
				r.unseen = r.unseen.filter((id) => id !== f.eventId);
				this.clear();
				break;
			case "member":
				r.roster = r.roster.filter((p) => p.mxid !== f.mxid);
				if (f.member) {
					r.roster.push(f.member);
					if (f.mxid === this.user?.mxid) {
						this.user.name = f.member.name;
						this.user.avatar = f.member.avatar;
						this.user.bio = f.member.bio ?? "";
						if (f.member.bioUpdatedAt !== undefined)
							this.user.bioUpdatedAt = f.member.bioUpdatedAt;
						if (f.member.homepage !== undefined)
							this.user.homepage = f.member.homepage;
						if (f.member.lastActiveAt !== undefined)
							this.user.lastActiveAt = f.member.lastActiveAt;
					}
				}
				return;
			case "permission":
				r.canSend = f.canSend;
				return;
			case "reaction": {
				for (const id of f.eventIds) {
					r.reactDirty.add(id);
				}
				r.reactTick++;
				return;
			}
			case "read": {
				if (f.private) {
					r.progress = f.eventId;
					const i = r.items.findIndex((m) => m.id === f.eventId);
					r.unseen = r.unseen.filter(
						(id) => r.items.findIndex((m) => m.id === id) > i,
					);
				} else {
					const m = r.items.find((m) => m.id === f.eventId);
					if (m) m.read = [...new Set([...(m.read ?? []), f.mxid])];
				}
				return;
			}
		}
		r.cursor = f.cursor;
	}

	async membership(join: boolean, consentVersion?: string): Promise<void> {
		const r = this.rooms.find((x) => x.id === this.selected);
		if (!r || this.busy) return;
		const gen = this.epoch;
		this.busy = true;
		this.error = "";
		if (!join) {
			if (r.subscribed) this.write({ type: "unsubscribe", channel: r.id });
			this.purge(r);
		}
		try {
			const payload =
				join && r.type === "interconnect"
					? {
							consentVersion:
								consentVersion ?? r.interconnectNotice?.version ?? "",
						}
					: undefined;
			const c = await this.api<ChannelInfo>(
				path(r) + (join ? "/join" : "/leave"),
				true,
				payload,
			);
			if (gen !== this.epoch) return;
			if (r.subscribed) this.write({ type: "unsubscribe", channel: r.id });
			this.purge(r);
			this.configureRoom(r, c);
		} catch (e) {
			if (gen === this.epoch) {
				if (e instanceof Failure) {
					if (e.message === "INTERCONNECT_CONSENT_REQUIRED") {
						this.error = "请先阅读并确认跨站互联说明后再加入大厅";
						this.resync(r);
						return;
					}
					if (e.message === "CONSENT_VERSION_MISMATCH") {
						this.error = "跨站互联规则版本已更新，请重新确认后再加入";
						this.resync(r);
						return;
					}
					if (e.message === "INVITE_FORBIDDEN") {
						this.error = "当前远端大厅需要邀请权限，暂无法自动入房";
						this.resync(r);
						return;
					}
					if (e.message === "JOIN_FORBIDDEN") {
						this.error = "远端房间拒绝了加入请求";
						this.resync(r);
						return;
					}
				}
				this.fail(e, r);
			}
		} finally {
			if (gen === this.epoch) this.busy = false;
		}
	}
	private async incoming(r: LiveRoom, item: Page["items"][number]) {
		const mx = this.user?.mxid;
		if (!mx) return;
		const version = r.version;
		const mentioned = item.mentions?.includes(mx) ?? false;
		let related = false;
		if (item.replyTo) {
			const target = r.items.find((m) => m.id === item.replyTo);
			if (target) related = !target.withdrawn && target.sender === mx;
			else if (!mentioned) {
				try {
					const page = await this.api<Page>(
						`${messages(r)}?eventId=${encodeURIComponent(item.replyTo)}`,
					);
					related = page.items.some(
						(m) =>
							m.id === item.replyTo && m.type === "text" && m.sender === mx,
					);
				} catch {
					related = false;
				}
			}
		}
		if (!related && item.threadRoot) {
			const root =
				this.activeThread?.rootId === item.threadRoot
					? this.activeThread.root
					: r.items.find((m) => m.id === item.threadRoot);
			if (root) related = !root.withdrawn && root.sender === mx;
		}
		if (
			this.current(r, version) &&
			r.ready &&
			(item.threadRoot || r.unseen.includes(item.id)) &&
			!r.items.some((m) => m.id === item.id && m.withdrawn)
		)
			this.notify(r.id, item.id, related, mentioned);
	}
	markReactionsDirty(r: LiveRoom, ids: string[]): void {
		let changed = false;
		for (const id of ids) {
			if (id) {
				r.reactDirty.add(id);
				changed = true;
			}
		}
		if (changed) r.reactTick++;
	}
	async reactions(ids: string[], key = "", force = false): Promise<void> {
		const r = this.rooms.find((x) => x.id === this.selected);
		if (
			!ids.length ||
			!r?.ready ||
			r.membership !== "join" ||
			r.reactBusy ||
			!this.user?.mxid
		)
			return;
		const unique = [...new Set(ids.filter(Boolean))];
		const targetIds = key
			? unique
			: force
				? unique
				: unique.filter((id) => !r.reactLoaded.has(id) || r.reactDirty.has(id));
		if (!targetIds.length) return;
		if (!key && !force && Date.now() < r.reactBackoffUntil) return;
		const v = r.version;
		const seq = ++r.reactSeq;
		const valid = () => this.current(r, v) && seq === r.reactSeq;
		const action = key
			? r.counts[targetIds[0]]?.some((e) => e.key === key && e.mine)
				? "remove"
				: "add"
			: "list";
		if (key) r.reactBusy = true;
		try {
			for (let i = 0; i < targetIds.length; i += 16) {
				const subset = targetIds.slice(i, i + 16);
				const data = await this.api<Reactions>(`${path(r)}/reactions`, true, {
					ids: subset.join(","),
					action,
					key,
				});
				if (!valid()) return;
				r.reactAllowed = data.canReact;
				for (const id of subset) {
					delete r.counts[id];
					r.reactLoaded.add(id);
					r.reactDirty.delete(id);
				}
				for (const item of data.items)
					if (r.items.some((m) => m.id === item.id && !m.withdrawn))
						r.counts[item.id] = item.counts;
			}
			r.reactFailures = 0;
			r.reactBackoffUntil = 0;
			r.reactError = "";
		} catch (e) {
			if (!valid()) return;
			for (const id of targetIds) {
				delete r.counts[id];
				r.reactLoaded.delete(id);
			}
			r.reactFailures = Math.min(r.reactFailures + 1, 5);
			r.reactBackoffUntil =
				Date.now() + Math.min(30000, 2000 * 2 ** (r.reactFailures - 1));
			if (
				e instanceof Failure &&
				(e.status === 401 ||
					["HISTORY_FORBIDDEN", "PAUSED", "DEVICE_CHANGED"].includes(e.message))
			)
				this.fail(e, r);
			else r.reactError = "回应暂不可用，正在重新核对";
		} finally {
			if (valid()) r.reactBusy = false;
		}
	}
	async refreshPins(id?: string): Promise<void> {
		const r = this.rooms.find((x) => x.id === this.selected);
		if (!r?.ready || r.membership !== "join" || r.pinBusy || !this.user?.mxid)
			return;
		const v = r.version;
		const seq = ++r.pinSeq;
		const valid = () => this.current(r, v) && seq === r.pinSeq;
		if (id) r.pinBusy = true;
		try {
			const list = await this.api<PinList>(
				`${path(r)}/pins`,
				!!id,
				id
					? {
							eventId: id,
							version: r.pinList?.version,
							action: r.pinList?.items.some((m) => m.id === id)
								? "remove"
								: "add",
						}
					: undefined,
			);
			if (!valid()) return;
			for (const m of list.items)
				if (r.items.some((x) => x.id === m.id && x.withdrawn)) {
					m.type = "redacted";
					m.text = null;
				}
			r.pinList = list;
			r.pinError = "";
		} catch (e) {
			if (!valid()) return;
			r.pinList = undefined;
			if (
				e instanceof Failure &&
				(e.status === 401 ||
					e.message === "HISTORY_FORBIDDEN" ||
					e.message === "PAUSED" ||
					e.message === "DEVICE_CHANGED")
			)
				this.fail(e, r);
			else
				r.pinError =
					e instanceof Failure && e.status === 409
						? "置顶已变化，正在重新核对"
						: "暂时无法读取置顶，正在重试";
		} finally {
			if (valid()) {
				r.pinBusy = false;
				if (id && !r.pinList) void this.refreshPins();
			}
		}
	}
	async locate(r: LiveRoom, id: string): Promise<Message | undefined> {
		const existing = r.items.find((m) => m.id === id);
		if (existing) return existing;
		if (!r.ready || !r.canRead) return undefined;
		const v = r.version;
		try {
			const page = await this.api<Page>(
				`${messages(r)}?eventId=${encodeURIComponent(id)}`,
			);
			const found = page.items[0];
			if (this.current(r, v) && r.ready && found?.id === id) {
				if (found.threadRoot) {
					return this.toModelMessage(found);
				}
				applyPage(r, { ...page, after: r.after ?? null }, "newer");
				return r.items.find((m) => m.id === id);
			}
		} catch (e) {
			if (this.current(r, v) && !(e instanceof Failure && e.status === 404))
				this.fail(e, r);
		}
		return undefined;
	}
	private toModelMessage(item: Page["items"][number]): Message {
		if (item.type === "redacted") {
			return {
				id: item.id,
				sender: item.sender,
				time: item.time,
				text: "",
				withdrawn: true,
			};
		}
		if (item.type === "hidden") {
			return {
				id: item.id,
				sender: item.sender,
				time: item.time,
				text: "",
				localHidden: true,
			};
		}
		const text =
			item.type === "text"
				? (item.text ?? "")
				: item.media
					? item.media.expires !== null && item.media.expires <= Date.now()
						? "图片已过期"
						: item.media.alt
					: "[暂不支持的消息]";
		return {
			id: item.id,
			sender: item.sender,
			time: item.time,
			text,
			formatted: item.formatted,
			hasSpoiler: item.hasSpoiler,
			edited: Boolean(item.editedAt),
			editedAt: item.editedAt,
			editEventId: item.editEventId,
			media: item.media,
			sticker: item.type === "sticker",
			reply: item.replyTo ?? undefined,
			canRedact: item.canRedact,
			canEdit: item.canEdit,
			mentions: item.mentions,
			replyable: item.type === "text",
			threadRoot: item.threadRoot,
			thread: item.thread,
			previewUrls: item.previewUrls,
		};
	}
	async editMessage(
		channelId: Channel,
		eventId: string,
		txn: string,
		text: string,
		mentions: string[],
		expectedEditId: string,
	): Promise<{
		ok: boolean;
		error?: string;
		conflict?: boolean;
		latestText?: string;
		latestEditId?: string;
	}> {
		const r = this.rooms.find((x) => x.id === channelId);
		if (!r?.ready || !r.canSend || !this.user?.mxid)
			return { ok: false, error: "当前不可编辑消息" };
		const v = r.version;
		try {
			const res = await this.api<EditResponse>(`${path(r)}/edit`, true, {
				eventId,
				txn,
				text,
				mentions: mentions.length ? mentions : undefined,
				expectedEditId,
			});
			if (!this.current(r, v)) return { ok: false, error: "频道状态已变更" };
			const patch = {
				text: res.text,
				formatted: res.formatted,
				hasSpoiler: res.hasSpoiler,
				edited: true,
				editedAt: res.editedAt,
				editEventId: res.editEventId,
				mentions: res.mentions,
				previewUrls: res.previewUrls,
			};
			const mainTarget = r.items.find((m) => m.id === eventId);
			if (mainTarget) Object.assign(mainTarget, patch);
			if (this.activeThread?.channel === channelId) {
				if (this.activeThread.root?.id === eventId)
					Object.assign(this.activeThread.root, patch);
				const tTarget = this.activeThread.items.find((m) => m.id === eventId);
				if (tTarget) Object.assign(tTarget, patch);
			}
			if (r.id === this.selected) void this.refreshPins();
			return { ok: true };
		} catch (e) {
			if (!this.current(r, v)) return { ok: false, error: "频道状态已变更" };
			if (e instanceof Failure) {
				if (e.status === 409 && e.message === "EDIT_CONFLICT") {
					const latest = (e.data?.latest ?? {}) as {
						text?: string;
						formatted?: string;
						editedAt?: number;
						editEventId?: string;
						mentions?: string[];
					};
					const mainTarget = r.items.find((m) => m.id === eventId);
					if (mainTarget && typeof latest.text === "string") {
						Object.assign(mainTarget, {
							text: latest.text,
							formatted: latest.formatted,
							edited: Boolean(latest.editedAt),
							editedAt: latest.editedAt,
							editEventId: latest.editEventId,
							mentions: latest.mentions,
						});
					}
					return {
						ok: false,
						conflict: true,
						latestText: latest.text,
						latestEditId: latest.editEventId ?? "",
						error: "其他设备已编辑此消息，你的输入已保留，可确认后覆盖或放弃",
					};
				}
				if (e.message === "EDIT_WINDOW_EXPIRED")
					return { ok: false, error: "已超过本站编辑时间窗口" };
				if (e.status === 403) return { ok: false, error: "当前无权编辑此消息" };
				if (e.status === 404)
					return { ok: false, error: "原消息已撤回或不可访问" };
				if (e.status === 400) return { ok: false, error: "消息格式不符合要求" };
				if (e.status === 401 || e.message === "DEVICE_CHANGED") {
					this.fail(e, r);
					return { ok: false, error: "登录状态已失效" };
				}
			}
			return { ok: false, error: "保存失败，可点击重试（不会丢失输入）" };
		}
	}
	async search(
		params: {
			q: string;
			channels: string;
			sender: string;
			from?: number;
			to?: number;
			kind: string;
			cursor?: string;
		},
		signal: AbortSignal,
	): Promise<SearchResponse> {
		const qs = new URLSearchParams();
		if (params.q) qs.set("q", params.q);
		if (params.channels) qs.set("channels", params.channels);
		if (params.sender) qs.set("sender", params.sender);
		if (params.from !== undefined) qs.set("from", String(params.from));
		if (params.to !== undefined) qs.set("to", String(params.to));
		if (params.kind) qs.set("kind", params.kind);
		if (params.cursor) qs.set("cursor", params.cursor);
		return this.api<SearchResponse>(
			`search?${qs.toString()}`,
			false,
			undefined,
			false,
			signal,
		);
	}
	async loadThreads(append = false): Promise<void> {
		const r = this.rooms.find((x) => x.id === this.selected);
		if (!r?.ready || !r.canRead) return;
		const v = r.version;
		this.threadListLoading = true;
		this.threadListError = "";
		try {
			const qs =
				append && this.threadListCursor
					? `?cursor=${encodeURIComponent(this.threadListCursor)}`
					: "";
			const data = await this.api<ThreadListResponse>(
				`${path(r)}/threads${qs}`,
			);
			if (!this.current(r, v)) return;
			if (append) {
				const seen = new Set(this.threadList.map((x) => x.root.id));
				this.threadList = [
					...this.threadList,
					...data.items.filter((x) => !seen.has(x.root.id)),
				];
			} else {
				this.threadList = data.items;
			}
			this.threadListCursor = data.nextCursor;
		} catch (e) {
			if (!this.current(r, v)) return;
			this.threadListError =
				e instanceof Failure && e.status === 403
					? "当前无权查看线程"
					: "加载频道线程失败，请重试";
		} finally {
			if (this.current(r, v)) this.threadListLoading = false;
		}
	}
	syncThreadDraft(): void {
		const t = this.activeThread;
		const mx = this.user?.mxid;
		if (!t || !mx || this.user?.membership !== "active" || this.needsLogin)
			return;
		try {
			if (!this.threadSlot) {
				this.threadSlot = new DraftSlot(mx, t.channel, t.rootId);
			}
			this.threadSlot.save(
				{ text: this.threadDraft, reply: this.threadReplyTo, mentions: [] },
				true,
			);
		} catch {}
	}
	closeThread(hard = false): void {
		if (!hard) this.syncThreadDraft();
		this.threadSeq++;
		this.activeThread = null;
		this.threadSlot = undefined;
		this.threadDraft = "";
		this.threadReplyTo = undefined;
		this.threadSending = false;
	}
	async openThread(channelId: Channel, rootId: string): Promise<void> {
		const r = this.rooms.find((x) => x.id === channelId);
		if (!r?.ready || !r.canRead) return;
		this.syncThreadDraft();
		const seq = ++this.threadSeq;
		const v = r.version;
		const existingRoot = r.items.find((m) => m.id === rootId) ?? null;
		this.activeThread = {
			channel: channelId,
			rootId,
			root: existingRoot,
			rootUnavailable: false,
			items: [],
			before: null,
			hasMore: false,
			loading: true,
			error: "",
		};
		this.threadSlot = undefined;
		this.threadDraft = "";
		this.threadReplyTo = undefined;
		if (this.user?.mxid && this.user.membership === "active") {
			try {
				this.threadSlot = new DraftSlot(this.user.mxid, channelId, rootId);
				const saved = this.threadSlot.load();
				if (saved) {
					this.threadDraft = saved.text;
					this.threadReplyTo = saved.reply;
				}
			} catch {}
		}
		try {
			const page = await this.api<ThreadPage>(
				`${path(r)}/threads/${encodeURIComponent(rootId)}?limit=30`,
			);
			if (!this.current(r, v) || seq !== this.threadSeq || !this.activeThread)
				return;
			this.activeThread.root = page.root
				? this.toModelMessage(page.root)
				: existingRoot;
			this.activeThread.rootUnavailable = Boolean(page.rootUnavailable);
			this.activeThread.items = page.items.map((m) => this.toModelMessage(m));
			this.activeThread.before = page.before;
			this.activeThread.hasMore = page.hasMore;
			this.activeThread.error = "";
		} catch (e) {
			if (!this.current(r, v) || seq !== this.threadSeq || !this.activeThread)
				return;
			this.activeThread.error =
				e instanceof Failure && e.status === 404
					? "线程或根消息不可访问"
					: "加载线程失败，请重试";
		} finally {
			if (this.current(r, v) && seq === this.threadSeq && this.activeThread)
				this.activeThread.loading = false;
		}
	}
	async loadOlderThreadReplies(): Promise<void> {
		const t = this.activeThread;
		if (!t?.before || t.loading) return;
		const r = this.rooms.find((x) => x.id === t.channel);
		if (!r?.ready || !r.canRead) return;
		const seq = this.threadSeq;
		const v = r.version;
		t.loading = true;
		t.error = "";
		try {
			const page = await this.api<ThreadPage>(
				`${path(r)}/threads/${encodeURIComponent(t.rootId)}?limit=30&before=${encodeURIComponent(t.before)}`,
			);
			if (!this.current(r, v) || seq !== this.threadSeq || !this.activeThread)
				return;
			const older = page.items.map((m) => this.toModelMessage(m));
			const seen = new Set(this.activeThread.items.map((m) => m.id));
			this.activeThread.items = [
				...older.filter((m) => !seen.has(m.id)),
				...this.activeThread.items,
			].sort((a, b) => a.time - b.time);
			this.activeThread.before = page.before;
			this.activeThread.hasMore = page.hasMore;
		} catch {
			if (this.current(r, v) && seq === this.threadSeq && this.activeThread)
				this.activeThread.error = "加载更早回复失败";
		} finally {
			if (this.current(r, v) && seq === this.threadSeq && this.activeThread)
				this.activeThread.loading = false;
		}
	}
	async sendThreadReply(): Promise<void> {
		const t = this.activeThread;
		const text = this.threadDraft;
		if (!t || this.threadSending || !validText(text)) return;
		const r = this.rooms.find((x) => x.id === t.channel);
		const sender = this.user?.mxid;
		if (!r?.ready || !r.canSend || !sender) return;
		const v = r.version;
		const seq = this.threadSeq;
		const replyTo = this.threadReplyTo;
		const txn = crypto.randomUUID();
		this.threadSending = true;
		t.error = "";
		try {
			let lookup = false;
			for (let i = 0; i < 10; i++) {
				const tx = await this.api<Transaction>(
					messages(r) + (lookup ? `/${txn}` : ""),
					!lookup,
					lookup
						? undefined
						: {
								txn,
								text,
								threadRoot: t.rootId,
								replyTo,
							},
				);
				if (!this.current(r, v) || seq !== this.threadSeq) return;
				if (tx.status === "sent" && tx.eventId) {
					this.threadDraft = "";
					this.threadReplyTo = undefined;
					this.syncThreadDraft();
					if (!t.items.some((m) => m.id === tx.eventId)) {
						t.items = [
							...t.items,
							{
								id: tx.eventId,
								sender,
								txn,
								time: Date.now(),
								text,
								reply: replyTo,
								threadRoot: t.rootId,
								canRedact: true,
								canEdit: true,
								replyable: true,
							},
						].sort((a, b) => a.time - b.time);
					}
					const rootInMain = r.items.find((m) => m.id === t.rootId);
					if (rootInMain) {
						rootInMain.thread = {
							count: Math.max(
								t.items.length,
								(rootInMain.thread?.count ?? 0) + 1,
							),
							latestId: tx.eventId,
							latestSender: sender,
							latestName: this.user?.name,
							latestTime: Date.now(),
							latestText: redactSpoilers(text).slice(0, 120),
						};
					}
					return;
				}
				if (tx.status === "failed" || tx.status === "cancelled") {
					t.error = "线程回复发送失败，草稿已保留";
					return;
				}
				lookup = true;
				await this.pause(Math.min(4000, 300 * 2 ** i));
			}
			t.error = "线程回复状态未确认，请稍后刷新";
		} catch (e) {
			if (this.current(r, v) && seq === this.threadSeq && this.activeThread) {
				if (e instanceof Failure && e.status === 429) {
					this.activeThread.error = "发送过于频繁，请稍后重试（草稿已保留）";
				} else {
					this.activeThread.error = "发送失败，草稿已保留";
					this.fail(e, r);
				}
			}
		} finally {
			if (seq === this.threadSeq) this.threadSending = false;
		}
	}
	async withdraw(id: string, txn?: string): Promise<void> {
		const r = this.rooms.find((x) => x.id === this.selected);
		const inMain = r?.items.some(
			(m) =>
				m.id === id &&
				(txn ? m.txn === txn : m.canRedact) &&
				m.sender === this.user?.mxid,
		);
		const thread = this.activeThread;
		const inThread = Boolean(
			r &&
				thread &&
				thread.channel === r.id &&
				thread.items.some(
					(m) =>
						m.id === id &&
						(txn ? m.txn === txn : m.canRedact) &&
						m.sender === this.user?.mxid,
				),
		);
		if (!r?.ready || (!inMain && !inThread)) return;
		const v = r.version;
		try {
			const result = await this.api<Redaction>(
				txn ? `${messages(r)}/${txn}/redact` : `${path(r)}/withdraw`,
				true,
				txn ? undefined : { eventId: id },
			);
			if (this.current(r, v) && result.eventId === id) {
				redact(r, id);
				if (this.activeThread?.channel === r.id) {
					if (this.activeThread.root?.id === id) {
						this.activeThread.root = {
							...this.activeThread.root,
							text: "",
							formatted: undefined,
							withdrawn: true,
						};
					}
					const ti = this.activeThread.items.findIndex((m) => m.id === id);
					if (ti !== -1) {
						this.activeThread.items[ti] = {
							...this.activeThread.items[ti],
							text: "",
							formatted: undefined,
							withdrawn: true,
						};
					}
				}
				delete r.counts[id];
				r.pinList = undefined;
				void this.refreshPins();
				if (this.replies[r.id] === id) delete this.replies[r.id];
				if (this.threadReplyTo === id) this.threadReplyTo = undefined;
				this.clear();
			}
		} catch (e) {
			if (this.current(r, v)) this.fail(e, r);
		}
	}
	async joinTea(): Promise<{ ok: boolean; error?: string }> {
		const user = this.user;
		if (!user || this.busy) return { ok: false, error: "当前不可加入" };
		if (user.membership === "active") return { ok: true };
		if (!credential) {
			this.needsLogin = true;
			this.status = "首次加入需验证 Waline";
			return { ok: false, error: "请先验证 Waline 登录" };
		}
		const gen = this.epoch;
		const cycle = this.cycle;
		this.busy = true;
		this.error = "";
		try {
			const admission = await this.api<Admission>(
				"tea/join",
				true,
				{ rulesVersion: user.rulesVersion },
				true,
			);
			if (gen !== this.epoch || cycle !== this.cycle)
				return { ok: false, error: "状态已变化" };
			this.disconnect(true);
			this.user = admission;
			this.verify = window.setTimeout(
				() => void this.start(),
				Math.max(1000, admission.verifyAt - Date.now()),
			);
			this.configure(admission.channels);
			void this.loadDirectory();
			void this.loadMediaConfig();
			return { ok: true };
		} catch (e) {
			if (gen === this.epoch) {
				if (e instanceof Failure && e.message === "JOIN_PAUSED") {
					this.error = "茶室已暂停新成员加入，请稍后再试";
					return { ok: false, error: this.error };
				}
				this.fail(e);
			}
			return {
				ok: false,
				error: e instanceof Failure ? e.message : "加入茶室失败",
			};
		} finally {
			if (gen === this.epoch) this.busy = false;
		}
	}
	async reportMessage(
		channel: Channel,
		eventId: string,
		category: ReportCategory,
		note: string,
	): Promise<{ ok: boolean; deduplicated?: boolean; error?: string }> {
		if (!this.user?.mxid || this.user.membership !== "active")
			return { ok: false, error: "请先加入茶室后再举报" };
		try {
			const res = await this.api<ReportSubmitResult>(
				`channels/${channel}/reports`,
				true,
				{ eventId, category, note },
			);
			return { ok: true, deduplicated: res.deduplicated };
		} catch (e) {
			if (e instanceof Failure) {
				if (e.status === 429)
					return { ok: false, error: "举报提交过于频繁，请稍后再试" };
				if (e.status === 404)
					return { ok: false, error: "该消息已撤回、隐藏或不可访问" };
				if (e.status === 403)
					return { ok: false, error: "当前无权举报该频道消息" };
				if (e.status === 400)
					return { ok: false, error: "举报分类或补充说明格式无效" };
			}
			return { ok: false, error: "举报提交失败，请稍后重试" };
		}
	}
	async reverifyOwner(
		email: string,
		password: string,
	): Promise<{ ok: boolean; error?: string }> {
		if (!this.isOwner) return { ok: false, error: "当前账号无站长权限" };
		try {
			const response = await fetch(walineTokenUrl(), {
				method: "POST",
				credentials: "omit",
				cache: "no-store",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email, password }),
				signal: AbortSignal.any([
					this.controller.signal,
					AbortSignal.timeout(15000),
				]),
			});
			const token = (await response.json()).data?.token;
			if (!response.ok || !token) {
				return {
					ok: false,
					error: "Waline 凭据核验失败，请检查账号密码（不影响正常聊天）",
				};
			}
			return this.submitOwnerReverifyToken(token);
		} catch {
			return { ok: false, error: "凭据核验请求失败，不影响正常聊天" };
		}
	}
	async submitOwnerReverifyToken(
		token: string,
	): Promise<{ ok: boolean; error?: string }> {
		if (!this.isOwner) return { ok: false, error: "当前账号无站长权限" };
		const clean = token.trim();
		if (!clean)
			return { ok: false, error: "缺少有效 Waline 凭据（不影响正常聊天）" };
		try {
			const res = await fetch(
				teaApiUrl("admin/reverify"),
				teaFetchInit({
					method: "POST",
					headers: {
						...(this.user ? { "X-Tea-Device": this.user.deviceTag } : {}),
						Authorization: `Bearer ${clean}`,
					},
					signal: AbortSignal.any([
						this.controller.signal,
						AbortSignal.timeout(15000),
					]),
				}),
			);
			const data = (await res.json()) as {
				error?: string;
				reverifiedUntil?: number;
				capabilities?: Capabilities;
			};
			if (!res.ok) {
				return {
					ok: false,
					error:
						data.error === "REVERIFY_SUBJECT_MISMATCH"
							? "核验账号与当前站长账号不一致（不影响正常聊天）"
							: `凭据核验被拒绝（${data.error ?? res.status}），不影响正常聊天`,
				};
			}
			if (this.user && data.capabilities) {
				this.user = { ...this.user, capabilities: data.capabilities };
			}
			return { ok: true };
		} catch {
			return { ok: false, error: "凭据核验请求失败，不影响正常聊天" };
		}
	}
	async loadAdminStatus(): Promise<AdminStatusView | null> {
		if (!this.isOwner) return null;
		try {
			const st = await this.api<AdminStatusView>("admin/status");
			this.adminStatus = st;
			this.reportMailStatus = st.mail;
			return st;
		} catch {
			return null;
		}
	}
	async loadAdminMemberStatus(
		mxid: string,
		channel?: string,
	): Promise<MemberSanctionSummary | null> {
		if (!this.isOwner) return null;
		try {
			const qs = new URLSearchParams({ mxid });
			if (channel) qs.set("channel", channel);
			return await this.api<MemberSanctionSummary>(
				`admin/member-status?${qs.toString()}`,
			);
		} catch {
			return null;
		}
	}
	async loadAdminReports(
		status: ReportStatus | "all" = "pending",
	): Promise<{ ok: boolean; error?: string }> {
		if (!this.isOwner) return { ok: false, error: "无站长权限" };
		try {
			const data = await this.api<{
				items: ReportRecord[];
				mail: MailStatusView;
			}>(`admin/reports?status=${encodeURIComponent(status)}&limit=50`);
			this.reportList = data.items;
			this.reportMailStatus = data.mail;
			if (status === "pending") {
				this.ownerReports = {
					pendingCount: data.items.length,
					mailConfigured: data.mail.configured,
					...(data.items[0]
						? {
								latest: {
									id: data.items[0].id,
									channel: data.items[0].channel,
									eventId: data.items[0].eventId,
									category: data.items[0].category,
									createdAt: data.items[0].createdAt,
								},
							}
						: {}),
				};
			}
			return { ok: true };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Failure ? e.message : "加载举报列表失败",
			};
		}
	}
	private async runAdminPost<T>(
		endpoint: string,
		payload: Record<string, unknown>,
	): Promise<AdminPostResult<T>> {
		if (!this.isOwner) return { ok: false, error: "无站长权限" };
		try {
			const data = await this.api<T>(endpoint, true, payload);
			return { ok: true, data };
		} catch (e) {
			if (e instanceof Failure) {
				if (e.status === 403 && e.message === "OWNER_REVERIFY_REQUIRED") {
					return {
						ok: false,
						needsReverify: true,
						error: "敏感管理操作前需要复核站长身份",
					};
				}
				if (e.status === 403 && e.message === "OWNER_REQUIRED") {
					if (this.user) {
						this.user = {
							...this.user,
							capabilities: {
								owner: false,
								moderate: false,
								reports: false,
								reverifiedUntil: null,
							},
						};
					}
					this.ownerReports = null;
					this.reportList = [];
					this.adminStatus = null;
					return { ok: false, error: "站长权限已失效" };
				}
				if (e.status === 403 && e.message === "WEB_HIGH_RISK_DISABLED") {
					return {
						ok: false,
						error:
							"该高危全站操作在网页端默认关闭，请登录新机使用离线 CLI（node dist/admin-cli.js）执行",
					};
				}
				if (e.message === "MATRIX_REDACT_FORBIDDEN") {
					return {
						ok: false,
						error:
							"本频道 Matrix 权限不足以全网撤回此消息，请改用「本站隐藏消息」",
					};
				}
				return { ok: false, error: e.message };
			}
			return { ok: false, error: "管理请求失败，请稍后重试" };
		}
	}
	handleAdminReport(
		reportId: number,
		status: "resolved" | "dismissed",
		note = "",
	): Promise<AdminPostResult<{ ok: true; report: ReportRecord }>> {
		return this.runAdminPost<{ ok: true; report: ReportRecord }>(
			"admin/reports/handle",
			{ reportId, status, note },
		);
	}
	applyAdminSanction(
		req: SanctionRequest,
	): Promise<AdminPostResult<{ ok: true; summary: MemberSanctionSummary }>> {
		return this.runAdminPost<{ ok: true; summary: MemberSanctionSummary }>(
			"admin/sanctions",
			{ ...req },
		);
	}
	forceLogoutMember(
		targetMxid: string,
		reason: string,
	): Promise<AdminPostResult<{ ok: true; revokedDevices: number }>> {
		return this.runAdminPost<{ ok: true; revokedDevices: number }>(
			"admin/sessions/revoke",
			{ targetMxid, reason },
		);
	}
	adminRedactMessage(
		channel: Channel,
		eventId: string,
		reason: string,
	): Promise<
		AdminPostResult<{
			eventId: string;
			redactionId: string;
			scope: string;
		}>
	> {
		return this.runAdminPost<{
			eventId: string;
			redactionId: string;
			scope: string;
		}>("admin/messages/redact", { channel, eventId, reason });
	}
	adminHideMessage(
		channel: Channel,
		eventId: string,
		reason: string,
	): Promise<
		AdminPostResult<{
			channel: string;
			eventId: string;
			hidden: true;
		}>
	> {
		return this.runAdminPost<{
			channel: string;
			eventId: string;
			hidden: true;
		}>("admin/messages/hide", { channel, eventId, reason });
	}
	adminRestoreMessage(
		channel: Channel,
		eventId: string,
		reason: string,
	): Promise<
		AdminPostResult<{
			channel: string;
			eventId: string;
			hidden: false;
		}>
	> {
		return this.runAdminPost<{
			channel: string;
			eventId: string;
			hidden: false;
		}>("admin/messages/restore", { channel, eventId, reason });
	}
	adminBlockRemote(
		targetMxid: string,
		reason: string,
	): Promise<AdminPostResult<{ mxid: string; blocked: true }>> {
		return this.runAdminPost<{ mxid: string; blocked: true }>(
			"admin/remote/block",
			{ targetMxid, reason },
		);
	}
	adminUnblockRemote(
		targetMxid: string,
		reason: string,
	): Promise<AdminPostResult<{ mxid: string; blocked: false }>> {
		return this.runAdminPost<{ mxid: string; blocked: false }>(
			"admin/remote/unblock",
			{ targetMxid, reason },
		);
	}
	async adminSetSwitch(
		key: string,
		enabled: boolean,
		reason: string,
	): Promise<AdminPostResult<EmergencySwitchesView>> {
		const res = await this.runAdminPost<EmergencySwitchesView>(
			"admin/switches",
			{ key, enabled, reason },
		);
		if (res.ok && res.data && this.adminStatus) {
			this.adminStatus = { ...this.adminStatus, switches: res.data };
		}
		return res;
	}
	async send(confirm = false): Promise<void> {
		const id = this.selected;
		const r = this.rooms.find((x) => x.id === id);
		const user = this.user;
		const text = this.drafts[id];
		const gen = this.epoch;
		if (this.busy || !user || !r || !validText(text)) return;
		this.error = "";
		const task = {
			text,
			txn: crypto.randomUUID(),
			state: "确认中",
			replyTo: this.replies[id],
			mentions: [...this.mentions[id]],
		};
		if (user.membership !== "active") {
			if (!confirm) return;
			if (!credential) {
				this.needsLogin = true;
				this.status = "首次加入需验证 Waline，草稿已保留";
				return;
			}
			this.busy = true;
			const cycle = this.cycle;
			try {
				const admission = await this.api<Admission>(
					"tea/join",
					true,
					{ rulesVersion: user.rulesVersion },
					true,
				);
				if (gen !== this.epoch || cycle !== this.cycle) return;
				this.disconnect(true);
				this.user = admission;
				this.verify = window.setTimeout(
					() => void this.start(),
					Math.max(1000, admission.verifyAt - Date.now()),
				);
				this.configure(admission.channels);
				void this.loadDirectory();
				const c = admission.channels.find((x) => x.id === id);
				if (
					!c?.canSend ||
					c.joinError ||
					c.status !== "ready" ||
					this.selected !== id ||
					this.drafts[id] !== text
				) {
					this.error = "未发送，请核对频道状态";
					return;
				}
			} catch (e) {
				if (gen === this.epoch) {
					this.fail(e);
					if (!(e instanceof Failure))
						this.error = "确认结果未知，正在重新核验，请勿重复提交";
				}
				return;
			} finally {
				if (gen === this.epoch) this.busy = false;
			}
		} else if (!r.canSend || !r.ready) return;
		this.drafts[id] = "";
		delete this.replies[id];
		this.mentions[id] = [];
		this.syncDraft(id);
		this.tasks[id].push(task);
		const pending = this.tasks[id].at(-1);
		if (pending) void this.deliver(r, pending);
	}
	retryTask(id: Channel, t: Task): void {
		const r = this.rooms.find((x) => x.id === id);
		if (!r?.ready || !r.canSend) return;
		if (t.state === "结果未知") {
			void this.deliver(r, t, true);
			return;
		}
		if (this.drafts[id] || this.replies[id] || this.mentions[id].length) {
			this.error = "请先处理当前草稿";
			return;
		}
		this.drafts[id] = t.text;
		if (t.replyTo && !r.items.some((m) => m.id === t.replyTo && m.withdrawn))
			this.replies[id] = t.replyTo;
		this.mentions[id] = [...t.mentions];
		this.tasks[id] = this.tasks[id].filter((x) => x !== t);
	}
	private async deliver(r: LiveRoom, t: Task, queryFirst = false) {
		let lookup = queryFirst;
		const sender = this.user?.mxid;
		if (!sender) return;
		const valid = () => this.tasks[r.id].includes(t) && !this.destroyed;
		t.state = "确认中";
		for (let i = 0; i < 10 && valid(); i++) {
			if ((!lookup && !r.canSend) || (!lookup && i > 0 && !r.ready)) {
				t.state = "结果未知";
				return;
			}
			try {
				const tx = await this.api<Transaction>(
					messages(r) + (lookup ? `/${t.txn}` : ""),
					!lookup,
					lookup
						? undefined
						: {
								txn: t.txn,
								text: t.text,
								replyTo: t.replyTo,
								mentions: t.mentions.length ? t.mentions : undefined,
							},
				);
				if (!valid()) return;
				if (tx.txn !== t.txn) {
					t.state = "事务冲突";
					return;
				}
				if (tx.status === "sent" && tx.eventId) {
					const m = r.items.find((x) => x.id === tx.eventId);
					if (m && !m.withdrawn) m.txn = t.txn;
					else if (!m)
						r.items.push({
							id: tx.eventId,
							sender,
							txn: t.txn,
							time: Date.now(),
							text: t.text,
							reply: t.replyTo,
							mentions: t.mentions,
							canRedact: true,
							canEdit: true,
							replyable: true,
						});
					this.tasks[r.id] = this.tasks[r.id].filter((x) => x !== t);
					return;
				}
				if (tx.status === "failed" || tx.status === "cancelled") {
					t.state = tx.status === "failed" ? "发送失败" : "已取消";
					return;
				}
				lookup = true;
				t.state = "排队中";
			} catch (e) {
				if (!valid()) return;
				if (e instanceof Failure) {
					if (e.status === 429) {
						t.state = "限流等待";
						await this.pause(jitter(e.retry));
						continue;
					}
					if (lookup && e.message === "TXN_NOT_FOUND") {
						lookup = false;
						continue;
					}
					if (e.status !== 503) {
						t.state = e.status === 409 ? "事务冲突" : "发送失败";
						this.fail(e, r);
						return;
					}
				}
				lookup = true;
			}
			await this.pause(Math.min(8000, 1000 * 2 ** i));
		}
		if (valid()) t.state = "结果未知";
	}
}
