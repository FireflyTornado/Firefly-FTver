<script lang="ts">
import { onMount } from "svelte";
import type { MediaConfig } from "./contracts";
import { teaApiUrl, teaFetchInit } from "./endpoints";
import { prepare } from "./media-file";
import Icon from "./Symbol.svelte";
import { packs, stickers, walineSources } from "./tea-packs";
import { formatFileSize } from "./voice-player";

let {
	composer,
	channel,
	device,
	mediaConfig = null,
	pickerOpen = $bindable(false),
	busy = $bindable(false),
	pendingCount = $bindable(0),
}: {
	composer: HTMLTextAreaElement;
	channel: string;
	device: string;
	mediaConfig?: MediaConfig | null;
	pickerOpen?: boolean;
	busy?: boolean;
	pendingCount?: number;
} = $props();

type Item = {
	mode: "image" | "file" | "sticker";
	file: File;
	txn: string;
	url: string;
	original: boolean;
	caption: string;
	status: string;
	progress: number;
	blob?: Blob;
	kind?: string;
	filename?: string;
	ext?: string;
	uploaded?: boolean;
	locked?: boolean;
	done?: boolean;
	cancelled?: boolean;
};

let items = $state<Item[]>([]);
let imgInput = $state<HTMLInputElement>();
let fileInput = $state<HTMLInputElement>();
let tab = $state("贴纸");
let notice = $state("");
let recent = $state<string[]>([]);
const abort = new AbortController();
const signal = abort.signal;
let batch = new AbortController();
let activeXhrs = new Set<XMLHttpRequest>();
let query = $state("");
const base = $derived(teaApiUrl(`channels/${encodeURIComponent(channel)}/`));
const key = $derived(`tea.recent.${device}`);

const fileAllowedExts = $derived(
	mediaConfig?.fileAllowedExts ?? [
		"pdf",
		"docx",
		"xlsx",
		"pptx",
		"odt",
		"ods",
		"odp",
		"rtf",
		"csv",
		"txt",
		"md",
		"zip",
		"7z",
		"mp3",
		"wav",
		"ogg",
		"m4a",
		"flac",
		"aac",
		"webm",
	],
);
const fileMaxBytes = $derived(mediaConfig?.fileMaxBytes ?? 10485760);
const filesEnabled = $derived(mediaConfig ? mediaConfig.filesEnabled : true);
const fileAcceptAttr = $derived(
	fileAllowedExts.map((ext) => `.${ext}`).join(","),
);

$effect(() => {
	pendingCount = items.length;
});

export function openFiles(): void {
	if (!busy) imgInput?.click();
}

export function openAttachments(): void {
	if (busy) return;
	if (!filesEnabled) {
		notice = "站长已关闭文件附件发送";
		return;
	}
	fileInput?.click();
}

export function togglePicker(): void {
	if (!busy) pickerOpen = !pickerOpen;
}

export function closePicker(): void {
	pickerOpen = false;
}

function remember(value: string) {
	recent = [value, ...recent.filter((s) => s !== value)].slice(0, 40);
	try {
		sessionStorage.setItem(key, JSON.stringify(recent));
	} catch {}
}

