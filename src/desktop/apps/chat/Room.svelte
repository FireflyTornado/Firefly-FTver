<script lang="ts">
import { onMount, tick, untrack } from "svelte";
import { showGalleryLightbox } from "@/utils/gallery-lightbox";
import { teaConfig } from "../../config/teaConfig";
import { preferences } from "../../core/preferences";
import Avatar from "./Avatar.svelte";
import Brand from "./Brand.svelte";
import Content from "./Content.svelte";
import Garden from "./Garden.svelte";
import { Mock, people, sites, states } from "./mock";
import {
	applyPage,
	type Channel,
	MAX,
	type Member,
	type Message,
	merge,
	type Room,
	redact,
	type Source,
	type Update,
	validText,
} from "./model";
import Sky from "./Sky.svelte";
import Icon from "./Symbol.svelte";
import { useTea } from "./session";
import "./tea.css";

const shell = useTea();
const { options, account, badge, notice } = shell;
const { dark } = preferences();
const night = $derived(
	$options.theme === "流萤" || ($options.theme === "跟随桌面" && $dark),
);
const mock = new Mock();
const source: Source = mock;
let rooms = $state(source.rooms);
const query = new URLSearchParams(location.search);
let channel = $state<Channel>(teaConfig.initial);
const room = $derived(rooms.find((c) => c.id === channel) ?? rooms[0]);
const me = $derived(people.find((p) => p.id.startsWith(`@${$account}:`)));
mock.rulesVersion = shell.rulesVersion;
let rules = $state(source.rulesVersion);
let accepted = $state(untrack(() => shell.joined.get($account)));
const joining = $derived(!!me && rules !== accepted);
let width = $state(0);
let panel = $state<boolean>();
let drawer = $state(false);
let sheet = $state("");
let profile = $state<Member>();
let selected = $state("");
let filter = $state("");
let search = $state("");
let keyword = $state("");
const members = $derived(panel ?? width >= 1100);

let originalDraft = "";
let draft = $state("");
let reply = $state("");
let editing = $state("");
let online = $state(true);
let toast = $state("");
let highlight = $state("");
let back = $state<{ id?: string; offset: number; top: number }>();
let bottom = $state(true);
let visible = $state(!document.hidden);
let now = $state(Date.now());
let stream = $state<HTMLDivElement>();
let input = $state<HTMLTextAreaElement>();
let upload = $state<HTMLInputElement>();
let file = $state<{ name: string; url?: string }>();
let manual = $state(0);
let timer: number;
let glow: number;
let hold: number;
let held = false;
let alive = true;
let viewer: ReturnType<typeof showGalleryLightbox>;
let audio: AudioContext | undefined;
const timers = new Set<number>();
const positions = new Map<string, number>();
const valid = $derived(validText(draft));
const count = $derived(Array.from(draft).length);
const pins = $derived(room.canRead ? room.pins : []);
const latest = $derived(
	room.latest && pins.includes(room.latest) ? room.latest : pins[0],
);
const active = $derived(
	visible &&
		shell.active() &&
		!drawer &&
		!sheet &&
		!profile &&
		!(width < 1100 && members),
);
const emojis = [
	"👍",
	"❤️",
	"😂",
	"🎉",
	"😮",
	"🥹",
	"🌙",
	"☕",
	"🍃",
	"✨",
	"🐾",
	"🌸",
];
const key = () => `firefly.tea.draft.${$account}.${channel}`;
const person = (id: string) =>
	room.members.find((m) => m.id === id) ?? people.find((m) => m.id === id);
const find = (id?: string) =>
	room.canRead ? room.items.find((m) => m.id === id) : undefined;
const current = $derived(find(selected));
const summary = (m?: Message) =>
	!m ? "历史消息尚未加载" : m.withdrawn ? "消息已撤回" : m.text || "图片";
const time = (m: Message) =>
	new Date(m.time).toLocaleTimeString("zh-CN", {
		hour: "2-digit",
		minute: "2-digit",
	});
