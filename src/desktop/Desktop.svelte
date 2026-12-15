<script lang="ts">
import { apps } from "./apps/registry";
import ContextMenu from "./components/ContextMenu.svelte";
import DesktopIcons from "./components/DesktopIcons.svelte";
import Icon from "./components/Icon.svelte";
import Taskbar from "./components/Taskbar.svelte";
import Window from "./components/Window.svelte";
import { type Appearance, accents, setAppearance } from "./core/appearance";
import type { OpenMenu } from "./core/context-menu";
import { type AppMenu, appActions, visibleApps } from "./core/taskbar";
import { createWindows, type Task } from "./core/window-manager";
import type { DesktopApp } from "./types/apps";

let { wallpaper }: { wallpaper: string } = $props();
const appearance = $state<Appearance>({ accent: "靛蓝", dim: false });
setAppearance(appearance);
let tasks = $state.raw<Task[]>([]);
const { desktop, bindWindow, launch, toggle, command, show } = createWindows(
	apps,
	(next) => {
		tasks = next;
	},
);
let menu = $state(false);
let start: HTMLButtonElement;
let context: ContextMenu;
let order = $state.raw(apps.map((app) => app.id));
let pins = $state.raw(new Set(order));
const shown = $derived(visibleApps(order, apps, pins, tasks));
const settings = apps.find((app) => app.id === "settings");

const openMenu: OpenMenu = (event, items) => {
	menu = false;
	context.open(event, items);
};
const appMenu: AppMenu = (app, source) =>
	appActions(
		app,
		tasks.find((t) => t.app.id === app.id),
		source,
		pins.has(app.id),
		() => {
			const next = new Set(pins);
			if (next.has(app.id)) next.delete(app.id);
			else next.add(app.id);
			pins = next;
		},
		openApp,
		command,
	);

function reorder(id: string, target: string) {
	const next = [...order];
	const to = next.indexOf(target);
	next.splice(next.indexOf(id), 1);
	next.splice(to, 0, id);
	order = next;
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
	if (event.target instanceof Element && !event.target.closest(".start,.menu"))
		menu = false;
}
</script>

<svelte:window onpointerdown={dismiss} onkeydown={event=>{
	if(menu&&event.key==="Escape"){menu=false;start.focus()}
}} />
<main class="desktop" class:dim={appearance.dim} style:--accent={accents[appearance.accent]} style:background-image={"url("+wallpaper+")"}>
	<div class="workspace" use:desktop>
		<DesktopIcons {apps} launch={openApp} {appMenu} {openMenu} personalize={settings?()=>openApp(settings):undefined} />
		{#each tasks as task (task.id)}
			<Window {task} {bindWindow} />
		{/each}
	</div>
	{#if menu}
		<nav class="menu glass" aria-label="开始菜单">
			<h2>已固定</h2>
			<div class="pins">
				{#each apps.filter(app=>app.start) as app (app.id)}
					<button onclick={()=>openApp(app)}>
						<Icon name={app.icon} color={app.color} size={26} />{app.name}
					</button>
				{/each}
			</div>
			<div class="menu-footer flex items-center justify-between">
				<strong>Firefly Desktop</strong>
				<a href="/">返回主站</a>
			</div>
		</nav>
	{/if}
	<Taskbar apps={shown} {tasks} {menu} bind:start toggleStart={()=>menu=!menu} {click} {appMenu} {openMenu} {reorder} {show}/>
	<ContextMenu bind:this={context}/>
</main>
