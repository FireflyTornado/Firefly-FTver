<script lang="ts">
import { tick } from "svelte";
import type { MenuEntry, OpenMenu } from "../core/context-menu";
import Icon from "./Icon.svelte";

let current = $state.raw<{
	items: () => MenuEntry[];
	owner: HTMLElement;
	x: number;
	y: number;
}>();
let panel = $state<HTMLDivElement>();
let entries = $derived(current?.items() ?? []);

export const open: OpenMenu = (event, items) => {
	event.preventDefault();
	const owner = event.currentTarget as HTMLElement;
	const rect = owner.getBoundingClientRect();
	const keyboard = event.clientX === 0 && event.clientY === 0;
	current = {
		owner,
		items,
		x: keyboard ? rect.left + 12 : event.clientX,
		y: keyboard ? rect.top + 12 : event.clientY,
	};
};
function close(restore = true) {
	const owner = current?.owner;
	current = undefined;
	if (restore && owner)
		void tick().then(() => {
			if (current) return;
			const target = owner.isConnected
				? owner
				: document.querySelector<HTMLElement>(
						".desktop .menu-heading button, .desktop .start",
					);
			target?.focus({ preventScroll: true });
		});
}
function key(event: KeyboardEvent) {
	if (!current || !panel) return;
	const buttons = Array.from(panel.querySelectorAll("button:enabled"));
	const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
	if (event.key === "Escape" || event.key === "Tab") close();
	else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
		const next =
			event.key === "Home"
				? 0
				: event.key === "End"
					? buttons.length - 1
					: i + (event.key === "ArrowDown" ? 1 : -1);
		buttons[(next + buttons.length) % buttons.length]?.focus();
	} else return;
	event.preventDefault();
	event.stopPropagation();
}
$effect(() => {
	const menu = current;
	if (!menu || !panel) return;
	const node = panel;
	function place() {
		if (!menu) return;
		const bar = menu.owner.closest(".bar");
		if (bar) {
			node.style.animationName = "fade-in";
			const rect = menu.owner.getBoundingClientRect();
			const bottom = bar.getBoundingClientRect().top - 8;
			node.style.maxHeight = `${Math.max(44, bottom - 6)}px`;
			menu.x = rect.left + (rect.width - node.offsetWidth) / 2;
			menu.y = bottom - node.offsetHeight;
		}
		node.style.left = `${Math.max(6, Math.min(menu.x, innerWidth - node.offsetWidth - 6))}px`;
		node.style.top = `${Math.max(6, Math.min(menu.y, innerHeight - node.offsetHeight - 6))}px`;
	}
	place();
	node.querySelector("button:enabled")?.focus({ preventScroll: true });
	const observer = new ResizeObserver(place);
	observer.observe(node);
	const controller = new AbortController();
	const { signal } = controller;
	window.addEventListener(
		"pointerdown",
		(event) => {
			if (!node.contains(event.target as Node)) close(false);
		},
		{ capture: true, signal },
	);
	window.addEventListener("blur", () => close(false), { signal });
	window.addEventListener("resize", () => close(), { signal });
	window.addEventListener("keydown", key, { signal, capture: true });
	return () => {
		controller.abort();
		observer.disconnect();
	};
});
</script>
{#if current}
	<div class="context glass" bind:this={panel} role="menu" aria-label="上下文菜单">
		{#each entries as item}
			{#if item==="separator"}
				<hr />
			{:else}
				<button role={item.checked===undefined?"menuitem":"menuitemcheckbox"} aria-checked={item.checked} disabled={item.disabled} tabindex="-1" onclick={()=>{close();item.run()}}>
					{#if item.icon}<Icon name={item.icon} size={18}/>{:else}<span></span>{/if}
					{item.label}
					{#if item.checked}<Icon name="check-line" size={17} />{:else if item.shortcut}<kbd>{item.shortcut}</kbd>{/if}
				</button>
			{/if}
		{/each}
	</div>
{/if}
