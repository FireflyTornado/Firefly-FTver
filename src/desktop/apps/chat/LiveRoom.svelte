<script lang="ts">
import { onMount, tick, untrack } from "svelte";
import { teaRoomConfig } from "@/config/teaRoomConfig";
import { preferences } from "../../core/preferences";
import Brand from "./Brand.svelte";
import type {
	Member,
	MemberSanctionSummary,
	Mode,
	ReportCategory,
	SearchHit,
} from "./contracts";
import { isLocalTeaLab, walineProfileUrl } from "./endpoints";
import FileCard from "./FileCard.svelte";
import {
	badgeTone,
	groupRoster,
	relativeTime,
	safeExternalUrl,
	statusIndex,
} from "./format-utils";
import Garden from "./Garden.svelte";
import LinkPreviewCard from "./LinkPreviewCard.svelte";
import { Live } from "./live.svelte";
import MediaTile from "./MediaTile.svelte";
import MediaTray from "./MediaTray.svelte";
import MemberCard from "./MemberCard.svelte";
import MemberFace from "./MemberFace.svelte";
import MessageMenu from "./MessageMenu.svelte";
import {
	applyFormatToTextarea,
	type FormatAction,
	safePlainText,
} from "./markdown";
import { type Channel, type Message, validText } from "./model";
import RichText from "./RichText.svelte";
import SearchModal, { type SearchFilterState } from "./SearchModal.svelte";
import SitesPanel from "./SitesPanel.svelte";
import Sky from "./Sky.svelte";
import Icon from "./Symbol.svelte";
import { useTea } from "./session";
import ThreadPanel from "./ThreadPanel.svelte";
import VoiceBubble from "./VoiceBubble.svelte";
import VoiceRecorder from "./VoiceRecorder.svelte";
import { stopAllVoices } from "./voice-player";
import "./tea.css";

const shell = useTea();
const { options, badge, notice } = shell;
const { dark } = preferences();
const localLab = import.meta.env.DEV && isLocalTeaLab();
const betaBadge = localLab ? "" : teaRoomConfig.betaBadge;
const SELF_PENDING_ID = "__self_pending__";
const night = $derived($dark);
let appEl = $state<HTMLDivElement>();
let filter = $state("");
let search = $state("");
let sheet = $state("");
let drawer = $state(false);
let panel = $state<boolean>();
let panelView = $state<"members" | "sites" | "threads" | "thread">("members");
let panelFromTop = $state(false);
let threadOrigin = $state<"timeline" | "threads">("timeline");
let panelEl = $state<HTMLElement>();
let memberScrollTop = 0;
let groupOpen = $state<Record<number, boolean>>({
	0: true,
	1: true,
	2: false,
	3: false,
});
let profileMxid = $state("");
let lastFocus: HTMLElement | null = null;
let tray = $state<MediaTray>();
let voiceRec = $state<VoiceRecorder>();
let voiceActive = $state(false);
let mediaPickerOpen = $state(false);
let mediaBusy = $state(false);
let mediaPending = $state(0);
let emojiBtn = $state<HTMLButtonElement>();
let formatOpen = $state(false);
let moreFormatOpen = $state(false);
let moreFormatBtn = $state<HTMLButtonElement>();
let composerComposing = $state(false);
let toast = $state("");
let toastTimer = 0;

let msgMenu = $state<{
	message: Message;
	x: number;
	y: number;
	inThread: boolean;
} | null>(null);
let detailsMsg = $state<Message | null>(null);

let memberSanctionStatus = $state<MemberSanctionSummary | null>(null);
let memberSanctionLoading = $state(false);

let reportDraft = $state<{
	channel: Channel;
	eventId: string;
	targetMxid: string;
	category: ReportCategory;
	note: string;
	busy: boolean;
	error: string;
} | null>(null);

type ModActionType =
	| "mute"
	| "unmute"
	| "ban"
	| "unban"
	| "force_logout"
	| "matrix_redact"
	| "local_hide"
	| "local_restore"
	| "remote_block"
	| "remote_unblock"
	| "switch";

let modDialog = $state<{
	action: ModActionType;
	targetLabel: string;
	targetMxid?: string;
	channel?: Channel;
	channelName?: string;
	eventId?: string;
	switchKey?: string;
	switchEnabled?: boolean;
	scope: "site" | "channel";
	durationSec: string; // "" = permanent, otherwise integer seconds
	reason: string;
	busy: boolean;
	error: string;
} | null>(null);

let reverifyEmail = $state("");
let reverifyPassword = $state("");
let reverifyBusy = $state(false);
let reverifyError = $state("");
let pendingAfterReverify = $state<(() => Promise<void>) | null>(null);
let pendingReportsDeepLink = $state(false);
let reportsLoading = $state(false);
let reportsError = $state("");
let reportsFilter = $state<"pending" | "resolved" | "dismissed" | "all">(
	"pending",
);

const reportCategoryLabels: Record<ReportCategory, string> = {
	spam: "垃圾广告 / 刷屏",
	harassment: "骚扰 / 辱骂",
	illegal: "违法违规 / 危险内容",
	privacy: "隐私泄露",
	other: "其他",
};

let editing = $state<{
	channel: Channel;
	eventId: string;
	txn: string;
	text: string;
	expectedEditId: string;
	mentions: string[];
	saving: boolean;
	error: string;
	conflictText?: string;
	conflictEditId?: string;
} | null>(null);
let editInput = $state<HTMLTextAreaElement>();

let searchState = $state<SearchFilterState>({
	q: "",
	scope: "current",
	sender: "",
	fromDate: "",
	toDate: "",
	kind: "all",
	response: null,
	items: [],
});
let fromSearch = $state(false);
let threadHighlight = $state("");
let pendingJump = $state<{
	channel: Channel;
	messageId: string;
	threadRoot?: string;
	fromSearch: boolean;
} | null>(null);

let width = $state(0);
let stream = $state<HTMLDivElement>();
let bottom = $state(true);
let back = $state<{ id?: string; top: number; offset: number }>();
let highlighted = $state("");
let navigation = 0;
function forgetPosition() {
	back = undefined;
	highlighted = "";
	fromSearch = false;
	navigation++;
}
let readAt = 0;
let activityAt = 0;
let typingAt = 0;
let typed = 0;
let lastRead = "";
let typing: Channel | undefined;
let composer = $state<HTMLTextAreaElement>();
let picker = $state(false);
let query = $state("");
let choice = $state(0);
let range: { start: number; end: number } | undefined;

let lpTimer = 0;
let lpOrigin: { x: number; y: number } | null = null;

function showToast(msg: string) {
	clearTimeout(toastTimer);
	toast = msg;
	toastTimer = window.setTimeout(() => {
		toast = "";
	}, 2200);
}
function rememberFocus() {
	if (document.activeElement instanceof HTMLElement)
		lastFocus = document.activeElement;
}
function restoreFocus() {
	const target = lastFocus;
	lastFocus = null;
	if (target?.isConnected) void tick().then(() => target.focus());
}
function closePicker() {
	picker = false;
	range = undefined;
	query = "";
	choice = 0;
}
function closeMenu() {
	msgMenu = null;
	restoreFocus();
}
function cancelEdit() {
	editing = null;
	restoreFocus();
}
function clear(hard = false) {
	voiceRec?.abortAndRelease();
	stopAllVoices();
	closePicker();
	forgetPosition();
	mediaPickerOpen = false;
	msgMenu = null;
	editing = null;
	sheet = lastRead = "";
	detailsMsg = null;
	reportDraft = null;
	modDialog = null;
	pendingAfterReverify = null;
	reverifyError = "";
	reverifyPassword = "";
	typed = 0;
	$notice = null;
	$badge = 0;
	typing = undefined;
	if (hard) {
		profileMxid = "";
		search = filter = "";
		panelView = "members";
		panelFromTop = false;
		threadHighlight = "";
		searchState = {
			q: "",
			scope: "current",
			sender: "",
			fromDate: "",
			toDate: "",
			kind: "all",
			response: null,
			items: [],
		};
	}
}
const live = new Live(clear, notify);
live.onOwnerReportNotice = (summary) => {
	$notice = {
		text: `茶室收到新的消息举报（待处理 ${summary.pendingCount} 条）`,
		jump: () => {
			shell.open();
			void openReportsSheet();
		},
	};
};
const room = $derived(live.rooms.find((c) => c.id === live.selected));
const channelNames = $derived(
	Object.fromEntries(live.rooms.map((c) => [c.id, c.name])),
);
const grouped = $derived(groupRoster(room?.roster ?? [], search));
const narrow = $derived(width > 0 && width < 1100);
const compactBar = $derived(width > 0 && width <= 650);
const members = $derived(panel ?? width >= 1100);
const avatarChannel = $derived(
	room?.canRead ? room.id : (live.rooms.find((r) => r.canRead)?.id ?? ""),
);
const selfAvatar = $derived(
	(live.user?.mxid
		? room?.roster.find((m) => m.mxid === live.user?.mxid)?.avatar
		: undefined) ??
		live.user?.avatar ??
		"",
);
let wasNarrow = false;
$effect(() => {
	if (narrow && !wasNarrow && panel === true) panel = undefined;
	wasNarrow = narrow;
});

const profileMember = $derived.by((): Member | undefined => {
	if (!profileMxid) return undefined;
	const inRoom = room?.roster.find((m) => m.mxid === profileMxid);
	if (inRoom) return inRoom;
	if (
		live.user &&
		(profileMxid === SELF_PENDING_ID ||
			(live.user.mxid && live.user.mxid === profileMxid))
	) {
		const localSite = live.directory?.sites.find((s) => s.local);
		return {
			mxid: live.user.mxid ?? "",
			name: live.user.name,
			avatar: selfAvatar,
			source: "tea",
			status: live.mode === "invisible" ? "offline" : live.mode,
			typing: false,
			...(live.user.bio
				? { bio: live.user.bio, bioUpdatedAt: live.user.bioUpdatedAt }
				: {}),
			...(live.user.homepage ? { homepage: live.user.homepage } : {}),
			...(localSite
				? {
						siteKey: localSite.key,
						siteName: localSite.name,
						siteUrl: localSite.url,
						siteAccent: localSite.accent,
					}
				: {}),
			...(live.user.joinedAt ? { joinedAt: live.user.joinedAt } : {}),
			...(live.user.lastActiveAt
				? { lastActiveAt: live.user.lastActiveAt }
				: {}),
			...(live.user.badges.length ? { badges: live.user.badges } : {}),
		};
	}
	return undefined;
});
const profileIsSelf = $derived(
	Boolean(
		live.user &&
			profileMember &&
			(profileMxid === SELF_PENDING_ID ||
				(live.user.mxid && profileMember.mxid === live.user.mxid)),
	),
);

$effect(() => {
	if (profileMxid && !profileMember) profileMxid = "";
});

$effect(() => {
	const target = profileMember;
	const ch = room?.id;
	if (!target || !live.isOwner || target.mxid === live.user?.mxid) {
		memberSanctionStatus = null;
		memberSanctionLoading = false;
		return;
	}
	const mx = target.mxid;
	memberSanctionLoading = true;
	void live.loadAdminMemberStatus(mx, ch).then((st) => {
		if (profileMxid === mx) {
			memberSanctionStatus = st;
			memberSanctionLoading = false;
		}
	});
});

$effect(() => {
	if (
		!live.isOwner &&
		(sheet === "待处理举报" || sheet === "管理确认" || sheet === "站长身份复核")
	) {
		sheet = "";
		modDialog = null;
		pendingAfterReverify = null;
	}
});

$effect(() => {
	if (pendingReportsDeepLink && live.isOwner && live.rooms.length) {
		pendingReportsDeepLink = false;
		void openReportsSheet();
	}
});

async function openReportsSheet(
	filter: "pending" | "resolved" | "dismissed" | "all" = "pending",
) {
	if (!live.isOwner) return;
	reportsFilter = filter;
	reportsLoading = true;
	reportsError = "";
	openSheet("待处理举报");
	const [res] = await Promise.all([
		live.loadAdminReports(filter),
		live.loadAdminStatus(),
	]);
	reportsLoading = false;
	if (!res.ok) reportsError = res.error ?? "加载举报失败";
}

function openReportDialog(m: Message) {
	if (!room) return;
	reportDraft = {
		channel: room.id,
		eventId: m.id,
		targetMxid: m.sender,
		category: "spam",
		note: "",
		busy: false,
		error: "",
	};
	openSheet("举报消息");
}

