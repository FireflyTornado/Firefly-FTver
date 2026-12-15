import type { Values } from "./preferences";

const key = "firefly.desktop.preferences";
const version = 1;
export function storage(enabled: boolean): {
	read: () => unknown;
	save: (data: Partial<Values>, delay?: boolean) => void;
	flush: () => void;
	reset: () => void;
} {
	let writable = enabled;
	let timer: number | undefined;
	let pending: Partial<Values> | undefined;
	function read(): unknown {
		if (!enabled) return;
		try {
			const raw = localStorage.getItem(key);
			if (!raw) return;
			const parsed = JSON.parse(raw);
			// 新版设置只在用户明确重置时清除。
			if (typeof parsed?.version === "number" && parsed.version > version)
				writable = false;
			if (parsed?.version === version) return parsed.values;
		} catch {
			/* 缺失或损坏时沿用默认值 */
		}
	}
	function flush() {
		clearTimeout(timer);
		if (!writable || !pending) return;
		try {
			if (Object.keys(pending).length)
				localStorage.setItem(key, JSON.stringify({ version, values: pending }));
			else localStorage.removeItem(key);
			pending = undefined;
		} catch {
			/* 配额不足时保留内存状态 */
		}
	}
	function save(data: Partial<Values>, delay = false) {
		if (!writable) return;
		pending = data;
		clearTimeout(timer);
		if (delay) timer = window.setTimeout(flush, 180);
		else flush();
	}
	return {
		read,
		save,
		flush,
		reset() {
			writable = enabled;
			save({});
		},
	};
}
