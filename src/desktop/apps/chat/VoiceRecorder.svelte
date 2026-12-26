<script lang="ts">
import { onMount, untrack } from "svelte";
import type { MediaConfig } from "./contracts";
import { teaApiUrl, teaFetchInit } from "./endpoints";
import Icon from "./Symbol.svelte";
import {
	encodeMonoWav,
	formatVoiceDuration,
	probeRecordingFormat,
	stopAllVoices,
} from "./voice-player";

let {
	channel,
	device,
	config,
	disabled = false,
	active = $bindable(false),
}: {
	channel: string;
	device: string;
	config?: MediaConfig | null;
	disabled?: boolean;
	active?: boolean;
} = $props();

type Phase = "idle" | "recording" | "preview" | "sending";

let phase = $state<Phase>("idle");
let elapsedMs = $state(0);
let level = $state(0);
let error = $state("");
let limitReached = $state(false);
let previewPlaying = $state(false);
let holdCancelling = $state(false);
let holdMode = false;
let holdStartY = 0;
let holdStartX = 0;

let recordedBlob: Blob | null = null;
let recordedDurationMs = $state(0);
let recordedWaveform: number[] = [];
let previewUrl = $state("");
let previewAudio: HTMLAudioElement | null = null;
let pendingTxn = "";
let uploaded = false;
let sendStatus = $state("");

let stream: MediaStream | null = null;
let recorder: MediaRecorder | null = null;
let audioCtx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let scriptNode: ScriptProcessorNode | null = null;
let wavChunks: Float32Array[] = [];
let wavSampleRate = 16000;
let chunks: Blob[] = [];
let samples: number[] = [];
let tickTimer: ReturnType<typeof setInterval> | undefined;
let startedAt = 0;
let sendCtrl: AbortController | null = null;
let cancelledDuringRecord = false;
let autoSendOnStop = false;

const maxDurationMs = $derived(config?.voiceMaxDurationMs ?? 60000);
const maxBytes = $derived(config?.voiceMaxBytes ?? 5242880);
const enabled = $derived(config ? config.voiceEnabled : true);

$effect(() => {
	active = phase !== "idle";
});

function releaseHardware() {
	if (tickTimer) {
		clearInterval(tickTimer);
		tickTimer = undefined;
	}
	if (scriptNode) {
		try {
			scriptNode.disconnect();
		} catch {}
		scriptNode = null;
	}
	if (analyser) {
		try {
			analyser.disconnect();
		} catch {}
		analyser = null;
	}
	if (audioCtx) {
		void audioCtx.close().catch(() => {});
		audioCtx = null;
	}
	if (stream) {
		for (const track of stream.getTracks()) {
			try {
				track.stop();
			} catch {}
		}
		stream = null;
	}
	recorder = null;
	level = 0;
}

function clearPreview() {
	if (previewAudio) {
		previewAudio.pause();
		previewAudio.src = "";
		previewAudio = null;
	}
	previewPlaying = false;
	if (previewUrl) {
		URL.revokeObjectURL(previewUrl);
		previewUrl = "";
	}
	recordedBlob = null;
	recordedDurationMs = 0;
	recordedWaveform = [];
	pendingTxn = "";
	uploaded = false;
	limitReached = false;
	sendStatus = "";
}

export function abortAndRelease(reason = ""): void {
	cancelledDuringRecord = true;
	autoSendOnStop = false;
	sendCtrl?.abort();
	sendCtrl = null;
	if (recorder && recorder.state !== "inactive") {
		try {
			recorder.stop();
		} catch {}
	}
	releaseHardware();
	clearPreview();
	phase = "idle";
	elapsedMs = 0;
	holdMode = false;
	holdCancelling = false;
	if (reason) error = reason;
}

// Release mic immediately if channel or device changes!
let prevScope = "";
$effect(() => {
	const scope = `${channel}|${device}`;
	if (prevScope && prevScope !== scope) {
		untrack(() => {
			if (phase !== "idle") abortAndRelease();
		});
	}
	prevScope = scope;
});

