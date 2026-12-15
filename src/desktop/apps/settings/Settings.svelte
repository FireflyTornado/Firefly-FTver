<script lang="ts">
import Icon from "../../components/Icon.svelte";
import { accents } from "../../core/appearance";
import { preferences, type Values } from "../../core/preferences";
import type { Glyph } from "../../types/apps";

const prefs = preferences();
const { category, dark, papers, can, set, defaults } = prefs;
const pages: Record<string, Glyph> = {
	个性化: "palette-2-line",
	桌面: "grid-line",
	任务栏: "pin-line",
	辅助功能: "eye-line",
	系统: "information-fill",
};
const colors = Object.keys(accents) as Values["accent"][];
let confirm: HTMLDialogElement;
let reduced = $state(false);
$effect(() => {
	const media = matchMedia("(prefers-reduced-motion: reduce)");
	const sync = () => (reduced = media.matches);
	sync();
	media.addEventListener("change", sync);
	return () => media.removeEventListener("change", sync);
});
</script>
{#snippet lock(key:keyof Values)}
 {#if !can(key)}<small>此设置由站点管理员管理</small>{/if}
{/snippet}
<div class="settings">
 <div class="layout">
  <nav aria-label="设置分类">
   {#each Object.entries(pages) as [name,icon]}
    <button aria-pressed={$category===name} onclick={()=> $category=name}><Icon name={icon} size={18}/>{name}</button>
   {/each}
  </nav>
  {#key $category}
  <section>
   <h2>{$category}</h2>
   {#if $category==="个性化"}
    <p>颜色模式跟随主站 · {$dark?"深色":"浅色"}</p>
    <fieldset disabled={!can("wallpaper")}>
     <legend>桌面壁纸</legend>
     <div class="papers">
      {#each papers as paper}
       <button aria-pressed={$prefs.wallpaper===paper.id} onclick={()=>set("wallpaper",paper.id)}><img src={paper.thumbnail} alt=""/>{paper.name}</button>
      {/each}
     </div>
     {@render lock("wallpaper")}
    </fieldset>
    <fieldset disabled={!can("brightness")}>
     <div class="row"><label for="brightness">壁纸亮度　{$prefs.brightness}%</label>
      <button class="link" onclick={()=>set("brightness",defaults.brightness)}>恢复默认亮度</button></div>
     <input id="brightness" type="range" min="20" max="100" value={$prefs.brightness} oninput={e=>set("brightness",e.currentTarget.valueAsNumber)}/>
     {@render lock("brightness")}
    </fieldset>
    <fieldset disabled={!can("accent")}>
     <legend>强调色</legend>
     <div class="colors">
      {#each colors as color}
       <button aria-label={color} title={color} style:background={accents[color][$dark?1:0]} aria-pressed={$prefs.accent===color} onclick={()=>set("accent",color)}>
        {#if $prefs.accent===color}<Icon name="check-line"/>{/if}
       </button>
      {/each}
     </div>
     {@render lock("accent")}
    </fieldset>
   {:else if $category==="桌面"}
    <fieldset disabled={!can("visible")}>
     <label>显示桌面图标<input type="checkbox" checked={$prefs.visible} onchange={e=>set("visible",e.currentTarget.checked)}/></label>
     {@render lock("visible")}
    </fieldset>
    <fieldset disabled={!can("layout")}>
     <label>自动排列图标<input type="checkbox" checked={$prefs.layout==="auto"} onchange={e=>set("layout",e.currentTarget.checked?"auto":"grid")}/></label>
     <label>对齐到网格<input type="checkbox" disabled={$prefs.layout==="auto"} checked={$prefs.layout!=="free"} onchange={e=>set("layout",e.currentTarget.checked?"grid":"free")}/></label>
     {@render lock("layout")}
    </fieldset>
    <p>{can("positions")?"关闭自动排列后，可用鼠标拖动图标。":"图标位置由站点管理员管理。"}小屏独立排列。</p>
   {:else if $category==="任务栏"}
    <p>选择固定应用。取消固定后，运行中的应用仍会显示。</p>
    <fieldset disabled={!can("taskPins")}>
     {#each prefs.apps as app}
      <label><span><Icon name={app.icon} color={app.color}/>{app.name}</span><input type="checkbox" checked={$prefs.taskPins.includes(app.id)} onchange={()=>prefs.pin("taskPins",app.id)}/></label>
     {/each}
     {@render lock("taskPins")}
    </fieldset>
    <p>{can("order")?"可在任务栏上拖动应用图标调整顺序。":"任务栏顺序由站点管理员管理。"}</p>
   {:else if $category==="辅助功能"}
    <fieldset disabled={!can("animations")}>
     <label>动画效果<input type="checkbox" checked={$prefs.animations} onchange={e=>set("animations",e.currentTarget.checked)}/></label>
     {@render lock("animations")}
    </fieldset>
    <p>{reduced?"系统已启用减少动态效果，当前动画已停用。":"控制窗口、菜单及任务栏动效。系统的减少动态效果设置优先。"}</p>
   {:else}
    <p>Firefly Desktop · v0.2.0.dev3</p>
    <fieldset>
     <p>恢复站点默认外观、图标布局和固定应用，保留打开的窗口和茶室消息。</p>
     <button class="primary" onclick={()=>confirm.showModal()}>恢复默认设置</button>
    </fieldset>
    <dialog bind:this={confirm} aria-label="确认恢复默认设置">
     <h2>恢复默认设置？</h2>
     <p>将清除本机的桌面偏好，主站设置不受影响。</p>
     <form method="dialog"><button>取消</button><button class="primary" onclick={()=>prefs.reset()}>确认恢复</button></form>
    </dialog>
   {/if}
  </section>
  {/key}
 </div>
</div>
<style>
.settings{height:100%;container-type:inline-size;accent-color:var(--accent)}
.layout{display:grid;grid-template-columns:160px minmax(0,1fr);grid-template-rows:minmax(0,1fr);height:100%;min-height:0}
nav,section{overflow:auto;padding:18px 12px}
nav{background:var(--title)}
nav button{width:100%;justify-content:flex-start;padding:11px 14px;margin:2px 0}
nav button:hover{background:var(--hover)}
nav button[aria-pressed=true]{background:var(--selected);box-shadow:inset 3px 0 var(--accent);font-weight:600}
section{padding:14px 24px 24px}
fieldset,dialog{background:var(--surface);padding:14px 18px;margin-top:12px;border:1px solid var(--border);border-radius:12px;color:var(--text);min-width:0}
legend{float:left;width:100%;margin-bottom:10px}
.row,label{display:flex;align-items:center;justify-content:space-between;min-height:32px}
label+label{margin-top:10px;padding-top:10px;border-top:1px solid var(--border)}
span,.colors,form{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.papers{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;clear:both}
.papers button{flex-direction:column;font-size:12px;padding:4px;min-width:0}
.papers img{width:100%;aspect-ratio:1.65;object-fit:cover;border-radius:6px}
.papers button[aria-pressed=true]{box-shadow:0 0 0 2px var(--accent);background:var(--selected)}
.colors{clear:both}
.colors button{width:34px;height:34px;color:var(--on-accent);border-radius:50%}
.colors button[aria-pressed=true]{outline:2px solid var(--text);outline-offset:2px}
.link{color:var(--accent);font-size:13px;padding:5px}
input{width:19px;height:19px}
input[type=range]{width:100%;display:block;margin-top:6px}
p,small{color:var(--muted);font-size:13px}
small{display:block;margin-top:8px}
fieldset:disabled{padding-block:9px}
fieldset:disabled small{margin-top:4px}
.primary{background:var(--accent);color:var(--on-accent)}
fieldset>.primary{margin-top:15px}
form{justify-content:flex-end;margin-top:20px}
.primary,form button{padding:8px 16px}
dialog{margin:auto;max-width:min(90vw,380px);padding:24px;box-shadow:var(--shadow)}
dialog::backdrop{background:#06102077}
@container(max-width:610px){
 .layout{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
 nav{display:flex;padding:4px;min-width:0}
 nav button{flex:1;justify-content:center;flex-direction:column;gap:2px;font-size:12px;padding:5px 0;white-space:nowrap}
 nav button[aria-pressed=true]{box-shadow:inset 0 -2px var(--accent)}
 section{padding:8px 12px}
 fieldset{padding:12px}
 .papers,.colors{gap:7px}
}
</style>
