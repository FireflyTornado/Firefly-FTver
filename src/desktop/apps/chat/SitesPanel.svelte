<script lang="ts">
import { onMount } from "svelte";
import type { Directory, FriendSite, Member } from "./contracts";
import { accentVar, countGraphemes, safeExternalUrl } from "./format-utils";
import Icon from "./Symbol.svelte";

let {
	directory,
	loading,
	error,
	roster,
	narrow,
	onBack,
	onClose,
	onRetry,
	onOpenOwner,
}: {
	directory: Directory | null;
	loading: boolean;
	error: string;
	roster: Member[];
	narrow: boolean;
	onBack: () => void;
	onClose: () => void;
	onRetry: () => void;
	onOpenOwner: (mxid: string) => void;
} = $props();

let backBtn = $state<HTMLButtonElement>();
let expanded = $state<Record<string, boolean>>({});

const sites = $derived(directory?.sites ?? []);
const guideUrl = $derived(safeExternalUrl(directory?.joinGuideUrl));

function visibleOwner(site: FriendSite): Member | undefined {
	if (!site.ownerMxid) return undefined;
	return roster.find((m) => m.mxid === site.ownerMxid);
}

function isLongBio(bio: string): boolean {
	return countGraphemes(bio) > 26;
}

function toggleBio(key: string) {
	expanded = { ...expanded, [key]: !expanded[key] };
}

onMount(() => {
	backBtn?.focus();
});
</script>

<div class="sites-view">
	<div class="row sites-head">
		<button bind:this={backBtn} class="icon" aria-label="返回成员列表" title="返回成员列表" onclick={onBack}>
			<Icon name="ArrowLeft" />
		</button>
		<b class="grow">互联友站 <small>{sites.length}</small></b>
		{#if narrow}
			<button class="icon" aria-label="收起抽屉" title="收起抽屉" onclick={onClose}>
				<Icon name="X" />
			</button>
		{/if}
	</div>

	{#if guideUrl}
		<a class="guide-link" href={guideUrl} target="_blank" rel="noopener noreferrer">
			<span>加入指南</span>
			<Icon name="ExternalLink" />
		</a>
	{/if}

	{#if loading && !sites.length}
		<p class="panel-state">正在加载互联友站…</p>
	{:else if error && !sites.length}
		<div class="panel-state">
			<p>{error}</p>
			<button class="retry-btn" onclick={onRetry}>重新加载</button>
		</div>
	{:else if !sites.length}
		<p class="panel-state">暂未配置互联友站</p>
	{:else}
		<ul class="site-list" aria-label="互联友站列表">
			{#each sites as site (site.key)}
				{@const url = safeExternalUrl(site.url)}
				{@const owner = visibleOwner(site)}
				{@const open = !!expanded[site.key]}
				<li class="site-row" style:--site-accent={accentVar(site.accent)}>
					<span class="site-avatar" aria-hidden="true">
						{#if site.avatar}
							<img src={site.avatar} alt="" loading="lazy" />
						{:else}
							<span>{Array.from(site.name)[0] ?? "茶"}</span>
						{/if}
					</span>

					<div class="site-body grow">
						<div class="site-top">
							{#if url}
								<a class="site-name" href={url} target="_blank" rel="noopener noreferrer">{site.name}</a>
							{:else}
								<span class="site-name">{site.name}</span>
							{/if}
							{#if site.local}
								<span class="site-flag local">本站</span>
							{:else if site.status === "connected"}
								<span class="site-flag connected">已联通</span>
							{:else}
								<span class="site-flag">示例友站</span>
							{/if}
						</div>

						{#if site.ownerName || site.ownerTitle}
							<div class="site-owner-line">
								{#if owner}
									<button
										type="button"
										class="site-owner-btn"
										onclick={() => onOpenOwner(owner.mxid)}
									>
										{site.ownerTitle || "站长"} · {owner.name}
									</button>
								{:else}
									<span class="site-owner-text">
										{site.ownerTitle || "站长"} · {site.ownerName}
									</span>
								{/if}
							</div>
						{/if}

						{#if site.bio}
							<p class="site-bio" class:expanded={open}>{site.bio}</p>
							{#if isLongBio(site.bio)}
								<button
									type="button"
									class="bio-more-btn"
									aria-expanded={open}
									onclick={() => toggleBio(site.key)}
								>
									{open ? "收起简介" : "展开简介"}
								</button>
							{/if}
						{/if}
					</div>

					{#if url}
						<a
							class="icon site-ext"
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							aria-label={`访问 ${site.name}`}
							title={`访问 ${site.name}`}
						>
							<Icon name="ExternalLink" />
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>
