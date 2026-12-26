<script lang="ts">
import { tick } from "svelte";
import type { Member, ThreadListItem } from "./contracts";
import FileCard from "./FileCard.svelte";
import { relativeTime } from "./format-utils";
import LinkPreviewCard from "./LinkPreviewCard.svelte";
import MediaTile from "./MediaTile.svelte";
import MemberFace from "./MemberFace.svelte";
import {
	applyFormatToTextarea,
	type FormatAction,
	safePlainText,
} from "./markdown";
import { type Channel, type Message, validText } from "./model";
import RichText from "./RichText.svelte";
import Icon from "./Symbol.svelte";
import VoiceBubble from "./VoiceBubble.svelte";

let {
	mode,
	channel,
	channelName,
	roster,
	myMxid,
	myAvatar = "",
	deviceTag,
	canSend,
	narrow,
	ctrlSend,
	// Thread list mode
	threadList,
	threadListLoading,
	threadListError,
	threadListHasMore,
	// Thread detail mode
	rootId,
	rootMessage,
	rootUnavailable,
	items,
	loading,
	error,
	hasMore,
	draft = $bindable(""),
	replyTo = $bindable<string | undefined>(undefined),
	highlightedId = "",
	sending = false,
	onBack,
	onClose,
	onOpenThread,
	onLoadMoreList,
	onLoadOlderReplies,
	onSendReply,
	onOpenProfile,
	onOpenMenu,
}: {
	mode: "threads" | "thread";
	channel: Channel;
	channelName: string;
	roster: Member[];
	myMxid?: string | null;
	myAvatar?: string;
	deviceTag?: string;
	canSend: boolean;
	narrow: boolean;
	ctrlSend: boolean;
	threadList: ThreadListItem[];
	threadListLoading: boolean;
	threadListError: string;
	threadListHasMore: boolean;
	rootId: string;
	rootMessage: Message | null;
	rootUnavailable: boolean;
	items: Message[];
	loading: boolean;
	error: string;
	hasMore: boolean;
	draft: string;
	replyTo: string | undefined;
	highlightedId?: string;
	sending?: boolean;
	onBack: () => void;
	onClose: () => void;
	onOpenThread: (rootId: string) => void;
	onLoadMoreList: () => void;
	onLoadOlderReplies: () => void;
	onSendReply: () => void;
	onOpenProfile: (mxid: string) => void;
	onOpenMenu: (e: MouseEvent | { x: number; y: number }, msg: Message) => void;
} = $props();

let threadInput = $state<HTMLTextAreaElement>();
let formatOpen = $state(false);
let moreFormatOpen = $state(false);
let threadComposing = $state(false);
let listEl = $state<HTMLDivElement>();

function person(mx: string) {
	return roster.find((p) => p.mxid === mx)?.name ?? mx;
}
function memberOf(mx: string) {
	return roster.find((p) => p.mxid === mx);
}
function quoteSnippet(id: string) {
	const t =
		id === rootMessage?.id ? rootMessage : items.find((m) => m.id === id);
	if (!t) return "查看原消息";
	if (t.withdrawn) return "原消息已撤回";
	return safePlainText(t.text, 72);
}

function applyFmt(action: FormatAction) {
	moreFormatOpen = false;
	const el = threadInput;
	const next = applyFormatToTextarea(el, draft, action, threadComposing);
	if (!next) return;
	draft = next.value;
	void tick().then(() => {
		el?.focus();
		el?.setSelectionRange(next.selectionStart, next.selectionEnd);
	});
}

function onKeydown(e: KeyboardEvent) {
	if (e.isComposing || e.keyCode === 229) return;
	if (
		e.key === "Enter" &&
		!e.shiftKey &&
		(!ctrlSend || e.ctrlKey || e.metaKey)
	) {
		e.preventDefault();
		onSendReply();
	}
}

$effect(() => {
	if (mode === "thread" && highlightedId && listEl) {
		void tick().then(() => {
			listEl
				?.querySelector(`[data-thread-event="${CSS.escape(highlightedId)}"]`)
				?.scrollIntoView({ block: "center" });
		});
	}
});
</script>

