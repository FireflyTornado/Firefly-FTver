<script lang="ts">
import { onMount, tick, untrack } from "svelte";
import { preferences } from "../../core/preferences";
import MediaTray from "./MediaTray.svelte";
import MediaTile from "./MediaTile.svelte";
import InlineTea from "./InlineTea.svelte";
import Avatar from "./Avatar.svelte";
import Brand from "./Brand.svelte";
import type { Mode } from "./contracts";
import Garden from "./Garden.svelte";
import { Live } from "./live.svelte";
import { type Channel, validText } from "./model";
import Sky from "./Sky.svelte";
import Icon from "./Symbol.svelte";
import { useTea } from "./session";
import "./tea.css";

const shell = useTea();
const { options, badge, notice } = shell;
const { dark } = preferences();
const night = $derived(
	$options.theme === "流萤" || ($options.theme === "跟随桌面" && $dark),
);
let filter = $state("");
let search = $state("");
let sheet = $state("");
let keyword = $state("");
let drawer = $state(false);
let panel = $state<boolean>();
let width = $state(0);
let email = $state("");
let password = $state("");
let stream = $state<HTMLDivElement>();
let bottom = $state(true);
let back = $state<{ id?: string; top: number; offset: number }>();
let highlighted = $state("");
let navigation = 0;
function forgetPosition() {
	back = undefined;
	highlighted = "";
	navigation++;
}
let readAt = 0;
let activityAt = 0;
let typingAt = 0;
let typed = 0;
let lastRead = "";
let typing: Channel | undefined;
let composer = $state<HTMLTextAreaElement>();
let picker = $state(false);
let query = $state("");
let choice = $state(0);
let range: { start: number; end: number } | undefined;
function closePicker() {
	picker = false;
	range = undefined;
	query = "";
	choice = 0;
}
function clear() {
	closePicker();
	forgetPosition();
	sheet = keyword = lastRead = search = filter = "";
	typed = 0;
	$notice = null;
	$badge = 0;
	typing = undefined;
}
const live = new Live(clear, notify);
const room = $derived(live.rooms.find((c) => c.id === live.selected));
$effect(() => {
	for (const r of live.rooms) {
		if (!r.ready || live.needsLogin || !live.user?.mxid) continue;
		const id = r.id;
		void live.drafts[id];
		void live.replies[id];
		void [...live.mentions[id]];
		untrack(() => live.syncDraft(id));
	}
});
const pins = $derived(room?.ready ? (room.pinList?.items ?? []) : []);
let reactionTimer = 0;
function scheduleReactions() {
	clearTimeout(reactionTimer);
	reactionTimer = window.setTimeout(() => {
		if (!stream || !room?.ready || document.hidden) return;
		const box = stream.getBoundingClientRect();
		const ids = Array.from(stream.querySelectorAll<HTMLElement>("[data-event]"))
			.filter((el) => {
				const b = el.getBoundingClientRect();
				return b.bottom > box.top && b.top < box.bottom;
			})
			.map((el) => el.dataset.event ?? "");
		void live.reactions(ids);
	}, 250);
}
$effect(() => {
	if (!room?.ready || room.membership !== "join") return;
	void room.items.length;
	scheduleReactions();
	const poll = setInterval(scheduleReactions, 5000);
	return () => {
		clearInterval(poll);
		clearTimeout(reactionTimer);
	};
});
onMount(() => {
	function expire() {
		for (const channel of live.rooms) {
			for (const item of channel.items) {
				if (item.media?.expires != null && item.media.expires <= Date.now()) {
					item.text = "图片已过期";
					item.media = undefined;
				}
			}
		}
	}
	const timer = setInterval(expire, 1000);
	return () => clearInterval(timer);
});
let actionId = $state("");
const currentMessage = $derived(
	room?.items.find((x) => x.id === actionId && !x.withdrawn),
);
function pinText(m: { text: string | null; type: string }) {
	return m.type === "redacted" ? "原消息已撤回" : (m.text ?? "暂不支持的媒体");
}
$effect(() => {
	if (!room?.ready || room.membership !== "join") return;
	untrack(() => void live.refreshPins());
	const poll = setInterval(() => {
		if (!document.hidden) void live.refreshPins();
	}, 5000);
	return () => clearInterval(poll);
});
const joining = $derived(live.user?.membership !== "active");
const candidates = $derived(
	(room?.roster ?? [])
		.filter(
			(p) =>
				p.mxid !== live.user?.mxid &&
				!live.mentions[live.selected].includes(p.mxid) &&
				(p.name + p.mxid).toLowerCase().includes(query.toLowerCase()),
		)
		.sort(
			(a, b) => Number(b.status === "online") - Number(a.status === "online"),
		),
);
function quote(id: string) {
	const target = room?.items.find((m) => m.id === id);
	if (!target) return "查看原消息";
	if (target.withdrawn) return "原消息已撤回";
	return target.text.slice(0, 90);
}
function person(mx: string) {
	return room?.roster.find((p) => p.mxid === mx)?.name ?? mx;
}
function openPicker() {
	closePicker();
	picker = true;
	composer?.focus();
}
function onInput(e: Event) {
	typed = Date.now();
	const field = e.currentTarget as HTMLTextAreaElement;
	const end = field.selectionStart;
	const found = field.value.slice(0, end).match(/(?:^|\s)@([^\s@]{0,48})$/u);
	closePicker();
	if (!found || !room?.canSend) return;
	range = { start: end - found[1].length - 1, end };
	query = found[1];
	picker = true;
}
function pick(mx: string) {
	const list = live.mentions[live.selected];
	if (list.length >= 8) {
		live.error = "每条最多提及 8 人";
		return;
	}
	if (!candidates.some((p) => p.mxid === mx)) return;
	list.push(mx);
	const draft = live.drafts[live.selected];
	const cursor = range?.start ?? draft.length;
	if (range)
		live.drafts[live.selected] =
			draft.slice(0, range.start) + draft.slice(range.end);
	closePicker();
	void tick().then(() => {
		composer?.focus();
		composer?.setSelectionRange(cursor, cursor);
	});
}
function keydown(e: KeyboardEvent) {
	if (e.isComposing) return;
	if (picker) {
		if (e.key === "Escape") {
			e.preventDefault();
			closePicker();
			return;
		}
		if (candidates.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
			e.preventDefault();
			choice =
				(choice + (e.key === "ArrowDown" ? 1 : -1) + candidates.length) %
				candidates.length;
			void tick().then(() =>
				stream?.parentElement
					?.querySelector(".choices .chosen")
					?.scrollIntoView({ block: "nearest" }),
			);
			return;
		}
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			if (candidates[choice]) pick(candidates[choice].mxid);
			return;
		}
	}
	if (
		e.key === "Enter" &&
		!e.shiftKey &&
		(!$options.ctrl || e.ctrlKey || e.metaKey)
	) {
		e.preventDefault();
		closePicker();
		void live.send();
	}
}
const members = $derived(panel ?? width >= 1100);
const modes: Mode[] = ["online", "away", "dnd", "invisible"];
const active = () =>
	!document.hidden &&
	document.hasFocus() &&
	shell.active() &&
	!drawer &&
	!sheet &&
	!(members && width < 1100);
