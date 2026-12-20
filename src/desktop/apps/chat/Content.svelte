<script lang="ts">
let { text }: { text: string } = $props();
</script>
{#each text.split(/(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s]+)/g) as part}{#if part.startsWith("**")&&part.endsWith("**")}<strong>{part.slice(2,-2)}</strong>{:else if part.startsWith("`")}<code>{part.slice(1,-1)}</code>{:else if /^https?:\/\//.test(part)}<button class="link" title="复制网址（模拟站点不访问）" onclick={e=>{e.stopPropagation();navigator.clipboard.writeText(part)}}>{part}</button>{:else}{part}{/if}{/each}