async function submitReportForm() {
	const d = reportDraft;
	if (!d || d.busy) return;
	d.busy = true;
	d.error = "";
	const res = await live.reportMessage(
		d.channel,
		d.eventId,
		d.category,
		d.note,
	);
	if (reportDraft !== d) return;
	d.busy = false;
	if (res.ok) {
		reportDraft = null;
		closeSheet();
		showToast(
			res.deduplicated
				? "已提交过该消息的举报，无需重复提交"
				: "举报已提交，站长将尽快核对",
		);
		return;
	}
	d.error = res.error ?? "举报提交失败";
}

function openModDialog(opts: {
	action: ModActionType;
	targetLabel: string;
	targetMxid?: string;
	channel?: Channel;
	channelName?: string;
	eventId?: string;
	switchKey?: string;
	switchEnabled?: boolean;
}) {
	if (!live.isOwner) return;
	profileMxid = "";
	modDialog = {
		action: opts.action,
		targetLabel: opts.targetLabel,
		targetMxid: opts.targetMxid,
		channel: opts.channel ?? room?.id,
		channelName: opts.channelName ?? room?.name,
		eventId: opts.eventId,
		switchKey: opts.switchKey,
		switchEnabled: opts.switchEnabled,
		scope: "site",
		durationSec: opts.action === "mute" ? "3600" : "",
		reason: "",
		busy: false,
		error: "",
	};
	openSheet("管理确认");
}

function modActionTitle(action: ModActionType): string {
	switch (action) {
		case "mute":
			return "禁言本站成员";
		case "unmute":
			return "解除成员禁言";
		case "ban":
			return "封禁本站成员";
		case "unban":
			return "解除成员封禁";
		case "force_logout":
			return "强制注销全部茶室会话";
		case "matrix_redact":
			return "Matrix 撤回消息";
		case "local_hide":
			return "本站隐藏消息";
		case "local_restore":
			return "恢复本站显示";
		case "remote_block":
			return "按完整 MXID 屏蔽远端用户";
		case "remote_unblock":
			return "解除远端用户屏蔽";
		case "switch":
			return "切换紧急开关";
	}
}

async function executeModDialog() {
	const d = modDialog;
	if (!d || d.busy) return;
	const reason = d.reason.trim();
	if (!reason) {
		d.error = "请填写操作原因";
		return;
	}
	d.busy = true;
	d.error = "";
	let res: { ok: boolean; needsReverify?: boolean; error?: string };
	try {
		if (
			d.action === "mute" ||
			d.action === "unmute" ||
			d.action === "ban" ||
			d.action === "unban"
		) {
			res = await live.applyAdminSanction({
				targetMxid: d.targetMxid ?? "",
				action: d.action,
				scope: d.scope,
				channel: d.scope === "channel" ? d.channel : undefined,
				durationSec:
					(d.action === "mute" || d.action === "ban") && d.durationSec
						? Number(d.durationSec)
						: null,
				reason,
			});
		} else if (d.action === "force_logout") {
			res = await live.forceLogoutMember(d.targetMxid ?? "", reason);
		} else if (d.action === "matrix_redact") {
			res = await live.adminRedactMessage(
				d.channel ?? live.selected,
				d.eventId ?? "",
				reason,
			);
		} else if (d.action === "local_hide") {
			res = await live.adminHideMessage(
				d.channel ?? live.selected,
				d.eventId ?? "",
				reason,
			);
		} else if (d.action === "local_restore") {
			res = await live.adminRestoreMessage(
				d.channel ?? live.selected,
				d.eventId ?? "",
				reason,
			);
		} else if (d.action === "remote_block") {
			res = await live.adminBlockRemote(d.targetMxid ?? "", reason);
		} else if (d.action === "remote_unblock") {
			res = await live.adminUnblockRemote(d.targetMxid ?? "", reason);
		} else if (d.action === "switch") {
			res = await live.adminSetSwitch(
				d.switchKey ?? "",
				Boolean(d.switchEnabled),
				reason,
			);
		} else {
			res = { ok: false, error: "未知操作" };
		}
	} finally {
		if (modDialog === d) d.busy = false;
	}
	if (res.needsReverify) {
		pendingAfterReverify = async () => {
			sheet = "管理确认";
			await executeModDialog();
		};
		reverifyError = "";
		reverifyPassword = "";
		sheet = "站长身份复核";
		return;
	}
	if (!res.ok) {
		if (modDialog === d) d.error = res.error ?? "操作失败";
		return;
	}
	const finishedAction = d.action;
	modDialog = null;
	if (finishedAction === "switch") {
		await openReportsSheet(reportsFilter);
	} else {
		closeSheet();
	}
	showToast(`${modActionTitle(finishedAction)}已生效`);
}

async function handleReportAction(
	reportId: number,
	status: "resolved" | "dismissed",
) {
	const run = async () => {
		const res = await live.handleAdminReport(reportId, status, "");
		if (res.needsReverify) {
			pendingAfterReverify = run;
			reverifyError = "";
			reverifyPassword = "";
			sheet = "站长身份复核";
			return;
		}
		if (!res.ok) {
			reportsError = res.error ?? "标记失败";
			return;
		}
		showToast(status === "resolved" ? "已标记为已处理" : "已忽略该举报");
		await openReportsSheet(reportsFilter);
	};
	await run();
}

async function submitOwnerReverify(e: Event) {
	e.preventDefault();
	if (reverifyBusy) return;
	reverifyBusy = true;
	reverifyError = "";
	const res = await live.reverifyOwner(reverifyEmail, reverifyPassword);
	reverifyBusy = false;
	reverifyPassword = "";
	if (!res.ok) {
		reverifyError = res.error ?? "身份复核失败（不影响正常聊天）";
		return;
	}
	const next = pendingAfterReverify;
	pendingAfterReverify = null;
	if (next) {
		await next();
	} else {
		closeSheet();
		showToast("站长身份复核成功");
	}
}

function openProfile(mxid: string) {
	if (!mxid) return;
	const isSelfTarget =
		Boolean(live.user) &&
		(mxid === SELF_PENDING_ID || mxid === live.user?.mxid);
	if (!isSelfTarget && (!room?.ready || !room.canRead)) return;
	rememberFocus();
	profileMxid = mxid;
}
function closeProfile() {
	profileMxid = "";
	restoreFocus();
}
function openSheet(name: string) {
	rememberFocus();
	sheet = name;
}
function closeSheet() {
	sheet = "";
	detailsMsg = null;
	restoreFocus();
}
function openSites(fromTop = false) {
	rememberFocus();
	if (panelView === "members" && panelEl) memberScrollTop = panelEl.scrollTop;
	if (panelView === "thread") live.closeThread();
	panelFromTop = fromTop && narrow && !members;
	panelView = "sites";
	if (!members) panel = true;
	if (!live.directory && !live.directoryLoading) void live.loadDirectory();
}
function openThreads(fromTop = false) {
	if (!room?.ready || !room.canRead) return;
	rememberFocus();
	if (panelView === "members" && panelEl) memberScrollTop = panelEl.scrollTop;
	if (panelView === "thread") live.closeThread();
	panelFromTop = fromTop && narrow && !members;
	panelView = "threads";
	if (!members) panel = true;
	void live.loadThreads(false);
}
async function openThreadView(
	ch: Channel,
	rootId: string,
	highlightId = "",
	origin: "timeline" | "threads" = "timeline",
) {
	rememberFocus();
	if (panelView === "members" && panelEl) memberScrollTop = panelEl.scrollTop;
	threadOrigin = origin;
	panelFromTop = narrow && !members;
	panelView = "thread";
	threadHighlight = highlightId;
	if (!members) panel = true;
	await live.openThread(ch, rootId);
	if (highlightId && live.activeThread?.rootId === rootId) {
		for (let i = 0; i < 4; i++) {
			const hit =
				live.activeThread.root?.id === highlightId ||
				live.activeThread.items.some((m) => m.id === highlightId);
			if (hit || !live.activeThread.hasMore) break;
			await live.loadOlderThreadReplies();
		}
		const found =
			live.activeThread.root?.id === highlightId ||
			live.activeThread.items.some((m) => m.id === highlightId);
		if (!found) {
			live.error = "消息已撤回或不可访问";
		}
	}
}
function leavePanelSubView() {
	if (panelView === "thread") {
		live.closeThread();
		threadHighlight = "";
		if (threadOrigin === "threads") {
			panelView = "threads";
			void live.loadThreads(false);
			return;
		}
	}
	if (panelFromTop && narrow) {
		panel = false;
		panelView = "members";
		panelFromTop = false;
		restoreFocus();
		return;
	}
	panelView = "members";
	panelFromTop = false;
	void tick().then(() => {
		if (panelEl) panelEl.scrollTop = memberScrollTop;
	});
}
function closePanel() {
	if (panelView === "thread") live.closeThread();
	panel = false;
	panelView = "members";
	panelFromTop = false;
	threadHighlight = "";
	restoreFocus();
}
function mentionFromCard(mxid: string) {
	if (!room?.canSend || mxid === live.user?.mxid) return;
	const list = live.mentions[live.selected];
	if (list.includes(mxid)) {
		void tick().then(() => composer?.focus());
		return;
	}
	if (list.length >= 8) {
		live.error = "每条最多提及 8 人";
		return;
	}
	list.push(mxid);
	void tick().then(() => composer?.focus());
}

$effect(() => {
	for (const r of live.rooms) {
		if (!r.ready || live.needsLogin || !live.user?.mxid) continue;
		const id = r.id;
		void live.drafts[id];
		void live.replies[id];
		void [...live.mentions[id]];
		untrack(() => live.syncDraft(id));
	}
});
$effect(() => {
	if (!live.activeThread || live.needsLogin || !live.user?.mxid) return;
	void live.threadDraft;
	void live.threadReplyTo;
	untrack(() => live.syncThreadDraft());
});

const pins = $derived(room?.ready ? (room.pinList?.items ?? []) : []);
const NOTICE_DISMISS_KEY = "firefly.tea.interconnect-notice.v1";
let dismissedNoticeVersion = $state("");
let noticeExpanded = $state(false);
function readDismissedNotice(): string {
	try {
		return localStorage.getItem(NOTICE_DISMISS_KEY) ?? "";
	} catch {
		return dismissedNoticeVersion;
	}
}
function dismissInterconnectNotice(version: string) {
	dismissedNoticeVersion = version;
	noticeExpanded = false;
	try {
		localStorage.setItem(NOTICE_DISMISS_KEY, version);
	} catch {}
}
const activeNotice = $derived.by(() => {
	const n = room?.interconnectNotice;
	if (!n) return null;
	if (dismissedNoticeVersion === n.version && !noticeExpanded) return null;
	return n;
});
const compactNotice = $derived.by(() => {
	const n = room?.interconnectNotice;
	if (!n) return null;
	if (dismissedNoticeVersion !== n.version || noticeExpanded) return null;
	return n;
});