onMount(() => {
	const onHide = () => {
		if (document.hidden && phase === "recording") {
			abortAndRelease("页面切换至后台，已自动停止并释放麦克风");
		}
	};
	const onUnload = () => abortAndRelease();
	document.addEventListener("visibilitychange", onHide);
	window.addEventListener("pagehide", onUnload);
	return () => {
		document.removeEventListener("visibilitychange", onHide);
		window.removeEventListener("pagehide", onUnload);
		abortAndRelease();
	};
});

function buildWaveform(raw: number[]): number[] {
	if (!raw.length) return Array(24).fill(240);
	const out: number[] = [];
	const n = Math.min(48, Math.max(16, raw.length));
	for (let i = 0; i < n; i++) {
		const v = raw[Math.floor((i * raw.length) / n)] ?? 0;
		out.push(Math.max(40, Math.min(1024, Math.round(v * 1024))));
	}
	return out;
}

export async function startRecording(asHold = false): Promise<void> {
	if (disabled || !enabled || phase !== "idle") return;
	stopAllVoices();
	error = "";
	clearPreview();
	cancelledDuringRecord = false;
	autoSendOnStop = false;
	holdMode = asHold;
	holdCancelling = false;

	const probe = probeRecordingFormat();
	if (probe.mode === "unsupported" || !navigator.mediaDevices?.getUserMedia) {
		error = "当前浏览器不支持语音录制";
		return;
	}

	let mediaStream: MediaStream;
	try {
		mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
	} catch (e) {
		const name = (e as { name?: string })?.name ?? "";
		error =
			name === "NotAllowedError" || name === "PermissionDeniedError"
				? "未获得麦克风权限，请在浏览器中允许后重试"
				: name === "NotFoundError"
					? "未检测到可用麦克风设备"
					: "无法启动麦克风录音";
		return;
	}

	if (cancelledDuringRecord) {
		for (const t of mediaStream.getTracks()) t.stop();
		return;
	}

	stream = mediaStream;
	chunks = [];
	wavChunks = [];
	samples = [];
	elapsedMs = 0;
	startedAt = Date.now();
	phase = "recording";

	for (const track of stream.getAudioTracks()) {
		track.addEventListener("ended", () => {
			if (phase === "recording") {
				abortAndRelease("麦克风中断，已取消录音");
			}
		});
	}

	try {
		audioCtx = new AudioContext();
		const srcNode = audioCtx.createMediaStreamSource(stream);
		analyser = audioCtx.createAnalyser();
		analyser.fftSize = 256;
		srcNode.connect(analyser);
		if (probe.mode === "wav-fallback") {
			wavSampleRate = audioCtx.sampleRate || 16000;
			scriptNode = audioCtx.createScriptProcessor(4096, 1, 1);
			scriptNode.onaudioprocess = (ev) => {
				if (phase !== "recording") return;
				wavChunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
			};
			srcNode.connect(scriptNode);
			scriptNode.connect(audioCtx.destination);
		}
	} catch {
		// Analyser optional; recording can still proceed
	}

	if (probe.mode === "mediarecorder") {
		try {
			const mr = new MediaRecorder(
				stream,
				probe.mimeType ? { mimeType: probe.mimeType } : undefined,
			);
			mr.ondataavailable = (ev) => {
				if (ev.data && ev.data.size > 0) chunks.push(ev.data);
			};
			mr.onerror = () => {
				abortAndRelease("录音过程发生错误，已释放设备");
			};
			mr.onstop = () => {
				const duration = Math.max(100, Date.now() - startedAt);
				const blob = new Blob(chunks, {
					type: mr.mimeType || probe.mimeType || "audio/webm",
				});
				finishRecording(blob, duration);
			};
			recorder = mr;
			mr.start(200);
		} catch {
			abortAndRelease("当前浏览器无法初始化录音器");
			return;
		}
	}

	const dataArr = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
	tickTimer = setInterval(() => {
		elapsedMs = Date.now() - startedAt;
		if (analyser && dataArr) {
			analyser.getByteTimeDomainData(dataArr);
			let sum = 0;
			for (let i = 0; i < dataArr.length; i++) {
				const v = (dataArr[i] - 128) / 128;
				sum += v * v;
			}
			const rms = Math.min(1, Math.sqrt(sum / dataArr.length) * 3.5);
			level = rms;
			samples.push(rms);
		} else {
			samples.push(0.35);
		}
		if (elapsedMs >= maxDurationMs) {
			// Max duration reached: stop and KEEP pending confirmation (NEVER auto-send!)
			limitReached = true;
			autoSendOnStop = false;
			stopRecording(false);
		}
	}, 100);
}

