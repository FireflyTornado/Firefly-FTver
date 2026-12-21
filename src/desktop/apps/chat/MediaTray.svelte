<script lang="ts">
import { onMount } from "svelte";
import { prepare } from "./media-file";
import { stickers, packs, walineSources } from "./tea-packs";
let {
	composer,
	channel,
	device,
}: { composer: HTMLTextAreaElement; channel: string; device: string } =
	$props();
type Item = {
	file: File;
	txn: string;
	url: string;
	original: boolean;
	caption: string;
	status: string;
	blob?: Blob;
	kind?: string;
	uploaded?: boolean;
	locked?: boolean;
	done?: boolean;
};
let items = $state<Item[]>([]);
let input: HTMLInputElement;
let open = $state(false);
let tab = $state("贴纸");
let notice = $state("");
let busy = $state(false);
let recent = $state<string[]>([]);
const abort = new AbortController();
const signal = abort.signal;
let batch = new AbortController();
let query = $state("");
const base = $derived("/api/v1/channels/" + channel + "/");
const key = $derived("tea.recent." + device);
function remember(value: string) {
	recent = [value, ...recent.filter((s) => s !== value)].slice(0, 40);
	try {
		sessionStorage.setItem(key, JSON.stringify(recent));
	} catch {}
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
function add(files: FileList) {
	if (busy) return;
	notice = files.length + items.length > 5 ? "最多 5 张，超出部分未加入" : "";
	for (const file of Array.from(files).slice(0, 5 - items.length)) {
		if (
			!/^image\/(png|jpeg|webp|gif)$/.test(file.type) ||
			file.size > 10485760
		) {
			notice = "已跳过格式不支持或大于 10 MiB 的图片";
			continue;
		}
		items.push({
			file,
			txn: crypto.randomUUID(),
			url: URL.createObjectURL(file),
			original: false,
			caption: "",
			status: "",
		});
		void convert(items[items.length - 1]);
	}
}
function remove(item: Item) {
	URL.revokeObjectURL(item.url);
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
			if (files) add(files);
		},
		{ signal },
	);
	composer.addEventListener(
		"paste",
		(e) => {
			if (e.clipboardData?.files.length) {
				e.preventDefault();
				add(e.clipboardData.files);
			}
		},
		{ signal },
	);
	return () => {
		abort.abort();
		for (const item of items) URL.revokeObjectURL(item.url);
	};
});
async function call(path: string, body?: Blob | string, kind?: string) {
	const r = await fetch(base + path, {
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
		signal: AbortSignal.any([signal, batch.signal, AbortSignal.timeout(35000)]),
	});
	const data = await r.json();
	if (!r.ok) throw Error(data.error || "请求失败");
	return data;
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
					try {
						await call("upload/" + item.txn, item.blob, item.kind);
						item.uploaded = true;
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
						"publish/" + item.txn,
						JSON.stringify({ caption: item.caption }),
					);
					for (let n = 0; n < 25 && result.status === "pending"; n++) {
						await new Promise((resolve) => setTimeout(resolve, 450));
						result = await call("messages/" + item.txn);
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
				if (!item.done) item.status = "已停止，已提交的事件可能送达";
		busy = false;
		items = items.filter((item) => {
			if (item.done) URL.revokeObjectURL(item.url);
			return !item.done;
		});
	}
}
async function pick(value: string) {
	remember(value);
	open = false;
	const art = stickers.find((s) => s.url === value);
	if (!art) {
		const inline = stickers.find((s) => s.code === value);
		if (inline) {
			if (batch.signal.aborted) batch = new AbortController();
			try {
				const r = await fetch(inline.url, { signal });
				await call("upload/" + crypto.randomUUID(), await r.blob(), "sticker");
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
		notice = "请先处理当前图片";
		return;
	}
	try {
		const r = await fetch(art.url, { signal });
		if (!r.ok) throw Error();
		const blob = await r.blob();
		if (items.length >= 5 || busy || signal.aborted) return;
		items.push({
			txn: crypto.randomUUID(),
			file: new File([blob], "sticker.webp"),
			blob,
			url: art.url,
			caption: art.label,
			status: "",
			original: true,
			kind: "sticker",
		});
		await send([items[items.length - 1]]);
	} catch {
		notice = "无法加载贴纸";
	}
}
</script>
<div class="tray">
<input hidden bind:this={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" onchange={()=>{if(input.files)add(input.files);input.value=""}}/>
<button disabled={busy} onclick={()=>input.click()}>＋ 图片</button>
<button disabled={busy} onclick={()=>open=!open}>☺ 表情与贴纸</button>
{#if items.length}<button disabled={busy||items.some(i=>!i.blob)} onclick={()=>send(items)}>发送图片 ({items.length})</button>{/if}
{#if busy}<button onclick={()=>batch.abort()}>停止发送</button>{/if}
{notice}
{#if open}
<div class="panel">
{#each ["最近","Emoji","颜文字","行内",...packs.map(p=>p.name),"贴纸"] as name}<button class:chosen={tab===name} onclick={()=>tab=name}>{name}</button>{/each}
<input placeholder="搜索表情" bind:value={query}/>{#if tab==="行内"}<small>本地替代包 · 未加载外部 {walineSources.join(" / ")}</small>{/if}
<div class="grid">
{#each tab==="最近"?recent:tab==="Emoji"?["✨","🌸","🍵","🥰","💫","🌙"]:tab==="颜文字"?["(｡･ω･｡)","(≧▽≦)","(つд⊂)"]:stickers.filter(s=>["行内","贴纸"].includes(tab)||s.code.startsWith("["+tab+"_")).map(s=>tab==="行内"?s.code:s.url) as v}
{@const art=stickers.find(s=>s.url===v||s.code===v)}
{#if !query||(art?.label??v).includes(query)}<button onclick={()=>pick(v)}>{#if art}<img src={art.url} alt={art.label}/>{art.label}{:else}{v}{/if}</button>{/if}
{:else}尚无记录{/each}
</div></div>{/if}
<div class="queue">
{#each items as item (item.txn)}
<div><img src={item.url} alt="预览"/>
{#if item.kind!=="sticker"}<label><input type="checkbox" disabled={item.locked||item.status==="处理中"} bind:checked={item.original} onchange={()=>void convert(item)}/>原图</label>
<input placeholder="附文" maxlength="120" disabled={item.locked} bind:value={item.caption}/>{/if}
{item.blob?Math.ceil(item.blob.size/1024)+" KiB":""} {item.status}
{#if item.locked&&!busy}<button onclick={()=>send([item])}>重试</button>{/if}
<button disabled={busy} onclick={()=>remove(item)}>移除</button></div>
{/each}
</div>
</div>
<style>
.tray{font-size:12px;position:relative;line-height:1.5}
.tray button{padding:4px 7px;border-radius:9px}
.tray button:hover,.chosen{background:#68b9ab44}
.panel{position:relative;z-index:6;background:var(--field);color:inherit;box-shadow:0 6px 25px #23192629;border-radius:15px;padding:10px;max-width:100%}
.grid,.queue{display:flex;flex-wrap:wrap;max-height:135px;overflow:auto;gap:4px}
.grid img,.queue img{width:52px;height:46px;display:block;object-fit:contain}
.queue>div{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.queue input[placeholder]{width:85px;color:inherit}
</style>
