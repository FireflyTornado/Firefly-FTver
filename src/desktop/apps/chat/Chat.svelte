<script lang="ts">
import { tick } from "svelte";
import Icon from "../../components/Icon.svelte";

let draft = $state("");
let messages = $state<string[]>([]);
let log: HTMLDivElement;

async function send(event: SubmitEvent) {
	event.preventDefault();
	if (!draft.trim()) return;
	messages.push(draft.trim());
	draft = "";
	await tick();
	log.scrollTop = log.scrollHeight;
}
</script>

<div class="chat">
	<div class="log" role="log" bind:this={log}>
		<div class="welcome">
			<Icon name="leaf-fill" size={24} />
			<h2>欢迎来到茶室</h2>
			<p>本地体验 · 关闭窗口后清空消息</p>
		</div>
		<p class="bubble">小萤　🍵 晚上好！今天想喝什么茶？</p>
		{#each messages as message}
			<p class="bubble mine">{message}</p>
		{/each}
	</div>
	<form onsubmit={send}>
		<input aria-label="消息" placeholder="写一条本地消息…" bind:value={draft} maxlength="500" />
		<button disabled={!draft.trim()} aria-label="发送"><Icon name="send-plane-fill" /></button>
	</form>
</div>

<style>
.chat {height:100%;display:grid;grid-template-rows:1fr auto}
.log {overflow:auto;padding:20px}
.welcome {text-align:center;margin:18px 0 30px;color:var(--accent)}
.welcome p {color:var(--muted);font-size:13px}
.bubble {background:var(--surface);border:1px solid var(--border);border-radius:14px 14px 14px 4px;width:fit-content;max-width:90%;padding:11px 15px;margin:12px 0;overflow-wrap:anywhere}
.mine {margin-left:auto;background:var(--accent);color:var(--on-accent);border-radius:14px 14px 4px}
form {display:flex;gap:8px;background:var(--input);margin:12px;padding:6px;border:1px solid var(--border);border-radius:12px}
input {flex:1;min-width:0;padding:0 10px}
button {padding:9px;background:var(--accent);color:var(--on-accent)}
button:disabled {opacity:.5}
</style>
