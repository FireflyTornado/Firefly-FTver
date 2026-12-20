<script lang="ts">
import type { Member } from "./model";

let { p }: { p: Member } = $props();
const colors = [
	["#ffd2bd", "#fffbec", "#b76b62"],
	["#ccece4", "#fcfcf0", "#659787"],
	["#b2c5ef", "#525775", "#313650"],
	["#ffd68a", "#d99254", "#7e4d37"],
	["#cadada", "#ffedd4", "#cd805b"],
	["#dddaef", "#eeeafc", "#897a9b"],
	["#c4e0b4", "#d8dec4", "#819374"],
	["#f7cfce", "#edc095", "#bc6e67"],
];
const c = $derived(colors[p.art % 8]);
</script>
<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill={c[0]}/><g fill={c[1]} stroke={c[2]} stroke-width="1.4">{#if p.art===1}<ellipse cx="15" cy="15" rx="5" ry="13"/><ellipse cx="33" cy="15" rx="5" ry="13"/>{:else if p.art===3}<circle cx="11" cy="16" r="7"/><circle cx="37" cy="16" r="7"/>{:else}<path d="M7 23 8 6 22 17M41 23 40 6 26 17"/>{/if}<path d="M7 22 Q24 9 41 22C50 46 35 44 24 45S-2 46 7 22Z"/></g><g fill={p.art===2?"#fff4d1":"#493939"}><ellipse cx="16" cy="29" rx="1.8" ry="2.5"/><ellipse cx="32" cy="29" rx="1.8" ry="2.5"/><path d="M21 32h6l-3 3Z"/></g><path d="M10 34h5m18 0h5" stroke="#ef9d94" stroke-width="3" stroke-linecap="round"/><path fill="#fff7bf" d="M37 4l1.4 4.6L43 10l-4.6 1.4L37 16l-1.4-4.6L31 10l4.6-1.4Z"/></svg>
