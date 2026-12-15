<script lang="ts">
import Icon from "../../components/Icon.svelte";
import { type Appearance, accents, getAppearance } from "../../core/appearance";

const appearance = getAppearance();
const colors = Object.keys(accents) as Appearance["accent"][];
</script>
<div class="settings">
	<h2>桌面外观</h2>
	<fieldset>
		<legend>强调色</legend>
		<div class="flex flex-wrap gap-3 clear-both">
			{#each colors as color}
				<button aria-label={color} title={color} style:background={accents[color]} aria-pressed={appearance.accent===color} onclick={()=>appearance.accent=color}>
					{#if appearance.accent===color}<Icon name="check-line" />{/if}
				</button>
			{/each}
		</div>
	</fieldset>
	<label class="flex items-center justify-between">调暗壁纸<input type="checkbox" bind:checked={appearance.dim} /></label>
	<p>刷新页面后恢复默认外观。</p>
</div>
<style>
.settings {padding:22px 28px}
fieldset,label {background:white;padding:16px;margin:12px 0;border:1px solid var(--border);border-radius:10px}
legend {float:left;width:100%;margin-bottom:12px}
.settings button {flex:none;width:36px;height:36px;color:white;border-radius:50%}
input {accent-color:var(--accent);width:18px;height:18px}
p {color:var(--muted);font-size:13px}
</style>
