<script lang="ts">
import { type MdInline, parseMessageBlocks } from "./markdown";

let {
	text,
	formatted,
	channel = "",
	eventId = "",
}: {
	text: string;
	formatted?: string;
	channel?: string;
	eventId?: string;
} = $props();

const blocks = $derived(parseMessageBlocks(text, formatted));
let copiedIdx = $state(-1);
let revealed = $state<Record<string, boolean>>({});
let brokenEmo = $state<Record<string, boolean>>({});

function copyCode(idx: number, code: string) {
	void navigator.clipboard?.writeText(code).then(() => {
		copiedIdx = idx;
		window.setTimeout(() => {
			if (copiedIdx === idx) copiedIdx = -1;
		}, 1600);
	});
}

function toggleSpoiler(key: string) {
	revealed = { ...revealed, [key]: !revealed[key] };
}
</script>

{#snippet renderInlines(nodes: MdInline[], prefix: string)}
	{#each nodes as node, idx (prefix + idx)}
		{#if node.kind === "text"}{node.text}
		{:else if node.kind === "br"}<br />
		{:else if node.kind === "strong"}<strong>{@render renderInlines(node.children, `${prefix}b${idx}-`)}</strong>
		{:else if node.kind === "em"}<em>{@render renderInlines(node.children, `${prefix}i${idx}-`)}</em>
		{:else if node.kind === "del"}<del>{@render renderInlines(node.children, `${prefix}d${idx}-`)}</del>
		{:else if node.kind === "code"}<code class="tea-inline-code">{node.text}</code>
		{:else if node.kind === "link"}<a class="tea-link" href={node.href} target="_blank" rel="noopener noreferrer" onclick={(e) => e.stopPropagation()}>{node.label}</a>
		{:else if node.kind === "sticker"}<img class="tea-inline" loading="lazy" src={node.url} alt={node.code} title={node.code} />
		{:else if node.kind === "emoticon"}
			{#if channel && eventId && !brokenEmo[node.mxc]}
				<img
					class="tea-inline"
					loading="lazy"
					src={`/api/v1/channels/${encodeURIComponent(channel)}/media?eventId=${encodeURIComponent(eventId)}&emoticon=${encodeURIComponent(node.mxc)}`}
					alt={node.alt}
					title={node.alt}
					onerror={() => {
						brokenEmo = { ...brokenEmo, [node.mxc]: true };
					}}
				/>
			{:else}
				<span class="tea-emo-fallback">{node.alt}</span>
			{/if}
		{:else if node.kind === "spoiler"}
			{@const k = `${prefix}s${idx}`}
			<button
				type="button"
				class="tea-spoiler"
				class:revealed={!!revealed[k]}
				aria-pressed={!!revealed[k]}
				title={revealed[k] ? "点击重新隐藏剧透" : node.reason ? `剧透：${node.reason}（点击查看）` : "剧透内容（点击查看）"}
				onclick={(e) => {
					e.stopPropagation();
					toggleSpoiler(k);
				}}
			>
				<span class="tea-spoiler-inner">{@render renderInlines(node.children, `${k}-`)}</span>
			</button>
		{/if}
	{/each}
{/snippet}

<div class="tea-rich">
	{#each blocks as block, bIdx (bIdx)}
		{#if block.kind === "codeBlock"}
			<div class="tea-code-block">
				<div class="tea-code-head">
					<span>{block.lang || "code"}</span>
					<button
						type="button"
						class="tea-code-copy"
						aria-label="复制代码"
						onclick={(e) => {
							e.stopPropagation();
							copyCode(bIdx, block.code);
						}}
					>
						{copiedIdx === bIdx ? "已复制" : "复制"}
					</button>
				</div>
				<pre><code>{block.code}</code></pre>
			</div>
		{:else if block.kind === "blockquote"}
			<blockquote class="tea-blockquote">{@render renderInlines(block.inlines, `q${bIdx}-`)}</blockquote>
		{:else if block.kind === "list"}
			{#if block.ordered}
				<ol class="tea-list">
					{#each block.items as li, lIdx (lIdx)}
						<li>{@render renderInlines(li, `ol${bIdx}-${lIdx}-`)}</li>
					{/each}
				</ol>
			{:else}
				<ul class="tea-list">
					{#each block.items as li, lIdx (lIdx)}
						<li>{@render renderInlines(li, `ul${bIdx}-${lIdx}-`)}</li>
					{/each}
				</ul>
			{/if}
		{:else}
			<p class="tea-para">{@render renderInlines(block.inlines, `p${bIdx}-`)}</p>
		{/if}
	{/each}
</div>
