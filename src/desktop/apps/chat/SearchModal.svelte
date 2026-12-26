<script lang="ts">
import type { SearchHit, SearchResponse } from "./contracts";
import type { Channel } from "./model";
import Icon from "./Symbol.svelte";

export interface SearchFilterState {
	q: string;
	scope: "current" | "all";
	sender: string;
	fromDate: string;
	toDate: string;
	kind: "all" | "text" | "media" | "file" | "voice" | "thread";
	response: SearchResponse | null;
	items: SearchHit[];
}

let {
	currentChannel,
	channelNames,
	state: searchState = $bindable(),
	onSearch,
	onJump,
	onClose,
}: {
	currentChannel: Channel;
	channelNames: Record<string, string>;
	state: SearchFilterState;
	onSearch: (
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
	) => Promise<SearchResponse>;
	onJump: (hit: SearchHit) => void;
	onClose: () => void;
} = $props();

let loading = $state(false);
let error = $state("");
let controller: AbortController | undefined;

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "本地时区";

function parseDateBounds() {
	let from: number | undefined;
	let to: number | undefined;
	if (searchState.fromDate) {
		const [y, m, d] = searchState.fromDate.split("-").map(Number);
		from = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
	}
	if (searchState.toDate) {
		const [y, m, d] = searchState.toDate.split("-").map(Number);
		to = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
	}
	return { from, to };
}

function cancel() {
	controller?.abort();
	controller = undefined;
	loading = false;
}

async function run(append = false) {
	const { from, to } = parseDateBounds();
	if (from !== undefined && to !== undefined && from > to) {
		error = "开始日期不能晚于结束日期";
		return;
	}
	if (
		!searchState.q.trim() &&
		!searchState.sender.trim() &&
		from === undefined &&
		to === undefined &&
		searchState.kind === "all"
	) {
		error = "请输入关键词或选择至少一项筛选条件";
		return;
	}
	cancel();
	const abort = new AbortController();
	controller = abort;
	loading = true;
	error = "";
	try {
		const res = await onSearch(
			{
				q: searchState.q.trim(),
				channels: searchState.scope === "all" ? "all" : currentChannel,
				sender: searchState.sender.trim(),
				from,
				to,
				kind: searchState.kind,
				cursor: append
					? (searchState.response?.nextCursor ?? undefined)
					: undefined,
			},
			abort.signal,
		);
		if (abort.signal.aborted) return;
		searchState.response = res;
		if (append) {
			const seen = new Set(
				searchState.items.map((x) => `${x.channelId}:${x.id}`),
			);
			searchState.items = [
				...searchState.items,
				...res.items.filter((x) => !seen.has(`${x.channelId}:${x.id}`)),
			];
		} else {
			searchState.items = res.items;
		}
	} catch (e) {
		if (!abort.signal.aborted) {
			error = e instanceof Error ? e.message : "搜索失败，请稍后重试";
		}
	} finally {
		if (controller === abort) {
			controller = undefined;
			loading = false;
		}
	}
}

function highlightParts(
	text: string,
	q: string,
): { text: string; hit: boolean }[] {
	const needle = q.trim();
	if (!needle) return [{ text, hit: false }];
	const lower = text.toLowerCase();
	const nLower = needle.toLowerCase();
	const out: { text: string; hit: boolean }[] = [];
	let i = 0;
	while (i < text.length) {
		const idx = lower.indexOf(nLower, i);
		if (idx === -1) {
			out.push({ text: text.slice(i), hit: false });
			break;
		}
		if (idx > i) out.push({ text: text.slice(i, idx), hit: false });
		out.push({ text: text.slice(idx, idx + needle.length), hit: true });
		i = idx + needle.length;
	}
	return out;
}
</script>

