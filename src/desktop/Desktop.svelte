<script lang="ts">
import { apps } from "./apps/registry";
import Clock from "./components/Clock.svelte";
import Icon from "./components/Icon.svelte";
import Window from "./components/Window.svelte";
import { type Appearance, accents, setAppearance } from "./core/appearance";
import { createWindows, type Task } from "./core/window-manager";
import type { DesktopApp } from "./types/apps";

let { wallpaper }: { wallpaper: string } = $props();
const appearance = $state<Appearance>({ accent: "靛蓝", dim: false });
setAppearance(appearance);
let tasks = $state.raw<Task[]>([]);
const { desktop, bindWindow, launch, toggle } = createWindows(apps, (next) => {
	tasks = next;
});
let menu = $state(false);
let start: HTMLButtonElement;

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
		<nav aria-label="桌面快捷方式" class="shortcuts">
			{#each apps.filter(app=>app.shortcut) as app (app.id)}
				<button ondblclick={()=>openApp(app)} onclick={event=>{if(event.detail===0)openApp(app)}}>
					<Icon name={app.icon} color={app.color} size={30} />{app.name}
				</button>
			{/each}
		</nav>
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
	<nav aria-label="任务栏" class="bar glass">
		<a href="/" aria-label="返回主站"><Icon name="home-4-fill" /><span>返回主站</span></a>
		<div class="dock">
			<button bind:this={start} class="start" aria-label="开始" aria-expanded={menu} onclick={()=>menu=!menu}><Icon name="butterfly-fill" size={32}/></button>
			{#each apps as app (app.id)}
				{@const running=tasks.filter(task=>task.app.id===app.id)}
				{#if !running.length}
					<button aria-label={app.name} title={app.name} onclick={()=>openApp(app)}><Icon name={app.icon} color={app.color} /></button>
				{/if}
				{#each running as task (task.id)}
					<button aria-label={app.name} title={app.name} class="running" data-task={task.id} aria-pressed={task.active} onclick={()=>{menu=false;toggle(task)}}><Icon name={app.icon} color={app.color} /></button>
				{/each}
			{/each}
		</div>
		<Clock />
	</nav>
</main>
