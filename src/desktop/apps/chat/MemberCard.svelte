<script lang="ts">
import { onMount, tick } from "svelte";
import type { Member, MemberSanctionSummary } from "./contracts";
import {
	accentVar,
	badgeTone,
	relativeTime,
	safeExternalUrl,
	statusIndex,
	statusLabel,
	validateBioInput,
} from "./format-utils";
import MemberFace from "./MemberFace.svelte";
import Icon from "./Symbol.svelte";

let {
	member,
	channel,
	isSelf,
	canEditBio = true,
	canMention,
	canModerate = false,
	channelName = "",
	sanctionStatus = null,
	sanctionLoading = false,
	accountSettingsUrl = "",
	onClose,
	onMention,
	onSaveBio,
	onLogout,
	onModerate,
}: {
	member: Member;
	channel: string;
	isSelf: boolean;
	canEditBio?: boolean;
	canMention: boolean;
	canModerate?: boolean;
	channelName?: string;
	sanctionStatus?: MemberSanctionSummary | null;
	sanctionLoading?: boolean;
	accountSettingsUrl?: string;
	onClose: () => void;
	onMention: (mxid: string) => void;
	onSaveBio: (
		bio: string,
	) => Promise<{ ok: boolean; error?: string; conflictBio?: string }>;
	onLogout?: () => Promise<{ ok: boolean; error?: string }>;
	onModerate?: (
		action:
			| "mute"
			| "unmute"
			| "ban"
			| "unban"
			| "force_logout"
			| "remote_block"
			| "remote_unblock",
	) => void;
} = $props();

let dialog = $state<HTMLDivElement>();
let closeBtn = $state<HTMLButtonElement>();
let bioInput = $state<HTMLInputElement>();
let editingBio = $state(false);
let bioDraft = $state("");
let bioBusy = $state(false);
let bioError = $state("");
let copied = $state(false);
let logoutBusy = $state(false);
let logoutError = $state("");

const sIdx = $derived(statusIndex(member.status));
const personalUrl = $derived(safeExternalUrl(member.homepage));
const siteUrl = $derived(safeExternalUrl(member.siteUrl));
const bioCheck = $derived(validateBioInput(bioDraft));
const hasMoreInfo = $derived(
	Boolean(
		member.mxid ||
			member.joinedAt ||
			member.lastActiveAt ||
			member.source === "matrix",
	),
);

$effect(() => {
	void member.mxid;
	editingBio = false;
	bioError = "";
	copied = false;
	logoutBusy = false;
	logoutError = "";
});

async function handleLogout() {
	if (!isSelf || !onLogout || logoutBusy) return;
	logoutBusy = true;
	logoutError = "";
	try {
		const res = await onLogout();
		if (res.ok) {
			onClose();
		} else {
			logoutError = res.error ?? "退出茶室失败，请稍后重试";
		}
	} finally {
		logoutBusy = false;
	}
}

function startEdit() {
	bioDraft = member.bio ?? "";
	bioError = "";
	editingBio = true;
	void tick().then(() => bioInput?.focus());
}

function cancelEdit() {
	editingBio = false;
	bioError = "";
}

async function submitBio(clear = false) {
	if (bioBusy) return;
	const value = clear ? "" : bioCheck.normalized;
	if (!clear && !bioCheck.ok) {
		bioError = bioCheck.error;
		return;
	}
	bioBusy = true;
	bioError = "";
	try {
		const res = await onSaveBio(value);
		if (res.ok) {
			editingBio = false;
			bioDraft = value;
		} else {
			if (res.conflictBio !== undefined) bioDraft = res.conflictBio;
			bioError = res.error ?? "签名保存失败";
		}
	} finally {
		bioBusy = false;
	}
}

async function copyMxid() {
	try {
		await navigator.clipboard.writeText(member.mxid);
		copied = true;
		setTimeout(() => (copied = false), 1800);
	} catch {
		copied = false;
	}
}

onMount(() => {
	closeBtn?.focus();
});
</script>

<button class="scrim card-shade" aria-label="收起名片" onclick={onClose}></button>
<div
	id="profile"
	bind:this={dialog}
	role="dialog"
	aria-modal="true"
	aria-label={`${member.name} 的成员名片`}
	tabindex="-1"
	style:--site-accent={accentVar(member.siteAccent)}