function finishRecording(blob: Blob, duration: number) {
	releaseHardware();
	if (cancelledDuringRecord) {
		phase = "idle";
		return;
	}
	if (duration < 400 || blob.size === 0) {
		phase = "idle";
		error = "录音时间太短，未保存";
		return;
	}
	if (blob.size > maxBytes) {
		phase = "idle";
		error = `语音超过上限 (${Math.round(maxBytes / 1048576)} MiB)`;
		return;
	}
	recordedBlob = blob;
	recordedDurationMs = Math.min(maxDurationMs, duration);
	recordedWaveform = buildWaveform(samples);
	pendingTxn = crypto.randomUUID();
	uploaded = false;
	previewUrl = URL.createObjectURL(blob);
	phase = "preview";
	if (autoSendOnStop && !limitReached) {
		autoSendOnStop = false;
		void sendVoice();
	}
}

export function stopRecording(sendImmediately = false): void {
	if (phase !== "recording") return;
	autoSendOnStop = sendImmediately && !limitReached;
	if (recorder && recorder.state !== "inactive") {
		try {
			recorder.stop();
		} catch {
			abortAndRelease("停止录音失败");
		}
	} else {
		const duration = Math.max(100, Date.now() - startedAt);
		const blob = encodeMonoWav(wavChunks, wavSampleRate);
		finishRecording(blob, duration);
	}
}

function togglePreviewPlay() {
	if (!previewUrl) return;
	if (!previewAudio) {
		previewAudio = new Audio(previewUrl);
		previewAudio.addEventListener("ended", () => {
			previewPlaying = false;
		});
	}
	if (previewPlaying) {
		previewAudio.pause();
		previewPlaying = false;
	} else {
		stopAllVoices();
		void previewAudio
			.play()
			.then(() => {
				previewPlaying = true;
			})
			.catch(() => {
				error = "无法试听当前录音";
			});
	}
}

async function sendVoice() {
	if (!recordedBlob || phase === "sending") return;
	if (previewAudio) {
		previewAudio.pause();
		previewPlaying = false;
	}
	phase = "sending";
	error = "";
	sendCtrl = new AbortController();
	const signal = sendCtrl.signal;
	const base = teaApiUrl(`channels/${encodeURIComponent(channel)}/`);
	try {
		if (!uploaded) {
			sendStatus = "上传语音…";
			const upRes = await fetch(
				`${base}upload/${pendingTxn}`,
				teaFetchInit({
					method: "POST",
					headers: {
						"X-Tea-Device": device,
						"X-Tea-Kind": "voice",
						"X-Tea-Duration": String(recordedDurationMs),
						"X-Tea-Waveform": recordedWaveform.join(","),
						"Content-Type": recordedBlob.type || "audio/ogg",
					},
					body: recordedBlob,
					signal: AbortSignal.any([signal, AbortSignal.timeout(35000)]),
				}),
			);
			const upJson = await upRes.json();
			if (!upRes.ok) throw Error(upJson.error || "语音上传失败");
			uploaded = true;
		}
		sendStatus = "等待发送确认…";
		const pubRes = await fetch(
			`${base}publish/${pendingTxn}`,
			teaFetchInit({
				method: "POST",
				headers: {
					"X-Tea-Device": device,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ caption: "语音消息" }),
				signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
			}),
		);
		let result = await pubRes.json();
		if (!pubRes.ok) throw Error(result.error || "语音发布失败");
		for (let i = 0; i < 25 && result.status === "pending"; i++) {
			await new Promise((r) => setTimeout(r, 400));
			if (signal.aborted) break;
			const poll = await fetch(
				`${base}messages/${pendingTxn}`,
				teaFetchInit({
					headers: { "X-Tea-Device": device },
					signal,
				}),
			);
			result = await poll.json();
		}
		if (result.status !== "sent")
			throw Error(
				result.status === "pending" ? "发送结果未知" : "语音发送失败",
			);
		clearPreview();
		phase = "idle";
	} catch (e) {
		if (!signal.aborted) {
			error = e instanceof Error ? e.message : "语音发送失败";
			phase = "preview";
		}
	} finally {
		sendCtrl = null;
		sendStatus = "";
	}
}