function extOf(name: string): string {
	const i = name.lastIndexOf(".");
	return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

async function convert(item: Item) {
	item.status = "处理中";
	item.blob = undefined;
	try {
		const result = await prepare(item.file, item.original);
		Object.assign(item, result);
		item.status =
			result.kind === "compressed" ? "转为 WebP" : "原图 · 可能含定位信息";
	} catch (e) {
		item.status = (e as Error).message;
	}
}

function add(files: FileList, preferAttachment = false) {
	if (busy) return;
	notice =
		files.length + items.length > 5 ? "最多 5 个待发项，超出部分未加入" : "";
	for (const file of Array.from(files).slice(0, 5 - items.length)) {
		const isImage =
			!preferAttachment && /^image\/(png|jpeg|webp|gif)$/.test(file.type);
		if (isImage) {
			if (file.size > (mediaConfig?.imageMaxBytes ?? 10485760)) {
				notice = "已跳过大于 10 MiB 的图片";
				continue;
			}
			items.push({
				mode: "image",
				file,
				txn: crypto.randomUUID(),
				url: URL.createObjectURL(file),
				original: false,
				caption: "",
				status: "",
				progress: 0,
			});
			void convert(items[items.length - 1]);
			continue;
		}
		if (!filesEnabled) {
			notice = "当前站点未开启文件发送";
			continue;
		}
		const ext = extOf(file.name);
		if (!ext || !fileAllowedExts.includes(ext)) {
			notice = `不支持的文件类型（.${ext || "未知"}）`;
			continue;
		}
		if (file.size <= 0 || file.size > fileMaxBytes) {
			notice = `文件大小超出上限（最大 ${formatFileSize(fileMaxBytes)}）`;
			continue;
		}
		items.push({
			mode: "file",
			file,
			txn: crypto.randomUUID(),
			url: "",
			original: true,
			caption: file.name,
			filename: file.name,
			ext,
			blob: file,
			kind: "file",
			status: "待发送",
			progress: 0,
		});
	}
}

function remove(item: Item) {
	if (item.url) URL.revokeObjectURL(item.url);
	items = items.filter((x) => x.txn !== item.txn);
}

onMount(() => {
	try {
		const list = JSON.parse(sessionStorage.getItem(key) ?? "[]");
		if (Array.isArray(list))
			recent = list.filter((x) => typeof x === "string").slice(0, 40);
	} catch {}
	const root = composer.closest("main") ?? composer;
	root.addEventListener("dragover", (e) => e.preventDefault(), { signal });
	root.addEventListener(
		"drop",
		(e) => {
			e.preventDefault();
			const files = (e as DragEvent).dataTransfer?.files;
			if (files) add(files, false);
		},
		{ signal },
	);
	composer.addEventListener(
		"paste",
		(e) => {
			if (e.clipboardData?.files.length) {
				e.preventDefault();
				add(e.clipboardData.files, false);
			}
		},
		{ signal },
	);
	return () => {
		abort.abort();
		for (const x of activeXhrs) {
			try {
				x.abort();
			} catch {}
		}
		activeXhrs.clear();
		for (const item of items) if (item.url) URL.revokeObjectURL(item.url);
	};
});

function uploadWithProgress(item: Item): Promise<unknown> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		activeXhrs.add(xhr);
		xhr.open("POST", `${base}upload/${item.txn}`);
		xhr.withCredentials = true;
		xhr.timeout = 35000;
		xhr.setRequestHeader("X-Tea-Device", device);
		if (item.kind) xhr.setRequestHeader("X-Tea-Kind", item.kind);
		if (item.filename)
			xhr.setRequestHeader("X-Tea-Filename", encodeURIComponent(item.filename));
		if (item.blob?.type) xhr.setRequestHeader("Content-Type", item.blob.type);

		const onAbort = () => xhr.abort();
		signal.addEventListener("abort", onAbort, { once: true });
		batch.signal.addEventListener("abort", onAbort, { once: true });

		xhr.upload.onprogress = (ev) => {
			if (ev.lengthComputable && ev.total > 0) {
				item.progress = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
			}
		};
		xhr.onload = () => {
			activeXhrs.delete(xhr);
			signal.removeEventListener("abort", onAbort);
			batch.signal.removeEventListener("abort", onAbort);
			let data: Record<string, unknown> = {};
			try {
				data = JSON.parse(xhr.responseText || "{}");
			} catch {}
			if (xhr.status >= 200 && xhr.status < 300) {
				item.progress = 100;
				resolve(data);
			} else {
				reject(Error(String(data.error || `上传失败 (${xhr.status})`)));
			}
		};
		xhr.onerror = () => {
			activeXhrs.delete(xhr);
			reject(Error("网络中断，可点击重试"));
		};
		xhr.ontimeout = () => {
			activeXhrs.delete(xhr);
			reject(Error("上传超时，可点击重试"));
		};
		xhr.onabort = () => {
			activeXhrs.delete(xhr);
			reject(Error("已取消"));
		};
		xhr.send(item.blob);
	});
}

async function call(path: string, body?: Blob | string, kind?: string) {
	const r = await fetch(
		base + path,
		teaFetchInit({
			method: body ? "POST" : "GET",
			body,
			headers: {
				"X-Tea-Device": device,
				...(kind
					? { "X-Tea-Kind": kind }
					: body
						? { "Content-Type": "application/json" }
						: {}),
			},
			signal: AbortSignal.any([
				signal,
				batch.signal,
				AbortSignal.timeout(35000),
			]),
		}),
	);
	const data = await r.json();
	if (!r.ok) throw Error(data.error || "请求失败");
	return data;
}

function stopBatch() {
	batch.abort();
	for (const x of activeXhrs) {
		try {
			x.abort();
		} catch {}
	}
	activeXhrs.clear();
}