<div class="search-modal">
	<form
		class="search-form"
		onsubmit={(e) => {
			e.preventDefault();
			void run(false);
		}}
	>
		<div class="search-row">
			<label class="search grow">
				<Icon name="Search" />
				<input
					type="search"
					aria-label="搜索关键词"
					placeholder="搜索中文、英文或 Emoji（覆盖已授权历史与线程）"
					bind:value={searchState.q}
				/>
			</label>
			<button type="submit" class="search-submit" disabled={loading}>
				{loading ? "搜索中…" : "搜索"}
			</button>
			{#if loading}
				<button type="button" class="search-cancel" onclick={cancel}>取消</button>
			{/if}
		</div>

		<div class="search-filters">
			<label>
				<span>范围</span>
				<select aria-label="搜索范围" bind:value={searchState.scope}>
					<option value="current">当前频道（{channelNames[currentChannel] ?? currentChannel}）</option>
					<option value="all">全部可读频道</option>
				</select>
			</label>
			<label>
				<span>类型</span>
				<select aria-label="消息类型" bind:value={searchState.kind}>
					<option value="all">全部类型</option>
					<option value="text">文字消息</option>
					<option value="media">图片/贴纸/附件</option>
					<option value="file">文件附件</option>
					<option value="voice">短语音</option>
					<option value="thread">线程回复</option>
				</select>
			</label>
			<label>
				<span>发送者</span>
				<input
					type="text"
					aria-label="按发送者筛选"
					placeholder="昵称或 MXID"
					bind:value={searchState.sender}
				/>
			</label>
			<label>
				<span>起始日期</span>
				<input type="date" aria-label="起始日期" bind:value={searchState.fromDate} />
			</label>
			<label>
				<span>截止日期</span>
				<input type="date" aria-label="截止日期" bind:value={searchState.toDate} />
			</label>
		</div>
		<small class="search-tz">按本地日历（{tz}，00:00:00–23:59:59）筛选；剧透内容不在摘要中直接展开。</small>
	</form>

	{#if error}
		<div class="search-state error">
			<span>{error}</span>
			<button type="button" onclick={() => void run(false)}>重试</button>
		</div>
	{/if}

	{#if searchState.response}
		{@const r = searchState.response}
		<div class="search-meta">
			<span>已扫描 {r.scannedEvents} 条事件 · 命中 {searchState.items.length} 条 · {r.elapsedMs} ms</span>
			{#if !r.complete}
				<span class="partial-tag">未扫描完更早历史</span>
			{/if}
		</div>
		{#if r.channels.some((c) => !c.complete || c.error)}
			<div class="search-channels-meta">
				{#each r.channels as ch (ch.channelId)}
					<small>
						{channelNames[ch.channelId] ?? ch.channelId}：{ch.scanned} 条
						{#if ch.oldestTime}（至 {new Date(ch.oldestTime).toLocaleDateString("zh-CN")}）{/if}
						{ch.error ? `· 部分失败(${ch.error})` : ch.complete ? "· 已查完" : "· 待续查"}
					</small>
				{/each}
			</div>
		{/if}
	{/if}

	<div class="search-results">
		{#if loading && !searchState.items.length}
			<p class="search-state">正在按当前权限检索历史消息…</p>
		{:else if searchState.response && !searchState.items.length}
			<p class="search-state">
				{searchState.response.complete
					? "未找到符合条件的历史消息"
					: "当前范围未命中，可继续搜索更早历史"}
			</p>
		{:else}
			{#each searchState.items as hit (`${hit.channelId}:${hit.id}`)}
				<button
					type="button"
					class="search-hit"
					onclick={() => {
						onJump(hit);
						onClose();
					}}
				>
					<div class="search-hit-head">
						<b>{hit.name}</b>
						<span class="tag">{channelNames[hit.channelId] ?? hit.channelId}</span>
						{#if hit.threadRoot}<span class="tag">线程</span>{/if}
						{#if hit.editedAt}<span class="tag">已编辑</span>{/if}
						<time>{new Date(hit.time).toLocaleString("zh-CN")}</time>
					</div>
					<p class="search-hit-snippet">
						{#each highlightParts(hit.snippet, searchState.q) as part}
							{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
						{/each}
					</p>
				</button>
			{/each}
		{/if}

		{#if searchState.response?.nextCursor}
			<button
				type="button"
				class="search-more"
				disabled={loading}
				onclick={() => void run(true)}
			>
				{loading ? "正在继续扫描…" : "继续搜索更早历史"}
			</button>
		{/if}
	</div>
</div>