export function onHoldPointerDown(e: PointerEvent): void {
	if (e.pointerType !== "touch" || disabled || !enabled || phase !== "idle")
		return;
	holdStartY = e.clientY;
	holdStartX = e.clientX;
	void startRecording(true);
}

export function onHoldPointerMove(e: PointerEvent): void {
	if (!holdMode || phase !== "recording") return;
	const dy = holdStartY - e.clientY;
	const dx = holdStartX - e.clientX;
	holdCancelling = dy > 56 || dx > 72;
}

export function onHoldPointerUp(): void {
	if (!holdMode || phase !== "recording") return;
	holdMode = false;
	if (holdCancelling) {
		abortAndRelease();
	} else {
		stopRecording(true);
	}
}
</script>

{#if phase !== "idle" || error}
	<div class="tea-recorder-bar" role="region" aria-label="短语音录制">
		{#if phase === "recording"}
			<span class="tea-rec-dot" aria-hidden="true"></span>
			<b class="tea-rec-time">{formatVoiceDuration(elapsedMs)} / {formatVoiceDuration(maxDurationMs)}</b>
			<div class="tea-rec-meter" aria-hidden="true">
				<div class="tea-rec-meter-fill" style:width={`${Math.max(8, Math.round(level * 100))}%`}></div>
			</div>
			{#if holdMode}
				<span class="tea-rec-hint">{holdCancelling ? "松开取消录音" : "松开发送 · 上滑取消"}</span>
			{:else}
				<button type="button" class="tea-voice-act" onclick={() => stopRecording(false)}>
					<Icon name="Square" /> 结束
				</button>
				<button type="button" class="tea-voice-act cancel" onclick={() => abortAndRelease()}>
					取消
				</button>
			{/if}
		{:else if phase === "preview" || phase === "sending"}
			<button
				type="button"
				class="tea-voice-act"
				disabled={phase === "sending"}
				aria-label={previewPlaying ? "暂停试听" : "试听录音"}
				onclick={togglePreviewPlay}
			>
				<Icon name={previewPlaying ? "Pause" : "Play"} /> {previewPlaying ? "暂停" : "试听"}
			</button>
			<span class="tea-rec-time">
				{formatVoiceDuration(recordedDurationMs)}
				{#if limitReached}<small class="tea-rec-limit">已达上限，请确认发送</small>{/if}
			</span>
			<span class="grow"></span>
			{#if sendStatus}<small class="tea-rec-hint">{sendStatus}</small>{/if}
			<button
				type="button"
				class="tea-voice-act"
				disabled={phase === "sending"}
				onclick={() => {
					clearPreview();
					phase = "idle";
					void startRecording(false);
				}}
			>
				<Icon name="RotateCcw" /> 重录
			</button>
			<button
				type="button"
				class="tea-voice-act cancel"
				onclick={() => abortAndRelease()}
			>
				取消
			</button>
			<button
				type="button"
				class="tea-voice-act primary"
				disabled={phase === "sending"}
				onclick={() => void sendVoice()}
			>
				<Icon name="Send" /> {uploaded ? "重试发送" : "发送语音"}
			</button>
		{/if}
		{#if error}
			<div class="tea-voice-err-row" role="alert">
				<span>{error}</span>
				<button type="button" onclick={() => (error = "")}>×</button>
			</div>
		{/if}
	</div>
{/if}
