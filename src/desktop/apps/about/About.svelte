<script lang="ts">
import Icon from "../../components/Icon.svelte";
</script>
<div class="about">
	<Icon name="butterfly-fill" size={58} />
	<h2>Firefly Desktop</h2>
	<p>萤火桌面 · v0.2.0.dev3</p>
	<p>Astro · Svelte 5 · wmkit</p>
	<a href="/">返回主站</a>
</div>
<style>
.about {text-align:center;padding:30px 12px;color:var(--accent)}
p {color:var(--muted);line-height:1.8}
a {display:inline-block;background:var(--accent);color:var(--on-accent);border-radius:8px;padding:8px 22px;margin-top:20px}
</style>
