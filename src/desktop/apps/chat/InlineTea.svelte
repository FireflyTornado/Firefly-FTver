<script lang="ts">
import { stickers } from "./tea-packs";

let { text }: { text: string } = $props();
</script>
{#each text.split(/(\[[^\[\]\n]{1,32}\])/g) as part}{@const icon=stickers.find(s=>s.code===part)}{#if icon}<img class="tea-inline" loading="lazy" src={icon.url} alt={part}/>{:else}{part}{/if}{/each}
