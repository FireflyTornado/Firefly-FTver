<script lang="ts">
import { onDestroy, onMount, untrack } from "svelte";
import { provideTea } from "./apps/chat/session";
import { apps, teaSettings } from "./apps/registry";
import ContextMenu from "./components/ContextMenu.svelte";
import DesktopIcons from "./components/DesktopIcons.svelte";
import StartMenu from "./components/StartMenu.svelte";
import Taskbar from "./components/Taskbar.svelte";
import Window from "./components/Window.svelte";
import type { Wallpaper } from "./config/wallpapers";
import { accents } from "./core/appearance";
import { followTheme } from "./core/color-mode";
import type { OpenMenu } from "./core/context-menu";
import {
	createPreferences,
	type DesktopConfig,
	providePreferences,
} from "./core/preferences";
import { type AppMenu, appActions, visibleApps } from "./core/taskbar";
import { createWindows, type Task } from "./core/window-manager";
import type { DesktopApp } from "./types/apps";

let {
	papers,
	config,
	initial,
}: { initial?: string; papers: Wallpaper[]; config: DesktopConfig } = $props();
const prefs = providePreferences(
	untrack(() => createPreferences(config, apps, papers)),
);
const { dark, category, can } = prefs;
onDestroy(followTheme(dark.set));
onDestroy(prefs.destroy);
let background = $state("");
let surface: HTMLElement;
$effect(() => {
	const view = window.visualViewport;
	if (!view) return;
	// 部分移动浏览器只缩小可视视口。缩放时让浏览器自行平移。
	function fit() {
		if (!view) return;
		const keyboard = view.scale === 1 && view.height < innerHeight - 1;
		surface.style.height = keyboard ? `${view.height}px` : "";
		surface.style.top = keyboard ? `${view.offsetTop}px` : "";
	}
	fit();
	view.addEventListener("resize", fit);
	view.addEventListener("scroll", fit);
	return () => {
		view.removeEventListener("resize", fit);
		view.removeEventListener("scroll", fit);
	};
});
const requested = $derived(
	papers.find((p) => p.id === $prefs.wallpaper) ?? papers[0],
);
$effect(() => {
	const img = new Image();
	img.onload = () => (background = img.src);
	img.onerror = () => {
		img.onerror = null;
		img.src = papers[0].src;
	};
	if (requested) img.src = requested.src;
	return () => {
		img.onload = img.onerror = null;
	};
});
let tasks = $state.raw<Task[]>([]);
const { desktop, bindWindow, launch, toggle, command, show } = createWindows(
	[...apps, teaSettings],
	(next) => (tasks = next),
	() => $prefs.animations,
);
let menu = $state(false);
let start: HTMLButtonElement;
let context: ContextMenu;
const tea = provideTea({
	open: () => {
		const chat = apps.find((app) => app.id === "chat");
		if (chat) launch(chat);
	},
	settings: () => launch(teaSettings),
	exit: () => {
		for (const t of tasks)
			if (t.app.id === "chat" || t.app === teaSettings) command(t.id, "close");
	},
	active: () =>
		tasks.some(
			(t) => t.app.id === "chat" && t.active && t.stage !== "minimized",
		),
});
const { notice } = tea;
onMount(() => {
	const app = apps.find((a) => a.id === (initial ?? config.startup));
	if (app)
		launch(
			app.id === "chat" ? { ...app, size: { width: 1180, height: 736 } } : app,
		);
});
const shown = $derived(
	visibleApps(
		[...$prefs.order, teaSettings.id],
		[...apps, teaSettings],
		new Set($prefs.taskPins),
		tasks,
	),
);
const settings = apps.find((app) => app.id === "settings");
const openMenu: OpenMenu = (event, items) => {
	if (!(event.currentTarget as Element).closest(".menu")) menu = false;
	context.open(event, items);
};
const appMenu: AppMenu = (app, source) =>
	appActions(
		app,
		tasks.find((t) => t.app.id === app.id),
		source,
		$prefs.taskPins.includes(app.id),
		app !== teaSettings && can("taskPins")
			? () => prefs.pin("taskPins", app.id)
			: undefined,
		openApp,
		command,
		$prefs.startPins.includes(app.id),
		app !== teaSettings && can("startPins")
			? () => prefs.pin("startPins", app.id)
			: undefined,
	);

function reorder(id: string, target: string) {
	if ([id, target].includes(teaSettings.id)) return;
	const next = [...$prefs.order];
	const to = next.indexOf(target);
	next.splice(next.indexOf(id), 1);
	next.splice(to, 0, id);
	prefs.set("order", next);
}
function click(app: DesktopApp, task?: Task) {
	menu = false;
	if (task) toggle(task);
	else launch(app);
}
function openApp(app: DesktopApp) {
	menu = false;
	launch(app);
}
function dismiss(event: PointerEvent) {
	if (
		event.target instanceof Element &&
		!event.target.closest(".start,.menu,.context")
	)
		menu = false;
}
</script>

<svelte:window onpagehide={prefs.flush} onpointerdown={dismiss} onkeydown={event=>{
 if(menu&&event.key==="Escape"){menu=false;start.focus()}
}} />
<main bind:this={surface} class="desktop" class:dark={$dark} class:still={!$prefs.animations} style:--accent={accents[$prefs.accent][$dark?1:0]}>
 <div class="wallpaper" style:background-image={background?'url("'+background+'")':"none"} style:opacity={$prefs.brightness/100}></div>
 <div class="workspace" use:desktop>
  <DesktopIcons {apps} launch={openApp} {appMenu} {openMenu} personalize={settings?()=>{$category="个性化";openApp(settings)}:undefined}/>
  {#each tasks as task (task.id)}
   <Window {task} {bindWindow}/>
  {/each}
 </div>
 {#if menu}
  <StartMenu {settings} {appMenu} {openMenu} launch={openApp}/>
 {/if}
 <Taskbar apps={shown} {tasks} {menu} bind:start toggleStart={()=>menu=!menu} {click} {appMenu} {openMenu} {reorder} {show}/>
 {#if $notice}<button class="tea-notice" onclick={$notice.jump}>{$notice.text}</button>{/if}
 <ContextMenu bind:this={context}/>
</main>