let reactionTimer = 0;
function visibleEventIds(): string[] {
	if (!stream) return [];
	const box = stream.getBoundingClientRect();
	return Array.from(stream.querySelectorAll<HTMLElement>("[data-event]"))
		.filter((el) => {
			const b = el.getBoundingClientRect();
			return b.bottom > box.top && b.top < box.bottom;
		})
		.map((el) => el.dataset.event ?? "")
		.filter(Boolean);
}
function scheduleReactions(force = false, delay = 250) {
	clearTimeout(reactionTimer);
	reactionTimer = window.setTimeout(() => {
		if (
			!stream ||
			!room?.ready ||
			room.membership !== "join" ||
			document.hidden
		)
			return;
		const ids = visibleEventIds();
		if (ids.length) void live.reactions(ids, "", force);
	}, delay);
}
$effect(() => {
	if (!room?.ready || room.membership !== "join") return;
	void room.items.length;
	scheduleReactions(false, 250);
	// Low-frequency fallback reconcile (60s) as safety net when foreground; paused when hidden.
	const poll = setInterval(() => {
		if (!document.hidden) scheduleReactions(true, 0);
	}, 60000);
	return () => {
		clearInterval(poll);
		clearTimeout(reactionTimer);
	};
});
$effect(() => {
	if (!room?.ready || room.membership !== "join") return;
	void room.reactTick;
	untrack(() => {
		if (!document.hidden) scheduleReactions(false, 120);
	});
});
onMount(() => {
	dismissedNoticeVersion = readDismissedNotice();
	function expire() {
		for (const channel of live.rooms) {
			for (const item of channel.items) {
				if (item.media?.expires != null && item.media.expires <= Date.now()) {
					item.text = "图片已过期";
					item.media = undefined;
				}
				if (item.file?.expires != null && item.file.expires <= Date.now()) {
					item.text = "文件已过期";
					item.file = undefined;
				}
				if (item.voice?.expires != null && item.voice.expires <= Date.now()) {
					item.text = "语音已过期";
					item.voice = undefined;
				}
			}
		}
	}
	const timer = setInterval(expire, 1000);
	return () => {
		clearInterval(timer);
		clearTimeout(toastTimer);
		clearTimeout(lpTimer);
	};
});
function pinText(m: { text: string | null; type: string }) {
	if (m.type === "redacted") return "原消息已撤回";
	return m.text ? safePlainText(m.text, 120) : "暂不支持的媒体";
}
$effect(() => {
	if (!room?.ready || room.membership !== "join") return;
	untrack(() => void live.refreshPins());
	const poll = setInterval(() => {
		if (!document.hidden) void live.refreshPins();
	}, 5000);
	return () => clearInterval(poll);
});
const joining = $derived(live.user?.membership !== "active");
const candidates = $derived(
	(room?.roster ?? [])
		.filter(
			(p) =>
				p.mxid !== live.user?.mxid &&
				!live.mentions[live.selected].includes(p.mxid) &&
				(p.name + p.mxid).toLowerCase().includes(query.toLowerCase()),
		)
		.sort(
			(a, b) =>
				Number(statusIndex(a.status) === 0) -
					Number(statusIndex(b.status) === 0) ||
				a.name.localeCompare(b.name, "zh-Hans-CN"),
		)
		.reverse(),
);
function quote(id: string) {
	const target = room?.items.find((m) => m.id === id);
	if (!target) return "查看原消息";
	if (target.withdrawn) return "原消息已撤回";
	if (target.localHidden) return "原消息已在本站隐藏";
	return safePlainText(target.text, 90);
}
function person(mx: string) {
	return room?.roster.find((p) => p.mxid === mx)?.name ?? mx;
}
function openPicker() {
	closePicker();
	mediaPickerOpen = false;
	picker = true;
	composer?.focus();
}
function applyComposerFmt(action: FormatAction | "mention") {
	moreFormatOpen = false;
	if (action === "mention") {
		openPicker();
		return;
	}
	const el = composer;
	const cur = live.drafts[live.selected] ?? "";
	const next = applyFormatToTextarea(el, cur, action, composerComposing);
	if (!next) return;
	live.drafts[live.selected] = next.value;
	void tick().then(() => {
		el?.focus();
		el?.setSelectionRange(next.selectionStart, next.selectionEnd);
	});
}
function openMenuAt(
	e: MouseEvent | { x: number; y: number },
	m: Message,
	inThread = false,
) {
	rememberFocus();
	const rect = appEl?.getBoundingClientRect();
	let x = 24;
	let y = 80;
	if ("clientX" in e) {
		if (e.detail === 0 && e.currentTarget instanceof HTMLElement) {
			const b = e.currentTarget.getBoundingClientRect();
			x = b.left - (rect?.left ?? 0);
			y = b.bottom - (rect?.top ?? 0) + 4;
		} else {
			x = e.clientX - (rect?.left ?? 0);
			y = e.clientY - (rect?.top ?? 0);
		}
	} else {
		x = e.x - (rect?.left ?? 0);
		y = e.y - (rect?.top ?? 0);
	}
	msgMenu = { message: m, x, y, inThread };
}
function onMsgContextMenu(e: MouseEvent, m: Message) {
	if (window.getSelection()?.toString()) return;
	e.preventDefault();
	openMenuAt(e, m, false);
}
function startLongPress(e: PointerEvent, m: Message) {
	if (e.pointerType !== "touch") return;
	clearTimeout(lpTimer);
	lpOrigin = { x: e.clientX, y: e.clientY };
	const pt = { x: e.clientX, y: e.clientY };
	lpTimer = window.setTimeout(() => {
		lpOrigin = null;
		if (!window.getSelection()?.toString()) openMenuAt(pt, m, false);
	}, 480);
}
function moveLongPress(e: PointerEvent) {
	if (!lpOrigin) return;
	if (Math.hypot(e.clientX - lpOrigin.x, e.clientY - lpOrigin.y) > 10) {
		clearTimeout(lpTimer);
		lpOrigin = null;
	}
}
function cancelLongPress() {
	clearTimeout(lpTimer);
	lpOrigin = null;
}

async function copyText(text: string, label: string) {
	try {
		await navigator.clipboard.writeText(text);
		showToast(label);
	} catch {
		live.error = "复制失败，请手动选中复制";
	}
}
function copyMessageLink(m: Message) {
	if (!room) return;
	const url = new URL(location.href);
	url.searchParams.set("channel", room.id);
	if (m.threadRoot) url.searchParams.set("thread", m.threadRoot);
	else url.searchParams.delete("thread");
	url.searchParams.set("message", m.id);
	void copyText(url.toString(), "已复制消息链接");
}
function startEdit(m: Message) {
	if (!room) return;
	rememberFocus();
	editing = {
		channel: room.id,
		eventId: m.id,
		txn: crypto.randomUUID(),
		text: m.text,
		expectedEditId: m.editEventId ?? "",
		mentions: [...(m.mentions ?? [])],
		saving: false,
		error: "",
	};
	void tick().then(() => {
		editInput?.focus();
		if (editInput) {
			const len = editInput.value.length;
			editInput.setSelectionRange(len, len);
		}
	});
}
async function submitEdit(override = false) {
	const ed = editing;
	if (!ed || ed.saving || !validText(ed.text)) return;
	ed.saving = true;
	ed.error = "";
	const expected =
		override && ed.conflictEditId !== undefined
			? ed.conflictEditId
			: ed.expectedEditId;
	const res = await live.editMessage(
		ed.channel,
		ed.eventId,
		ed.txn,
		ed.text,
		ed.mentions,
		expected,
	);
	if (editing !== ed) return;
	ed.saving = false;
	if (res.ok) {
		editing = null;
		showToast("消息已更新");
		restoreFocus();
		return;
	}
	ed.error = res.error ?? "保存失败";
	if (res.conflict) {
		ed.conflictText = res.latestText;
		ed.conflictEditId = res.latestEditId;
		ed.txn = crypto.randomUUID();
	}
}
function editKeydown(e: KeyboardEvent) {
	if (e.isComposing || e.keyCode === 229) return;
	if (e.key === "Escape") {
		e.preventDefault();
		e.stopPropagation();
		cancelEdit();
		return;
	}
	if (
		e.key === "Enter" &&
		!e.shiftKey &&
		(!$options.ctrl || e.ctrlKey || e.metaKey)
	) {
		e.preventDefault();
		void submitEdit(false);
	}
}

function onInput(e: Event) {
	typed = Date.now();
	const field = e.currentTarget as HTMLTextAreaElement;
	const endPos = field.selectionStart;
	const found = field.value.slice(0, endPos).match(/(?:^|\s)@([^\s@]{0,48})$/u);
	closePicker();
	if (!found || !room?.canSend) return;
	range = { start: endPos - found[1].length - 1, end: endPos };
	query = found[1];
	picker = true;
}
function pick(mx: string) {
	const list = live.mentions[live.selected];
	if (list.length >= 8) {
		live.error = "每条最多提及 8 人";
		return;
	}
	if (!candidates.some((p) => p.mxid === mx)) return;
	list.push(mx);
	const draft = live.drafts[live.selected];
	const cursor = range?.start ?? draft.length;
	if (range)
		live.drafts[live.selected] =
			draft.slice(0, range.start) + draft.slice(range.end);
	closePicker();
	void tick().then(() => {
		composer?.focus();
		composer?.setSelectionRange(cursor, cursor);
	});
}
function keydown(e: KeyboardEvent) {
	if (e.isComposing || e.keyCode === 229) return;
	if (moreFormatOpen) {
		e.preventDefault();
		moreFormatOpen = false;
		moreFormatBtn?.focus();
		return;
	}
	if (picker) {
		if (e.key === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			closePicker();
			return;
		}
		if (candidates.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
			e.preventDefault();
			choice =
				(choice + (e.key === "ArrowDown" ? 1 : -1) + candidates.length) %
				candidates.length;
			void tick().then(() =>
				stream?.parentElement
					?.querySelector(".choices .chosen")
					?.scrollIntoView({ block: "nearest" }),
			);
			return;
		}
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			if (candidates[choice]) pick(candidates[choice].mxid);
			return;
		}
	}
	if (
		e.key === "Enter" &&
		!e.shiftKey &&
		(!$options.ctrl || e.ctrlKey || e.metaKey)
	) {
		e.preventDefault();
		closePicker();
		void live.send();
	}
}
function handleGlobalKeydown(e: KeyboardEvent) {
	activity();
	if (e.key !== "Escape") return;
	if (msgMenu) {
		e.preventDefault();
		closeMenu();
		return;
	}
	if (editing) {
		e.preventDefault();
		cancelEdit();
		return;
	}
	if (profileMxid) {
		e.preventDefault();
		closeProfile();
		return;
	}
	if (sheet) {
		e.preventDefault();
		closeSheet();
		return;
	}
	if (mediaPickerOpen) {
		e.preventDefault();
		mediaPickerOpen = false;
		emojiBtn?.focus();
		return;
	}
	if (moreFormatOpen) {
		e.preventDefault();
		moreFormatOpen = false;
		moreFormatBtn?.focus();
		return;
	}
	if (picker) {
		e.preventDefault();
		closePicker();
		composer?.focus();
		return;
	}
	if (
		(panelView === "thread" ||
			panelView === "threads" ||
			panelView === "sites") &&
		members
	) {
		e.preventDefault();
		leavePanelSubView();
		return;
	}
	if (drawer) {
		e.preventDefault();
		drawer = false;
		restoreFocus();
		return;
	}
	if (narrow && members) {
		e.preventDefault();
		closePanel();
	}
}

const modes: Mode[] = ["online", "away", "dnd", "invisible"];
const active = () =>
	!document.hidden &&
	document.hasFocus() &&
	shell.active() &&
	!drawer &&
	!sheet &&
	!profileMxid &&
	!msgMenu &&
	!(members && narrow);
