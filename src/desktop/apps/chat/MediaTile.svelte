<script lang="ts">
import { onMount } from "svelte";
import { showGalleryLightbox } from "@/utils/gallery-lightbox";
import type { Message } from "./contracts";
let {
	meta,
	id,
	channel,
	device,
}: {
	meta: NonNullable<Message["media"]>;
	id: string;
	channel: string;
	device?: string;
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
async function load(big = false, auto = false) {
	if (busy || expired) return;
	busy = true;
	error = "";
	const signal = controller.signal;
	try {
		const r = await fetch(
			"/api/v1/channels/" +
				channel +
				"/media?eventId=" +
				encodeURIComponent(id) +
				(big ? "&full=1" : ""),
			{ headers: device ? { "X-Tea-Device": device } : {}, signal },
		);
		if (!r.ok) {
			if (r.status === 410) expired = true;
			if ([401, 403, 404, 409, 410].includes(r.status)) release();
			throw Error();
		}
		const blob = await r.blob();
		if (auto) {
			if (!signal.aborted) animation = URL.createObjectURL(blob);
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
		if (!expired) error = "图片不可用 · 重试";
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
<button class="tea-media" bind:this={box} disabled={expired} onclick={()=>{if(controller.signal.aborted)controller=new AbortController();void load(!!src)}}>
{#if expired}图片已过期{:else}
{#if src}<img src={playing&&animation?animation:src} alt={meta.alt} width={meta.w} height={meta.h}/>{:else}<span style:aspect-ratio={meta.w+"/"+meta.h}></span>{/if}
{error||meta.alt}
{/if}
</button>
<style>
.tea-media{display:grid;justify-items:center;max-width:100%;font-size:12px;gap:3px;overflow-wrap:anywhere}
img,span{display:block;width:min(180px,38vw);height:auto;max-height:220px;object-fit:contain;border-radius:9px}
</style>