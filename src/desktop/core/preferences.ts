import { createContext } from "svelte";
import { type Readable, type Writable, writable } from "svelte/store";
import type { Wallpaper, WallpaperId } from "../config/wallpapers";
import type { DesktopApp } from "../types/apps";
import { accents } from "./appearance";
import type { Mode, Point } from "./desktop-icons";
import { storage } from "./persistence";

export type Values = {
	wallpaper: WallpaperId;
	brightness: number;
	accent: keyof typeof accents;
	visible: boolean;
	layout: Mode;
	positions: Record<string, Point>;
	taskPins: string[];
	order: string[];
	startPins: string[];
	animations: boolean;
};
type Key = keyof Values;
export type DesktopConfig = {
	[K in Key]?: { default?: Values[K]; allowUserChange?: boolean };
} & { startup?: string | null; persistence?: { enabled: boolean } };
export interface Preferences extends Readable<Values> {
	apps: readonly DesktopApp[];
	papers: Wallpaper[];
	defaults: Values;
	dark: Writable<boolean>;
	category: Writable<string>;
	can: (key: Key) => boolean;
	set: <K extends Key>(key: K, value: Values[K]) => void;
	pin: (key: "taskPins" | "startPins", id: string) => void;
	reset: () => void;
	flush: () => void;
	destroy: () => void;
}
const [read, provide] = createContext<Preferences>();
export const preferences: () => Preferences = read;
export const providePreferences: (value: Preferences) => Preferences = provide;

function record(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === "object" && !Array.isArray(value);
}
export function createPreferences(
	config: DesktopConfig,
	apps: readonly DesktopApp[],
	papers: Wallpaper[],
): Preferences {
	const ids = apps.map((a) => a.id);
	const start = apps.filter((a) => a.start).map((a) => a.id);
	const defaults: Values = {
		wallpaper: papers[0].id,
		brightness: 100,
		accent: "靛蓝",
		visible: true,
		layout: "grid",
		positions: {},
		taskPins: ids,
		order: ids,
		startPins: start,
		animations: true,
	};
	const can = (key: Key) => config[key]?.allowUserChange !== false;
	// 站长默认、存储恢复和更新共用校验。只接受当前注册表中存在的 ID。
	function validate(key: Key, value: unknown): Values[Key] | undefined {
		switch (key) {
			case "wallpaper":
				return papers.find((p) => p.id === value)?.id;
			case "brightness":
				return typeof value === "number" &&
					Number.isInteger(value) &&
					value >= 20 &&
					value <= 100
					? value
					: undefined;
			case "accent":
				return typeof value === "string" && Object.hasOwn(accents, value)
					? (value as Values["accent"])
					: undefined;
			case "visible":
			case "animations":
				return typeof value === "boolean" ? value : undefined;
			case "layout":
				return value === "grid" || value === "auto" || value === "free"
					? value
					: undefined;
			case "positions": {
				if (!record(value)) return;
				const points: Values["positions"] = {};
				for (const app of apps) {
					const p = value[app.id];
					if (!app.shortcut || !record(p)) continue;
					const { x, y } = p;
					if (
						typeof x === "number" &&
						typeof y === "number" &&
						Number.isFinite(x) &&
						Number.isFinite(y) &&
						x >= 0 &&
						y >= 0
					)
						points[app.id] = { x, y };
				}
				return points;
			}
			default: {
				if (!Array.isArray(value) || value.some((id) => typeof id !== "string"))
					return;
				const valid = key === "startPins" ? start : ids;
				const known = value.filter((id) => valid.includes(id));
				return [...new Set(key === "order" ? [...known, ...ids] : known)];
			}
		}
	}
	let overrides: Partial<Values> = {};
	const keys = Object.keys(defaults) as Key[];
	for (const key of keys) {
		const base = validate(key, config[key]?.default);
		if (base !== undefined) Object.assign(defaults, { [key]: base });
	}
	function decode(raw: unknown, locked?: Set<Key>) {
		const data: Partial<Values> = {};
		if (record(raw))
			for (const key of keys) {
				if (!can(key)) {
					if (Object.hasOwn(raw, key)) locked?.add(key);
					continue;
				}
				const value = validate(key, raw[key]);
				if (value !== undefined) Object.assign(data, { [key]: value });
			}
		return data;
	}
	const effective = () => ({ ...defaults, ...overrides });
	const store = writable(effective());
	const disk = storage(
		config.persistence?.enabled !== false,
		decode,
		(data) => {
			overrides = data;
			store.set(effective());
		},
	);
	function set<K extends Key>(key: K, next: Values[K]) {
		if (!can(key)) return;
		const value = validate(key, next);
		const same = (a: unknown) => JSON.stringify(a) === JSON.stringify(value);
		if (value === undefined || same(effective()[key])) return;
		overrides = { ...overrides };
		if (same(defaults[key])) delete overrides[key];
		else Object.assign(overrides, { [key]: value });
		store.set(effective());
		disk.save(key, overrides);
	}
	return {
		apps,
		papers,
		defaults,
		can,
		set,
		subscribe: store.subscribe,
		dark: writable(false),
		category: writable("个性化"),
		pin(key, id) {
			const list = effective()[key];
			set(
				key,
				list.includes(id) ? list.filter((v) => v !== id) : [...list, id],
			);
		},
		reset() {
			overrides = {};
			disk.reset();
			store.set(effective());
		},
		flush: disk.flush,
		destroy: disk.destroy,
	};
}
