<script lang="ts">
import type { LinkPreview, PreviewResponse } from "./contracts";
import { teaApiUrl, teaFetchInit } from "./endpoints";
import { safeExternalUrl } from "./format-utils";
import Icon from "./Symbol.svelte";

let {
	channel,
	eventId,
	device,
	revision,
}: {
	channel: string;
	eventId: string;
	device?: string;
	revision?: string;
} = $props();

let card = $state<LinkPreview | null>(null);
let collapsed = $state(false);
let imgError = $state(false);

$effect(() => {
	const ch = channel;
	const id = eventId;
	const rev = revision ?? "";
	const dev = device;
	card = null;
	imgError = false;
	const controller = new AbortController();
	void (async () => {
		try {
			const res = await fetch(
				teaApiUrl(
					`channels/${encodeURIComponent(ch)}/preview?eventId=${encodeURIComponent(id)}`,
				),
				teaFetchInit({
					headers: dev ? { "X-Tea-Device": dev } : {},
					signal: AbortSignal.any([
						controller.signal,
						AbortSignal.timeout(8000),
					]),
				}),
			);
			if (!res.ok) return;
			const data = (await res.json()) as PreviewResponse;
			if (!controller.signal.aborted && rev === (revision ?? "")) {
				card = data.preview;
			}
		} catch {}
	})();
	return () => controller.abort();
});

const href = $derived(safeExternalUrl(card?.url));
const imageSrc = $derived(
	card?.hasImage && !imgError
		? teaApiUrl(
				`channels/${encodeURIComponent(channel)}/preview-image?eventId=${encodeURIComponent(eventId)}${revision ? `&r=${encodeURIComponent(revision)}` : ""}`,
			)
		: "",
);
</script>

{#if card && href}
	<div class="tea-preview" class:collapsed>
		<div class="tea-preview-top">
			<span class="tea-preview-site ellipsis">{card.siteName} · {card.domain}</span>
			<button
				type="button"
				class="tea-preview-toggle"
				aria-expanded={!collapsed}
				onclick={(e) => {
					e.stopPropagation();
					collapsed = !collapsed;
				}}
			>
				{collapsed ? "展开预览" : "收起"}
			</button>
		</div>
		{#if !collapsed}
			<a
				class="tea-preview-body"
				href={href}
				target="_blank"
				rel="noopener noreferrer"
				onclick={(e) => e.stopPropagation()}
			>
				<div class="tea-preview-text">
					<b class="tea-preview-title">{card.title}</b>
					{#if card.description}
						<p class="tea-preview-desc">{card.description}</p>
					{/if}
					<span class="tea-preview-link">
						<span>打开受信任链接</span>
						<Icon name="ExternalLink" />
					</span>
				</div>
				{#if imageSrc}
					<img
						class="tea-preview-cover"
						src={imageSrc}
						alt={card.title}
						crossorigin="use-credentials"
						loading="lazy"
						onerror={() => (imgError = true)}
					/>
				{/if}
			</a>
		{/if}
	</div>
{/if}