const date = (m: Message) => new Date(m.time).toLocaleDateString("zh-CN");
function flash(text: string) {
	toast = text;
	clearTimeout(timer);
	timer = window.setTimeout(() => (toast = ""), 2200);
}
async function copy(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		flash("已复制");
	} catch {
		flash("无法访问剪贴板");
	}
}
function store() {
	try {
		if (editing) return;
		if (draft) localStorage.setItem(key(), draft);
		else localStorage.removeItem(key());
	} catch {}
}
function load() {
	try {
		draft = localStorage.getItem(key()) ?? "";
	} catch {
		draft = "";
	}
}
function cleanup() {
	if (file?.url) URL.revokeObjectURL(file.url);
	file = undefined;
	viewer?.close();
	viewer = null;
}
async function view(src: string) {
	const [{ Fancybox }] = await Promise.all([
		import("@fancyapps/ui"),
		import("@fancyapps/ui/dist/fancybox/fancybox.css"),
	]);
	if (
		alive &&
		room.canRead &&
		(src === file?.url || room.items.some((m) => m.image === src))
	)
		viewer = showGalleryLightbox(Fancybox, [src]);
}
function dismiss() {
	profile = undefined;
	sheet = "";
	drawer = false;
	search = "";
	keyword = "";
	selected = "";
	if (width < 1100) panel = undefined;
}
function change(id: Channel) {
	if (stream?.clientHeight) positions.set(channel, stream.scrollTop);
	store();
	cleanup();
	dismiss();
	channel = id;
	reply = editing = highlight = "";
	back = undefined;
	load();
	const pos = positions.get(id);
	tick().then(() => {
		if (stream) {
			stream.scrollTop = pos ?? stream.scrollHeight;
			check();
		}
	});
}
function identity(id: string) {
	for (const t of timers) clearTimeout(t);
	timers.clear();
	cleanup();
	dismiss();
	$notice = null;
	positions.clear();
	$account = id;
	accepted = shell.joined.get(id);
	mock.actor = me;
	mock.next = "正常";
	rooms = source.rooms.map((c) => structuredClone(c));
	for (const c of rooms) {
		const left = shell.left.has(`${id}/${c.id}`);
		c.membership = left ? "left" : me && !joining ? "join" : "none";
		c.canSend = c.membership === "join";
		c.canRead = c.canSend || c.id === "local";
		c.canPin = id === "lulu";
		if (!id) c.unread = 0;
		if (me && !c.members.some((p) => p.id === me?.id) && !joining)
			c.members.push(me);
	}
	channel = rooms.find((c) => c.id === channel && c.canRead)?.id ?? "local";
	draft = "";
	reply = editing = highlight = "";
	back = undefined;
	load();
	end();
}
function anchor(node: HTMLDivElement) {
	let last: HTMLElement | undefined;
	let offset = 0;
	function remember() {
		const top = node.getBoundingClientRect().top;
		last = Array.from(node.querySelectorAll<HTMLElement>(".msg")).find(
			(el) => el.getBoundingClientRect().bottom > top,
		);
		offset = last ? last.getBoundingClientRect().top - top : 0;
	}
	const observer = new ResizeObserver(() => {
		if (!node.clientHeight) return;
		if (bottom) node.scrollTop = node.scrollHeight;
		else if (last?.isConnected)
			node.scrollTop +=
				last.getBoundingClientRect().top -
				node.getBoundingClientRect().top -
				offset;
		remember();
	});
	observer.observe(node);
	node.addEventListener("scroll", remember);
	return {
		destroy() {
			observer.disconnect();
			node.removeEventListener("scroll", remember);
		},
	};
}
function check() {
	if (stream)
		bottom = stream.scrollHeight - stream.clientHeight - stream.scrollTop < 32;
}
function bookmark() {
	const top = stream?.scrollTop ?? 0;
	const y = stream?.getBoundingClientRect().top ?? 0;
	const first = Array.from(
		stream?.querySelectorAll<HTMLElement>("[data-event]") ?? [],
	).find((el) => el.getBoundingClientRect().bottom > y);
	return {
		id: first?.dataset.event,
		offset: first ? first.getBoundingClientRect().top - y : 0,
		top,
	};
}
function goBack() {
	if (!back || !stream) return;
	const el = Array.from(
		stream.querySelectorAll<HTMLElement>("[data-event]"),
	).find((x) => x.dataset.event === back?.id);
	stream.scrollTop = el
		? stream.scrollTop +
			el.getBoundingClientRect().top -
			stream.getBoundingClientRect().top -
			back.offset
		: back.top;
	back = undefined;
	highlight = "";
	check();
}
function end() {
	tick().then(() => {
		if (stream) {
			stream.scrollTop = stream.scrollHeight;
			check();
		}
	});
}
async function locate(id: string) {
	if (!room.canRead) return;
	dismiss();
	if (!find(id)) {
		const prior = source.history(channel, id);
		applyPage(room, prior, "older");
		if (!find(id)) return flash("消息不存在或不可访问");
	}
	back ??= bookmark();
	bottom = false;
	highlight = id;
	clearTimeout(glow);
	await tick();
	stream?.querySelector(".hit")?.scrollIntoView({ block: "center" });
	glow = window.setTimeout(() => (highlight = ""), 2600);
}
function pin(id: string) {
	if (!room.canPin || !room.canRead || !find(id)) return;
	if (pins.includes(id)) {
		room.pins = pins.filter((p) => p !== id);
		if (room.latest === id) room.latest = undefined;
	} else {
		room.pins = [id, ...pins];
		room.latest = id;
	}
}
function receive(id: Channel, e: Update) {
	const c = rooms.find((x) => x.id === id);
	if (!c) return;
	if (e.kind === "access") {
		c.before = c.after = c.resume = undefined;
		c.canRead = e.read;
		c.canSend = e.send;
		if (!e.read) {
			c.unread = 0;
			c.firstUnread = undefined;
			$notice = null;
			if (channel === id) {
				if (editing) draft = originalDraft;
				dismiss();
				cleanup();
				reply = editing = highlight = "";
				toast = "";
			}
		}
		return;
	}
	if (e.kind === "redact") {
		if (channel === id) {
			if (editing === e.id) {
				editing = "";
				draft = originalDraft;
				store();
			}
			if (selected === e.id) dismiss();
			viewer?.close();
		}
		redact(c, e.id);
		$notice = null;
		return;
	}
	if (!c.canRead) return;
	if (e.kind === "member") {
		const i = c.members.findIndex((x) => x.id === e.member.id);
		if (i < 0) c.members.push(e.member);
		else c.members[i] = e.member;
		if (profile?.id === e.member.id) profile = e.member;
		return;
	}
	if (e.kind === "receipt") {
		const m = c.items.find((x) => x.id === e.id);
		if (m && !m.withdrawn) m.read = e.read;
		return;
	}
	if (e.kind === "sync") {
		c.resume = undefined;
		for (const m of source.rooms.find((x) => x.id === id)?.items ?? [])
			merge(c, m);
		flash("已重新同步");
		return;
	}
	const m = e.message;
	const known = c.items.some(
		(x) => x.id === m.id || (m.txn && x.txn === m.txn),
	);
	merge(c, m);
	if (known) return;
	if (channel === id && bottom && active) end();
	else if (channel === id) bottom = false;
	if (channel === id && active && bottom) return;
	if (!c.unread) c.firstUnread = m.id;
	c.unread++;
	const level = $options.notify;
	const mention = me && m.text.includes(`@${me.name}`);
	if (
		!me ||
		$options.quiet ||
		level === "关闭" ||
		!(
			level === "全部消息" ||
			mention ||
			(level === "与我相关" &&
				c.items.some((x) => x.id === m.reply && x.sender === me?.id))
		)
	)
		return;
	$notice = {
		text: `${c.name} · ${mention ? "有人提到了你" : "收到新消息"}`,
		jump: () => {
			if (!c.canRead) return;
			$notice = null;
			shell.open();
			change(id);
			tick().then(() => locate(m.id));
		},
	};
	if ($options.sound) {
		audio ??= new AudioContext();
		const osc = audio.createOscillator();
		const gain = audio.createGain();
		gain.gain.value = 0.035;
		osc.connect(gain).connect(audio.destination);
		osc.start();
		osc.stop(audio.currentTime + 0.13);
	}
}
$effect(() => {
	if (active && room.canRead && bottom && stream?.clientHeight) {
		room.unread = 0;
		if ($options.receipts && me) {
			const m = room.items.at(-1);
			if (m && !m.withdrawn && m.sender !== me.id && !m.read?.includes(me.id))
				m.read = [...(m.read ?? []), me.id];
		}
	}
});
$effect(() => {
	$badge = rooms.reduce((n, c) => n + (c.canRead ? c.unread : 0), 0);
});
$effect(() => {
	if ($options.quiet || $options.notify === "关闭") $notice = null;
});
$effect(() => {
	if (width >= 1100) drawer = false;
});
$effect(() => {
	draft;
	manual;
	if (input) {
		input.style.height = "auto";
		input.style.height = `${Math.max(input.scrollHeight, manual)}px`;
	}
});
function later(fn: () => void, delay: number) {
	const t = window.setTimeout(() => {
		timers.delete(t);
		fn();
	}, delay);
	timers.add(t);
}
function attempt(c: Room, m: Message, retry = false, delay = 1000) {
	if (
		!online ||
		!c.canRead ||
		!c.canSend ||
		!m.txn ||
		m.sender !== me?.id ||
		joining ||
		m.withdrawn ||
		m.state === "conflict" ||
		(m.retryAt ?? 0) > Date.now()
	)
		return;
	// 终态重发必须由用户发起，并分配新事务号。未知结果先查原事务。
	if (retry && (m.state === "failed" || m.state === "cancelled")) {
		m.txn = crypto.randomUUID();
		m.id = `local-${m.txn}`;
	}
	const txn = m.txn;
	const body = { txn, text: m.text };
	let result = retry ? source.lookup(c.id, txn) : source.send(c.id, body);
	if (
		result &&
		!("status" in result) &&
		result.error === "TXN_NOT_FOUND" &&
		retry &&
		m.state !== "pending"
	)
		result = source.send(c.id, body);
	if (!result || ("status" in result && result.status === "pending")) {
		m.state = result ? "pending" : "unknown";
		later(() => {
			if (
				!c.items.includes(m) ||
				m.withdrawn ||
				m.txn !== txn ||
				!(m.state === "pending" || m.state === "unknown")
			)
				return;
			if (!online || !active || !c.canSend || !c.canRead || joining) {
				m.state = "unknown";
				return;
			}
			attempt(c, m, true, Math.min(delay * 2, 8000));
		}, delay);
		return;
	}
	if (!("status" in result)) {
		if (result.retryMs !== undefined) {
			const wait = result.retryMs + Math.ceil(Math.random() * 250);
			m.state = "limited";
			m.retryAt = Date.now() + wait;
			later(() => (now = Date.now()), wait + 10);
		} else m.state = result.error === "TXN_CONFLICT" ? "conflict" : "unknown";
		return;
	}
	if (result.txn !== txn) {
		m.state = "conflict";
		return;
	}
	if (result.status === "sent" && result.eventId) {
		const event = { ...m, id: result.eventId, state: undefined };
		merge(c, event);
		if (retry)
			later(() => mock.emit(c.id, { kind: "message", message: event }), 250);
	} else
		m.state =
			result.status === "failed"
				? "failed"
				: result.status === "cancelled"
					? "cancelled"
					: "unknown";
}
function membership(join: boolean) {
	if (!me || joining) return;
	const key = `${$account}/${channel}`;
	if (join) shell.left.delete(key);
	else shell.left.add(key);
	room.membership = join ? "join" : "left";
	receive(channel, {
		kind: "access",
		read: join || channel === "local",
		send: join,
	});
	dismiss();
}
function send(explicit = false, sticker = false) {
	if (!me || !room.canRead || !valid || !online) return;
	if (joining) {
		if (!explicit) return;
		const admission = source.join({ rulesVersion: rules });
		if (
			"error" in admission ||
			admission.membership !== "active" ||
			admission.rulesVersion !== rules ||
			admission.mxid !== me.id
		)
			return flash("加入失败，草稿已保留");
		for (const c of rooms) {
			const info = admission.channels.find((x) => x.id === c.id);
			if (c.membership === "left") continue;
			c.membership = info?.membership;
			const denied = c.membership === "waiting" || !info?.canRead;
			receive(c.id, {
				kind: "access",
				read: !denied,
				send:
					!!info?.canSend && !denied && c.membership === "join" && !c.paused,
			});
		}
		accepted = rules;
		shell.joined.set($account, rules);
		for (const c of rooms)
			if (
				c.membership === "join" &&
				c.canRead &&
				!c.members.some((p) => p.id === me?.id)
			)
				c.members.push(me);
	}
	if (!room.canSend) return flash("暂不能发言，草稿已保留");
	const old = find(editing);
	if (editing) {
		if (!old || old.withdrawn || old.sender !== me.id) return;
		old.text = draft;
		old.edited = true;
	} else {
		const txn = crypto.randomUUID();
		room.items.push({
			id: `local-${txn}`,
			sender: me.id,
			time: Date.now(),
			txn,
			text: draft,
			reply: reply || undefined,
			sticker,
		});
		attempt(room, room.items[room.items.length - 1]);
	}
	draft = editing ? originalDraft : "";
	editing = reply = "";
	store();
	dismiss();
	end();
}
function insert(value: string) {
	draft += value;
	store();
	dismiss();
	input?.focus();
}
function react(m: Message, s: string) {
	if (!me || joining || !room.canSend || m.withdrawn) return;
	m.reactions ??= {};
	const ids = m.reactions[s] ?? [];
	m.reactions[s] = ids.includes(me.id)
		? ids.filter((x) => x !== me?.id)
		: [...ids, me.id];
	dismiss();
}
function menu(m: Message) {
	if (m.state || m.withdrawn) return;
	selected = m.id;
	sheet = "消息操作";
}
function keydown(e: KeyboardEvent) {
	if (
		e.isComposing ||
		e.keyCode === 229 ||
		e.key !== "Enter" ||
		e.shiftKey ||
		!!(e.ctrlKey || e.metaKey) !== $options.ctrl
	)
		return;
	e.preventDefault();
	if (!joining) send();
}
function attach(node: HTMLInputElement) {
	const f = node.files?.[0];
	if (!f) return;
	cleanup();
	file = {
		name: f.name,
		url: /^image\/(png|jpeg|gif|webp|avif)$/.test(f.type)
			? URL.createObjectURL(f)
			: undefined,
	};
	node.value = "";
}
function gesture(
	node: HTMLElement,
	initial: { hold: () => void; swipe?: () => void },
) {
	let action = initial;
	let x = 0;
	let y = 0;
	let tracking = false;
	// 长按后浮层会出现在手指下，阻止浏览器向新目标派发合成点击。
	function finishTouch(event: TouchEvent) {
		if (held && event.cancelable) event.preventDefault();
	}
	node.addEventListener("touchend", finishTouch, { passive: false });
	function cancel() {
		clearTimeout(hold);
		tracking = false;
	}
	node.onpointerdown = (e) => {
		held = false;
		if (e.pointerType === "mouse") return;
		x = e.clientX;
		y = e.clientY;
		tracking = true;
		hold = window.setTimeout(() => {
			held = true;
			tracking = false;
			action.hold();
		}, 480);
	};
	node.onpointermove = (e) => {
		if (Math.abs(e.clientY - y) > 12) cancel();
		if (Math.abs(e.clientX - x) > 10) clearTimeout(hold);
	};
	node.onpointercancel = cancel;
	node.onpointerup = (e) => {
		if (
			tracking &&
			Math.abs(e.clientX - x) > 60 &&
			Math.abs(e.clientY - y) < 24
		) {
			action.swipe?.();
			held = true;
		}
		cancel();
	};
	return {
		update(v: typeof action) {
			action = v;
		},
		destroy() {
			cancel();
			node.removeEventListener("touchend", finishTouch);
			node.onpointerdown =
				node.onpointermove =
				node.onpointercancel =
				node.onpointerup =
					null;
		},
	};
}
function respond(m: Message) {
	if (me && room.canSend && !m.withdrawn) {
		reply = m.id;
		dismiss();
		input?.focus();
	}
}
function incoming(delayed = false) {
	const id = channel;
	const who = me;
	const owner = $account;
	dismiss();
	later(
		() => {
			if (owner === $account)
				mock.emit(id, {
					kind: "message",
					message: {
						id: `$${crypto.randomUUID()}`,
						sender: people[1].id,
						time: Date.now(),
						text: `@${who?.name} 新茶泡好了，来尝一杯吧！`,
					},
				});
		},
		delayed ? 3000 : 0,
	);
}
onMount(() => {
	const off = source.subscribe(receive);
	const target = shell.entry ? query.get("channel") : null;
	const msg = shell.entry ? query.get("message") : null;
	const as = shell.entry ? query.get("as") : null;
	shell.entry = false;
	identity(
		as === null ? $account : ["lulu", "anan", "new"].includes(as) ? as : "",
	);
	const match = rooms.find((c) => c.id === target && c.canRead);
	if (match) change(match.id);
	if (msg && (match || !target)) tick().then(() => locate(msg));
	return () => {
		alive = false;
		off();
		cleanup();
		audio?.close();
		for (const t of [...timers, timer, glow, hold]) clearTimeout(t);
		$notice = null;
		$badge = 0;
	};
});
</script>
<svelte:document onvisibilitychange={()=>visible=!document.hidden}/>
<svelte:window onkeydown={e=>{if(e.key==="Escape")dismiss()}}/>
{#snippet face(p:Member)}
<button class="face" title={p.name} aria-label={p.name} onclick={()=>{if(!held)profile=p;held=false}} use:gesture={{hold:()=>{if(me)insert("@"+p.name+" ")}}}><Avatar {p}/></button>
{/snippet}
{#snippet body(m:Message)}
 {#if m.reply}<button class="quote" onclick={()=>locate(m.reply??"")}>↳ {summary(find(m.reply))}</button>{/if}
 {#if m.image}{@const src=m.image}<button class="photo" onclick={()=>view(src)}><img src={src} alt="查看图片"/></button>{/if}
 <Content text={m.text}/>{#if m.edited}<small>（已编辑）</small>{/if}
{/snippet}
<div id="app" class="c" class:n={night} class:d={!night} class:list={drawer} class:compact={$options.compact} class:plain={!$options.sky} bind:clientWidth={width} style:--msg={$options.font+"px"} style:--light={$options.light/100}>
<div id="bodygrid">
{#if drawer}<button class="scrim" aria-label="收起频道" onclick={()=>drawer=false}></button>{/if}
<nav aria-label="频道">
<Brand/>
<label class="search"><Icon name="Search"/><input type="search" placeholder="搜索频道" bind:value={filter}/></label>
<div class="label">我的频道<span>0{rooms.length}</span></div>
{#each rooms.filter(c=>c.name.includes(filter.trim())) as c}
 {@const last=c.canRead?c.items.at(-1):undefined}
 <button class="rooms" class:on={c===room} onclick={()=>change(c.id)}>
 <span class="roomicon" class:sky={c.id==="lobby"}><Icon name={c.id==="lobby"?"Globe":"Coffee"}/></span>
 <span class="grow"><span class="row"><b>{c.name}</b>{#if last}<time>{time(last)}</time>{/if}</span>
 <span class="row"><span class="preview">{last?summary(last):c.intro}</span>{#if c.canRead&&c.unread}<span class="count">{c.unread}</span>{/if}</span></span></button>
{/each}
<Garden/>
<div class="identity">{#if me}{@render face(me)}{/if}<div class="grow"><b>{me?.name??"游客"}</b><small><span class="dot"></span>{online?"在线":"离线"} · 本地模拟</small></div>
<button class="icon" title="茶室设置" onclick={shell.settings}><Icon name="Settings"/></button></div>
</nav>
<main>
<Sky/>
<div class="room-head">
<button id="back" class="icon" title="频道列表" onclick={()=>drawer=true}><Icon name="PanelLeft"/></button>
<div class="grow"><h1>{room.name}</h1>
{#if room.canRead}<button id="desc" onclick={()=>panel=true}><span class="dot"></span>{room.members.filter(p=>p.status===0).length} 人在线 · {room.members.length} 位成员{room.id==="lobby"?" · 3 个站点":""}</button>{/if}</div>
{#if room.canRead}
{#if room.id==="lobby"}<button class="icon" title="互联站点" onclick={()=>sheet="互联站点"}><Icon name="Globe"/></button>{/if}
<button class="icon" title="搜索消息" onclick={()=>sheet="搜索消息"}><Icon name="Search"/></button>
<button class="icon wide" title="切换排列" disabled={!teaConfig.fields.compact.allowUserChange} onclick={()=> $options.compact=!$options.compact}><Icon name="Rows3"/></button>
<button class="icon" title="频道详情" class:active={members} onclick={()=>panel=!members}><Icon name="Users"/></button>
{/if}
<button class="icon" title="更多选项" onclick={()=>sheet="茶室菜单"}><Icon name="MoreHorizontal"/></button>
</div>
{#if !room.canRead}
<div class="empty"><h2>{room.name}</h2><p>{room.intro}</p><p>{room.membership==="waiting"?"等待邀请":room.membership==="left"?"已退出频道":"当前无访问权限"}</p></div>
{:else}
{#if latest}
<div id="pin"><Icon name="Pin"/><b>置顶</b><button class="ellipsis grow" onclick={()=>locate(latest)}><span>{summary(find(latest))}</span></button><button onclick={()=>sheet="置顶消息"}>共 {pins.length} 条 <Icon name="ChevronRight"/></button></div>
{/if}
{#if !online}<div id="net">连接已断开，草稿已保留<button onclick={()=>online=true}>重新连接</button></div>{/if}
<div id="stream" role="log" use:anchor bind:this={stream} onscroll={check}>
{#each room.items as m,i (m.id)}
 {@const prev=room.items[i-1]}
 {@const p=person(m.sender)}
 {@const mine=m.sender===me?.id}
 {@const unread=m.id===room.firstUnread&&!!me}
 {@const same=prev&&date(prev)===date(m)}
 {@const chain=same&&!unread&&!prev.withdrawn&&!prev.system&&prev.sender===m.sender&&Math.abs(m.time-prev.time)<120000}
 {#if !same}<div class="day">{date(m)===new Date().toLocaleDateString("zh-CN")?"今天":date(m)}</div>{/if}
 {#if unread}<div class="day unread">以下是新消息</div>{/if}
 {#if m.system||m.withdrawn}<div class="sys" class:hit={highlight===m.id}><span>{m.withdrawn?teaConfig.withdraw.replace("{name}",p?.name??"成员"):m.text}</span></div>
 {:else}
 <div class="msg" class:mine class:chain class:hit={highlight===m.id} data-event={m.id}>
 {#if chain||!p}<div class="spacer"></div>{:else}{@render face(p)}{/if}
 <div class="content">
 {#if !chain}<div class="meta"><b>{p?.name}</b>{#if !mine&&p}<span class="tag">{p.site}</span>{/if}<time>{time(m)}</time>{#if mine&&!m.state}<Icon name="Check"/>{/if}</div>{/if}
 <div class="message-line">
 <div role="group" class="bubble" class:sticker={m.sticker} use:gesture={{hold:()=>menu(m),swipe:()=>respond(m)}} oncontextmenu={e=>{e.preventDefault();menu(m)}}>{@render body(m)}</div>
 {#if !m.state}<button class="more" title="消息操作" onclick={()=>menu(m)}><Icon name="MoreHorizontal"/></button>{/if}
 </div>
 {#if m.state}<div class="delivery">{m.state==="cancelled"?"已取消":m.state==="pending"?"确认中":m.state==="conflict"?"事务冲突，未覆盖":m.state==="limited"?"发送过快":m.state==="unknown"?"结果未知":"发送失败"}
 {#if m.state!=="pending"&&m.state!=="conflict"}<button disabled={!online||!room.canSend||now<(m.retryAt??0)} onclick={()=>attempt(room,m,true)}>重试</button>{/if}</div>{/if}
 {#if m.reactions}<div class="react">{#each Object.entries(m.reactions) as [emoji,ids]}{#if ids.length}<button class:on={ids.includes(me?.id??"")} disabled={!me||joining||!room.canSend} onclick={()=>react(m,emoji)}>{emoji} {ids.length}</button>{/if}{/each}</div>{/if}
 {#if mine&&m.read?.length}<button class="receipt" onclick={()=>{selected=m.id;sheet="已读成员"}}>{#each m.read.slice(0,3) as id}{@const reader=person(id)}{#if reader}<Avatar p={reader}/>{/if}{/each}{m.read.length} 人已读</button>{/if}
 </div></div>
 {/if}
{/each}
</div>
<div id="jumpZone">{#if back!==undefined}<button onclick={goBack}>返回原位置</button>{/if}{#if !bottom}<button onclick={end}>↓ 最新消息 {room.unread||""}</button>{/if}</div>
{#if !me}<div id="guestbar">登录后即可参与讨论<button onclick={()=>identity("new")}>使用 Waline 登录 · 模拟</button></div>
{:else}
<footer>
{#if width>650}<button class="resize" title="拖动调整输入高度" onpointerdown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onpointermove={e=>{if(input&&e.currentTarget.hasPointerCapture(e.pointerId))manual=Math.max(40,Math.min(180,input.getBoundingClientRect().bottom-e.clientY))}}></button>{/if}
{#if joining}<div class="consent">昵称、头像将跨站公开。发送即同意<button onclick={()=>sheet="茶室规则"}>茶室规则</button>和<button onclick={()=>sheet="隐私说明"}>隐私说明</button>，资料与消息将跨站展示及同步。</div>{/if}
{#if !room.canSend&&!joining}<small>{room.membership==="left"?"已退出，当前仅可浏览公开消息":"频道暂停或等待邀请，草稿已保留。"}</small>{/if}
{#if draft.trim()&&!valid&&count<=MAX}<small>请输入纯文本，不能包含 HTML 标签或非法字符。</small>{/if}
{#if reply||editing}<div class="row"><span class="ellipsis">{editing?"正在编辑":"回复 · "+summary(find(reply))}</span><button onclick={()=>{if(editing)draft=originalDraft;reply=editing=""}}>取消</button></div>{/if}
{#if file}<div class="row"><span class="ellipsis">仅本地预览 · {file.name}</span>{#if file.url}<button onclick={()=>file?.url&&view(file.url)}>查看图片</button>{/if}<button onclick={cleanup}>移除</button></div>{/if}
<textarea aria-label="消息" placeholder={"发送到「"+room.name+"」"} bind:this={input} value={draft} oninput={e=>{draft=e.currentTarget.value;store()}} onkeydown={keydown}></textarea>
<input type="file" hidden bind:this={upload} onchange={e=>attach(e.currentTarget)}/>
<div class="tool">
<button class="icon" title="表情与贴纸" onclick={()=>sheet="表情与贴纸"}><Icon name="Smile"/></button>
<button class="icon" title="图片与文件" onclick={()=>upload?.click()}><Icon name="Paperclip"/></button>
<button class="icon" title="提及成员" onclick={()=>sheet="提及成员"}><Icon name="AtSign"/></button>
<button class="icon" title="格式预览" onclick={()=>sheet="格式预览"}><Icon name="Type"/></button>
<button class="icon wide" title="聊天外观" onclick={shell.settings}><Icon name="Sparkles"/></button>
<span class="grow"></span><small class:over={count>MAX}>{count?count+"/2000":width>760?($options.ctrl?"Ctrl + ":"")+"Enter 发送":""}</small>
<button id="send" aria-label={joining?"加入并发送":"发送"} disabled={!valid||!online||(!room.canSend&&!joining)} onclick={()=>send(true)}>{joining?"加入并发送":"发送"}<Icon name="Send"/></button>
</div></footer>
{/if}
{/if}
</main>
{#if room.canRead&&members}
<aside id="panel">
<div class="row"><b>{width<=650?"频道详情":"频道成员"} <small>{room.members.length}</small></b><button class="icon" title="收起成员" onclick={()=>panel=false}><Icon name="X"/></button></div>
{#if channel==="lobby"}<button class="federation" onclick={()=>sheet="互联站点"}><Icon name="Globe"/>互联站点 · {sites.length}<Icon name="ChevronRight"/></button>{/if}
<details><summary><Icon name="Megaphone"/>频道公告</summary><p>{room.announcement}</p></details>
<label class="search"><Icon name="Search"/><input type="search" placeholder="搜索昵称、站点或 ID" bind:value={search}/></label>
{#each states as state,i}
{@const group=room.members.filter(p=>p.status===i&&(p.name+p.site+p.id).toLowerCase().includes(search.toLowerCase()))}
{#if group.length}<details open={i<2||!!search}><summary class={"s"+i}><span class="dot" style:background="var(--state)"></span>{state}　{group.length}</summary>
{#each group as p}<button class="roster" onclick={()=>profile=p}><span class={"portrait s"+i}><Avatar {p}/></span><span class="grow"><b>{p.name}</b> {#if p.id===me?.id}<em>我</em>{/if}<small>{p.site}</small></span></button>{/each}</details>{/if}
{/each}
</aside>
{/if}
</div>
{#if sheet}
<button class="scrim" aria-label="收起浮层" onclick={dismiss}></button>
<section class="sheet" class:full={sheet==="置顶消息"}>
<div class="row"><h2>{sheet}</h2><button title="收起" class="icon" onclick={dismiss}><Icon name="X"/></button></div>
{#if sheet==="茶室菜单"}
<button onclick={()=>{dismiss();shell.settings()}}>茶室设置</button>
<button onclick={()=>sheet="模拟场景"}>模拟场景</button>
{#if me}
{#if !joining&&room.membership==="join"}<button onclick={()=>membership(false)}>退出频道</button>{:else if !joining&&room.membership==="left"}<button onclick={()=>membership(true)}>重新加入频道</button>{/if}
<button onclick={()=>identity("")}>退出账号</button>
{/if}
<button onclick={shell.exit}>退出应用</button>
{:else if sheet==="模拟场景"}
<p>仅本机模拟，不会连接 Waline 或 Matrix。</p>
{#each [["游客",""],["待加入","new"],["管理员","lulu"],["普通成员","anan"]] as item}
<button onclick={()=>{if(item[1]==="new")shell.joined.delete("new");identity(item[1])}}>{item[0]}</button>
{/each}
<button onclick={()=>{rules=shell.rulesVersion=mock.rulesVersion+=".1";dismiss()}}>规则更新</button>
<button onclick={()=>{const c=rooms.find(c=>c.id==="lobby");if(c)receive("lobby",{kind:"access",read:!c.canRead,send:!c.canRead});dismiss()}}>切换大厅权限</button>
<button onclick={()=>{online=!online;dismiss()}}>{online?"断线":"重连"}</button>
<button onclick={()=>{room.paused=!room.paused;receive(channel,{kind:"access",read:room.canRead,send:!room.paused&&room.membership==="join"});dismiss()}}>暂停 / 恢复发言</button>
{#if room.canRead}
{#each ["失败","已取消","结果未知","等待邀请","迟到回声","冲突","限流","加入失败","正常"] as mode}<button onclick={()=>{mock.next=mode;dismiss();flash("下一次 · "+mode)}}>{mode}</button>{/each}
<button onclick={()=>incoming(true)}>3 秒后提及我</button>
<button onclick={()=>incoming()}>收到新消息</button>
<button onclick={()=>{receive(channel,{kind:"sync"});dismiss()}}>重新同步</button>
<button onclick={()=>{const p=room.members[1];receive(channel,{kind:"member",member:{...p,status:(p.status+1)%4}});dismiss()}}>成员状态变化</button>
<button onclick={()=>{const m=room.items.findLast(x=>x.sender===me?.id);if(m)receive(channel,{kind:"receipt",id:m.id,read:[people[1].id]});dismiss()}}>更新已读</button>
{#each [0,1,5] as n}{#if room.items.length>=n}<button onclick={()=>{room.pins=room.items.filter(m=>!m.system&&!m.state).slice(0,n).map(m=>m.id);room.latest=undefined;dismiss()}}>置顶 {n} 条</button>{/if}{/each}
{#if channel==="lobby"}<button onclick={()=>{room.pins=["$history","$missing"];room.latest=undefined;dismiss()}}>未加载历史与不可用消息</button>{/if}
{#if latest}<button onclick={()=>{receive(channel,{kind:"redact",id:latest});dismiss()}}>撤回最新置顶</button>{/if}
{/if}
{:else if sheet==="置顶消息"||sheet==="搜索消息"}
{#if sheet==="搜索消息"}<input type="search" placeholder="搜索本频道" bind:value={keyword}/>{/if}
{#each sheet==="置顶消息"?pins:room.items.filter(x=>!x.withdrawn&&x.text.includes(keyword)).map(x=>x.id) as id}
{@const m=find(id)}
{@const p=person(m?.sender??"")}
<article>
{#if m&&p}
<div class="meta">{@render face(p)}<b>{p.name}</b>{#if p.badge}<span class="tag">{p.badge}</span>{/if}<small>{p.site}</small><time>{date(m)} {time(m)}</time></div>
{#if !m.withdrawn}<div class="formatted">{@render body(m)}</div>{:else}消息已撤回{/if}
{:else}{summary(m)}{/if}
<div class="row"><button onclick={()=>locate(id)}>定位消息</button>{#if room.canPin&&pins.includes(id)}<button onclick={()=>{room.pins=pins.filter(x=>x!==id);if(room.latest===id)room.latest=undefined;if(!room.pins.length)dismiss()}}>取消置顶</button>{/if}</div>
</article>
{/each}
{:else if sheet==="互联站点"}
{#each sites as site,i}<article><div class="meta"><span class="face"><Avatar p={people[i]}/></span><b>{site.name}</b>站长 · {site.owner}</div><p>{site.bio}</p>服务器 · {site.host}
<div class="row"><button onclick={()=>copy("https://"+site.host)}>复制主页</button><button onclick={()=>copy("https://"+site.host+"/os/chat/")}>复制茶室入口</button></div></article>{/each}
{:else if sheet==="提及成员"||sheet==="已读成员"}
{#each room.members.filter(p=>sheet==="提及成员"||current?.read?.includes(p.id)) as p}
<button onclick={()=>{if(sheet==="提及成员")insert("@"+p.name+" ");else profile=p}}>{p.name}</button>{/each}
{:else if sheet==="消息操作"&&current}
{@const m=current}
{#if me&&room.canSend&&!joining}
<div class="reactions">{#each emojis.slice(0,6) as emoji}<button onclick={()=>react(m,emoji)}>{emoji}</button>{/each}</div>
<button onclick={()=>respond(m)}>回复</button>
{#if m.sender===me.id}
<button onclick={()=>{if(!editing)originalDraft=draft;editing=m.id;draft=m.text;dismiss();input?.focus()}}>编辑</button>
<button onclick={()=>receive(channel,{kind:"redact",id:m.id})}>撤回</button>
{/if}
{/if}
{#if room.canPin}<button onclick={()=>{pin(m.id);dismiss()}}>{pins.includes(m.id)?"取消置顶":"置顶"}</button>{/if}
<button onclick={()=>{copy(m.text);dismiss()}}>复制内容</button>
<button onclick={()=>{const url=new URL(import.meta.env.BASE_URL.replace(/\/?$/,"/")+"os/chat/",location.origin);url.search=new URLSearchParams({channel,message:m.id}).toString();copy(url.href);dismiss()}}>复制链接</button>
{:else if sheet==="表情与贴纸"}
<div class="reactions">{#each emojis as s}<button onclick={()=>insert(s)}>{s}</button>{/each}</div>
<p>点击发送独立贴纸</p>
{#each ["🍵","🐈","🌼"] as s}<button class="stamp" disabled={joining||!online||!room.canSend||!!editing} onclick={()=>{const keep=draft;draft=s;send(false,true);draft=keep;store()}}>{s}</button>{/each}
{:else if sheet==="格式预览"}<p>仅本地预览，向服务端发送纯文本。</p><div class="formatted"><Content text={draft||"**粗体** 和 `行内代码`"}/></div>
{:else if sheet==="茶室规则"}<p>请尊重他人，避免刷屏或公开私人信息。规则版本 {rules}（模拟）</p>
{:else if sheet==="隐私说明"}<p>加入后昵称、站点及消息会展示给频道成员，并可能同步到互联站点。此次演示仅在本机运行，草稿保存在此浏览器。</p>
{/if}
</section>
{/if}
{#if profile&&room.canRead}
{@const p=profile}
<button class="scrim card-shade" aria-label="收起名片" onclick={()=>profile=undefined}></button>
<div id="profile" role="dialog" aria-label="成员名片">
<div class="cover"><svg viewBox="0 0 350 96" preserveAspectRatio="none" aria-hidden="true"><circle cx="255" cy="34" r="22" fill="#fff6c1"/><path fill="currentColor" opacity=".45" d="M0 53L102 22 224 65 350 24V96H0Z"/><path fill="currentColor" opacity=".65" d="M0 76L98 50 189 84 291 44 350 66V96H0Z"/></svg><button class="icon" title="收起名片" onclick={()=>profile=undefined}><Icon name="X"/></button></div>
<div class="details"><div class="bio"><span class="portrait"><Avatar {p}/></span><div><b>{p.name}</b> {p.badge??""}<p>{states[p.status]} · {p.site}</p></div></div>
{#if p.bio}<p>{p.bio}</p>{/if}
<button class="origin" onclick={()=>copy("https://"+p.id.split(":")[1])}><Icon name="Globe"/>复制主页 · {p.site}</button>
<details><summary>更多资料</summary><button onclick={()=>copy(p.id)}>{p.id}　复制</button></details>
{#if me}<button class="mention" onclick={()=>insert("@"+p.name+" ")}>＠ 提及 {p.name}</button>{/if}</div>
</div>
{/if}
{#if toast}<div id="toast" role="status">{toast}</div>{/if}
</div>
