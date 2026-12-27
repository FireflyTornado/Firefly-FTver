import type { Channel } from "./model";
export type Draft = { text: string; reply?: string; mentions: string[] };
const prefix = "firefly.tea.draft.v1.";
const ttl = 7 * 86400000;
function read(key: string) {
	const raw = localStorage.getItem(key);
	if (!raw) return null;
	try {
		const d = JSON.parse(raw);
		if (
			d.v === 1 &&
			Number.isFinite(d.until) &&
			d.until > Date.now() &&
			d.until <= Date.now() + ttl &&
			typeof d.text === "string" &&
			d.text.length <= 8192 &&
			(!d.reply ||
				(typeof d.reply === "string" && /^\$[\w-]{1,511}$/.test(d.reply))) &&
			Array.isArray(d.mentions) &&
			d.mentions.length <= 8 &&
			d.mentions.every(
				(m: unknown) =>
					typeof m === "string" &&
					/^@[a-z0-9._=+/-]+:[a-z0-9.-]{1,128}(?::\d{1,5})?$/i.test(m),
			)
		)
			return raw;
	} catch {}
	localStorage.removeItem(key);
	return null;
}
export function forgetDrafts(mx: string): void {
	try {
		const head = `${prefix + mx}.`;
		const keys: string[] = [];
		for (let i = 0; i < localStorage.length; i++) {
			const k = localStorage.key(i);
			if (k?.startsWith(head)) keys.push(k);
		}
		for (const k of keys) localStorage.removeItem(k);
	} catch {}
}
// Storage is origin scoped. Compare the exact observed revision before replacing it.
export class DraftSlot {
	key: string;
	private raw: string | null = null;
	private last = "";
	constructor(mx: string, id: Channel, threadRoot?: string) {
		this.key = threadRoot
			? `${prefix + mx}.${id}.thread.${threadRoot}`
			: `${prefix + mx}.${id}`;
	}
	load(): Draft | undefined {
		for (const k of Object.keys(localStorage))
			if (k.startsWith(prefix)) read(k);
		this.raw = read(this.key);
		if (!this.raw) return;
		const d: Draft = JSON.parse(this.raw);
		this.last = JSON.stringify({
			text: d.text,
			reply: d.reply,
			mentions: d.mentions,
		});
		return d;
	}
	changed(): boolean {
		return localStorage.getItem(this.key) !== this.raw;
	}
	save(d: Draft, force = false): boolean {
		const value = JSON.stringify(d);
		if (!force && this.changed()) return false;
		if (!force && this.last === value) return true;
		if (d.text.length > 8192) throw Error();
		const raw =
			d.text || d.reply || d.mentions.length
				? JSON.stringify({
						...d,
						v: 1,
						until: Date.now() + ttl,
						revision: crypto.randomUUID(),
					})
				: null;
		if (raw) localStorage.setItem(this.key, raw);
		else localStorage.removeItem(this.key);
		this.raw = raw;
		this.last = value;
		return true;
	}
}