async function send(list: Item[]) {
	if (busy) return;
	batch = new AbortController();
	busy = true;
	try {
		for (let i = 0; i < list.length; i += 2) {
			if (batch.signal.aborted) break;
			const pair = list.slice(i, i + 2);
			await Promise.all(
				pair.map(async (item) => {
					if (!item.blob || item.done || item.uploaded) return;
					item.locked = true;
					item.status = "上传中";
					item.progress = 5;
					try {
						await uploadWithProgress(item);
						item.uploaded = true;
						item.progress = 100;
						item.status = "已上传";
					} catch (e) {
						item.status = (e as Error).message;
					}
				}),
			);
			for (const item of pair) {
				if (batch.signal.aborted) break;
				if (!item.uploaded || item.done) continue;
				item.status = "等待事件确认";
				try {
					let result = await call(
						`publish/${item.txn}`,
						JSON.stringify({ caption: item.caption.slice(0, 120) }),
					);
					for (let n = 0; n < 25 && result.status === "pending"; n++) {
						await new Promise((resolve) => setTimeout(resolve, 450));
						result = await call(`messages/${item.txn}`);
					}
					if (result.status !== "sent")
						throw Error(result.status === "pending" ? "结果未知" : "发送失败");
					item.done = true;
					item.status = "已发送";
				} catch (e) {
					item.status = (e as Error).message;
				}
			}
		}
	} finally {
		if (batch.signal.aborted)
			for (const item of list)
				if (!item.done) item.status = "已停止，可按原事务幂等重试";
		busy = false;
		items = items.filter((item) => {
			if (item.done && item.url) URL.revokeObjectURL(item.url);
			return !item.done;
		});
	}
}

async function pick(value: string) {
	remember(value);
	pickerOpen = false;
	const art = stickers.find((s) => s.url === value);
	if (!art) {
		const inline = stickers.find((s) => s.code === value);
		if (inline) {
			if (batch.signal.aborted) batch = new AbortController();
			try {
				const r = await fetch(inline.url, { signal });
				await call(`upload/${crypto.randomUUID()}`, await r.blob(), "sticker");
			} catch {
				notice = "行内表情降级为文字";
			}
			if (signal.aborted) return;
		}
		composer.setRangeText(
			value,
			composer.selectionStart,
			composer.selectionEnd,
			"end",
		);
		composer.dispatchEvent(new Event("input", { bubbles: true }));
		composer.focus();
		return;
	}
	if (items.length >= 5 || busy) {
		notice = "请先处理当前待发送队列";
		return;
	}
	try {
		const r = await fetch(art.url, { signal });
		if (!r.ok) throw Error();
		const blob = await r.blob();
		if (items.length >= 5 || busy || signal.aborted) return;
		items.push({
			mode: "sticker",
			txn: crypto.randomUUID(),
			file: new File([blob], "sticker.webp"),
			blob,
			url: art.url,
			caption: art.label,
			status: "",
			progress: 0,
			original: true,
			kind: "sticker",
		});
		await send([items[items.length - 1]]);
	} catch {
		notice = "无法加载贴纸";
	}
}
</script>

