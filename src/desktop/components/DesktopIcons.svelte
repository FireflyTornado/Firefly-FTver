<script lang="ts">
import type { MenuEntry, OpenMenu } from "../core/context-menu";
import {
	arrange,
	constrain,
	type Mode,
	type Point,
} from "../core/desktop-icons";
import { drag } from "../core/drag";
import { preferences } from "../core/preferences";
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
const prefs = preferences();
const { can } = prefs;
const visible = $derived($prefs.visible);
let selected = $state("");
const mode = $derived($prefs.layout);
let mobile = $state(false);
let positions = $state.raw<Record<string, Point>>({});
const desktopPositions = $derived($prefs.positions);
const shortcuts = $derived(apps.filter((app) => app.shortcut));

function layout() {
	const width = area.clientWidth;
	const height = area.clientHeight;
	const compact = width < 600 || height < 340;
	mobile = compact;
	positions = arrange(
		shortcuts.map((app) => app.id),
		width,
		height,
		compact ? "auto" : mode,
		desktopPositions,
	);
}
$effect(() => {
	layout();
	const observer = new ResizeObserver(() => layout());
	observer.observe(area);
	return () => observer.disconnect();
});
function change(next: Mode) {
	prefs.set("layout", next);
}
function background(): MenuEntry[] {
	const items: MenuEntry[] = [
		{
			icon: "eye-line",
			label: "显示桌面图标",
			checked: visible,
			disabled: !can("visible"),
			run: () => {
				prefs.set("visible", !visible);
				selected = "";
			},
		},
		{
			icon: "grid-line",
			label: "自动排列图标",
			checked: mode === "auto",
			disabled: !can("layout") || mobile,
			run: () => change(mode === "auto" ? "grid" : "auto"),
		},
		{
			icon: "grid-3x3-line",
			label: "对齐到网格",
			checked: mode !== "free",
			disabled: !can("layout") || mobile || mode === "auto",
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
	if (!can("positions") || mobile || mode === "auto") return;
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
			const placed = arrange(
				shortcuts.map((a) => a.id),
				width,
				height,
				mode,
				{ ...positions, [id]: point },
				id,
			);
			prefs.set("positions", {
				...positions,
				...desktopPositions,
				[id]: placed[id],
			});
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
