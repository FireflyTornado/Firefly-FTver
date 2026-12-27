<script lang="ts">
import type { Glyph } from "../types/apps";

let {
	name,
	size = 20,
	color,
}: { name: Glyph; size?: number; color?: string } = $props();
</script>

<span class="glyph" class:tile={!!color} style:--tile={color} style:font-size={size+"px"}>
	<svg aria-hidden="true" width="1em" height="1em"><use href={"#"+name} /></svg>
</span>
