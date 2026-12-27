<script lang="ts">
import { onMount } from "svelte";
import { teaApiUrl, teaFetchInit } from "./endpoints";

let {
	channel,
	eventId,
	mxc,
	alt,
	device = "",
}: {
	channel: string;
	eventId: string;
	mxc: string;
	alt: string;
	device?: string;
} = $props();

let src = $state("");
let failed = $state(false);
let loading = $state(false);
let controller = new AbortController();

function cleanup() {
	controller.abort();
	if (src) {
		URL.revokeObjectURL(src);
		src = "";
	}
}

async function load(attempt = 0) {
	if (!channel || !eventId || !mxc) {
		failed = true;
		return;
	}
	if (loading && attempt === 0) return;
	loading = true;
	failed = false;
	const signal = controller.signal;
	try {
		const url = teaApiUrl(
			`channels/${encodeURIComponent(channel)}/media?eventId=${encodeURIComponent(eventId)}&emoticon=${encodeURIComponent(mxc)}`,
		);
		const r = await fetch(
			url,
			teaFetchInit({
				headers: device ? { "X-Tea-Device": device } : {},
				signal,
			}),
		);
		if (
			(r.status === 429 || r.status >= 500) &&
			attempt < 4 &&
			!signal.aborted
		) {
			const retryAfter = Number(r.headers.get("Retry-After") || 0) * 1000;
			const delay = Math.max(
				retryAfter,
				300 * 2 ** attempt + Math.floor(Math.random() * 250),
			);
			setTimeout(() => {
				if (!signal.aborted) void load(attempt + 1);
			}, delay);
			return;
		}
		if (!r.ok) {
			failed = true;
			return;
		}
		const blob = await r.blob();
		if (signal.aborted) return;
		const nextUrl = URL.createObjectURL(blob);
		if (src) URL.revokeObjectURL(src);
		src = nextUrl;
	} catch {
		if (!signal.aborted) failed = true;
	} finally {
		if (!signal.aborted) loading = false;
	}
}

onMount(() => {
	void load(0);
	return () => cleanup();
});

function retry(e: MouseEvent) {
	e.stopPropagation();
	if (controller.signal.aborted) controller = new AbortController();
	void load(0);
}
</script>

{#if src && !failed}
	<img
		class="tea-inline"
		src={src}
		{alt}
		title={alt}
		decoding="async"
		onerror={() => {
			if (src) {
				URL.revokeObjectURL(src);
				src = "";
			}
			failed = true;
		}}
	/>
{:else if failed}
	<button
		type="button"
		class="tea-emo-fallback"
		title={`${alt}（点击重试加载）`}
		onclick={retry}
	>
		{alt}
	</button>
{:else}
	<span class="tea-emo-placeholder" aria-label={alt}></span>
{/if}