<div class="tray" class:has-content={pickerOpen || items.length > 0 || !!notice}>
	<input
		hidden
		bind:this={imgInput}
		type="file"
		multiple
		aria-label="选择图片"
		accept="image/png,image/jpeg,image/webp,image/gif"
		onchange={() => {
			if (imgInput?.files) add(imgInput.files, false);
			if (imgInput) imgInput.value = "";
		}}
	/>
	<input
		hidden
		bind:this={fileInput}
		type="file"
		multiple
		aria-label="选择文件附件"
		accept={fileAcceptAttr}
		onchange={() => {
			if (fileInput?.files) add(fileInput.files, true);
			if (fileInput) fileInput.value = "";
		}}
	/>
	{#if items.length || busy || notice}
		<div class="tray-actions">
			{#if items.length}
				<button type="button" class="tray-send" disabled={busy || items.some((i) => !i.blob)} onclick={() => send(items)}>
					发送附件 ({items.length})
				</button>
			{/if}
			{#if busy}
				<button type="button" onclick={stopBatch}>取消传输</button>
			{/if}
			{#if notice}
				<span class="tray-notice">{notice}</span>
				<button type="button" class="tray-dismiss" aria-label="关闭提示" onclick={() => (notice = "")}>×</button>
			{/if}
		</div>
	{/if}
	{#if pickerOpen}
		<div class="panel" role="dialog" aria-label="表情与贴纸">
			<div class="tabs">
				{#each ["最近", "Emoji", "颜文字", "行内", ...packs.map((p) => p.name), "贴纸"] as name}
					<button type="button" class:chosen={tab === name} onclick={() => (tab = name)}>{name}</button>
				{/each}
			</div>
			<div class="picker-search">
				<input placeholder="搜索表情" aria-label="搜索表情" bind:value={query} />
				{#if tab === "行内"}
					<small>本地替代包 · 未加载外部 {walineSources.join(" / ")}</small>
				{/if}
			</div>
			<div class="grid">
				{#each tab === "最近" ? recent : tab === "Emoji" ? ["✨", "🌸", "🍵", "🥰", "💫", "🌙"] : tab === "颜文字" ? ["(｡･ω･｡)", "(≧▽≦)", "(つд⊂)"] : stickers.filter((s) => ["行内", "贴纸"].includes(tab) || s.code.startsWith(`[${tab}_`)).map((s) => (tab === "行内" ? s.code : s.url)) as v}
					{@const art = stickers.find((s) => s.url === v || s.code === v)}
					{#if !query || (art?.label ?? v).includes(query)}
						<button type="button" title={art?.label ?? v} onclick={() => pick(v)}>
							{#if art}
								<img src={art.url} alt={art.label} /><span>{art.label}</span>
							{:else}
								{v}
							{/if}
						</button>
					{/if}
				{:else}
					<span class="empty-tip">尚无记录</span>
				{/each}
			</div>
		</div>
	{/if}
	{#if items.length}
		<div class="queue" aria-label="待发送媒体与文件">
			{#each items as item (item.txn)}
				<div class="queue-item" class:is-file={item.mode === "file"}>
					{#if item.mode === "file"}
						<span class="queue-file-icon"><Icon name="FileText" /></span>
						<span class="queue-file-name" title={item.filename}>{item.filename}</span>
						<span class="queue-file-ext">{(item.ext ?? "file").toUpperCase()}</span>
					{:else}
						<img src={item.url} alt="待发送预览" />
						{#if item.kind !== "sticker"}
							<label>
								<input
									type="checkbox"
									disabled={item.locked || item.status === "处理中"}
									bind:checked={item.original}
									onchange={() => void convert(item)}
								/>原图
							</label>
							<input
								placeholder="附文"
								aria-label="图片附文"
								maxlength="120"
								disabled={item.locked}
								bind:value={item.caption}
							/>
						{/if}
					{/if}
					<span class="item-meta">
						{item.blob ? formatFileSize(item.blob.size) : ""}
						{#if item.progress > 0 && item.progress < 100} {item.progress}%{/if}
						{item.status}
					</span>
					{#if item.locked && !busy}
						<button type="button" onclick={() => send([item])}>重试</button>
					{/if}
					<button type="button" disabled={busy} onclick={() => remove(item)}>移除</button>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
.tray {
	font-size: 12px;
	position: relative;
	line-height: 1.5;
}
.tray.has-content {
	margin-bottom: 6px;
}
.tray-actions {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
	margin-bottom: 4px;
}
.tray button {
	padding: 4px 8px;
	border-radius: 9px;
}
.tray-send {
	background: var(--own);
	color: var(--ownText);
	font-weight: 600;
}
.tray button:hover,
.chosen {
	background: #68b9ab44;
}
.tray-notice {
	color: var(--dim);
}
.tray-dismiss {
	padding: 2px 6px;
	font-size: 11px;
}
.panel {
	position: relative;
	z-index: 6;
	background: var(--card);
	color: inherit;
	border: 1px solid var(--line);
	box-shadow: 0 6px 25px #23192629;
	border-radius: 14px;
	padding: 10px;
	max-width: 100%;
	margin-bottom: 6px;
}
.tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 3px;
	margin-bottom: 6px;
}
.picker-search {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
	margin-bottom: 6px;
}
.picker-search input {
	background: var(--field);
	border: 1px solid var(--line);
	border-radius: 8px;
	padding: 4px 8px;
	color: inherit;
	max-width: 180px;
}
.grid,
.queue {
	display: flex;
	flex-wrap: wrap;
	max-height: 148px;
	overflow: auto;
	gap: 5px;
}
.grid button {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 2px;
}
.grid img,
.queue img {
	width: 52px;
	height: 46px;
	display: block;
	object-fit: contain;
	border-radius: 6px;
}
.queue-item {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
	padding: 4px 8px;
	background: var(--hover);
	border-radius: 9px;
	max-width: 100%;
}
.queue-file-icon {
	display: inline-flex;
	color: var(--accent);
}
.queue-file-name {
	max-width: 180px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-weight: 600;
}
.queue-file-ext {
	font-size: 10px;
	padding: 1px 5px;
	border-radius: 5px;
	background: var(--field);
	color: var(--accent);
}
.queue input[placeholder] {
	width: 90px;
	color: inherit;
	background: var(--field);
	border: 1px solid var(--line);
	border-radius: 6px;
	padding: 2px 6px;
}
.item-meta,
.empty-tip {
	color: var(--dim);
}
</style>
