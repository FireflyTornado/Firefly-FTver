<script lang="ts">
import { isAllowedLocalTeaOrigin } from "./endpoints";

const room = import.meta.env.DEV
	? import.meta.env.PUBLIC_TEA_LOCAL === "1"
		? isAllowedLocalTeaOrigin()
			? import("./LiveRoom.svelte")
			: null
		: import("./Room.svelte")
	: null;
</script>
{#if room}
 {#await room}<p>正在准备茶室…</p>{:then module}<module.default />{:catch}<p>茶室加载失败，请刷新后重试。</p>{/await}
{:else}
 <div class="unavailable"><h2>茶室暂未开放</h2><p>聊天服务尚未接入。</p></div>
{/if}
<style>.unavailable{text-align:center;padding:15% 1rem;color:var(--muted)}</style>
