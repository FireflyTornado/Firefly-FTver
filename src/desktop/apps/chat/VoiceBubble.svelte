<script lang="ts">
import { onMount } from "svelte";
import type { Message } from "./contracts";
import { teaApiUrl, teaFetchInit } from "./endpoints";
import Icon from "./Symbol.svelte";
import {
	claimActiveVoice,
	formatVoiceDuration,
	isVoicePlayed,
	markVoicePlayed,
	releaseActiveVoice,
} from "./voice-player";

let {
	meta,
	id,
	channel,
	device = "",
	mine = false,
}: {
	meta: NonNullable<Message["voice"]>;
	id: string;
	channel: string;
	device?: string;
	mine?: boolean;
} = $props();

const SPEEDS = [1, 1.5, 2] as const;

let playing = $state(false);
let loading = $state(false);
let error = $state("");
let expired = $state(false);
let played = $state(false);
let speedIdx = $state(0);
let currentMs = $state(0);
let durationMs = $state(0);
let objectUrl = "";
let audioEl: HTMLAudioElement | null = null;
let fetchCtrl: AbortController | null = null;

$effect(() => {
	played = mine || isVoicePlayed(id);
	if (meta.durationMs > 0 && durationMs === 0) {
		durationMs = meta.durationMs;
	}
});

const speed = $derived(SPEEDS[speedIdx]);
const bars = $derived.by(() => {
	const raw = meta.waveform?.length
		? meta.waveform
		: [
				220, 410, 620, 480, 760, 540, 310, 680, 590, 420, 710, 490, 360, 520,
				640, 390, 280, 450, 580, 330, 470, 390, 260, 310,
			];
	const target = 28;
	const out: number[] = [];
	for (let i = 0; i < target; i++) {
		const v = raw[Math.floor((i * raw.length) / target)] ?? 256;
		out.push(Math.max(16, Math.min(100, Math.round((v / 1024) * 100))));
	}
	return out;
});
const progressRatio = $derived(
	durationMs > 0 ? Math.max(0, Math.min(1, currentMs / durationMs)) : 0,
);
const displayTime = $derived(
	playing || currentMs > 0
		? `${formatVoiceDuration(currentMs)} / ${formatVoiceDuration(durationMs || meta.durationMs)}`
		: formatVoiceDuration(durationMs || meta.durationMs),
);

function stopLocal() {
	if (audioEl) {
		audioEl.pause();
	}
	playing = false;
	releaseActiveVoice(id);
}

function cleanup() {
	stopLocal();
	fetchCtrl?.abort();
	fetchCtrl = null;
	if (audioEl) {
		audioEl.src = "";
		audioEl = null;
	}
	if (objectUrl) {
		URL.revokeObjectURL(objectUrl);
		objectUrl = "";
	}
}

onMount(() => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	function checkExpire() {
		if (meta.expires === null) return;
		const left = meta.expires - Date.now();
		if (left <= 0) {
			expired = true;
			cleanup();
		} else {
			timer = setTimeout(checkExpire, Math.min(left, 2000000000));
		}
	}
	checkExpire();
	return () => {
		if (timer) clearTimeout(timer);
		cleanup();
	};
});

