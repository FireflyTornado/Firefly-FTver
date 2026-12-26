<script lang="ts">
import { onMount } from "svelte";
import type { Message } from "./contracts";
import { teaApiUrl, teaFetchInit } from "./endpoints";
import Icon from "./Symbol.svelte";
import { formatFileSize } from "./voice-player";

let {
	meta,
	id,
	channel,
	device = "",
}: {
	meta: NonNullable<Message["file"]>;
	id: string;
	channel: string;
	device?: string;
} = $props();

let downloading = $state(false);
let progress = $state(0);
let error = $state("");
let expired = $state(false);
let controller: AbortController | null = null;

const typeLabel = $derived(
	meta.isAudio
		? `音频附件 · ${meta.ext.toUpperCase()}`
		: meta.ext.toUpperCase() || "FILE",
);

const expiryText = $derived.by(() => {
	if (expired) return "文件已过期";
	if (meta.expires === null)
		return meta.remote ? "外站附件 · 点击下载" : "有效";
	const days = Math.max(0, Math.ceil((meta.expires - Date.now()) / 86400000));
	if (days <= 0) return "文件已过期";
	return `${days} 天后过期`;
});

onMount(() => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	function checkExpire() {
		if (meta.expires === null) return;
		const left = meta.expires - Date.now();
		if (left <= 0) {
			expired = true;
			cancelDownload();
		} else {
			timer = setTimeout(checkExpire, Math.min(left, 2000000000));
		}
	}
	checkExpire();
	return () => {
		if (timer) clearTimeout(timer);
		cancelDownload();
	};
});

function cancelDownload() {
	if (controller) {
		controller.abort();
		controller = null;
	}
	downloading = false;
	progress = 0;
}

async function downloadFile(e: MouseEvent) {
	e.stopPropagation();
	if (expired || downloading) return;
	error = "";
	downloading = true;
	progress = 0;
	const ctrl = new AbortController();
	controller = ctrl;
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
				return;
			}
			error =
				r.status === 404 ? "文件不可用或已撤回" : `下载失败 (${r.status})`;
			return;
		}
		const total = Number(r.headers.get("Content-Length") || meta.size || 0);
		let blob: Blob;
		if (r.body) {
			const reader = r.body.getReader();
			const chunks: BlobPart[] = [];
			let loaded = 0;
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				if (value) {
					chunks.push(value);
					loaded += value.byteLength;
					if (total > 0)
						progress = Math.min(100, Math.round((loaded / total) * 100));
				}
			}
			blob = new Blob(chunks, {
				type: meta.mimetype || "application/octet-stream",
			});
		} else {
			blob = await r.blob();
			progress = 100;
		}
		if (ctrl.signal.aborted) return;
		const objUrl = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = objUrl;
		a.download = meta.name || "attachment";
		a.rel = "noopener noreferrer";
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(objUrl), 15000);
	} catch (err) {
		if (!ctrl.signal.aborted) {
			error =
				err instanceof Error && err.message
					? "下载失败，可点击重试"
					: "下载中断";
		}
	} finally {
		if (controller === ctrl) controller = null;
		downloading = false;
	}
}
</script>

<div class="tea-file-card" class:expired class:is-audio={meta.isAudio} data-file-card={id}>
	<div class="tea-file-icon" aria-hidden="true">
		<Icon name={meta.isAudio ? "Volume2" : "FileText"} />
	</div>
	<div class="tea-file-body">
		<div class="tea-file-name" title={meta.name}>{meta.name}</div>
		<div class="tea-file-meta">
			<span class="tea-file-badge">{typeLabel}</span>
			<span>{formatFileSize(meta.size)}</span>
			<span class="tea-file-exp">{expiryText}</span>
		</div>
		{#if downloading}
			<div class="tea-file-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
				<div class="tea-file-progress-fill" style:width={`${Math.max(8, progress)}%`}></div>
			</div>
		{/if}
		{#if error}
			<div class="tea-file-error">{error}</div>
		{/if}
	</div>
	<div class="tea-file-actions">
		{#if expired}
			<span class="tea-file-expired-tag">已过期</span>
		{:else if downloading}
			<button
				type="button"
				class="tea-file-btn cancel"
				aria-label="取消下载"
				onclick={(e) => {
					e.stopPropagation();
					cancelDownload();
				}}
			>
				<Icon name="X" />
				<span>取消</span>
			</button>
		{:else}
			<button
				type="button"
				class="tea-file-btn"
				aria-label={error ? `重试下载 ${meta.name}` : `下载 ${meta.name}`}
				onclick={downloadFile}
			>
				<Icon name={error ? "RotateCcw" : "Download"} />
				<span>{error ? "重试" : "下载"}</span>
			</button>
		{/if}
	</div>
</div>
