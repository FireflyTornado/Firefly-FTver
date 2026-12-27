<script lang="ts">
import { onMount } from "svelte";
import { showGalleryLightbox } from "@/utils/gallery-lightbox";
import type { Message } from "./contracts";
import { teaApiUrl, teaFetchInit } from "./endpoints";

let {
	meta,
	id,
	channel,
	device,
	sticker = false,
}: {
	meta: NonNullable<Message["media"]>;
	id: string;
	channel: string;
	device?: string;
	sticker?: boolean;
} = $props();
let animation = $state("");
let playing = $state(false);
let box: HTMLButtonElement;
let src = $state("");
let error = $state("");
let expired = $state(false);
let viewer: ReturnType<typeof showGalleryLightbox>;
let full = "";
let controller = new AbortController();
let busy = false;
function release() {
	controller.abort();
	viewer?.close();
	viewer = null;
	URL.revokeObjectURL(animation);
	animation = "";
	URL.revokeObjectURL(src);
	URL.revokeObjectURL(full);
	src = full = "";
}
async function load(big = false, auto = false, attempt = 0) {
	if ((busy && attempt === 0) || expired) return;
	busy = true;
	error = "";
	const signal = controller.signal;
	try {
		const r = await fetch(
			teaApiUrl(
				`channels/${encodeURIComponent(channel)}/media?eventId=${encodeURIComponent(id)}${big ? "&full=1" : ""}`,
			),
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
				350 * 2 ** attempt + Math.floor(Math.random() * 300),
			);
			setTimeout(() => {
				if (!signal.aborted) void load(big, auto, attempt + 1);
			}, delay);
			return;
		}
		if (!r.ok) {
			if (r.status === 410) expired = true;
			if ([401, 403, 404, 409, 410].includes(r.status)) release();
			throw Error();
		}
		const blob = await r.blob();
		if (auto) {
			if (!signal.aborted) {
				if (animation) URL.revokeObjectURL(animation);
				animation = URL.createObjectURL(blob);
			}
			return;
		}
		if (big) {
			const [{ Fancybox }] = await Promise.all([
				import("@fancyapps/ui"),
				import("@fancyapps/ui/dist/fancybox/fancybox.css"),
			]);
			if (signal.aborted) return;
			URL.revokeObjectURL(full);
			full = URL.createObjectURL(blob);
			viewer = showGalleryLightbox(Fancybox, [full]);
		} else if (!signal.aborted) {
			if (src) URL.revokeObjectURL(src);
			src = URL.createObjectURL(blob);
			if (
				r.headers.get("X-Tea-Animated") === "1" &&
				!matchMedia("(prefers-reduced-motion: reduce)").matches
			)
				setTimeout(() => {
					if (!signal.aborted) void load(true, true);
				}, 0);
		}
	} catch {
		if (!expired && !signal.aborted) error = "图片不可用 · 重试";
	} finally {
		busy = false;
	}
}
onMount(() => {
	let timer: ReturnType<typeof setTimeout>;
	function expire() {
		if (meta.expires === null) return;
		const left = meta.expires - Date.now();
		if (left <= 0) {
			expired = true;
			release();
		} else timer = setTimeout(expire, Math.min(left, 2000000000));
	}
	expire();
	const reduce = matchMedia("(prefers-reduced-motion: reduce)");
	let visible = false;
	function sync() {
		playing =
			visible &&
			!document.hidden &&
			!reduce.matches &&
			box.getClientRects().length > 0;
	}
	document.addEventListener("visibilitychange", sync);
	reduce.addEventListener("change", sync);
	const play = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		sync();
	});
	play.observe(box);
	const obs = new IntersectionObserver(
		([entry]) => {
			if (entry.isIntersecting && !src && !error) void load();
		},
		{ rootMargin: "180px" },
	);
	obs.observe(box);
	return () => {
		clearTimeout(timer);
		play.disconnect();
		document.removeEventListener("visibilitychange", sync);
		reduce.removeEventListener("change", sync);
		obs.disconnect();
		release();
	};
});
</script>
<button
	class="tea-media"
	class:is-sticker={sticker}
	bind:this={box}
	disabled={expired}
	title={meta.alt}
	aria-label={sticker ? `贴纸：${meta.alt}` : meta.alt}
	onclick={() => {
		if (controller.signal.aborted) controller = new AbortController();
		void load(!!src);
	}}
>
{#if expired}
	<span class="expired">图片已过期</span>
{:else}
	{#if src}
		<img
			src={playing && animation ? animation : src}
			alt={meta.alt}
			width={meta.w}
			height={meta.h}
			decoding="async"
			onerror={() => {
				if (src) {
					URL.revokeObjectURL(src);
					src = "";
				}
				if (!expired) error = "图片不可用 · 重试";
			}}
		/>
	{:else}
		<span class="placeholder" style:aspect-ratio={`${meta.w}/${meta.h}`}></span>
	{/if}
	{#if error}
		<span class="media-caption">{error}</span>
	{:else if !sticker}
		<span class="media-caption">{meta.alt}</span>
	{/if}
{/if}
</button>
<style>
.tea-media {
	display: grid;
	justify-items: center;
	max-width: 100%;
	font-size: 12px;
	gap: 3px;
	overflow-wrap: anywhere;
	border-radius: 10px;
}
.tea-media.is-sticker {
	background: transparent;
	padding: 2px;
	border-radius: 12px;
}
.tea-media.is-sticker:hover {
	background: var(--hover);
}
.tea-media:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 2px;
}
img,
.placeholder {
	display: block;
	width: min(180px, 38vw);
	height: auto;
	max-height: 220px;
	object-fit: contain;
	border-radius: 9px;
}
.tea-media.is-sticker img,
.tea-media.is-sticker .placeholder {
	width: min(136px, 34vw);
	max-height: 136px;
	border-radius: 0;
}
</style>
