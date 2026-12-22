<script lang="ts">
import Avatar from "./Avatar.svelte";
import { teaApiUrl } from "./endpoints";

let {
	mxid,
	name,
	avatar = "",
	channel = "",
}: {
	mxid: string;
	name: string;
	avatar?: string;
	channel?: string;
} = $props();

let broken = $state(false);
$effect(() => {
	void avatar;
	void mxid;
	void channel;
	broken = false;
});
const art = $derived(
	Array.from(mxid).reduce((v, c) => (v * 31 + c.charCodeAt(0)) % 8, 0),
);
const avatarMatch = $derived(
	avatar.match(/^mxc:\/\/([a-z0-9.-]{1,128}(?::\d{1,5})?)\/([\w-]{1,200})$/i),
);
const imgUrl = $derived(
	!broken && channel && avatarMatch
		? teaApiUrl(
				`channels/${encodeURIComponent(channel)}/avatar?mxid=${encodeURIComponent(mxid)}&v=${encodeURIComponent(avatarMatch[2])}`,
			)
		: "",
);
</script>
{#if imgUrl}
<img class="face-img" src={imgUrl} alt="" crossorigin="use-credentials" loading="lazy" decoding="async" onerror={() => (broken = true)} />
{:else}
<Avatar p={{ id: mxid, name, site: "", art, status: 0 }} />
{/if}
<style>
.face-img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
	border-radius: 50%;
}
</style>
