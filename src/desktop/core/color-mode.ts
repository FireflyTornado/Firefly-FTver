// 与主站共享 theme，只读。初始模式由 DesktopLayout 在首次绘制前写入。
export function followTheme(update: (dark: boolean) => void): () => void {
	const root = document.documentElement;
	const media = matchMedia("(prefers-color-scheme: dark)");
	function sync() {
		let mode = root.dataset.defaultMode;
		try {
			const stored = localStorage.getItem("theme");
			if (stored === "dark" || stored === "light" || stored === "system")
				mode = stored;
		} catch {
			/* 隐私模式仍可跟随站点默认值 */
		}
		const dark = mode === "dark" || (mode === "system" && media.matches);
		root.style.colorScheme = dark ? "dark" : "light";
		update(dark);
	}
	function storage(e: StorageEvent) {
		if (!e.key || e.key === "theme") sync();
	}
	sync();
	media.addEventListener("change", sync);
	window.addEventListener("theme-change", sync);
	window.addEventListener("storage", storage);
	window.addEventListener("pageshow", sync);
	return () => {
		media.removeEventListener("change", sync);
		window.removeEventListener("theme-change", sync);
		window.removeEventListener("storage", storage);
		window.removeEventListener("pageshow", sync);
	};
}
