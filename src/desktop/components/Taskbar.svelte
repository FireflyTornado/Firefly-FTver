<script lang="ts">
import { onDestroy } from "svelte";
import { useTea } from "../apps/chat/session";
import type { OpenMenu } from "../core/context-menu";
import { drag } from "../core/drag";
import { preferences } from "../core/preferences";
import type { AppMenu } from "../core/taskbar";
import type { Task } from "../core/window-manager";
import type { DesktopApp } from "../types/apps";
import Clock from "./Clock.svelte";
import Icon from "./Icon.svelte";

const { badge } = useTea();
let {
	apps,
	tasks,
	menu,
	start = $bindable(),
	toggleStart,
	click,
	appMenu,
	openMenu,
	reorder,
	show,
}: {
	apps: DesktopApp[];
	tasks: Task[];
	menu: boolean;
	start: HTMLButtonElement;
	toggleStart: () => void;
	click: (app: DesktopApp, task?: Task) => void;
	appMenu: AppMenu;
	openMenu: OpenMenu;
	reorder: (id: string, target: string) => void;
	show: () => void;
} = $props();

const { can } = preferences();
let dock: HTMLDivElement;
let timer: number | undefined;
let hint = $state<{ name: string; x: number }>();
function hide() {
	clearTimeout(timer);
	hint = undefined;
}
function hover(event: PointerEvent, name: string) {
	if (event.pointerType !== "mouse" || event.buttons || menu) return;
	hide();
	const node = event.currentTarget as HTMLElement;
	timer = window.setTimeout(() => {
		const rect = node.getBoundingClientRect();
		if (node.isConnected) hint = { name, x: rect.left + rect.width / 2 };
	}, 500);
}
onDestroy(hide);

function sort(id: string, event: PointerEvent) {
	hide();
	if (!can("order")) return;
	const buttons = Array.from(
		dock.querySelectorAll<HTMLButtonElement>("[data-app]"),
	);
	const node = event.currentTarget as HTMLButtonElement;
	const index = buttons.indexOf(node);
	const slots = buttons.map((button) => button.offsetLeft);
	const step = slots[1] - slots[0];
	if (!step) return;
	let target = index;
	return {
		move(dx: number) {
			const shift = Math.max(
				slots[0] - slots[index],
				Math.min(slots[slots.length - 1] - slots[index], dx),
			);
			node.style.translate = `${shift}px`;
			const next = index + Math.round(shift / step);
			if (next === target) return;
			target = next;
			buttons.forEach((button, i) => {
				if (i === index) return;
				button.style.translate =
					i > index && i <= target
						? `${-step}px`
						: i < index && i >= target
							? `${step}px`
							: "";
			});
		},
		finish(cancelled: boolean) {
			for (const button of buttons) button.style.translate = "";
			const to = buttons[target]?.dataset.app;
			if (!cancelled && to && target !== index) reorder(id, to);
		},
	};
}
</script>
<svelte:window onpointerdown={hide} onblur={hide} onresize={hide} />
<nav aria-label="任务栏" class="bar glass">
	<a href="/" aria-label="返回主站"><Icon name="home-4-fill" /><span>返回主站</span></a>
	<div class="dock" bind:this={dock}>
		<button bind:this={start} class="start" aria-label="开始" aria-expanded={menu} onclick={toggleStart}><Icon name="butterfly-fill" size={32}/></button>
		{#each apps as app (app.id)}
			{@const task=tasks.find(task=>task.app.id===app.id)}
			<button use:drag={event=>sort(app.id,event)}
				aria-label={app.name} class:running={!!task} data-app={app.id} data-task={task?.id}
				data-stage={task?.stage} aria-pressed={task?.active??false}
				onpointerenter={event=>hover(event,app.name)} onpointerleave={hide}
				onclick={()=>{hide();click(app,task)}}
				oncontextmenu={event=>{hide();openMenu(event,()=>appMenu(app,"taskbar"))}}>
				<Icon name={app.icon} color={app.color} />{#if app.id==="chat" && $badge}<b class="tea-badge">{$badge}</b>{/if}
			</button>
		{/each}
	</div>
	<Clock />
	<button class="show-desktop" aria-label="显示桌面" onclick={show}></button>
</nav>
{#if hint}
	<div role="tooltip" style:left={hint.x+"px"}>{hint.name}</div>
{/if}
