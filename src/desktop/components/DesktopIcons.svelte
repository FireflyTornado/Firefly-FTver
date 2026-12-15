<script lang="ts">
import type { MenuEntry, OpenMenu } from "../core/context-menu";
import {
	arrange,
	constrain,
	type Mode,
	type Point,
} from "../core/desktop-icons";
import { drag } from "../core/drag";
import type { AppMenu } from "../core/taskbar";
import type { DesktopApp } from "../types/apps";
import Icon from "./Icon.svelte";

let {
	apps,
	launch,
	openMenu,
	appMenu,
	personalize,
}: {
	apps: readonly DesktopApp[];
	launch: (app: DesktopApp) => void;
	openMenu: OpenMenu;
	appMenu: AppMenu;
	personalize?: () => void;
} = $props();
let area: HTMLElement;
let visible = $state(true);
let selected = $state("");
let mode = $state<Mode>("grid");
let mobile = $state(false);
let positions = $state.raw<Record<string, Point>>({});
let desktopPositions: Record<string, Point> = {};
const shortcuts = $derived(apps.filter((app) => app.shortcut));

function layout(moved?: string) {
	const width = area.clientWidth;
	const height = area.clientHeight;
	mobile = width < 600 || height < 340;
	positions = arrange(
		shortcuts.map((app) => app.id),
		width,
		height,
		mobile ? "auto" : mode,
		desktopPositions,
		moved,
	);
	if (!mobile) desktopPositions = positions;
}
$effect(() => {
	const observer = new ResizeObserver(() => layout());
	observer.observe(area);
	return () => observer.disconnect();
});
function change(next: Mode) {
	mode = next;
	layout();
}
function background(): MenuEntry[] {
	const items: MenuEntry[] = [
		{
			icon: "eye-line",
			label: "显示桌面图标",
			checked: visible,
			run: () => {
				visible = !visible;
				selected = "";
			},
		},
		{
			icon: "grid-line",
			label: "自动排列图标",
			checked: mode === "auto",
			disabled: mobile,
			run: () => change(mode === "auto" ? "grid" : "auto"),
		},
		{
			icon: "grid-3x3-line",
			label: "对齐到网格",
			checked: mode !== "free",
			disabled: mobile || mode === "auto",
			run: () => change(mode === "grid" ? "free" : "grid"),
		},
		"separator",
		{ icon: "refresh-1-line", label: "刷新桌面", run: () => layout() },
	];
	if (personalize)
		items.push({ icon: "palette-2-line", label: "个性化", run: personalize });
	return items;
}
function start(id: string, event: PointerEvent) {
	if (mobile || mode === "auto") return;
	const button = event.currentTarget as HTMLButtonElement;
	const width = area.clientWidth;
	const height = area.clientHeight;
	const origin = positions[id];
	if (!origin) return;
	let point = origin;
	return {
		move(dx: number, dy: number) {
			selected = id;
			point = constrain({ x: origin.x + dx, y: origin.y + dy }, width, height);
			button.style.translate = `${point.x - origin.x}px ${point.y - origin.y}px`;
		},
		finish(cancelled: boolean) {
			button.style.translate = "";
			if (cancelled || mobile) return;
			desktopPositions = { ...desktopPositions, [id]: point };
			layout(id);
		},
	};
}
</script>
<nav class="shortcuts" bind:this={area} tabindex="-1" aria-label="桌面快捷方式"
	onpointerdown={event=>{if(event.target===area)selected=""}}
	oncontextmenu={event=>{if(event.target===area)openMenu(event,background)}}>
	{#if visible}
		{#each shortcuts as app (app.id)}
			<button style:left={(positions[app.id]?.x??0)+"px"} style:top={(positions[app.id]?.y??0)+"px"}
				aria-pressed={selected===app.id}
				use:drag={event=>start(app.id,event)}
				ondblclick={()=>{if(!mobile)launch(app)}}
				onclick={event=>{selected=app.id;if(mobile||!event.detail||event.pointerType==="touch")launch(app)}}
				oncontextmenu={event=>{selected=app.id;openMenu(event,()=>appMenu(app,"shortcut"))}}>
				<Icon name={app.icon} color={app.color} size={30} />{app.name}
			</button>
		{/each}
	{/if}
</nav>