>
	<div class="cover" class:tinted={!!member.siteAccent}>
		<svg viewBox="0 0 350 96" preserveAspectRatio="none" aria-hidden="true">
			<circle cx="255" cy="34" r="22" fill="#fff6c1" />
			<path fill="currentColor" opacity=".45" d="M0 53L102 22 224 65 350 24V96H0Z" />
			<path fill="currentColor" opacity=".65" d="M0 76L98 50 189 84 291 44 350 66V96H0Z" />
		</svg>
		<button bind:this={closeBtn} class="icon" aria-label="收起名片" title="收起名片" onclick={onClose}>
			<Icon name="X" />
		</button>
	</div>

	<div class="details">
		<div class="bio">
			<span class={`portrait s${sIdx}`}>
				<MemberFace mxid={member.mxid} name={member.name} avatar={member.avatar} {channel} />
			</span>
			<div class="grow profile-head">
				<div class="profile-name-row">
					<h2 class="profile-name">{member.name}</h2>
					{#if isSelf}<em>我</em>{/if}
				</div>
				{#if member.badges?.length}
					<div class="badge-list">
						{#each member.badges as b}
							<span class={`tea-badge ${badgeTone(b.kind)}`} title={b.scope ? `${b.label} · ${b.scope}` : b.label}>
								{b.label}{#if b.scope}<small>· {b.scope}</small>{/if}
							</span>
						{/each}
					</div>
				{/if}
				<p class={`state s${sIdx}`}>
					{statusLabel(member.status)}
					{#if member.siteName}
						· <span class="site-chip">{member.siteName}</span>
					{:else if member.source === "matrix"}
						· 未知站点
					{/if}
				</p>
			</div>
		</div>

		{#if editingBio}
			<form class="bio-editor" onsubmit={(e) => { e.preventDefault(); void submitBio(false); }}>
				<label class="sr-only" for="tea-bio-input">个性签名</label>
				<input
					id="tea-bio-input"
					bind:this={bioInput}
					type="text"
					placeholder="写一句单行签名（最多 80 字）"
					disabled={bioBusy}
					bind:value={bioDraft}
				/>
				<div class="bio-editor-bar">
					<small class:over={!bioCheck.ok}>{bioCheck.count}/80</small>
					<span class="grow"></span>
					{#if member.bio}
						<button type="button" class="bio-btn" disabled={bioBusy} onclick={() => void submitBio(true)}>清空签名</button>
					{/if}
					<button type="button" class="bio-btn" disabled={bioBusy} onclick={cancelEdit}>取消</button>
					<button type="submit" class="bio-btn primary" disabled={bioBusy || !bioCheck.ok}>保存</button>
				</div>
				{#if bioError}<p class="bio-err" role="alert">{bioError}</p>{/if}
			</form>
		{:else}
			{#if member.bio}
				<div class="profile-bio">
					<p class="bio-text">{member.bio}</p>
					{#if isSelf && canEditBio}
						<button class="bio-edit-trigger" aria-label="编辑签名" title="编辑签名" onclick={startEdit}>
							<Icon name="Pencil" /> 编辑签名
						</button>
					{/if}
				</div>
			{:else if isSelf && canEditBio}
				<div class="bio-add-row">
					<button class="bio-edit-trigger" onclick={startEdit}>
						<Icon name="Pencil" /> 添加个性签名
					</button>
				</div>
			{/if}
		{/if}

		{#if personalUrl}
			<a class="origin" href={personalUrl} target="_blank" rel="noopener noreferrer">
				<span class="roomicon"><Icon name="ExternalLink" /></span>
				<span class="grow">
					<b>个人主页</b>
					<small class="ellipsis">{personalUrl.replace(/^https?:\/\//, "")}</small>
				</span>
			</a>
		{/if}

		{#if siteUrl && member.siteName}
			<a class="origin origin-site" href={siteUrl} target="_blank" rel="noopener noreferrer">
				<span class="roomicon sky"><Icon name="Globe" /></span>
				<span class="grow">
					<b>所属站点 · {member.siteName}</b>
					<small class="ellipsis">{siteUrl.replace(/^https?:\/\//, "")}</small>
				</span>
			</a>
		{/if}

		{#if hasMoreInfo}
			<details class="more-info">
				<summary>更多资料</summary>
				{#if member.mxid}
					<div class="row">
						<span class="info-label">完整 MXID</span>
						<div class="mxid-row">
							<code class="ellipsis" title={member.mxid}>{member.mxid}</code>
							<button type="button" class="copy-btn" aria-label="复制完整 MXID" onclick={copyMxid}>
								<Icon name="Copy" /> {copied ? "已复制" : "复制"}
							</button>
						</div>
					</div>
				{/if}
				{#if member.joinedAt}
					<div class="row">
						<span class="info-label">加入茶室</span>
						<span title={new Date(member.joinedAt).toLocaleString("zh-CN")}>{relativeTime(member.joinedAt)}</span>
					</div>
				{/if}
				{#if member.lastActiveAt}
					<div class="row">
						<span class="info-label">最近活跃</span>
						<span title={new Date(member.lastActiveAt).toLocaleString("zh-CN")}>{relativeTime(member.lastActiveAt)}</span>
					</div>
				{:else if member.source === "matrix"}
					<div class="row">
						<span class="info-label">最近活跃</span>
						<span>未知</span>
					</div>
				{/if}
			</details>
		{/if}

		{#if isSelf}
			<div class="self-account-actions" role="region" aria-label="本人账户操作">
				{#if accountSettingsUrl}
					<a
						class="self-act-btn"
						href={accountSettingsUrl}
						target="_blank"
						rel="noopener noreferrer"
					>
						<Icon name="ExternalLink" />
						<span>账号设置</span>
					</a>
				{/if}
				{#if onLogout}
					<button
						type="button"
						class="self-act-btn danger"
						disabled={logoutBusy}
						onclick={() => void handleLogout()}
					>
						<Icon name="LogOut" />
						<span>{logoutBusy ? "正在退出…" : "退出茶室"}</span>
					</button>
				{/if}
			</div>
			{#if logoutError}
				<p class="bio-err" role="alert">{logoutError}</p>
			{/if}
		{/if}

		{#if canMention}
			<button class="act" onclick={() => { onMention(member.mxid); onClose(); }}>
				@ 提及 {member.name}
			</button>
		{/if}

		{#if canModerate && !isSelf && onModerate}
			<div class="owner-mod-box" role="region" aria-label="站长成员管理">
				<div class="owner-mod-head">
					<Icon name="Shield" />
					<b>站长管理</b>
					{#if sanctionLoading}<small>加载中…</small>{/if}
				</div>
				{#if sanctionStatus}
					<div class="owner-mod-tags">
						{#if sanctionStatus.siteMuted}<span class="mod-pill warn">全站禁言中</span>{/if}
						{#if sanctionStatus.channelMuted}<span class="mod-pill warn">{channelName || channel}禁言中</span>{/if}
						{#if sanctionStatus.siteBanned}<span class="mod-pill danger">全站封禁中</span>{/if}
						{#if sanctionStatus.channelBanned}<span class="mod-pill danger">{channelName || channel}封禁中</span>{/if}
						{#if sanctionStatus.isRemoteBlocked}<span class="mod-pill danger">远端已屏蔽</span>{/if}
						{#if !sanctionStatus.effectiveMuted && !sanctionStatus.effectiveBanned && !sanctionStatus.isRemoteBlocked}
							<small>当前无生效限制</small>
						{/if}
					</div>
				{/if}
				{#if member.source === "tea"}
					<div class="owner-mod-actions">
						<button type="button" class="mod-btn" onclick={() => onModerate("mute")}>禁言</button>
						{#if sanctionStatus?.siteMuted || sanctionStatus?.channelMuted}
							<button type="button" class="mod-btn" onclick={() => onModerate("unmute")}>解除禁言</button>
						{/if}
						<button type="button" class="mod-btn danger" onclick={() => onModerate("ban")}>封禁</button>
						{#if sanctionStatus?.siteBanned || sanctionStatus?.channelBanned}
							<button type="button" class="mod-btn" onclick={() => onModerate("unban")}>解除封禁</button>
						{/if}
						<button type="button" class="mod-btn danger" onclick={() => onModerate("force_logout")}>强制注销全部会话</button>
					</div>
				{:else}
					<div class="owner-mod-actions">
						{#if sanctionStatus?.isRemoteBlocked}
							<button type="button" class="mod-btn" onclick={() => onModerate("remote_unblock")}>解除远端屏蔽</button>
						{:else}
							<button type="button" class="mod-btn danger" onclick={() => onModerate("remote_block")}>按完整 MXID 屏蔽</button>
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
