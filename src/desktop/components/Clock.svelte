<script lang="ts">
import { onMount } from "svelte";

let now = $state(new Date());
const time = new Intl.DateTimeFormat("zh-CN", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});
onMount(() => {
	let timer: number;
	function refresh() {
		now = new Date();
		timer = window.setTimeout(refresh, 60000 - (Date.now() % 60000));
	}
	refresh();
	return () => clearTimeout(timer);
});
</script>
<time datetime={now.toISOString()}>{time.format(now)}<br />{now.toLocaleDateString("zh-CN")}</time>