<div class="thread-panel">
	<div class="row panel-head">
		<button
			type="button"
			class="icon"
			aria-label={mode === "thread" ? "返回线程列表" : "返回成员列表"}
			title={mode === "thread" ? "返回线程列表" : "返回"}
			onclick={onBack}
		>
			<Icon name="ArrowLeft" />
		</button>
		<div class="grow">
			<b>{mode === "thread" ? "线程详情" : `频道线程 · ${channelName}`}</b>
			{#if mode === "thread"}
				<small class="countLabel">{items.length} 条已加载回复</small>
			{/if}
		</div>
		<button
			type="button"
			class="icon"
			aria-label={narrow ? "关闭抽屉" : "收起线程栏"}
			onclick={onClose}
		>
			<Icon name="X" />
		</button>
	</div>

	{#if mode === "threads"}
		<div class="thread-list">
			{#if threadListLoading && !threadList.length}
				<p class="panel-state">正在加载频道线程…</p>
			{:else if threadListError}
				<div class="panel-state">
					<p>{threadListError}</p>
					<button type="button" class="retry-btn" onclick={onLoadMoreList}>重试</button>
				</div>
			{:else if !threadList.length}
				<p class="panel-state">当前频道还没有线程，可在消息菜单中点击「开启线程」。</p>
			{:else}
				{#each threadList as entry (entry.root.id)}
					<button
						type="button"
						class="thread-list-card"
						onclick={() => onOpenThread(entry.root.id)}
					>
						<div class="thread-card-head">
							<b class="ellipsis">{entry.root.name}</b>
							<small>{entry.summary.count} 条回复</small>
						</div>
						<p class="thread-card-root">
							{entry.root.type === "redacted"
								? "原消息已撤回"
								: safePlainText(entry.root.text ?? entry.root.media?.alt ?? entry.root.file?.name ?? "[媒体]", 96)}
						</p>
						<small class="thread-card-latest ellipsis">
							最新 · {entry.summary.latestName ?? entry.summary.latestSender}：{entry.summary.latestText} · {relativeTime(entry.summary.latestTime)}
						</small>
					</button>
				{/each}
				{#if threadListHasMore}
					<button
						type="button"
						class="retry-btn"
						disabled={threadListLoading}
						onclick={onLoadMoreList}
					>
						{threadListLoading ? "加载中…" : "加载更多线程"}
					</button>
				{/if}
			{/if}
		</div>
	{:else}
		<div class="thread-scroll" bind:this={listEl}>
			{#if rootUnavailable}
				<div class="thread-root-box unavailable">
					<small>根消息不可访问或已超出历史可见范围</small>
				</div>
			{:else if rootMessage}
				{@const rp = memberOf(rootMessage.sender)}
				<div class="thread-root-box" data-thread-event={rootMessage.id}>
					{#if rootMessage.withdrawn}
						<div class="sys"><span>原消息已撤回</span></div>
					{:else}
						<div class="thread-item-head">
							<button
								type="button"
								class="sender-name"
								onclick={() => onOpenProfile(rootMessage.sender)}
							>
								<b>{rp?.name ?? rootMessage.sender}</b>
							</button>
							<time>{new Date(rootMessage.time).toLocaleString("zh-CN")}</time>
							{#if rootMessage.editedAt}<small class="edited-tag">已编辑</small>{/if}
						</div>
						<div class="thread-root-body">
							{#if rootMessage.media}
								<MediaTile
									meta={rootMessage.media}
									id={rootMessage.id}
									{channel}
									device={deviceTag}
									sticker={!!rootMessage.sticker}
								/>
							{:else if rootMessage.file}
								<FileCard meta={rootMessage.file} id={rootMessage.id} {channel} device={deviceTag} />
							{:else if rootMessage.voice}
								<VoiceBubble meta={rootMessage.voice} id={rootMessage.id} {channel} device={deviceTag} mine={rootMessage.sender === myMxid} />
							{:else}
								<RichText text={rootMessage.text} formatted={rootMessage.formatted} {channel} eventId={rootMessage.id} device={deviceTag} />
							{/if}
						</div>
					{/if}
				</div>
			{/if}

			{#if hasMore}
				<button
					type="button"
					class="retry-btn"
					disabled={loading}
					onclick={onLoadOlderReplies}
				>
					{loading ? "加载中…" : "加载更早回复"}
				</button>
			{/if}

			{#if error}
				<p class="panel-state">{error}</p>
			{/if}

			{#if loading && !items.length}
				<p class="panel-state">正在加载线程回复…</p>
			{:else if !items.length}
				<p class="panel-state">暂无回复，发送第一条线程回复吧。</p>
			{:else}
				{#each items as m (m.id)}
					{@const mp = memberOf(m.sender)}
					<div
						class="thread-reply"
						class:hit={highlightedId === m.id}
						data-thread-event={m.id}
						role="group"
						oncontextmenu={(e) => {
							if (window.getSelection()?.toString()) return;
							e.preventDefault();
							onOpenMenu(e, m);
						}}
					>
						{#if m.withdrawn}
							<div class="sys"><span>回复已撤回</span></div>
						{:else}
							<div class="thread-item-head">
								<button
									type="button"
									class="face mini"
									onclick={() => onOpenProfile(m.sender)}
								>
									<MemberFace
										mxid={m.sender}
										name={mp?.name ?? m.sender}
										avatar={mp?.avatar || (m.sender === myMxid ? myAvatar : "")}
										{channel}
									/>
								</button>
								<button
									type="button"
									class="sender-name"
									onclick={() => onOpenProfile(m.sender)}
								>
									<b>{mp?.name ?? m.sender}</b>
								</button>
								<time>{new Date(m.time).toLocaleTimeString("zh-CN")}</time>
								{#if m.editedAt}<small class="edited-tag">已编辑</small>{/if}
								<span class="grow"></span>
								<button
									type="button"
									class="icon mini-more"
									aria-label="回复操作"
									onclick={(e) => onOpenMenu(e, m)}
								>
									<Icon name="MoreHorizontal" />
								</button>
							</div>
							{#if m.reply}
								<div class="quote static"><span>↳ {quoteSnippet(m.reply)}</span></div>
							{/if}
							{#each m.mentions ?? [] as mx}
								<span class="mention" title={mx}>@{person(mx)} </span>
							{/each}
							{#if m.media}
								<MediaTile
									meta={m.media}
									id={m.id}
									{channel}
									device={deviceTag}
									sticker={!!m.sticker}
								/>
							{:else if m.file}
								<FileCard meta={m.file} id={m.id} {channel} device={deviceTag} />
							{:else if m.voice}
								<VoiceBubble meta={m.voice} id={m.id} {channel} device={deviceTag} mine={m.sender === myMxid} />
							{:else}
								<RichText text={m.text} formatted={m.formatted} {channel} eventId={m.id} device={deviceTag} />
								{#if m.previewUrls?.length}
									<LinkPreviewCard
										{channel}
										eventId={m.id}
										device={deviceTag}
										revision={m.editEventId}
									/>
								{/if}
							{/if}
						{/if}
					</div>
				{/each}
			{/if}
		</div>

		{#if canSend && rootId}
			<div class="thread-composer">
				{#if replyTo}
					<div class="row thread-reply-bar">
						<span class="grow ellipsis">引用 · {quoteSnippet(replyTo)}</span>
						<button type="button" onclick={() => (replyTo = undefined)}>取消</button>
					</div>
				{/if}
				{#if formatOpen}
					<div class="fmt-bar compact" role="toolbar" aria-label="线程格式工具栏">
						<button type="button" title="粗体" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("bold")}><b>B</b></button>
						<button type="button" title="斜体" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("italic")}><i>I</i></button>
						<button type="button" title="删除线" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("strike")}><s>S</s></button>
						<button type="button" title="行内代码" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("code")}>`c`</button>
						<button type="button" title="代码块" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("codeBlock")}>{"{}"}</button>
						<button type="button" title="引用" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("quote")}>&gt;</button>
						<button type="button" title="剧透" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("spoiler")}>||</button>
						<div class="fmt-more-wrap">
							<button
								type="button"
								class="fmt-more-btn"
								class:active={moreFormatOpen}
								aria-label="更多格式"
								aria-haspopup="menu"
								aria-expanded={moreFormatOpen}
								onmousedown={(e) => e.preventDefault()}
								onclick={() => { moreFormatOpen = !moreFormatOpen; }}
							>
								更多 ▾
							</button>
							{#if moreFormatOpen}
								<div class="fmt-more-menu" role="menu" aria-label="线程更多格式选项">
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("heading")}><b>H</b><span>标题</span><small>##</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("list")}><b>•</b><span>列表</span><small>-</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("taskList")}><b>☑</b><span>任务</span><small>- [ ]</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("table")}><b>⊞</b><span>表格</span><small>| |</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("link")}><b>↗</b><span>链接</span><small>[]()</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("highlight")}><mark class="tea-mark">H</mark><span>高亮</span><small>==</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("underline")}><u>U</u><span>下划线</span><small>&lt;u&gt;</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("sup")}><span>x<sup>2</sup></span><span>上标</span><small>^</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("sub")}><span>H<sub>2</sub></span><span>下标</span><small>~</small></button>
									<button type="button" role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={() => applyFmt("hr")}><b>—</b><span>分割线</span><small>---</small></button>
								</div>
							{/if}
						</div>
					</div>
				{/if}
				<textarea
					bind:this={threadInput}
					rows="2"
					aria-label="线程回复"
					placeholder="回复此线程…"
					disabled={sending}
					bind:value={draft}
					oncompositionstart={() => { threadComposing = true; }}
					oncompositionend={() => { threadComposing = false; }}
					onkeydown={onKeydown}
				></textarea>
				<div class="row thread-tool">
					<button
						type="button"
						class="icon"
						class:active={formatOpen}
						aria-label="格式工具栏"
						title="格式工具栏"
						onclick={() => {
							formatOpen = !formatOpen;
							if (!formatOpen) moreFormatOpen = false;
						}}
					>
						<Icon name="Type" />
					</button>
					<span class="grow"></span>
					<button
						type="button"
						class="thread-send"
						disabled={sending || !validText(draft)}
						onclick={onSendReply}
					>
						{sending ? "发送中" : "回复线程"}
					</button>
				</div>
			</div>
		{/if}
	{/if}
</div>
