import { createContext } from "svelte";
import { derived, type Readable, type Writable, writable } from "svelte/store";
import { teaRoomConfig } from "@/config/teaRoomConfig";
import { teaConfig, teaFields } from "../../config/teaConfig";

export type Options = {
	theme: string;
	compact: boolean;
	font: number;
	light: number;
	sky: boolean;
	ctrl: boolean;
	receipts: boolean;
	notify: string;
	quiet: boolean;
	sound: boolean;
	background: boolean;
};
type Shell = {
	open(): void;
	settings(): void;
	exit(): void;
	active(): boolean;
};
type Session = Shell & {
	badge: Writable<number>;
	notice: Writable<{ text: string; jump: () => void } | null>;
	background: Readable<boolean>;
	options: Writable<Options>;
	account: Writable<string>;
	left: Set<string>;
	joined: Map<string, string>;
	entry: boolean;
	rulesVersion: string;
};
const [get, provide] = createContext<Session>();
export const useTea: () => Session = get;
export function provideTea(shell: Shell): Session {
	const key = "firefly.tea.options.v1";
	const options = writable(validate(null));
	const teaActive = import.meta.env.DEV || teaRoomConfig.enable;
	if (teaActive) {
		try {
			options.set(validate(JSON.parse(localStorage.getItem(key) ?? "null")));
		} catch {}
		options.subscribe((v) => {
			try {
				localStorage.setItem(key, JSON.stringify(v));
			} catch {}
		});
	}
	return provide({
		...shell,
		entry: true,
		left: new Set(),
		rulesVersion: import.meta.env.DEV ? teaConfig.rulesVersion : "",
		options,
		background: derived(options, (v) => teaActive && v.background),
		badge: writable(0),
		notice: writable(null),
		account: writable(import.meta.env.DEV ? "lulu" : ""),
		joined: new Map(
			import.meta.env.DEV
				? [
						["lulu", teaConfig.rulesVersion],
						["anan", teaConfig.rulesVersion],
					]
				: [],
		),
	});
}
function validate(saved: Record<string, unknown> | null): Options {
	return Object.fromEntries(
		Object.entries(teaFields).map(([k, f]) => {
			const v = saved?.[k];
			const valid =
				typeof v === "boolean"
					? typeof f.default === "boolean"
					: typeof v === "string"
						? "choices" in f && f.choices.includes(v)
						: typeof v === "number" &&
							Number.isInteger(v) &&
							"min" in f &&
							v >= f.min &&
							v <= f.max;
			return [k, f.allowUserChange && valid ? v : f.default];
		}),
	) as Options;
}
