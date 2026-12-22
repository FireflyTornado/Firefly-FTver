<script lang="ts">
import { teaRoomConfig } from "@/config/teaRoomConfig";
import { isAllowedLocalTeaOrigin } from "./endpoints";

const room = import.meta.env.DEV
	? import.meta.env.PUBLIC_TEA_LOCAL === "1"
		? isAllowedLocalTeaOrigin()
			? import("./LiveRoom.svelte")
			: null
		: import("./Room.svelte")
	: teaRoomConfig.enable
		? import("./LiveRoom.svelte")
		: null;
</script>
{#if room}
 {#await room}<p class="loading">正在准备茶室…</p>{:then module}<module.default />{:catch}<div class="unavailable"><h2>茶室加载失败</h2><p>请刷新页面后重试。</p></div>{/await}
{:else}
 <div class="unavailable"><h2>{teaRoomConfig.closedNotice.title}</h2><p>{teaRoomConfig.closedNotice.description}</p></div>
{/if}
<style>.unavailable,.loading{text-align:center;padding:15% 1rem;color:var(--muted)}</style>