let audio: AudioContext | undefined;
function notify(
	id: Channel,
	event: string,
	related: boolean,
	mentioned: boolean,
) {
	const level = live.notifications[id] || $options.notify;
	if (active() && live.selected === id && bottom) return;
	if (
		$options.quiet ||
		live.mode === "dnd" ||
		!(
			level === "全部消息" ||
			(level === "与我相关" && (related || mentioned)) ||
			(level === "仅提及" && mentioned)
		)
	)
		return;
	if ($options.sound) {
		audio ??= new AudioContext();
		const tone = audio.createOscillator();
		const gain = audio.createGain();
		gain.gain.value = 0.03;
		tone.connect(gain).connect(audio.destination);
		tone.start();
		tone.stop(audio.currentTime + 0.13);
	}
	$notice = {
		text: mentioned
			? "茶室有人提及你"
			: related
				? "茶室有人回复你"
				: "茶室收到新消息",
		jump: () => {
			shell.open();
			if (live.selected !== id) change(id);
			pendingJump = { channel: id, messageId: event, fromSearch: false };
		},
	};
}
function change(id: Channel) {
	voiceRec?.abortAndRelease();
	stopAllVoices();
	noticeExpanded = false;
	closePicker();
	mediaPickerOpen = false;
	moreFormatOpen = false;
	msgMenu = null;
	editing = null;
	forgetPosition();
	stopTyping();
	if (panelView === "thread") live.closeThread();
	live.selected = id;
	drawer = false;
	panel = undefined;
	panelView = "members";
	panelFromTop = false;
	threadHighlight = "";
	profileMxid = "";
	sheet = "";
	detailsMsg = null;
	bottom = true;
	$notice = null;
}
function jumpFromSearch(hit: SearchHit) {
	const targetChannel = hit.channelId as Channel;
	sheet = "";
	if (live.selected !== targetChannel) {
		change(targetChannel);
	}
	pendingJump = {
		channel: targetChannel,
		messageId: hit.id,
		threadRoot: hit.threadRoot,
		fromSearch: true,
	};
}
async function locate(id: string, markFromSearch = false) {
	sheet = "";
	const target = room;
	if (!target?.ready) return;
	bottom = false;
	const run = ++navigation;
	const box = stream?.getBoundingClientRect().top ?? 0;
	const anchor = Array.from(
		stream?.querySelectorAll<HTMLElement>("[data-event]") ?? [],
	).find((x) => x.getBoundingClientRect().bottom > box);
	const position = {
		id: anchor?.dataset.event,
		top: stream?.scrollTop ?? 0,
		offset: (anchor?.getBoundingClientRect().top ?? 0) - box,
	};
	const located = await live.locate(target, id);
	if (run !== navigation || room !== target || !room.ready) return;
	if (located?.threadRoot) {
		fromSearch = markFromSearch;
		await openThreadView(target.id, located.threadRoot, located.id, "timeline");
		return;
	}
	await tick();
	const el = stream?.querySelector(`[data-event="${CSS.escape(id)}"]`);
	if (el) {
		back ??= position;
		highlighted = id;
		fromSearch = markFromSearch;
		bottom = false;
		el.scrollIntoView({ block: "center" });
	} else live.error = "消息已撤回或不可访问";
}
function goBack() {
	if (!back || !stream) return;
	const node = back.id
		? stream.querySelector(`[data-event="${CSS.escape(back.id)}"]`)
		: null;
	stream.scrollTop = node
		? stream.scrollTop +
			node.getBoundingClientRect().top -
			stream.getBoundingClientRect().top -
			back.offset
		: back.top;
	forgetPosition();
}
function end() {
	forgetPosition();
	if (stream) stream.scrollTop = stream.scrollHeight;
	bottom = true;
}
function stopTyping() {
	if (typing) live.write({ type: "typing", channel: typing, active: false });
	typing = undefined;
	typed = 0;
}
function activity() {
	if (
		room?.ready &&
		room.membership === "join" &&
		active() &&
		Date.now() - activityAt > 5000
	) {
		activityAt = Date.now();
		live.write({ type: "activity", channel: room.id });
	}
}
function signals() {
	if (!room?.ready || room.membership !== "join" || !active()) {
		stopTyping();
		return;
	}
	const now = Date.now();
	const channel = room.id;
	if (
		live.mode === "invisible" ||
		now - typed > 3000 ||
		!room.canSend ||
		!live.drafts[channel]
	)
		stopTyping();
	else if (now - typingAt >= 2000) {
		typing = channel;
		typingAt = now;
		live.write({ type: "typing", channel, active: true });
	}
	if (!stream || now - readAt < 1000) return;
	const box = stream.getBoundingClientRect();
	const node = Array.from(stream.querySelectorAll<HTMLElement>("[data-event]"))
		.reverse()
		.find((el) => {
			const b = el.getBoundingClientRect();
			const y = b.bottom - 2;
			const x = b.left + b.width / 2;
			return (
				b.width &&
				b.height &&
				y > box.top &&
				b.bottom <= box.bottom + 1 &&
				y < innerHeight &&
				el.contains(document.elementFromPoint(x, y))
			);
		});
	const eventId = node?.dataset.event;
	if (!eventId || lastRead === channel + eventId || room.progress === eventId)
		return;
	if (
		room.items.findIndex((m) => m.id === room?.progress) >=
		room.items.findIndex((m) => m.id === eventId)
	)
		return;
	lastRead = channel + eventId;
	readAt = now;
	live.write({
		type: "read",
		channel,
		eventId,
		publish: $options.receipts && live.mode !== "invisible",
	});
}
$effect(() => {
	$badge = live.rooms.reduce((n, c) => n + (c.ready ? c.unseen.length : 0), 0);
});

