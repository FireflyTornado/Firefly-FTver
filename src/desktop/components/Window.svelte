<script lang="ts">
import { useTea } from "../apps/chat/session";

import type { createWindows, Task } from "../core/window-manager";
import Icon from "./Icon.svelte";

const { background } = useTea();
let {
	task,
	bindWindow,
}: { task: Task; bindWindow: ReturnType<typeof createWindows>["bindWindow"] } =
	$props();
const App = $derived(task.app.component);
</script>

<section use:bindWindow={{id:task.id}} class="window-host">
	<div class="frame">
		<header data-wm-drag>
			<Icon name={task.app.icon} color={task.app.color} size={15} />
			<span data-wm-title>{task.app.name}</span>
			<div data-wm-controls>
				<button data-wm-minimize aria-label="最小化"><span class="min"></span></button>
				<button data-wm-maximize aria-label={task.maximized?"还原":"最大化"}><span class="max" class:restore={task.maximized}></span></button>
				<button data-wm-minimize={task.app.id==="chat"&&$background?"":undefined} data-wm-close={task.app.id==="chat"&&$background?undefined:""} aria-label="关闭"><Icon name="close-line" size={17} /></button>
			</div>
		</header>
		<div data-wm-content><App /></div>
	</div>
</section>
