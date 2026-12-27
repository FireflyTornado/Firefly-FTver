<script lang="ts">
import { onMount, tick } from "svelte";
import type { OpenMenu } from "../core/context-menu";
import { preferences } from "../core/preferences";
import type { AppMenu } from "../core/taskbar";
import type { DesktopApp } from "../types/apps";
import Icon from "./Icon.svelte";

let {
	settings,
	appMenu,
	openMenu,
	launch,
}: {
	settings?: DesktopApp;
	appMenu: AppMenu;
	openMenu: OpenMenu;
	launch: (app: DesktopApp) => void;
} = $props();
const prefs = preferences();
let all = $state(false);
let panel: HTMLElement;
const apps = prefs.apps.filter((app) => app.start);
const shown = $derived(
	all
		? apps
		: $prefs.startPins.flatMap((id) => apps.filter((a) => a.id === id)),
);
function focusFirst() {
	panel
		.querySelector<HTMLButtonElement>(".pins button, .all-apps button")
		?.focus();
}
onMount(() => {
	if (shown.length) focusFirst();
	else panel.querySelector("button")?.focus();
});
function navigate(event: KeyboardEvent) {
	const step = all ? 1 : 3;
	const delta = new Map([
		["ArrowUp", -step],
		["ArrowDown", step],
		["ArrowRight", 1],
		["ArrowLeft", -1],
	]).get(event.key);
	if (!delta) return;
	const nodes = Array.from(panel.querySelectorAll<HTMLElement>("button,a"));
	const index = nodes.indexOf(document.activeElement as HTMLElement);
	if (index < 0) return;
	event.preventDefault();
	nodes[(index + delta + nodes.length) % nodes.length].focus();
}
</script>
<svelte:window onkeydown={navigate}/>
<nav class="menu glass" aria-label="开始菜单" bind:this={panel}>
 <div class="menu-heading">
  <h2>{all?"全部应用":"已固定"}</h2>
  <button onclick={()=>{all=!all;void tick().then(focusFirst)}}>{all?"返回":"全部应用"} <span aria-hidden="true">{all?"‹":"›"}</span></button>
 </div>
 <div class={all?"all-apps":"pins"}>
  {#each shown as app (app.id)}
   <button onclick={()=>launch(app)} oncontextmenu={e=>openMenu(e,()=>appMenu(app,"start"))}>
    <Icon name={app.icon} color={app.color} size={all?21:26}/>{app.name}
   </button>
  {:else}
   <p>还没有固定应用。可从全部应用中打开或固定。</p>
  {/each}
 </div>
 <div class="menu-footer flex items-center justify-between">
  {#if settings}<button onclick={()=>launch(settings)}><Icon name={settings.icon}/>设置</button>{/if}
  <a href="/">返回主站</a>
 </div>
</nav>
