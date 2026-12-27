<script lang="ts">
import { onMount, tick } from "svelte";
import type { Message } from "./model";
import Icon from "./Symbol.svelte";

let {
	message,
	x,
	y,
	bounds,
	mine,
	canSend,
	canPin,
	isPinned,
	canReact,
	reactBusy,
	pinBusy,
	inThread = false,
	canReport = false,
	canModerate = false,
	canMatrixRedact = false,
	isRemoteSender = false,
	onClose,
	onReply,
	onThread,
	onCopyText,
	onCopyLink,
	onEdit,
	onReact,
	onPin,
	onDetails,
	onRedact,
	onReport,
	onAdminRedact,
	onAdminHide,
	onAdminRestore,
	onAdminBlockRemote,
}: {
	message: Message;
	x: number;
	y: number;
	bounds: { width: number; height: number };
	mine: boolean;
	canSend: boolean;
	canPin: boolean;
	isPinned: boolean;
	canReact: boolean;
	reactBusy: boolean;
	pinBusy: boolean;
	inThread?: boolean;
	canReport?: boolean;
	canModerate?: boolean;
	canMatrixRedact?: boolean;
	isRemoteSender?: boolean;
	onClose: () => void;
	onReply: () => void;
	onThread: () => void;
	onCopyText: () => void;
	onCopyLink: () => void;
	onEdit: () => void;
	onReact: (emoji: string) => void;
	onPin: () => void;
	onDetails: () => void;
	onRedact: () => void;
	onReport?: () => void;
	onAdminRedact?: () => void;
	onAdminHide?: () => void;
	onAdminRestore?: () => void;
	onAdminBlockRemote?: () => void;
} = $props();

let menuEl = $state<HTMLDivElement>();
let confirmRedact = $state(false);
let left = $state(0);
let top = $state(0);

const emojis = ["👍", "❤️", "😂", "🎉", "😮", "😢"];

onMount(() => {
	void tick().then(() => {
		const w = menuEl?.offsetWidth ?? 220;
		const h = menuEl?.offsetHeight ?? 300;
		const pad = 10;
		left = Math.max(pad, Math.min(x, Math.max(pad, bounds.width - w - pad)));
		top = Math.max(pad, Math.min(y, Math.max(pad, bounds.height - h - pad)));
		menuEl?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
	});
});
</script>

<button
	type="button"
	class="menu-scrim"
	aria-label="关闭消息菜单"
	onclick={onClose}
	oncontextmenu={(e) => {
		e.preventDefault();
		onClose();
	}}
></button>
<div
	bind:this={menuEl}
	class="msg-menu"
	role="menu"
	aria-label="消息操作菜单"
	style:left={`${left}px`}
	style:top={`${top}px`}
>
	{#if canSend && canReact && !message.withdrawn}
		<div class="msg-menu-reacts reactions" role="group" aria-label="快捷表情回应">
			{#each emojis as emoji}
				<button
					type="button"
					disabled={reactBusy}
					onclick={() => {
						onReact(emoji);
						onClose();
					}}
				>
					{emoji}
				</button>
			{/each}
		</div>
	{/if}

	{#if canSend && message.replyable && !message.withdrawn}
		<button type="button" role="menuitem" onclick={() => { onReply(); onClose(); }}>
			<Icon name="Reply" /><span>回复</span>
		</button>
	{/if}

	{#if !inThread && !message.withdrawn}
		<button type="button" role="menuitem" onclick={() => { onThread(); onClose(); }}>
			<Icon name="MessageSquare" />
			<span>{message.thread?.count ? `查看线程 (${message.thread.count})` : "开启线程"}</span>
		</button>
	{/if}

	{#if message.text && !message.withdrawn}
		<button type="button" role="menuitem" onclick={() => { onCopyText(); onClose(); }}>
			<Icon name="Copy" /><span>复制文字</span>
		</button>
	{/if}

	<button type="button" role="menuitem" onclick={() => { onCopyLink(); onClose(); }}>
		<Icon name="Link" /><span>复制消息链接</span>
	</button>

	{#if mine && message.canEdit && !message.withdrawn}
		<button type="button" role="menuitem" onclick={() => { onEdit(); onClose(); }}>
			<Icon name="Pencil" /><span>编辑消息</span>
		</button>
	{/if}

	{#if canPin && !message.withdrawn && !inThread}
		<button type="button" role="menuitem" disabled={pinBusy} onclick={() => { onPin(); onClose(); }}>
			<Icon name="Pin" /><span>{isPinned ? "取消置顶" : "置顶"}</span>
		</button>
	{/if}

	<button type="button" role="menuitem" onclick={() => { onDetails(); onClose(); }}>
		<Icon name="Info" /><span>消息详情</span>
	</button>

	{#if canReport && !message.withdrawn && !message.localHidden && onReport}
		<button type="button" role="menuitem" onclick={() => { onReport(); onClose(); }}>
			<Icon name="Flag" /><span>举报消息</span>
		</button>
	{/if}

	{#if canModerate && !message.withdrawn}
		<div class="msg-menu-sep"></div>
		{#if message.localHidden && onAdminRestore}
			<button type="button" role="menuitem" onclick={() => { onAdminRestore(); onClose(); }}>
				<Icon name="Eye" /><span>恢复本站显示</span>
			</button>
		{:else if !message.localHidden}
			{#if canMatrixRedact && onAdminRedact}
				<button type="button" role="menuitem" class="danger" onclick={() => { onAdminRedact(); onClose(); }}>
					<Icon name="X" /><span>Matrix 撤回消息</span>
				</button>
			{/if}
			{#if onAdminHide}
				<button type="button" role="menuitem" class="danger" onclick={() => { onAdminHide(); onClose(); }}>
					<Icon name="EyeOff" /><span>本站隐藏消息</span>
				</button>
			{/if}
			{#if isRemoteSender && onAdminBlockRemote}
				<button type="button" role="menuitem" class="danger" onclick={() => { onAdminBlockRemote(); onClose(); }}>
					<Icon name="Shield" /><span>屏蔽远端用户</span>
				</button>
			{/if}
		{/if}
	{/if}

	{#if mine && (message.canRedact || message.txn) && !message.withdrawn && !message.localHidden}
		<div class="msg-menu-sep"></div>
		{#if !confirmRedact}
			<button
				type="button"
				role="menuitem"
				class="danger"
				onclick={() => (confirmRedact = true)}
			>
				<Icon name="X" /><span>撤回消息</span>
			</button>
		{:else}
			<button
				type="button"
				role="menuitem"
				class="danger confirm"
				onclick={() => {
					onRedact();
					onClose();
				}}
			>
				<Icon name="X" /><span>再次点击确认撤回</span>
			</button>
		{/if}
	{/if}
</div>
