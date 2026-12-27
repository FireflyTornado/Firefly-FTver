<script lang="ts">
import { highlightCode } from "./code-highlight";
import InlineEmoticon from "./InlineEmoticon.svelte";
import { type MdBlock, type MdInline, parseMessageBlocks } from "./markdown";

let {
	text,
	formatted,
	channel = "",
	eventId = "",
	device = "",
}: {
	text: string;
	formatted?: string;
	channel?: string;
	eventId?: string;
	device?: string;
} = $props();

const blocks = $derived(parseMessageBlocks(text, formatted));
let copiedKey = $state("");
let revealed = $state<Record<string, boolean>>({});

function copyCode(key: string, code: string) {
	void navigator.clipboard?.writeText(code).then(() => {
		copiedKey = key;
		window.setTimeout(() => {
			if (copiedKey === key) copiedKey = "";
		}, 1600);
	});
}

function toggleSpoiler(key: string) {
	revealed = { ...revealed, [key]: !revealed[key] };
}

function hostOf(href?: string): string {
	if (!href) return "";
	try {
		return new URL(href).hostname;
	} catch {
		return "";
	}
}
</script>

{#snippet renderInlines(nodes: MdInline[], prefix: string)}
	{#each nodes as node, idx (prefix + idx)}
		{#if node.kind === "text"}{node.text}
		{:else if node.kind === "br"}<br />
		{:else if node.kind === "strong"}<strong>{@render renderInlines(node.children, `${prefix}b${idx}-`)}</strong>
		{:else if node.kind === "em"}<em>{@render renderInlines(node.children, `${prefix}i${idx}-`)}</em>
		{:else if node.kind === "del"}<del>{@render renderInlines(node.children, `${prefix}d${idx}-`)}</del>
		{:else if node.kind === "u"}<u class="tea-u">{@render renderInlines(node.children, `${prefix}u${idx}-`)}</u>
		{:else if node.kind === "mark"}<mark class="tea-mark">{@render renderInlines(node.children, `${prefix}m${idx}-`)}</mark>
		{:else if node.kind === "sup"}<sup class="tea-sup">{@render renderInlines(node.children, `${prefix}up${idx}-`)}</sup>
		{:else if node.kind === "sub"}<sub class="tea-sub">{@render renderInlines(node.children, `${prefix}sb${idx}-`)}</sub>
		{:else if node.kind === "code"}<code class="tea-inline-code">{node.text}</code>
		{:else if node.kind === "link"}<a class="tea-link" href={node.href} title={node.title} target="_blank" rel="noopener noreferrer" onclick={(e) => e.stopPropagation()}>{@render renderInlines(node.children, `${prefix}a${idx}-`)}</a>
		{:else if node.kind === "image"}
			{#if node.href}
				<a
					class="tea-ext-img"
					href={node.href}
					title={node.title || `查看外链图片：${node.href}`}
					target="_blank"
					rel="noopener noreferrer"
					onclick={(e) => e.stopPropagation()}
				>
					<span class="tea-ext-img-badge" aria-hidden="true">🖼</span>
					<span class="tea-ext-img-alt">{node.alt || "外链图片"}</span>
					{#if hostOf(node.href)}<small class="tea-ext-img-host">{hostOf(node.href)}</small>{/if}
				</a>
			{:else}
				<span class="tea-ext-img-inline" title={node.title}>
					<span class="tea-ext-img-badge" aria-hidden="true">🖼</span>
					<span>{node.alt || "图片"}</span>
				</span>
			{/if}
		{:else if node.kind === "sticker"}<img class="tea-inline" loading="lazy" src={node.url} alt={node.code} title={node.code} />
		{:else if node.kind === "emoticon"}
			{#if channel && eventId}
				<InlineEmoticon {channel} {eventId} mxc={node.mxc} alt={node.alt} {device} />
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

{#snippet renderBlocks(list: MdBlock[], prefix: string)}
	{#each list as block, bIdx (prefix + bIdx)}
		{@const bKey = `${prefix}${bIdx}-`}
		{#if block.kind === "codeBlock"}
			{@const tokens = highlightCode(block.code, block.lang)}
			<div class="tea-code-block">
				<div class="tea-code-head">
					<span class="tea-code-lang">{block.lang || "code"}</span>
					<button
						type="button"
						class="tea-code-copy"
						aria-label="复制代码"
						onclick={(e) => {
							e.stopPropagation();
							copyCode(bKey, block.code);
						}}
					>
						{copiedKey === bKey ? "已复制" : "复制"}
					</button>
				</div>
				<pre><code>{#each tokens as tok, tIdx (tIdx)}{#if tok.cls}<span class={`tea-tok-${tok.cls}`}>{tok.text}</span>{:else}{tok.text}{/if}{/each}</code></pre>
			</div>
		{:else if block.kind === "heading"}
			{#if block.level === 1}<h1 class="tea-h tea-h1">{@render renderInlines(block.inlines, `${bKey}h1-`)}</h1>
			{:else if block.level === 2}<h2 class="tea-h tea-h2">{@render renderInlines(block.inlines, `${bKey}h2-`)}</h2>
			{:else if block.level === 3}<h3 class="tea-h tea-h3">{@render renderInlines(block.inlines, `${bKey}h3-`)}</h3>
			{:else if block.level === 4}<h4 class="tea-h tea-h4">{@render renderInlines(block.inlines, `${bKey}h4-`)}</h4>
			{:else if block.level === 5}<h5 class="tea-h tea-h5">{@render renderInlines(block.inlines, `${bKey}h5-`)}</h5>
			{:else}<h6 class="tea-h tea-h6">{@render renderInlines(block.inlines, `${bKey}h6-`)}</h6>
			{/if}
		{:else if block.kind === "hr"}
			<hr class="tea-hr" />
		{:else if block.kind === "blockquote"}
			<blockquote class="tea-blockquote">{@render renderBlocks(block.blocks, `${bKey}q-`)}</blockquote>
		{:else if block.kind === "list"}
			{#if block.ordered}
				<ol class="tea-list" class:tea-task-list={!!block.taskList} start={block.start}>
					{#each block.items as li, lIdx (lIdx)}
						<li class:tea-task-item={li.checked !== undefined} class:tea-task-done={li.checked === true}>
							{#if li.checked !== undefined}
								<input type="checkbox" class="tea-task-box" checked={li.checked} disabled aria-label={li.checked ? "已完成" : "未完成"} />
								<div class="tea-task-body">{@render renderBlocks(li.blocks, `${bKey}ol${lIdx}-`)}</div>
							{:else}
								{@render renderBlocks(li.blocks, `${bKey}ol${lIdx}-`)}
							{/if}
						</li>
					{/each}
				</ol>
			{:else}
				<ul class="tea-list" class:tea-task-list={!!block.taskList}>
					{#each block.items as li, lIdx (lIdx)}
						<li class:tea-task-item={li.checked !== undefined} class:tea-task-done={li.checked === true}>
							{#if li.checked !== undefined}
								<input type="checkbox" class="tea-task-box" checked={li.checked} disabled aria-label={li.checked ? "已完成" : "未完成"} />
								<div class="tea-task-body">{@render renderBlocks(li.blocks, `${bKey}ul${lIdx}-`)}</div>
							{:else}
								{@render renderBlocks(li.blocks, `${bKey}ul${lIdx}-`)}
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		{:else if block.kind === "table"}
			<div class="tea-table-wrap">
				<table class="tea-table">
					{#if block.headers.length}
						<thead>
							<tr>
								{#each block.headers as cell, cIdx (cIdx)}
									<th style:text-align={cell.align}>{@render renderInlines(cell.inlines, `${bKey}th${cIdx}-`)}</th>
								{/each}
							</tr>
						</thead>
					{/if}
					{#if block.rows.length}
						<tbody>
							{#each block.rows as row, rIdx (rIdx)}
								<tr>
									{#each row as cell, cIdx (cIdx)}
										<td style:text-align={cell.align}>{@render renderInlines(cell.inlines, `${bKey}td${rIdx}-${cIdx}-`)}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					{/if}
				</table>
			</div>
		{:else}
			<p class="tea-para">{@render renderInlines(block.inlines, `${bKey}p-`)}</p>
		{/if}
	{/each}
{/snippet}

<div class="tea-rich">
	{@render renderBlocks(blocks, "b-")}
</div>