async function ensureAudio(): Promise<HTMLAudioElement> {
	if (audioEl && objectUrl) return audioEl;
	loading = true;
	error = "";
	fetchCtrl?.abort();
	const ctrl = new AbortController();
	fetchCtrl = ctrl;
	try {
		const url = teaApiUrl(
			`channels/${encodeURIComponent(channel)}/media?eventId=${encodeURIComponent(id)}`,
		);
		const r = await fetch(
			url,
			teaFetchInit({
				headers: device ? { "X-Tea-Device": device } : {},
				signal: ctrl.signal,
			}),
		);
		if (!r.ok) {
			if (r.status === 410) {
				expired = true;
				throw Error("语音已过期");
			}
			throw Error(
				r.status === 404 ? "语音不可用或已撤回" : `加载失败 (${r.status})`,
			);
		}
		const blob = await r.blob();
		if (ctrl.signal.aborted) throw Error("已取消");
		if (objectUrl) URL.revokeObjectURL(objectUrl);
		objectUrl = URL.createObjectURL(blob);
		const el = new Audio(objectUrl);
		el.preload = "metadata";
		el.playbackRate = speed;
		el.addEventListener("loadedmetadata", () => {
			if (Number.isFinite(el.duration) && el.duration > 0) {
				durationMs = Math.round(el.duration * 1000);
			}
		});
		el.addEventListener("timeupdate", () => {
			currentMs = Math.round(el.currentTime * 1000);
		});
		el.addEventListener("ended", () => {
			playing = false;
			currentMs = 0;
			releaseActiveVoice(id);
		});
		el.addEventListener("error", () => {
			playing = false;
			error = "音频格式无法在当前浏览器播放";
			releaseActiveVoice(id);
		});
		audioEl = el;
		return el;
	} finally {
		if (fetchCtrl === ctrl) fetchCtrl = null;
		loading = false;
	}
}

async function togglePlay(e: MouseEvent) {
	e.stopPropagation();
	if (expired || loading) return;
	if (playing && audioEl) {
		stopLocal();
		return;
	}
	error = "";
	try {
		const el = await ensureAudio();
		claimActiveVoice(id, stopLocal);
		el.playbackRate = speed;
		await el.play();
		playing = true;
		if (!played) {
			played = true;
			markVoicePlayed(id);
		}
	} catch (err) {
		playing = false;
		releaseActiveVoice(id);
		if (!expired) {
			error =
				err instanceof Error && err.message ? err.message : "播放失败，可重试";
		}
	}
}

function cycleSpeed(e: MouseEvent) {
	e.stopPropagation();
	speedIdx = (speedIdx + 1) % SPEEDS.length;
	if (audioEl) audioEl.playbackRate = SPEEDS[speedIdx];
}

function seekBar(e: MouseEvent, idx: number) {
	e.stopPropagation();
	if (!audioEl || !durationMs) return;
	const ratio = idx / bars.length;
	audioEl.currentTime = (durationMs / 1000) * ratio;
	currentMs = Math.round(durationMs * ratio);
}
</script>

<div class="tea-voice-bubble" class:playing class:expired data-voice-bubble={id}>
	{#if expired}
		<span class="expired">语音已过期</span>
	{:else}
		<button
			type="button"
			class="tea-voice-play"
			aria-label={playing ? "暂停语音" : "播放语音"}
			disabled={loading}
			onclick={togglePlay}
		>
			<Icon name={playing ? "Pause" : "Play"} />
		</button>
		<div class="tea-voice-track">
			<div class="tea-voice-wave" role="group" aria-label="语音波形">
				{#each bars as height, i (i)}
					{@const activeBar = i / bars.length <= progressRatio && (playing || currentMs > 0)}
					<button
						type="button"
						class="tea-voice-bar"
						class:active={activeBar}
						style:height={`${height}%`}
						tabindex="-1"
						aria-label={`跳转到第 ${Math.round((i / bars.length) * 100)}%`}
						onclick={(e) => seekBar(e, i)}
					></button>
				{/each}
			</div>
			<div class="tea-voice-meta">
				<span class="tea-voice-time">{loading ? "加载中…" : displayTime}</span>
				{#if !played}
					<span class="tea-voice-unplayed" title="未播放" aria-label="未播放语音"></span>
				{/if}
				<button
					type="button"
					class="tea-voice-speed"
					aria-label={`播放倍速 ${speed}x`}
					title="切换播放倍速 (1× / 1.5× / 2×)"
					onclick={cycleSpeed}
				>
					{speed}×
				</button>
			</div>
			{#if error}
				<div class="tea-voice-err">{error}</div>
			{/if}
		</div>
	{/if}
</div>
