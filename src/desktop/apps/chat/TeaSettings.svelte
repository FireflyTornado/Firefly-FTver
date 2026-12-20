<script lang="ts">
import { teaConfig } from "../../config/teaConfig";
import { type Options, useTea } from "./session";

const { options } = useTea();
const keys = Object.keys(teaConfig.fields) as (keyof Options)[];
</script>
<div class="tea-settings">
<h2>聊天与外观</h2>
{#each keys as key}
 {@const f=teaConfig.fields[key]}
 <label>{f.label}
 {#if "choices" in f}
 <select disabled={!f.allowUserChange} value={$options[key]} onchange={e=>options.update(o=>({...o,[key]:e.currentTarget.value}))}>{#each f.choices as choice}<option>{choice}</option>{/each}</select>
 {:else if "min" in f}
 <span>{$options[key]} <input type="range" disabled={!f.allowUserChange} min={f.min} max={f.max} value={$options[key]} oninput={e=>options.update(o=>({...o,[key]:e.currentTarget.valueAsNumber}))}/></span>
 {:else}
 <input type="checkbox" disabled={!f.allowUserChange} checked={!!$options[key]} onchange={e=>options.update(o=>({...o,[key]:e.currentTarget.checked}))}/>
 {/if}
 </label>
{/each}
</div>
<style>
.tea-settings{padding:16px 24px;accent-color:var(--accent)}
label{display:flex;justify-content:space-between;align-items:center;padding:11px 0;border-bottom:1px solid var(--border)}
select{padding:4px 8px;background:var(--input);border-radius:6px}
input{vertical-align:middle}
</style>
