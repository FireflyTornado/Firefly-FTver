import type { Values } from "./preferences";

const key = "firefly.desktop.preferences";
const version = 1;
type Data = Partial<Values>;
type Field = keyof Values;

export function storage(
	enabled: boolean,
	validate: (raw: unknown, locked?: Set<Field>) => Data,
	apply: (data: Data) => void,
): {
	save: (field: Field, value: Data) => void;
	flush: () => void;
	destroy: () => void;
	reset: () => void;
} {
	// 只记录本标签页改动的字段。undefined 表示撤销覆盖，不能用旧快照替换整个对象。
	const dirty = new Map<Field, Data[Field]>();
	let timer: number | undefined;
	let closed = false;
	function read(locked?: Set<Field>): Data | null {
		let raw: string | null;
		try {
			raw = localStorage.getItem(key);
		} catch {
			return null;
		}
		if (!raw) return {};
		try {
			const parsed = JSON.parse(raw);
			// 遇到将来版本时只保留会话修改，重置也不能破坏新版原文。
			if (typeof parsed?.version === "number" && parsed.version > version)
				return null;
			return parsed?.version === version ? validate(parsed.values, locked) : {};
		} catch {
			return {};
		}
	}
	function merged(): Data | null {
		const data = read();
		if (!data) return null;
		for (const [field, value] of dirty) {
			if (value === undefined) delete data[field];
			else Object.assign(data, { [field]: value });
		}
		return data;
	}
	function flush(cleaning = false) {
		clearTimeout(timer);
		if (!enabled || !dirty.size) return;
		const data = merged();
		if (!data) return;
		try {
			// 普通编辑即使清空最后一个覆盖，也不应让另一页误判为整体重置。
			if (!cleaning || Object.keys(data).length)
				localStorage.setItem(key, JSON.stringify({ version, values: data }));
			else localStorage.removeItem(key);
		} catch {
			return;
		}
		dirty.clear();
		apply(data);
	}
	function saveNow() {
		// 支持 Web Locks 时串行化跨标签页的读取、合并和写入。
		if (navigator.locks)
			void navigator.locks
				.request(key, () => {
					if (!closed) flush();
				})
				.catch(() => {
					if (!closed) flush();
				});
		else flush();
	}
	function sync() {
		const data = merged();
		if (data) apply(data);
	}
	function changed(e: StorageEvent) {
		if (e.key !== key && e.key !== null) return;
		// 另一页重置时，放弃尚未提交的滑块值，防止旧设置回写。
		if (e.newValue === null && e.oldValue !== null) {
			clearTimeout(timer);
			dirty.clear();
		}
		sync();
	}
	if (enabled) {
		const locked = new Set<Field>();
		const initial = read(locked);
		if (initial) apply(initial);
		// 只清理被站长锁定的旧字段，未变化的首屏不写盘。
		for (const field of locked) dirty.set(field, undefined);
		if (locked.size) flush(true);
		window.addEventListener("storage", changed);
		window.addEventListener("pageshow", sync);
	}
	return {
		save(field, data) {
			if (!enabled) return;
			dirty.set(field, data[field]);
			clearTimeout(timer);
			if (field === "brightness") timer = window.setTimeout(saveNow, 180);
			else saveNow();
		},
		flush: () => flush(),
		destroy() {
			closed = true;
			flush();
			window.removeEventListener("storage", changed);
			window.removeEventListener("pageshow", sync);
		},
		reset() {
			clearTimeout(timer);
			dirty.clear();
			if (!enabled || !read()) return;
			try {
				// 键不存在时 removeItem 不发送事件。通知仍有防抖写入的标签页。
				if (localStorage.getItem(key) === null)
					localStorage.setItem(key, JSON.stringify({ version, values: {} }));
				localStorage.removeItem(key);
			} catch {
				/* 会话内仍然重置 */
			}
		},
	};
}