let audio: AudioContext | undefined;
function notify(
	id: Channel,
	event: string,
	related: boolean,
	mentioned: boolean,
) {
	const level = live.notifications[id] || $options.notify;
	if (active() && live.selected === id && bottom) return;
	if (
		$options.quiet ||
		live.mode === "dnd" ||
		!(
			level === "全部消息" ||
			(level === "与我相关" && (related || mentioned)) ||
			(level === "仅提及" && mentioned)
		)
	)
		return;
	if ($options.sound) {
		audio ??= new AudioContext();
		const tone = audio.createOscillator();
		const gain = audio.createGain();
		gain.gain.value = 0.03;
		tone.connect(gain).connect(audio.destination);
		tone.start();
		tone.stop(audio.currentTime + 0.13);
	}
	$notice = {
		text: mentioned
			? "茶室有人提及你"
			: related
				? "茶室有人回复你"
				: "茶室收到新消息",
		jump: () => {
			if (
				!live.rooms.some(
					(r) =>
						r.id === id &&
						r.ready &&
						r.items.some((m) => m.id === event && !m.withdrawn),
				)
			)
				return;
			shell.open();
			change(id);
			void locate(event);
		},
	};
}
function change(id: Channel) {
	closePicker();
	forgetPosition();
	stopTyping();
	live.selected = id;
	drawer = false;
	panel = undefined;
	sheet = keyword = "";
	bottom = true;
	$notice = null;
}
async function locate(id: string) {
	sheet = "";
	const target = room;
	if (!target?.ready) return;
	bottom = false;
	const run = ++navigation;
	const box = stream?.getBoundingClientRect().top ?? 0;
	const anchor = Array.from(
		stream?.querySelectorAll<HTMLElement>("[data-event]") ?? [],
	).find((x) => x.getBoundingClientRect().bottom > box);
	const position = {
		id: anchor?.dataset.event,
		top: stream?.scrollTop ?? 0,
		offset: (anchor?.getBoundingClientRect().top ?? 0) - box,
	};
	await live.locate(target, id);
	await tick();
	if (run !== navigation || room !== target || !room.ready) return;
	const el = stream?.querySelector(`[data-event="${CSS.escape(id)}"]`);
	if (el) {
		back ??= position;
		highlighted = id;
		bottom = false;
		el.scrollIntoView({ block: "center" });
	} else live.error = "消息已撤回或不可访问";
}
function goBack() {
	if (!back || !stream) return;
	const node = back.id
		? stream.querySelector(`[data-event="${CSS.escape(back.id)}"]`)
		: null;
	stream.scrollTop = node
		? stream.scrollTop +
			node.getBoundingClientRect().top -
			stream.getBoundingClientRect().top -
			back.offset
		: back.top;
	forgetPosition();
}
function end() {
	forgetPosition();
	if (stream) stream.scrollTop = stream.scrollHeight;
	bottom = true;
}
function stopTyping() {
	if (typing) live.write({ type: "typing", channel: typing, active: false });
	typing = undefined;
	typed = 0;
}
function art(mx: string) {
	return Array.from(mx).reduce((v, c) => (v * 31 + c.charCodeAt(0)) % 8, 0);
}
function activity() {
	if (
		room?.ready &&
		room.membership === "join" &&
		active() &&
		Date.now() - activityAt > 5000
	) {
		activityAt = Date.now();
		live.write({ type: "activity", channel: room.id });
	}
}
function signals() {
	if (!room?.ready || room.membership !== "join" || !active()) {
		stopTyping();
		return;
	}
	const now = Date.now();
	const channel = room.id;
	if (
		live.mode === "invisible" ||
		now - typed > 3000 ||
		!room.canSend ||
		!live.drafts[channel]
	)
		stopTyping();
	else if (now - typingAt >= 2000) {
		typing = channel;
		typingAt = now;
		live.write({ type: "typing", channel, active: true });
	}
	if (!stream || now - readAt < 1000) return;
	const box = stream.getBoundingClientRect();
	const node = Array.from(stream.querySelectorAll<HTMLElement>("[data-event]"))
		.reverse()
		.find((el) => {
			const b = el.getBoundingClientRect();
			const y = b.bottom - 2;
			const x = b.left + b.width / 2;
			return (
				b.width &&
				b.height &&
				y > box.top &&
				b.bottom <= box.bottom + 1 &&
				y < innerHeight &&
				el.contains(document.elementFromPoint(x, y))
			);
		});
	const eventId = node?.dataset.event;
	if (!eventId || lastRead === channel + eventId || room.progress === eventId)
		return;
	if (
		room.items.findIndex((m) => m.id === room?.progress) >=
		room.items.findIndex((m) => m.id === eventId)
	)
		return;
	lastRead = channel + eventId;
	readAt = now;
	live.write({
		type: "read",
		channel,
		eventId,
		publish: $options.receipts && live.mode !== "invisible",
	});
}
$effect(() => {
	$badge = live.rooms.reduce((n, c) => n + (c.ready ? c.unseen.length : 0), 0);
});
let link = new URLSearchParams(location.search).get("message");
$effect(() => {
	if (!room?.ready || !stream) return;
	const id = room.id;
	const count = room.items.length;
	if (link) {
		const target = link;
		link = null;
		bottom = false;
		void locate(target);
	} else if (bottom && id && count)
		void tick().then(() => {
			if (bottom && !back) end();
		});
});
onMount(() => {
	void live.start(new URLSearchParams(location.search).get("channel"));
	const timer = setInterval(signals, 300);
	return () => {
		clearInterval(timer);
		void audio?.close();
		live.stop();
	};
});
function resume() {
	if (document.hidden || !live.user || live.busy) return;
	if (live.user.refreshRequired || live.user.verifyAt <= Date.now())
		void live.start();
	else void live.checkSession();
}
</script>
<svelte:document onvisibilitychange={resume}/>
<svelte:window onstorage={e=>live.storageChanged(e.key)} onpointerdown={activity} onkeydown={e=>{activity();if(e.key==="Escape"){drawer=false;sheet=""}}}/>
<div id="app" class="c" class:n={night} class:d={!night} class:list={drawer} class:compact={$options.compact} class:plain={!$options.sky} bind:clientWidth={width} style:--msg={$options.font+"px"} style:--light={$options.light/100}>
<div id="bodygrid">
{#if drawer}<button class="scrim" aria-label="收起频道" onclick={()=>drawer=false}></button>{/if}
<nav aria-label="频道">
<Brand/>
<label class="search"><Icon name="Search"/><input type="search" placeholder="搜索频道" bind:value={filter}/></label>
<div class="label">我的频道<span>0{live.rooms.length}</span></div>
{#each live.rooms.filter(c=>c.name.includes(filter.trim())) as c}
{@const last=c.ready&&c.canRead?c.items.at(-1):undefined}
<button class="rooms" class:on={c===room} disabled={live.busy} onclick={()=>change(c.id)}>
<span class="roomicon" class:sky={c.id==="lobby"}><Icon name={c.id==="lobby"?"Globe":"Coffee"}/></span>
<span class="grow"><span class="row"><b>{c.name}</b></span>
<span class="row"><span class="preview">{last?(last.withdrawn?"消息已撤回":last.text):c.intro}</span>{#if c.ready&&c.unseen.length}<span class="count">{c.unseen.length}</span>{/if}</span></span></button>
{/each}
<Garden/>
<div class="identity"><div class="grow"><b>{live.user?.name??"游客"}</b><small>{live.status} · 本地联调</small></div>
<button class="icon" title="茶室设置" onclick={shell.settings}><Icon name="Settings"/></button></div>
</nav>
<main>
<Sky/>
<div class="room-head">
<button id="back" class="icon" title="频道列表" onclick={()=>drawer=true}><Icon name="PanelLeft"/></button>
<div class="grow"><h1>{room?.name??"茶室"}</h1>
{#if room?.ready}<button id="desc" onclick={()=>panel=true}>{room.roster.length?room.roster.length+" 位成员 · ":""}{live.status}</button>{/if}</div>
{#if room?.ready}
<button class="icon" title="搜索消息" onclick={()=>sheet="搜索消息"}><Icon name="Search"/></button>
<button class="icon wide" title="切换排列" onclick={()=> $options.compact=!$options.compact}><Icon name="Rows3"/></button>
{#if room.roster.length}<button class="icon" title="频道详情" onclick={()=>panel=!members}><Icon name="Users"/></button>{/if}
{/if}
<button class="icon" title="更多选项" disabled={live.busy} onclick={()=>sheet="茶室菜单"}><Icon name="MoreHorizontal"/></button>
</div>
{#if room?.ready&&pins.length}
<div id="pin"><Icon name="Pin"/><b>置顶</b><button class="ellipsis grow" onclick={()=>locate(pins[0].id)}>{pinText(pins[0])}</button><button onclick={()=>sheet="置顶消息"}>共 {pins.length} 条 <Icon name="ChevronRight"/></button></div>
{:else if room?.ready&&room.pinError}<small>{room.pinError}</small>{/if}
{#if room?.ready&&room.reactError}<small>{room.reactError}</small>{/if}
{#if live.error}<button id="net" onclick={()=>live.error=""}>{live.error} ×</button>{/if}
{#if !room?.ready}
<div class="empty"><h2>{room?.name}</h2><p>{room?.intro}</p><p>{live.busy?"正在更新频道":room?.paused?"频道暂停":room?.membership==="left"?"已退出频道":room&&!room.canRead?room.membership==="waiting"?"等待邀请":"当前无访问权限":live.status}</p></div>
{:else}
<div id="stream" role="log" bind:this={stream} onscroll={()=>{scheduleReactions();if(stream)bottom=stream.scrollHeight-stream.scrollTop-stream.clientHeight<36;activity()}}>
{#if room.before}<button onclick={()=>{if(room){bottom=false;void live.page(room,true)}}}>加载更早消息</button>{/if}
{#each room.items as m,i (m.id)}
{@const p=room.roster.find(p=>p.mxid===m.sender)}
{@const mine=m.sender===live.user?.mxid}
{@const prev=room.items[i-1]}
{@const chain=prev&&!prev.withdrawn&&prev.sender===m.sender&&m.time-prev.time<120000}
{#if !prev||new Date(prev.time).toDateString()!==new Date(m.time).toDateString()}<div class="day">{new Date(m.time).toLocaleDateString()}</div>{/if}
{#if m.withdrawn}<div class="sys"><span>消息已撤回</span></div>
{:else}
<div class="msg" class:mine class:chain class:hit={highlighted===m.id} data-event={m.id}>
{#if chain}<div class="spacer"></div>{:else}<span class="face"><Avatar p={{name:p?.name??m.sender,id:m.sender,site:"",art:art(m.sender),status:0}}/></span>{/if}
<div class="content">
{#if !chain}<div class="meta"><b>{p?.name??m.sender}</b><time>{new Date(m.time).toLocaleTimeString()}</time>{#if mine}<Icon name="Check"/>{/if}</div>{/if}
<div class="message-line">
<div class="bubble">{#if m.reply}<button class="quote" onclick={()=>locate(m.reply??"")}><span>↳ {quote(m.reply)}</span></button>{/if}{#each m.mentions??[] as mx}<span class="mention" title={mx}>@{person(mx)} </span>{/each}{#if m.media&&room.canRead}{#key live.user?.deviceTag}<MediaTile meta={m.media} id={m.id} channel={room.id} device={live.user?.deviceTag}/>{/key}{:else}<InlineTea text={m.text}/>{/if}</div>
{#if room.pinList?.canPin||room.canSend}<button class="more" title="消息操作" onclick={()=>{actionId=m.id;sheet="消息操作"}}><Icon name="MoreHorizontal"/></button>{/if}
{#if room.canSend&&m.replyable}<button class="more" title="回复" onclick={()=>{live.replies[live.selected]=m.id;composer?.focus()}}>↩</button>{/if}
{#if mine&&room.membership==="join"}{#if m.txn||m.canRedact}<button class="more" title="撤回" onclick={()=>live.withdraw(m.id,m.txn)}><Icon name="X"/></button>{:else}<small>缺少可核验的发送记录，只读</small>{/if}{/if}
</div>
{#if room.counts[m.id]?.length}<div class="react">{#each room.counts[m.id] as e}<button class:on={e.mine} disabled={room.reactBusy||!room.canSend||!room.reactAllowed} onclick={()=>live.reactions([m.id],e.key)}>{e.key} {e.count}</button>{/each}</div>{/if}
{#if mine&&m.read?.length}<small class="receipt">{m.read.length} 人已读</small>{/if}
</div></div>
{/if}
{/each}
</div>
{#if back||!bottom}<div id="jumpZone">{#if back}<button onclick={goBack}>返回原位置</button>{/if}<button onclick={end}>↓ 最新消息</button></div>{/if}
{/if}
{#if !live.user||live.needsLogin}
<form id="guestbar" onsubmit={e=>{e.preventDefault();void live.login(email,password);password=email=""}}>
{#if live.needsLogin}<small>{live.status} · 请使用原账号</small>{/if}
<input class="search" type="email" aria-label="本地邮箱" placeholder="本地 Waline 邮箱" required bind:value={email}/>
<input class="search" type="password" aria-label="密码" autocomplete="off" placeholder="测试密码" required bind:value={password}/>
<button disabled={live.busy}>本地 Waline 登录</button>
</form>
{:else if room&&(joining||room.ready)}
<footer>
{#if live.conflicts[room.id]}<div class="row">另一标签已更新草稿<button onclick={()=>live.clearDraft(live.selected,true)}>载入新版</button><button onclick={()=>live.syncDraft(live.selected,true)}>保留本页</button></div>{/if}
{#if joining}<div class="consent">仅限本地测试。昵称、头像、消息可能跨站展示及同步。加入即同意<button onclick={()=>sheet="茶室规则"}>茶室规则 v{live.user.rulesVersion}</button>与<button onclick={()=>sheet="隐私说明"}>隐私说明</button>。</div>
{:else if !room.canSend}<small>当前只读，草稿已保留</small>{/if}
{#each live.tasks[room.id] as task}
<div class="delivery">{task.state}{#if ["发送失败","已取消","结果未知"].includes(task.state)}<button onclick={()=>live.retryTask(live.selected,task)}>{task.state==="结果未知"?"查询":"恢复草稿"}</button>{/if}</div>
{/each}
{#if live.replies[room.id]}<div class="row"><span class="grow ellipsis">回复 · {quote(live.replies[room.id]??"")}</span><button onclick={()=>delete live.replies[live.selected]}>取消回复</button></div>{/if}
{#each live.mentions[room.id] as mx}<button class="mention" title={mx} onclick={()=>live.mentions[live.selected]=live.mentions[live.selected].filter(id=>id!==mx)}>@{person(mx)} ×</button>{/each}
{#if picker&&room.canSend}
<div class="choices"><div class="row">选择要提及的成员 <button onclick={closePicker}>收起</button></div>
{#each candidates as p,i (p.mxid)}<button class:chosen={choice===i} onclick={()=>pick(p.mxid)}>{p.name} <small>{p.mxid}</small></button>{:else}<small>没有匹配成员</small>{/each}</div>
{/if}
{#if room.canSend&&live.user&&composer}{#key room.id+live.user.deviceTag}<MediaTray {composer} channel={room.id} device={live.user.deviceTag}/>{/key}{/if}
<textarea bind:this={composer} aria-label="消息" disabled={live.busy} placeholder={"发送到「"+room.name+"」"} bind:value={live.drafts[live.selected]} oninput={onInput} onblur={stopTyping} onkeydown={keydown}></textarea>
<div class="tool">
<button class="icon" title="聊天外观" onclick={shell.settings}><Icon name="Sparkles"/></button>
{#if room.canSend}<button class="icon" title="提及成员" onclick={openPicker}>@</button>{/if}
<small>{room.roster.filter(p=>p.typing&&p.mxid!==live.user?.mxid).map(p=>p.name+" 正在输入").join("、")}</small>
<span class="grow"></span><small>{Array.from(live.drafts[live.selected]).length}/2000</small>
<button id="send" disabled={live.busy||!validText(live.drafts[live.selected])||(!joining&&!room.canSend)} onclick={()=>{closePicker();void live.send(true)}}>{joining?"加入并发送":"发送"}<Icon name="Send"/></button>
</div></footer>
{/if}
</main>
{#if room?.ready&&members&&room.roster.length}
<aside id="panel"><div class="row"><b>频道成员 · {room.roster.length}</b><button class="icon" title="收起成员" onclick={()=>panel=false}><Icon name="X"/></button></div>
<label class="search"><Icon name="Search"/><input type="search" placeholder="搜索昵称或 ID" bind:value={search}/></label>
{#each room.roster.filter(p=>(p.name+p.mxid).toLowerCase().includes(search.toLowerCase())) as p}<div class="roster" title={p.mxid}><span class="portrait"><Avatar p={{id:p.mxid,name:p.name,art:art(p.mxid),site:"",status:0}}/></span><span class="grow"><b>{p.name}</b><small>{({online:"在线",away:"暂离",dnd:"勿扰",offline:"离线",unknown:"状态未知"})[p.status]} · {p.mxid.split(":")[1]}</small></span></div>{/each}
</aside>
{/if}
</div>
{#if sheet}
<button class="scrim" aria-label="收起浮层" onclick={()=>sheet=""}></button>
<section class="sheet" class:pinSheet={sheet==="置顶消息"}><div class="row"><h2>{sheet}</h2><button title="收起" class="icon" onclick={()=>sheet=""}><Icon name="X"/></button></div>
{#if sheet==="茶室菜单"}
<button onclick={()=>{sheet="";shell.settings()}}>茶室设置</button>
<button disabled={live.busy} onclick={()=>{sheet="";void live.start()}}>重新连接</button>
{#if live.user}
{#if !joining&&room}
<label>本频道通知 <select aria-label="本频道通知" value={live.notifications[live.selected]??""} onchange={e=>{live.notifications[live.selected]=e.currentTarget.value;$notice=null}}><option value="">跟随全局</option>{#each ["与我相关","仅提及","全部消息","关闭"] as level}<option value={level}>{level}</option>{/each}</select></label>
<label>本地状态<select value={live.mode} onchange={e=>{stopTyping();live.write({type:"presence",mode:e.currentTarget.value as Mode})}}>{#each modes as mode,i}<option value={mode}>{["在线","暂离","勿扰","隐身"][i]}</option>{/each}</select></label>
<button disabled={live.busy} onclick={()=>{sheet="";void live.membership(room?.membership!=="join")}}>{room.membership==="join"?"退出频道":"加入频道"}</button>
{/if}
<button onclick={()=>{live.clearDraft(live.selected);sheet=""}}>清除本频道草稿</button>
<button onclick={()=>live.logout()}>退出账号</button>
{/if}
<button onclick={shell.exit}>退出应用</button>
{:else if sheet==="置顶消息"&&room?.ready}
{#each pins as entry (entry.id)}
<article><small>{person(entry.sender)} · {room.name} · {new Date(entry.time).toLocaleString()}</small>
<p>{pinText(entry)}</p><div class="row"><button disabled={entry.type==="redacted"} onclick={()=>locate(entry.id)}>定位消息</button>
{#if room.pinList?.canPin}<button disabled={room.pinBusy} onclick={()=>live.refreshPins(entry.id)}>取消置顶</button>{/if}</div></article>
{:else}<p>{room.pinError||"暂无置顶消息"}</p>{/each}
{:else if sheet==="消息操作"&&room?.ready&&currentMessage}
{#if room.canSend&&room.reactAllowed}<div class="reactions">{#each ["👍","❤️","😂","🎉","😮","😢"] as emoji}<button disabled={room.reactBusy} onclick={()=>{sheet="";void live.reactions([actionId],emoji)}}>{emoji}</button>{/each}</div>{/if}
{#if room.pinList?.canPin}<button disabled={room.pinBusy} onclick={()=>{sheet="";void live.refreshPins(actionId)}}>{pins.some(p=>p.id===actionId)?"取消置顶":"置顶"}</button>{/if}
{:else if sheet==="茶室规则"}<p>仅使用虚构数据，尊重他人，请勿发布个人信息。</p>
{:else if sheet==="隐私说明"}<p>本轮消息及资料保存在本地隔离服务，频道成员可见，公开频道游客可读。输入与回执限本地。</p>
{:else if room?.ready}<input class="search" type="search" placeholder="搜索已加载消息" bind:value={keyword}/>
{#each room.items.filter(m=>!m.withdrawn&&keyword&&m.text.includes(keyword)) as m}<button onclick={()=>locate(m.id)}>{m.text}</button>{/each}
{/if}
</section>
{/if}
</div>
<style>
#app #guestbar input{max-width:190px;margin:0;padding:8px;color:inherit}
#app #guestbar{padding:10px}
#app #panel .roster{display:flex;align-items:center}
#app .face{display:block;overflow:hidden}
#app .bubble{white-space:pre-wrap;overflow-wrap:anywhere}
#app textarea{resize:vertical}
#app footer{position:relative}
#app .choices{max-height:min(190px,24cqh);overflow:auto;background:var(--field);border:1px solid var(--line);padding:8px;border-radius:12px;z-index:4;backdrop-filter:blur(20px)}
#app .choices button{display:block;padding:6px 10px;text-align:left;border-radius:8px;overflow-wrap:anywhere}
#app .choices .chosen,#app .choices button:hover{background:var(--hover)}
#app .mention{color:var(--accent);font-weight:600;overflow-wrap:anywhere}
#app .pinSheet article{overflow-wrap:anywhere;padding:12px;border-bottom:1px solid var(--line)}
#app .pinSheet p{white-space:pre-wrap}
@container (max-width:600px){#app .sheet.pinSheet{position:absolute;inset:0;transform:none;width:100%;height:100%;max-height:none;max-width:none;border-radius:0}}
</style>