$effect(() => {
	const jump = pendingJump;
	if (!jump) return;
	if (!room || room.id !== jump.channel) return;
	if (!room.ready) {
		if (
			!live.busy &&
			(!room.canRead || room.paused || room.membership === "left")
		) {
			pendingJump = null;
			live.error = "消息已撤回或不可访问";
		}
		return;
	}
	if (!stream) return;
	pendingJump = null;
	bottom = false;
	if (jump.threadRoot) {
		fromSearch = jump.fromSearch;
		void openThreadView(
			jump.channel,
			jump.threadRoot,
			jump.messageId,
			"timeline",
		);
	} else if (jump.messageId) {
		void locate(jump.messageId, jump.fromSearch);
	}
});
$effect(() => {
	if (!room?.ready || !stream || pendingJump) return;
	const id = room.id;
	const count = room.items.length;
	if (bottom && id && count)
		void tick().then(() => {
			if (bottom && !back && !pendingJump) end();
		});
});
onMount(() => {
	const qs = new URLSearchParams(location.search);
	const qsChannel = qs.get("channel");
	const qsMessage = qs.get("message");
	const qsThread = qs.get("thread");
	if (qs.get("reports") === "1") {
		pendingReportsDeepLink = true;
	}
	if (qsMessage || qsThread) {
		pendingJump = {
			channel: qsChannel === "lobby" ? "lobby" : "local",
			messageId: qsMessage ?? "",
			threadRoot: qsThread ?? undefined,
			fromSearch: false,
		};
	}
	void live.start(qsChannel);
	const timer = setInterval(signals, 300);
	return () => {
		clearInterval(timer);
		void audio?.close();
		live.stop();
	};
});
function resume() {
	if (document.hidden) {
		clearTimeout(reactionTimer);
		return;
	}
	if (room?.ready && room.membership === "join") {
		const ids = visibleEventIds();
		if (ids.length) live.markReactionsDirty(room, ids);
		scheduleReactions(false, 80);
	}
	if (!live.user || live.busy) return;
	if (live.user.refreshRequired || live.user.verifyAt <= Date.now())
		void live.start();
	else void live.checkSession();
}
</script>
<svelte:document onvisibilitychange={resume}/>
<svelte:window onstorage={e=>live.storageChanged(e.key)} onpointerdown={activity} onkeydown={handleGlobalKeydown}/>
<div id="app" bind:this={appEl} class="c" class:n={night} class:d={!night} class:list={drawer} class:compact={$options.compact} class:plain={!$options.sky} bind:clientWidth={width} style:--msg={`${$options.font}px`} style:--light={$options.light/100}>
<div id="bodygrid">
{#if drawer}<button class="scrim" aria-label="收起频道" onclick={()=>{drawer=false;restoreFocus()}}></button>{/if}
<nav aria-label="频道">
<Brand/>
<label class="search"><Icon name="Search"/><input type="search" placeholder="搜索频道" bind:value={filter}/></label>
<div class="label">我的频道<span>0{live.rooms.length}</span></div>
{#each live.rooms.filter(c=>c.name.includes(filter.trim())) as c}
{@const last=c.ready&&c.canRead?c.items.at(-1):undefined}
<button class="rooms" class:on={c===room} disabled={live.busy} onclick={()=>change(c.id)}>
<span class="roomicon" class:sky={c.id==="lobby"}><Icon name={c.id==="lobby"?"Globe":"Coffee"}/></span>
<span class="grow"><span class="row"><b>{c.name}</b></span>
<span class="row"><span class="preview">{last?(last.withdrawn?"消息已撤回":last.localHidden?"该消息已在本站隐藏":safePlainText(last.text, 90)):c.intro}</span>{#if c.ready&&c.unseen.length}<span class="count">{c.unseen.length}</span>{/if}</span></span></button>
{/each}
<Garden/>
<div class="identity">
	{#if live.user}
		<button class="self-entry grow" aria-label="查看我的名片" title="查看我的资料卡与账户操作" onclick={() => openProfile(live.user?.mxid || SELF_PENDING_ID)}>
			<span class={`portrait s${statusIndex(live.mode === "invisible" ? "offline" : live.mode)}`}>
				<MemberFace mxid={live.user.mxid || live.user.deviceTag} name={live.user.name} avatar={selfAvatar} channel={avatarChannel} />
			</span>
			<span class="grow self-meta">
				<b class="ellipsis">{live.user.name}</b>
				<small class="ellipsis">{live.status}</small>
			</span>
		</button>
	{:else}
		<div class="grow"><b>游客</b><small>{live.status}</small></div>
	{/if}
	<button class="icon" aria-label="茶室设置" title="茶室设置" onclick={shell.settings}><Icon name="Settings"/></button>
</div>
</nav>
<main>
<Sky/>
<div class="room-head">
<button id="back" class="icon" aria-label="频道列表" title="频道列表" onclick={()=>{rememberFocus();drawer=true}}><Icon name="PanelLeft"/></button>
<div class="grow"><div class="room-title-row"><h1>{room?.name??"茶室"}</h1>{#if betaBadge}<span class="beta-pill" title="当前处于公开测试阶段">{betaBadge}</span>{/if}</div>
{#if room?.ready}
	<button id="desc" onclick={()=>{rememberFocus();panelView="members";panel=true}}>
		{#if room.membership === "join" && room.rosterLoaded}
			{grouped.onlineCount} 人在线 · {grouped.totalCount} 位成员 · {live.status}
		{:else}
			{live.status}
		{/if}
	</button>
{/if}
</div>
{#if room?.ready && room.canRead}
<button class="icon wide" class:active={members && (panelView==="threads" || panelView==="thread")} aria-label="频道线程" title="频道线程" onclick={()=>openThreads(true)}><Icon name="MessageSquare"/></button>
<button class="icon wide" class:active={members && panelView==="sites"} aria-label="互联友站" title="互联友站" onclick={()=>openSites(true)}><Icon name="Globe"/></button>
<button class="icon" aria-label="搜索消息" title="搜索消息" onclick={()=>openSheet("搜索消息")}><Icon name="Search"/></button>
<button class="icon wide" aria-label="切换排列" title="切换排列" onclick={()=> $options.compact=!$options.compact}><Icon name="Rows3"/></button>
<button class="icon" class:active={members && panelView==="members"} aria-label="频道详情" title="频道详情" onclick={()=>{if(members&&panelView==="members")closePanel();else{rememberFocus();if(panelView==="thread")live.closeThread();panelView="members";panel=true}}}><Icon name="Users"/></button>
{/if}
{#if live.isOwner}
<button class="icon owner-report-btn" class:active={sheet==="待处理举报"} aria-label="举报与应急管理" title="举报与应急管理" onclick={()=>void openReportsSheet("pending")}>
	<Icon name="Shield"/>
	{#if (live.ownerReports?.pendingCount ?? 0) > 0}<span class="owner-badge">{live.ownerReports?.pendingCount}</span>{/if}
</button>
{/if}
<button class="icon" aria-label="更多选项" title="更多选项" disabled={live.busy} onclick={()=>openSheet("茶室菜单")}><Icon name="MoreHorizontal"/></button>
</div>
{#if activeNotice}
	{@const noticeUrl = safeExternalUrl(activeNotice.link?.url)}
	<div class="interconnect-banner" role="note" aria-label={activeNotice.title}>
		<Icon name="Globe" />
		<div class="grow interconnect-copy">
			<b>{activeNotice.title}</b>
			<p>{activeNotice.body}</p>
			{#if noticeUrl && activeNotice.link}
				<a href={noticeUrl} target="_blank" rel="noopener noreferrer">{activeNotice.link.label}</a>
			{/if}
		</div>
		<button type="button" class="icon" aria-label="收起互联提示" title="收起互联提示" onclick={() => dismissInterconnectNotice(activeNotice.version)}>
			<Icon name="X" />
		</button>
	</div>
{:else if compactNotice}
	<div class="interconnect-compact">
		<button
			type="button"
			class="interconnect-compact-btn"
			aria-label="重新查看互联提示"
			onclick={() => {
				noticeExpanded = true;
			}}
		>
			<Icon name="Globe" />
			<span class="ellipsis">{compactNotice.title}</span>
			<small>查看互联提示</small>
		</button>
	</div>
{/if}
{#if room?.ready&&pins.length}
<div id="pin"><Icon name="Pin"/><b>置顶</b><button class="ellipsis grow" onclick={()=>locate(pins[0].id)}>{pinText(pins[0])}</button><button onclick={()=>openSheet("置顶消息")}>共 {pins.length} 条 <Icon name="ChevronRight"/></button></div>
{:else if room?.ready&&room.pinError}<small>{room.pinError}</small>{/if}
{#if room?.ready&&room.reactError}<small>{room.reactError}</small>{/if}
{#if live.error}<div id="net" role="alert"><span class="grow">{live.error}</span>{#if live.connectionFailed}<button type="button" disabled={live.busy} onclick={()=>live.retryNow()}>立即重试</button>{/if}<button type="button" class="net-dismiss" aria-label="关闭错误提示" onclick={()=>live.error=""}>×</button></div>{/if}
{#if !room?.ready}
<div class="empty" role="status" aria-live="polite">
	{#if !room && live.connectionFailed}
		<h2>茶室服务暂不可用</h2>
		<p>当前无法连接到茶室服务器，请检查网络或稍后重试。</p>
		<p class="empty-status">{live.status}</p>
		<button type="button" class="retry-btn" disabled={live.busy} onclick={()=>live.retryNow()}>重新连接</button>
	{:else if room?.type === "interconnect" && !room.canRead && !room.paused && room.membership !== "ban"}
		{@const consentNotice = room.interconnectNotice}
		{@const consentLink = safeExternalUrl(consentNotice?.link?.url)}
		<div class="interconnect-consent-card" role="region" aria-label="跨站互联大厅加入说明">
			<h2>{room.name}</h2>
			{#if room.intro}<p>{room.intro}</p>{/if}
			<div class="consent-box">
				<b>{consentNotice?.title ?? "跨站互联大厅说明"}</b>
				<p>{consentNotice?.body ?? "加入互联大厅后，你的昵称、头像、完整 Matrix ID、消息及附件会跨站传播；远端服务器可能留存副本，本站隐藏不能删除远端副本。本站无法限制其他 Matrix 客户端直接可见的公开历史。确认前不会代加入、不发送资料或消息。"}</p>
				<small>规则版本：{consentNotice?.version ?? "interconnect-v1"} · 按账号、真实房间与规则版本独立保存确认</small>
				{#if consentLink && consentNotice?.link}
					<a href={consentLink} target="_blank" rel="noopener noreferrer">{consentNotice.link.label}</a>
				{/if}
			</div>
			{#if !live.user}
				<p class="empty-status">游客不可浏览互联大厅内容，请先登录主站 Waline 账号并主动确认后再加入。</p>
			{:else if live.user.membership !== "active"}
				<p class="empty-status">请先在站内交流频道完成茶室加入确认，再决定是否主动加入互联大厅。</p>
			{:else if room.membership === "waiting"}
				<p class="empty-status">已记录加入确认，正在等待远端房间邀请；成功入房前暂不可浏览大厅内容。</p>
				<button type="button" class="retry-btn" disabled={live.busy} onclick={()=>void live.membership(true, consentNotice?.version)}>重新检查并加入</button>
			{:else}
				<button type="button" class="join-now-btn" disabled={live.busy} onclick={()=>void live.membership(true, consentNotice?.version)}>同意互联说明并加入大厅</button>
			{/if}
		</div>
	{:else}
		<h2>{room?.name??"茶室"}</h2>
		{#if room?.intro}<p>{room.intro}</p>{/if}
		<p class="empty-status">{live.busy?"正在更新频道":room?.paused?"频道暂停":room?.membership==="left"?"已退出频道":room&&!room.canRead?room.membership==="waiting"?"等待邀请":room.membership==="ban"?"当前已被限制访问该频道":"当前无访问权限":live.status}</p>
		{#if live.connectionFailed}
			<button type="button" class="retry-btn" disabled={live.busy} onclick={()=>live.retryNow()}>重新连接</button>
		{/if}
	{/if}
</div>
{:else}
<div id="stream" role="log" bind:this={stream} onscroll={()=>{scheduleReactions();if(stream)bottom=stream.scrollHeight-stream.scrollTop-stream.clientHeight<36;activity()}}>
{#if room.before}<button onclick={()=>{if(room){bottom=false;void live.page(room,true)}}}>加载更早消息</button>{/if}
{#each room.items as m,i (m.id)}
{@const p=room.roster.find(p=>p.mxid===m.sender)}
{@const mine=m.sender===live.user?.mxid}
{@const prev=room.items[i-1]}
{@const chain=prev&&!prev.withdrawn&&prev.sender===m.sender&&m.time-prev.time<120000}
{@const isStickerMedia=!!(m.sticker && m.media)}
{#if !prev||new Date(prev.time).toDateString()!==new Date(m.time).toDateString()}<div class="day">{new Date(m.time).toLocaleDateString()}</div>{/if}
{#if m.withdrawn}<div class="sys"><span>消息已撤回</span></div>
{:else if m.localHidden}
<div class="sys hidden-msg" data-event={m.id}>
	<span>该消息已在本站隐藏（仅本站过滤，未全网撤回）</span>
	{#if live.isOwner}
		<button type="button" class="restore-inline-btn" onclick={() => openModDialog({ action: "local_restore", targetLabel: m.id, channel: room.id, channelName: room.name, eventId: m.id })}>恢复显示</button>
	{/if}
</div>
{:else}
<div class="msg" class:mine class:chain class:hit={highlighted===m.id} data-event={m.id}>
{#if chain}<div class="spacer"></div>{:else}
	{#if p || mine}
		<button class="face" aria-label={`查看 ${p?.name ?? (mine ? live.user?.name : undefined) ?? m.sender} 的名片`} title={p?.name ?? (mine ? live.user?.name : undefined) ?? m.sender} onclick={()=>openProfile(m.sender)}>
			<MemberFace mxid={m.sender} name={p?.name ?? (mine ? live.user?.name : undefined) ?? m.sender} avatar={p?.avatar || (mine ? selfAvatar : "")} channel={room.id} />
		</button>
	{:else}
		<span class="face">
			<MemberFace mxid={m.sender} name={m.sender} channel={room.id} />
		</span>
	{/if}
{/if}
<div class="content">
{#if !chain}
	<div class="meta">
		{#if p || mine}
			<button class="sender-name" onclick={()=>openProfile(m.sender)}><b>{p?.name??m.sender}</b></button>
		{:else}
			<b>{m.sender}</b>
		{/if}
		{#if p?.badges?.length}
			{#each p.badges.slice(0, 2) as b}
				<span class={`tea-badge ${badgeTone(b.kind)}`} title={b.scope ? `${b.label} · ${b.scope}` : b.label}>{b.label}</span>
			{/each}
		{/if}
		{#if !mine}
			{#if p?.siteName}
				<span class="tag">{p.siteName}</span>
			{:else if p?.source === "matrix" || (!p && m.sender && live.user?.mxid && m.sender.split(":")[1] !== live.user.mxid.split(":")[1])}
				<span class="tag external" title={m.sender}>外站</span>
			{/if}
		{/if}
		<time>{new Date(m.time).toLocaleTimeString()}</time>
		{#if m.editedAt}<small class="edited-tag" title={`编辑于 ${new Date(m.editedAt).toLocaleString("zh-CN")}`}>已编辑</small>{/if}
		{#if mine}<Icon name="Check"/>{/if}
	</div>
{/if}
<div
	class="message-line"
	role="group"
	oncontextmenu={(e)=>onMsgContextMenu(e,m)}
	onpointerdown={(e)=>startLongPress(e,m)}
	onpointermove={moveLongPress}
	onpointerup={cancelLongPress}
	onpointercancel={cancelLongPress}
>
<div class="bubble" class:sticker-media={isStickerMedia}>{#if m.reply}<button class="quote" onclick={()=>locate(m.reply??"")}><span>↳ {quote(m.reply)}</span></button>{/if}{#each m.mentions??[] as mx}<span class="mention" title={mx}>@{person(mx)} </span>{/each}{#if m.media&&room.canRead}{#key live.user?.deviceTag}<MediaTile meta={m.media} id={m.id} channel={room.id} device={live.user?.deviceTag} sticker={!!m.sticker}/>{/key}{:else if m.file&&room.canRead}{#key live.user?.deviceTag}<FileCard meta={m.file} id={m.id} channel={room.id} device={live.user?.deviceTag}/>{/key}{:else if m.voice&&room.canRead}{#key live.user?.deviceTag}<VoiceBubble meta={m.voice} id={m.id} channel={room.id} device={live.user?.deviceTag} {mine}/>{/key}{:else}<RichText text={m.text} formatted={m.formatted} channel={room.id} eventId={m.id} device={live.user?.deviceTag}/>{#if chain && m.editedAt}<small class="edited-tag inline">已编辑</small>{/if}{/if}</div>
<button class="more" aria-label="消息操作" title="消息操作" onclick={(e)=>openMenuAt(e,m,false)}><Icon name="MoreHorizontal"/></button>
{#if room.canSend&&m.replyable}<button class="more desktop-quick" aria-label="回复" title="回复" onclick={()=>{live.replies[live.selected]=m.id;composer?.focus()}}>↩</button>{/if}
{#if mine&&room.membership==="join"}{#if m.txn||m.canRedact}<button class="more desktop-quick" aria-label="撤回" title="撤回" onclick={()=>live.withdraw(m.id,m.txn)}><Icon name="X"/></button>{:else}<small class="desktop-quick">只读</small>{/if}{/if}
</div>
{#if !m.media && m.previewUrls?.length && room.canRead}
	<LinkPreviewCard channel={room.id} eventId={m.id} device={live.user?.deviceTag} revision={m.editEventId} />
{/if}
{#if m.thread?.count}
	<button
		type="button"
		class="thread-badge"
		onclick={() => void openThreadView(room.id, m.id, "", "timeline")}
	>
		<Icon name="MessageSquare" />
		<b>{m.thread.count} 条回复</b>
		<span class="ellipsis">{m.thread.latestName ?? m.thread.latestSender}：{m.thread.latestText}</span>
		<small>{relativeTime(m.thread.latestTime)}</small>
	</button>
{/if}
{#if room.counts[m.id]?.length}<div class="react">{#each room.counts[m.id] as e}<button class:on={e.mine} disabled={room.reactBusy||!room.canSend||!room.reactAllowed} onclick={()=>live.reactions([m.id],e.key)}>{e.key} {e.count}</button>{/each}</div>{/if}
{#if mine&&m.read?.length}<small class="receipt">{m.read.length} 人已读</small>{/if}
</div></div>
{/if}
{/each}
</div>
{#if back||!bottom||fromSearch}<div id="jumpZone">{#if fromSearch}<button onclick={()=>openSheet("搜索消息")}>返回搜索</button>{/if}{#if back}<button onclick={goBack}>返回原位置</button>{/if}{#if back||!bottom}<button onclick={end}>↓ 最新消息</button>{/if}</div>{/if}
{/if}
{#if (!live.user||live.needsLogin) && !(live.connectionFailed && !live.rooms.length && !live.user)}
<div id="guestbar" role="region" aria-label="Waline 登录">
	<span class="guestbar-note">
		{#if live.needsLogin}
			{live.status}（草稿已保留）
		{:else if live.loginHint}
			{live.loginHint}
		{:else}
			游客可浏览频道，登录后可参与发言
		{/if}
	</span>
	<button
		type="button"
		class="waline-login-btn"
		disabled={live.busy}
		onclick={() => live.startWalinePopupLogin()}
	>
		<Icon name="LogIn" />
		<span>
			{#if live.busy}
				正在登录…
			{:else if live.loginPending}
				继续在 Waline 窗口登录
			{:else if live.needsLogin}
				重新验证 Waline
			{:else}
				使用 Waline 登录
			{/if}
		</span>
	</button>
	{#if live.loginPending}
		<button
			type="button"
			class="guestbar-cancel"
			onclick={() => {
				live.cancelPopupLogin(true);
				live.loginHint = "已取消 Waline 登录，可随时重试";
			}}
		>
			取消
		</button>
	{/if}
</div>
{:else if room&&(joining||room.ready)}
<footer>
{#if editing && editing.channel === room.id}
	<div class="edit-bar" role="region" aria-label="正在编辑消息">
		<div class="row edit-head">
			<b>正在编辑消息（不影响当前频道草稿）</b>
			<button type="button" onclick={cancelEdit}>取消</button>
		</div>
		{#if editing.error}
			<div class="edit-error">
				<span>{editing.error}</span>
				{#if editing.conflictText !== undefined}
					<small class="edit-conflict-latest">最新内容：{safePlainText(editing.conflictText, 120)}</small>
					<div class="row edit-conflict-actions">
						<button type="button" class="primary" disabled={editing.saving} onclick={() => void submitEdit(true)}>确认覆盖</button>
						<button type="button" onclick={cancelEdit}>放弃编辑</button>
					</div>
				{:else}
					<button type="button" disabled={editing.saving} onclick={() => void submitEdit(false)}>重试</button>
				{/if}
			</div>
		{/if}
		<textarea
			bind:this={editInput}
			aria-label="编辑消息内容"
			rows="2"
			disabled={editing.saving}
			bind:value={editing.text}
			onkeydown={editKeydown}
		></textarea>
		<div class="row edit-actions">
			<small>{Array.from(editing.text).length}/2000</small>
			<span class="grow"></span>
			<button type="button" onclick={cancelEdit}>取消</button>
			<button
				type="button"
				class="primary"
				disabled={editing.saving || !validText(editing.text)}
				onclick={() => void submitEdit(false)}
			>
				{editing.saving ? "保存中…" : "保存编辑"}
			</button>
		</div>
	</div>
{/if}
{#if live.conflicts[room.id]}<div class="row">另一标签已更新草稿<button onclick={()=>live.clearDraft(live.selected,true)}>载入新版</button><button onclick={()=>live.syncDraft(live.selected,true)}>保留本页</button></div>{/if}
{#if joining}<div class="consent"><span>使用主站 Waline 账号加入茶室后，你的昵称、头像与消息将在频道内展示。加入即同意<button type="button" onclick={()=>openSheet("茶室规则")}>茶室规则 v{live.user.rulesVersion}</button>与<button type="button" onclick={()=>openSheet("隐私说明")}>隐私说明</button>。</span><button type="button" class="join-now-btn" disabled={live.busy} onclick={()=>void live.joinTea()}>同意规则并加入茶室</button></div>
{:else if !room.canSend}<small>当前只读，草稿已保留</small>{/if}
{#each live.tasks[room.id] as task}
<div class="delivery">{task.state}{#if ["发送失败","已取消","结果未知"].includes(task.state)}<button onclick={()=>live.retryTask(live.selected,task)}>{task.state==="结果未知"?"查询":"恢复草稿"}</button>{/if}</div>
{/each}
{#if live.replies[room.id]}<div class="row"><span class="grow ellipsis">回复 · {quote(live.replies[room.id]??"")}</span><button onclick={()=>delete live.replies[live.selected]}>取消回复</button></div>{/if}
{#if live.mentions[room.id].length}
	<div class="mention-bar">
		{#each live.mentions[room.id] as mx}<button class="mention mention-chip" title={mx} onclick={()=>live.mentions[live.selected]=live.mentions[live.selected].filter(id=>id!==mx)}>@{person(mx)} ×</button>{/each}
	</div>
{/if}
{#if picker&&room.canSend}
<div class="choices"><div class="row">选择要提及的成员 <button onclick={closePicker}>收起</button></div>
{#each candidates as p,i (p.mxid)}<button class:chosen={choice===i} onclick={()=>pick(p.mxid)}>{p.name} <small>{p.mxid}</small></button>{:else}<small>没有匹配成员</small>{/each}</div>
{/if}
{#if formatOpen && room.canSend}
	<div class="fmt-bar" role="toolbar" aria-label="Markdown 格式工具栏">
		<button type="button" title="粗体 (**文字**)" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("bold")}><b>B</b></button>
		<button type="button" title="斜体 (*文字*)" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("italic")}><i>I</i></button>
		<button type="button" title="删除线 (~~文字~~)" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("strike")}><s>S</s></button>
		<button type="button" title="行内代码 (`代码`)" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("code")}><Icon name="Code"/></button>
		<button type="button" title="代码块" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("codeBlock")}>{"{ }"}</button>
		<button type="button" title="引用 (> 文字)" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("quote")}>&gt;</button>
		<button type="button" title="链接" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("link")}><Icon name="Link"/></button>
		<button type="button" title="列表" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("list")}>• 列表</button>
		<button type="button" title="剧透隐藏 (||内容||)" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("spoiler")}><Icon name="EyeOff"/></button>
		<button type="button" title="提及成员" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("mention")}><Icon name="AtSign"/></button>
		<div class="fmt-more-wrap">
			<button
				type="button"
				bind:this={moreFormatBtn}
				class="fmt-more-btn"
				class:active={moreFormatOpen}
				aria-label="更多格式"
				aria-haspopup="menu"
				aria-expanded={moreFormatOpen}
				title="更多格式（标题、任务列表、表格、高亮、下划线、上下标、分割线）"
				onmousedown={(e) => e.preventDefault()}
				onclick={() => { moreFormatOpen = !moreFormatOpen; }}
			>
				更多 ▾
			</button>
			{#if moreFormatOpen}
				<div class="fmt-more-menu" role="menu" aria-label="更多格式选项">
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("heading")}><b>H</b><span>标题</span><small>##</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("taskList")}><b>☑</b><span>任务列表</span><small>- [ ]</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("table")}><b>⊞</b><span>表格</span><small>| |</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("highlight")}><mark class="tea-mark">H</mark><span>高亮</span><small>==</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("underline")}><u>U</u><span>下划线</span><small>&lt;u&gt;</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("sup")}><span>x<sup>2</sup></span><span>上标</span><small>^ ^</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("sub")}><span>H<sub>2</sub></span><span>下标</span><small>~ ~</small></button>
					<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={()=>applyComposerFmt("hr")}><b>—</b><span>分割线</span><small>---</small></button>
				</div>
			{/if}
		</div>
	</div>
{/if}
{#if room.canSend&&live.user&&composer}{#key room.id+live.user.deviceTag}<MediaTray bind:this={tray} {composer} channel={room.id} device={live.user.deviceTag} mediaConfig={live.mediaConfig} bind:pickerOpen={mediaPickerOpen} bind:busy={mediaBusy} bind:pendingCount={mediaPending}/>{/key}{/if}
{#if room.canSend&&live.user}{#key room.id+live.user.deviceTag}<VoiceRecorder bind:this={voiceRec} channel={room.id} device={live.user.deviceTag} config={live.mediaConfig} disabled={live.busy || mediaBusy} bind:active={voiceActive}/>{/key}{/if}
<textarea bind:this={composer} aria-label="消息" disabled={live.busy} placeholder={`发送到「${room.name}」（支持 Markdown、代码块与 ||剧透||）`} bind:value={live.drafts[live.selected]} oninput={onInput} oncompositionstart={() => { composerComposing = true; }} oncompositionend={() => { composerComposing = false; }} onblur={stopTyping} onkeydown={keydown}></textarea>
<div class="tool">
{#if room.canSend&&live.user}
	<button
		type="button"
		class="icon tool-btn"
		aria-label="发送图片"
		title={mediaPending ? `待发送附件 (${mediaPending})` : "发送图片"}
		disabled={mediaBusy || live.busy}
		onclick={()=>{mediaPickerOpen=false;tray?.openFiles()}}
	>
		<Icon name="Image"/>
	</button>
	{#if live.mediaConfig?.filesEnabled !== false}
		<button
			type="button"
			class="icon tool-btn"
			aria-label="发送文件"
			title="发送文件附件"
			disabled={mediaBusy || live.busy}
			onclick={()=>{mediaPickerOpen=false;tray?.openAttachments()}}
		>
			<Icon name="Paperclip"/>
		</button>
	{/if}
	{#if live.mediaConfig?.voiceEnabled !== false}
		<button
			type="button"
			class="icon tool-btn"
			class:active={voiceActive}
			aria-label="录制语音"
			title="点击录音（移动端可按住说话）"
			disabled={mediaBusy || live.busy}
			onclick={()=>{
				mediaPickerOpen=false;
				if (!voiceActive) void voiceRec?.startRecording(false);
				else voiceRec?.stopRecording(false);
			}}
			onpointerdown={(e)=>voiceRec?.onHoldPointerDown(e)}
			onpointermove={(e)=>voiceRec?.onHoldPointerMove(e)}
			onpointerup={()=>voiceRec?.onHoldPointerUp()}
			onpointercancel={()=>voiceRec?.abortAndRelease()}
		>
			<Icon name="Mic"/>
		</button>
	{/if}
	<button
		type="button"
		bind:this={emojiBtn}
		class="icon tool-btn"
		class:active={mediaPickerOpen}
		aria-label="表情与贴纸"
		title="表情与贴纸"
		aria-expanded={mediaPickerOpen}
		disabled={mediaBusy || live.busy}
		onclick={()=>{closePicker();tray?.togglePicker()}}
	>
		<Icon name="Smile"/>
	</button>
	<button
		type="button"
		class="icon tool-btn"
		class:active={picker}
		aria-label="提及成员"
		title="提及成员"
		onclick={openPicker}
	>
		<Icon name="AtSign"/>
	</button>
	<button
		type="button"
		class="icon tool-btn"
		class:active={formatOpen}
		aria-label="格式工具栏"
		title="格式工具栏"
		aria-expanded={formatOpen}
		onclick={()=>{formatOpen=!formatOpen;if(!formatOpen)moreFormatOpen=false;}}
	>
		<Icon name="Type"/>
	</button>
{/if}
<small class="typing-hint ellipsis">{room.roster.filter(p=>p.typing&&p.mxid!==live.user?.mxid).map(p=>`${p.name} 正在输入`).join("、")}</small>
<span class="grow"></span><small class:over={Array.from(live.drafts[live.selected]).length>2000}>{Array.from(live.drafts[live.selected]).length}/2000</small>
<button id="send" disabled={live.busy||!validText(live.drafts[live.selected])||(!joining&&!room.canSend)} onclick={()=>{closePicker();void live.send(true)}}>{joining?"加入并发送":"发送"}<Icon name="Send"/></button>
</div></footer>
{/if}
</main>
{#if room?.ready && room.canRead && members}
{#if narrow}<button class="scrim" aria-label="收起侧栏" onclick={closePanel}></button>{/if}
<aside
	id="panel"
	class:wide-panel={panelView === "threads" || panelView === "thread"}
	bind:this={panelEl}
	aria-label={panelView === "sites" ? "互联友站" : panelView === "threads" ? "频道线程" : panelView === "thread" ? "线程详情" : "频道成员"}
>
	{#if panelView === "sites"}
		<SitesPanel
			directory={live.directory}
			loading={live.directoryLoading}
			error={live.directoryError}
			roster={room.roster}
			{narrow}
			onBack={leavePanelSubView}
			onClose={closePanel}
			onRetry={() => void live.loadDirectory()}
			onOpenOwner={(mx) => openProfile(mx)}
		/>
	{:else if panelView === "threads" || panelView === "thread"}
		<ThreadPanel
			mode={panelView}
			channel={room.id}
			channelName={room.name}
			roster={room.roster}
			myMxid={live.user?.mxid}
			myAvatar={selfAvatar}
			deviceTag={live.user?.deviceTag}
			canSend={room.canSend && live.user?.membership === "active"}
			{narrow}
			ctrlSend={$options.ctrl}
			threadList={live.threadList}
			threadListLoading={live.threadListLoading}
			threadListError={live.threadListError}
			threadListHasMore={Boolean(live.threadListCursor)}
			rootId={live.activeThread?.rootId ?? ""}
			rootMessage={live.activeThread?.root ?? null}
			rootUnavailable={Boolean(live.activeThread?.rootUnavailable)}
			items={live.activeThread?.items ?? []}
			loading={Boolean(live.activeThread?.loading)}
			error={live.activeThread?.error ?? ""}
			hasMore={Boolean(live.activeThread?.hasMore)}
			bind:draft={live.threadDraft}
			bind:replyTo={live.threadReplyTo}
			highlightedId={threadHighlight}
			sending={live.threadSending}
			onBack={leavePanelSubView}
			onClose={closePanel}
			onOpenThread={(rootId) => void openThreadView(room.id, rootId, "", "threads")}
			onLoadMoreList={() => void live.loadThreads(Boolean(live.threadList.length))}
			onLoadOlderReplies={() => void live.loadOlderThreadReplies()}
			onSendReply={() => void live.sendThreadReply()}
			onOpenProfile={(mx) => openProfile(mx)}
			onOpenMenu={(e, m) => openMenuAt(e, m, true)}
		/>
	{:else}
		<div class="row panel-head">
			<div class="grow">
				<b>频道成员</b>
				{#if room.membership === "join" && room.rosterLoaded}
					<small class="countLabel">在线 {grouped.onlineCount} · 共 {grouped.totalCount}</small>
				{/if}
			</div>
			<button class="icon" aria-label="收起成员" title="收起成员" onclick={closePanel}><Icon name="X"/></button>
		</div>

		{#if room.channelAnnouncement}
			<button class="announcement-card" onclick={() => openSheet("频道公告")}>
				<div class="announcement-head">
					<Icon name="Megaphone" />
					<b class="ellipsis grow">{room.channelAnnouncement.title}</b>
					<small>{relativeTime(room.channelAnnouncement.updatedAt)}</small>
				</div>
				<p class="announcement-preview">{room.channelAnnouncement.body}</p>
			</button>
		{/if}

		{#if room.membership !== "join"}
			<p class="panel-state">加入频道后可查看当前频道成员与在线状态。</p>
		{:else if !room.rosterLoaded && !room.rosterError}
			<p class="panel-state">正在加载成员列表…</p>
		{:else if room.rosterError && !room.roster.length}
			<div class="panel-state">
				<p>{room.rosterError}</p>
				<button class="retry-btn" onclick={() => void live.refreshMembers(room)}>重新加载</button>
			</div>
		{:else}
			<label class="search">
				<Icon name="Search" />
				<input type="search" aria-label="搜索成员" placeholder="搜索昵称、站点或完整 ID" bind:value={search} />
			</label>
			{#if grouped.totalCount === 0}
				<p class="panel-state">当前频道暂无可见成员</p>
			{:else if grouped.filteredCount === 0}
				<div class="panel-state">
					<p>未找到匹配的成员</p>
					<button class="retry-btn" onclick={() => (search = "")}>清除搜索</button>
				</div>
			{:else}
				{#each grouped.groups as group (group.index)}
					{#if group.items.length}
						<details
							class="roster-group"
							open={search.trim() ? true : !!groupOpen[group.index]}
							ontoggle={(e) => {
								if (!search.trim())
									groupOpen = { ...groupOpen, [group.index]: e.currentTarget.open };
							}}
						>
							<summary class={`s${group.index}`}>
								<span class="dot" style:background="var(--state)"></span>
								<span>{group.label}</span>
								<small class="group-count">{group.items.length}</small>
							</summary>
							{#each group.items as p (p.mxid)}
								<button class="roster" title={p.mxid} onclick={() => openProfile(p.mxid)}>
									<span class={`portrait s${group.index}`}>
										<MemberFace mxid={p.mxid} name={p.name} avatar={p.avatar} channel={room.id} />
									</span>
									<span class="grow roster-text">
										<span class="roster-name-line">
											<b class="ellipsis">{p.name}</b>
											{#if p.mxid === live.user?.mxid}<em>我</em>{/if}
											{#if p.badges?.[0]}
												<span class={`tea-badge mini ${badgeTone(p.badges[0].kind)}`}>{p.badges[0].label}</span>
											{/if}
										</span>
										<small class="ellipsis roster-sub">
											{p.siteName ?? (p.source === "matrix" ? "外站" : p.mxid.split(":")[1])} · {p.mxid}
										</small>
									</span>
								</button>
							{/each}
						</details>
					{/if}
				{/each}
			{/if}
		{/if}
	{/if}
</aside>
{/if}
</div>

{#if toast}
	<div id="toast" role="status" aria-live="polite">{toast}</div>
{/if}

{#if msgMenu && room?.ready}
	{@const m = msgMenu.message}
	<MessageMenu
		message={m}
		x={msgMenu.x}
		y={msgMenu.y}
		bounds={{ width: appEl?.clientWidth ?? 800, height: appEl?.clientHeight ?? 600 }}
		mine={m.sender === live.user?.mxid}
		canSend={room.canSend && live.user?.membership === "active"}
		canPin={Boolean(room.pinList?.canPin)}
		isPinned={pins.some((p) => p.id === m.id)}
		canReact={Boolean(room.reactAllowed)}
		reactBusy={Boolean(room.reactBusy)}
		pinBusy={Boolean(room.pinBusy)}
		inThread={msgMenu.inThread}
		canReport={Boolean(live.user?.membership === "active" && room.membership === "join" && room.canRead)}
		canModerate={live.isOwner}
		canMatrixRedact={Boolean(live.isOwner && room.canMatrixRedact)}
		isRemoteSender={Boolean(room.roster.find((p) => p.mxid === m.sender)?.source === "matrix" || (m.sender && !m.sender.startsWith("@_chat_")))}
		onClose={closeMenu}
		onReply={() => {
			if (msgMenu?.inThread) {
				live.threadReplyTo = m.id;
			} else {
				live.replies[live.selected] = m.id;
				composer?.focus();
			}
		}}
		onThread={() => void openThreadView(room.id, m.id, "", "timeline")}
		onCopyText={() => void copyText(m.text, "已复制消息文字")}
		onCopyLink={() => copyMessageLink(m)}
		onEdit={() => startEdit(m)}
		onReact={(emoji) => void live.reactions([m.id], emoji)}
		onPin={() => void live.refreshPins(m.id)}
		onDetails={() => {
			detailsMsg = m;
			openSheet("消息详情");
		}}
		onRedact={() => void live.withdraw(m.id, m.txn)}
		onReport={() => openReportDialog(m)}
		onAdminRedact={() => openModDialog({ action: "matrix_redact", targetLabel: `${person(m.sender)} 的消息`, targetMxid: m.sender, channel: room.id, channelName: room.name, eventId: m.id })}
		onAdminHide={() => openModDialog({ action: "local_hide", targetLabel: `${person(m.sender)} 的消息`, targetMxid: m.sender, channel: room.id, channelName: room.name, eventId: m.id })}
		onAdminRestore={() => openModDialog({ action: "local_restore", targetLabel: m.id, targetMxid: m.sender, channel: room.id, channelName: room.name, eventId: m.id })}
		onAdminBlockRemote={() => openModDialog({ action: "remote_block", targetLabel: `${person(m.sender)}（${m.sender}）`, targetMxid: m.sender, channel: room.id, channelName: room.name })}
	/>
{/if}

{#if sheet}
<button class="scrim" aria-label="收起浮层" onclick={closeSheet}></button>
<section class="sheet" class:pinSheet={sheet==="置顶消息"} class:searchSheet={sheet==="搜索消息"} role="dialog" aria-modal="true" aria-label={sheet}>
<div class="row"><h2>{sheet}</h2><button aria-label="收起" title="收起" class="icon" onclick={closeSheet}><Icon name="X"/></button></div>
{#if sheet==="茶室菜单"}
{#if room?.ready && room.canRead && room.channelAnnouncement && !members}
	<button onclick={()=>{sheet="频道公告"}}>频道公告</button>
{/if}
{#if compactBar && room?.ready && room.canRead}
	<button onclick={()=>{sheet="";openThreads(true)}}>频道线程</button>
	<button onclick={()=>{sheet="";openSites(true)}}>互联友站</button>
	<button onclick={()=>{closeSheet();$options.compact=!$options.compact}}>{$options.compact?"双侧气泡排列":"单侧紧凑排列"}</button>
{/if}
{#if compactBar}
	<button onclick={()=>{closeSheet();shell.settings()}}>茶室设置</button>
{/if}
<button disabled={live.busy} onclick={()=>{closeSheet();live.retryNow()}}>重新连接</button>
{#if live.user}
{#if !joining&&room}
<label>本频道通知 <select aria-label="本频道通知" value={live.notifications[live.selected]??""} onchange={e=>{live.notifications[live.selected]=e.currentTarget.value;$notice=null}}><option value="">跟随全局</option>{#each ["与我相关","仅提及","全部消息","关闭"] as level}<option value={level}>{level}</option>{/each}</select></label>
<label>本地状态<select aria-label="本地状态" value={live.mode} onchange={e=>{stopTyping();live.write({type:"presence",mode:e.currentTarget.value as Mode})}}>{#each modes as mode,i}<option value={mode}>{["在线","暂离","勿扰","隐身"][i]}</option>{/each}</select></label>
{#if room.membership==="join"}
<button disabled={live.busy} onclick={()=>{closeSheet();void live.membership(false)}}>退出频道</button>
{:else if room.type !== "interconnect"}
<button disabled={live.busy} onclick={()=>{closeSheet();void live.membership(true)}}>加入频道</button>
{/if}
{/if}
<button onclick={()=>{live.clearDraft(live.selected);closeSheet()}}>清除本频道草稿</button>
{/if}
<button onclick={shell.exit}>退出应用</button>
{:else if sheet==="频道公告" && room?.ready && room.canRead && room.channelAnnouncement}
	{@const ann = room.channelAnnouncement}
	{@const annUrl = safeExternalUrl(ann.link?.url)}
	<article class="announcement-full">
		<h3>{ann.title}</h3>
		<small title={new Date(ann.updatedAt).toLocaleString("zh-CN")}>
			更新于 {relativeTime(ann.updatedAt)}（{new Date(ann.updatedAt).toLocaleString("zh-CN")}）
		</small>
		<p class="announcement-body">{ann.body}</p>
		{#if annUrl && ann.link}
			<a class="guide-link" href={annUrl} target="_blank" rel="noopener noreferrer">
				<span>{ann.link.label}</span>
				<Icon name="ExternalLink" />
			</a>
		{/if}
	</article>
{:else if sheet==="置顶消息"&&room?.ready}
{#each pins as entry (entry.id)}
<article><small>{person(entry.sender)} · {room.name} · {new Date(entry.time).toLocaleString()}</small>
<p>{pinText(entry)}</p><div class="row"><button disabled={entry.type==="redacted"} onclick={()=>locate(entry.id)}>定位消息</button>
{#if room.pinList?.canPin}<button disabled={room.pinBusy} onclick={()=>live.refreshPins(entry.id)}>取消置顶</button>{/if}</div></article>
{:else}<p>{room.pinError||"暂无置顶消息"}</p>{/each}
{:else if sheet==="消息详情"&&detailsMsg&&room?.ready}
	<dl class="details-list">
		<dt>发送者</dt>
		<dd>{person(detailsMsg.sender)}（{detailsMsg.sender}）</dd>
		<dt>频道</dt>
		<dd>{room.name}{detailsMsg.threadRoot ? " · 线程回复" : ""}</dd>
		<dt>消息类型</dt>
		<dd>{detailsMsg.withdrawn ? "已撤回" : detailsMsg.sticker ? "贴纸" : detailsMsg.media ? "图片/媒体" : "文字消息"}</dd>
		<dt>发送时间</dt>
		<dd>{new Date(detailsMsg.time).toLocaleString("zh-CN")}</dd>
		{#if detailsMsg.editedAt}
			<dt>最后编辑</dt>
			<dd>{new Date(detailsMsg.editedAt).toLocaleString("zh-CN")}</dd>
		{/if}
		<dt>事件标识</dt>
		<dd><code>{detailsMsg.id}</code></dd>
	</dl>
{:else if sheet==="茶室规则"}<p>欢迎来到夜虫客栈茶室公开 Beta。请尊重每位茶友，友善交流，勿发布隐私信息、账号凭据、垃圾广告或违法违规内容。遇到违规消息可通过消息菜单提交举报。</p>
{:else if sheet==="隐私说明"}<p>茶室复用主站 Waline 账号身份，消息与基础资料保存于独立茶室服务器，频道成员可见，站内公开频道支持游客只读；输入状态与已读回执仅用于频道内实时展示。</p>
{:else if sheet==="搜索消息" && room?.ready}
	<SearchModal
		currentChannel={room.id}
		{channelNames}
		bind:state={searchState}
		onSearch={(params, signal) => live.search(params, signal)}
		onJump={jumpFromSearch}
		onClose={closeSheet}
	/>
{:else if sheet==="举报消息" && reportDraft}
	<form class="gov-form" onsubmit={(e) => { e.preventDefault(); void submitReportForm(); }}>
		<p class="gov-hint">举报将持久化提交给站长核对。举报不会自动处罚成员，也不会向被举报者披露你的身份。</p>
		<label>
			<span>举报分类</span>
			<select bind:value={reportDraft.category} disabled={reportDraft.busy}>
				{#each Object.entries(reportCategoryLabels) as [k, label]}
					<option value={k}>{label}</option>
				{/each}
			</select>
		</label>
		<label>
			<span>简短补充（可选，最多 200 字）</span>
			<textarea rows="3" maxlength="200" bind:value={reportDraft.note} disabled={reportDraft.busy} placeholder="简要说明违规情况…"></textarea>
		</label>
		{#if reportDraft.error}<p class="gov-err" role="alert">{reportDraft.error}</p>{/if}
		<div class="row gov-actions">
			<button type="button" onclick={closeSheet} disabled={reportDraft.busy}>取消</button>
			<button type="submit" class="primary" disabled={reportDraft.busy}>{reportDraft.busy ? "提交中…" : "提交举报"}</button>
		</div>
	</form>
{:else if sheet==="管理确认" && modDialog}
	<form class="gov-form" onsubmit={(e) => { e.preventDefault(); void executeModDialog(); }}>
		<h3>{modActionTitle(modDialog.action)}</h3>
		<dl class="details-list">
			<dt>操作对象</dt>
			<dd>{modDialog.targetLabel}{#if modDialog.targetMxid && !modDialog.targetLabel.includes(modDialog.targetMxid)}（<code>{modDialog.targetMxid}</code>）{/if}</dd>
			{#if modDialog.eventId}
				<dt>事件标识</dt>
				<dd><code>{modDialog.eventId}</code></dd>
			{/if}
		</dl>
		{#if ["mute", "unmute", "ban", "unban"].includes(modDialog.action)}
			<fieldset class="gov-scope">
				<legend>作用范围（必选，默认整个本站茶室）</legend>
				<label class="radio-row">
					<input type="radio" name="modScope" value="site" bind:group={modDialog.scope} disabled={modDialog.busy} />
					<span>整个本站茶室（全站优先生效）</span>
				</label>
				{#if modDialog.channel}
					<label class="radio-row">
						<input type="radio" name="modScope" value="channel" bind:group={modDialog.scope} disabled={modDialog.busy} />
						<span>仅当前频道（{modDialog.channelName || modDialog.channel}，不影响另一频道）</span>
					</label>
				{/if}
			</fieldset>
		{/if}
		{#if modDialog.action === "mute" || modDialog.action === "ban"}
			<label>
				<span>生效期限</span>
				<select bind:value={modDialog.durationSec} disabled={modDialog.busy}>
					<option value="600">10 分钟</option>
					<option value="3600">1 小时</option>
					<option value="86400">24 小时</option>
					<option value="604800">7 天</option>
					<option value="">永久（直至手动解除）</option>
				</select>
			</label>
		{/if}
		<div class="gov-impact" role="note">
			{#if modDialog.action === "mute"}
				禁言允许继续阅读，但禁止发言、编辑、线程、上传与回应；频道与全站独立生效，解除一层不会清除另一层。
			{:else if modDialog.action === "ban"}
				封禁禁止对应范围成员访问及重新加入；全站封禁立即撤销全部茶室会话且禁止重新交换，不影响主站 Waline 账号。公开游客频道内容仍可能被匿名访客读取。
			{:else if modDialog.action === "unmute" || modDialog.action === "unban"}
				仅解除所选范围（{modDialog.scope === "site" ? "整个本站茶室" : `仅频道 ${modDialog.channelName || modDialog.channel}`}）的限制，另一层的生效限制不会被清除。
			{:else if modDialog.action === "force_logout"}
				将立即注销该成员在茶室的全部活跃设备会话（含 WebSocket），不影响主站 Waline 账号，可重新登录。
			{:else if modDialog.action === "matrix_redact"}
				将调用 Matrix 房间撤回权限撤回原消息（同步至房间内客户端）；若房间权限不足将被服务端拒绝。
			{:else if modDialog.action === "local_hide"}
				仅在本站茶室隐藏该消息（覆盖时间线、搜索、引用、置顶、线程、摘要与媒体读取），不会从 Matrix 或外站撤回，也不删除共享媒体，可随时恢复。
			{:else if modDialog.action === "local_restore"}
				将恢复该消息及其媒体在本站茶室的展示。
			{:else if modDialog.action === "remote_block"}
				按完整 MXID 在本站过滤该远端用户的消息、搜索、引用、置顶、线程、头像与媒体，不影响外站服务器，可随时解除。
			{:else if modDialog.action === "remote_unblock"}
				解除本站对该远端 MXID 的过滤。
			{:else if modDialog.action === "switch"}
				即将{modDialog.switchEnabled ? "开启" : "关闭"}紧急开关 <code>{modDialog.switchKey}</code>。注意：暂停互联仅作用于网关业务流，不等同于关闭 Homeserver 联邦传输，亦无法撤回已送达 Homeserver 的请求。
			{/if}
		</div>
		<label>
			<span>操作原因（必填，记入审计日志，最多 200 字）</span>
			<input type="text" maxlength="200" required bind:value={modDialog.reason} disabled={modDialog.busy} placeholder="简述原因…" />
		</label>
		{#if modDialog.error}<p class="gov-err" role="alert">{modDialog.error}</p>{/if}
		<div class="row gov-actions">
			<button type="button" onclick={closeSheet} disabled={modDialog.busy}>取消</button>
			<button type="submit" class="danger-btn" disabled={modDialog.busy}>{modDialog.busy ? "执行中…" : "确认执行"}</button>
		</div>
	</form>
{:else if sheet==="站长身份复核"}
	<form class="gov-form" onsubmit={submitOwnerReverify}>
		<p class="gov-hint">执行管理操作前需核验当前站长 Waline 凭据有效态（仅单设备短时确认，非独立二次认证）。核验失败将被拒绝，但不会打断当前聊天会话。纯 OAuth 站长或需执行全站高危操作时，请直接使用新机离线 CLI（<code>node dist/admin-cli.js</code>）。</p>
		<label>
			<span>站长 Waline 邮箱</span>
			<input type="email" required bind:value={reverifyEmail} disabled={reverifyBusy} placeholder="输入站长账号邮箱" />
		</label>
		<label>
			<span>Waline 密码</span>
			<input type="password" autocomplete="off" required bind:value={reverifyPassword} disabled={reverifyBusy} placeholder="输入密码以核验凭据" />
		</label>
		{#if reverifyError}<p class="gov-err" role="alert">{reverifyError}</p>{/if}
		<div class="row gov-actions">
			<button type="button" onclick={() => { pendingAfterReverify = null; closeSheet(); }} disabled={reverifyBusy}>取消</button>
			<button type="submit" class="primary" disabled={reverifyBusy}>{reverifyBusy ? "核验中…" : "确认核验"}</button>
		</div>
	</form>
{:else if sheet==="待处理举报" && live.isOwner}
	<div class="gov-reports">
		{#if live.reportMailStatus && !live.reportMailStatus.configured}
			<p class="gov-warn" role="status">邮件提醒未配置（当前仅启用站内通知）：{live.reportMailStatus.unavailableReason}</p>
		{:else if live.reportMailStatus}
			<p class="gov-hint">邮件提醒已启用（每 {Math.round(live.reportMailStatus.windowSeconds / 60)} 分钟最多 1 封，今日已发 {live.reportMailStatus.dayCount}/{live.reportMailStatus.dailyLimit} 封）。</p>
		{/if}
		<div class="row gov-tabs">
			{#each [["pending", "待处理"], ["resolved", "已处理"], ["dismissed", "已忽略"], ["all", "全部"]] as [st, label]}
				<button type="button" class:on={reportsFilter === st} onclick={() => void openReportsSheet(st as "pending" | "resolved" | "dismissed" | "all")}>{label}</button>
			{/each}
		</div>
		{#if reportsError}<p class="gov-err" role="alert">{reportsError}</p>{/if}
		{#if reportsLoading}
			<p class="gov-hint">正在加载举报记录…</p>
		{:else if !live.reportList.length}
			<p class="gov-hint">当前分类暂无举报记录。</p>
		{:else}
			{#each live.reportList as rep (rep.id)}
				<article class="report-item">
					<div class="row">
						<b>#{rep.id} · {reportCategoryLabels[rep.category] ?? rep.category}</b>
						<small>{channelNames[rep.channel] ?? rep.channel} · {new Date(rep.createdAt).toLocaleString("zh-CN")}</small>
					</div>
					<small class="ellipsis">被举报者：<code>{rep.targetMxid}</code> · 举报人：<code>{rep.reporterMxid}</code></small>
					<small class="ellipsis">事件：<code>{rep.eventId}</code></small>
					{#if rep.note}<p class="report-note">补充：{rep.note}</p>{/if}
					<div class="row report-actions">
						<button type="button" onclick={() => {
							const ch = rep.channel as Channel;
							closeSheet();
							if (live.selected !== ch) change(ch);
							pendingJump = { channel: ch, messageId: rep.eventId, fromSearch: false };
						}}>定位消息</button>
						{#if rep.status === "pending"}
							<button type="button" class="primary" onclick={() => void handleReportAction(rep.id, "resolved")}>标记已处理</button>
							<button type="button" onclick={() => void handleReportAction(rep.id, "dismissed")}>忽略</button>
						{:else}
							<small>状态：{rep.status === "resolved" ? "已处理" : "已忽略"}</small>
						{/if}
					</div>
				</article>
			{/each}
		{/if}
		{#if live.adminStatus}
			<details class="gov-switches">
				<summary>紧急开关（独立生效与分别恢复）</summary>
				{#if live.adminStatus.webHighRiskEnabled === false}
					<p class="gov-warn" role="status">安全限制：高危全站操作（紧急开关 / 全网撤回 / 全站封禁 / 强制下线）在网页端默认关闭，请登录新机通过离线 CLI（<code>node dist/admin-cli.js</code>）执行。</p>
				{/if}
				<p class="gov-hint">说明：暂停互联仅暂停网关互联业务流，不等同于关闭 Homeserver 联邦传输，无法撤回已送达请求。</p>
				{#each [
					{ key: "pause_new_joins", label: "暂停新成员加入", on: live.adminStatus.switches.pauseNewJoins },
					{ key: "pause_uploads", label: "暂停媒体与文件上传", on: live.adminStatus.switches.pauseUploads },
					{ key: "site_readonly", label: "全站只读", on: live.adminStatus.switches.siteReadonly },
					{ key: "pause_interconnect", label: "暂停互联业务", on: live.adminStatus.switches.pauseInterconnect },
					...live.rooms.map((ch) => ({
						key: `pause_channel:${ch.id}`,
						label: `暂停频道「${ch.name}」`,
						on: Boolean(live.adminStatus?.switches.pausedChannels[ch.id]),
					})),
				] as sw (sw.key)}
					<div class="row switch-row">
						<span>{sw.label}：<b>{sw.on ? "已开启" : "正常"}</b></span>
						<button type="button" class:danger-btn={!sw.on} onclick={() => openModDialog({ action: "switch", targetLabel: sw.label, switchKey: sw.key, switchEnabled: !sw.on })}>
							{sw.on ? "恢复正常" : "紧急开启"}
						</button>
					</div>
				{/each}
			</details>
		{/if}
	</div>
{/if}
</section>
{/if}
{#if profileMember}
	<MemberCard
		member={profileMember}
		channel={avatarChannel}
		channelName={room?.name ?? ""}
		isSelf={profileIsSelf}
		canEditBio={profileIsSelf && live.user?.membership === "active"}
		canMention={!!(room?.ready && room.canSend && !profileIsSelf && room.roster.some((m) => m.mxid === profileMember.mxid))}
		canModerate={live.isOwner && !profileIsSelf}
		sanctionStatus={memberSanctionStatus}
		sanctionLoading={memberSanctionLoading}
		accountSettingsUrl={profileIsSelf ? walineProfileUrl("zh-CN") : ""}
		onClose={closeProfile}
		onMention={mentionFromCard}
		onSaveBio={(bio) => live.saveBio(bio)}
		onLogout={profileIsSelf ? () => live.logout() : undefined}
		onModerate={(action) => openModDialog({
			action,
			targetLabel: profileMember.name,
			targetMxid: profileMember.mxid,
			channel: room?.id,
			channelName: room?.name,
		})}
	/>
{/if}
</div>
<style>
#app #guestbar{padding:12px 16px}
#app #panel .roster{display:flex;align-items:center}
#app .face{display:block;overflow:hidden;padding:0;border:none;background:none;cursor:pointer}
#app .sender-name{padding:0;margin:0;border:none;background:none;color:inherit;cursor:pointer;font:inherit}
#app .sender-name:hover{text-decoration:underline;background:none}
#app .bubble{white-space:pre-wrap;overflow-wrap:anywhere}
#app .bubble.sticker-media,#app .mine .bubble.sticker-media{background:transparent;box-shadow:none;padding:0;border-radius:0}
#app textarea{resize:vertical}
#app footer{position:relative}
#app .choices{max-height:min(190px,24cqh);overflow:auto;background:var(--field);border:1px solid var(--line);padding:8px;border-radius:12px;z-index:4;backdrop-filter:blur(20px);margin-bottom:6px}
#app .choices button{display:block;padding:6px 10px;text-align:left;border-radius:8px;overflow-wrap:anywhere}
#app .choices .chosen,#app .choices button:hover{background:var(--hover)}
#app .mention{color:var(--accent);font-weight:600;overflow-wrap:anywhere}
#app .mention-bar{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px}
#app .mention-chip{width:auto;font-size:12px;color:var(--accent);background:var(--hover);border-radius:8px;padding:2px 8px}
#app .pinSheet article{overflow-wrap:anywhere;padding:12px;border-bottom:1px solid var(--line)}
#app .pinSheet p{white-space:pre-wrap}
#app .typing-hint{max-width:140px}
@container (max-width:600px){#app .sheet.pinSheet,#app .sheet.searchSheet{position:absolute;inset:0;transform:none;width:100%;height:100%;max-height:none;max-width:none;border-radius:0}}
</style>
