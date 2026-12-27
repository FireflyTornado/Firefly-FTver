import type { Bounds, Size, WindowManager, WindowState } from "@surdeddd/wmkit";
import type { DesktopApp } from "../types/apps";

function isCompact(width: number, height: number): boolean {
	return width < 600 || height < 340;
}

type Limits = Pick<
	WindowState,
	"minSize" | "draggable" | "resizable" | "maximizable"
> & { maxSize: Size };

export function windowLimits({ width, height }: Size, app: DesktopApp): Limits {
	const compact = isCompact(width, height);
	return {
		minSize: compact
			? { width, height }
			: {
					width: Math.min(width, app.min.width),
					height: Math.min(height, app.min.height),
				},
		maxSize: { width, height },
		draggable: !compact,
		resizable: !compact,
		maximizable: !compact,
	};
}

export function observeWorkspace(
	node: HTMLElement,
	wm: WindowManager,
	appFor: (id: string) => DesktopApp,
): () => void {
	// Only normal bounds are overwritten by compact minSize. Snap rectangles
	// and maximized restore bounds already live in the manager.
	const saved = new Map<string, Bounds>();
	let compact = false;
	function restore(win: WindowState) {
		if (
			!compact &&
			win.stage === "snapped" &&
			win.snapRect &&
			win.restoreBounds
		) {
			const { width, height } = wm.getState().viewport;
			const rect = win.snapRect;
			const w =
				Math.round((rect.x + rect.width) * width) - Math.round(rect.x * width);
			const h =
				Math.round((rect.y + rect.height) * height) -
				Math.round(rect.y * height);
			// A forced snap would grow beyond its cell. Resize releases the snap
			// without raising the window or replacing the current focus.
			if (w < win.minSize.width || h < win.minSize.height)
				wm.resize(win.id, win.restoreBounds);
		}
		const bounds = saved.get(win.id);
		if (!bounds || compact || win.stage !== "normal") return;
		saved.delete(win.id);
		wm.resize(win.id, bounds);
	}
	const offStage = wm.on("stage", ({ window: win, previous }) => {
		if (previous === "minimized" || previous === "maximized") restore(win);
	});
	const offClose = wm.on("close", ({ window: win }) => saved.delete(win.id));
	function fit() {
		const width = node.clientWidth;
		const height = node.clientHeight;
		if (!width || !height) return;
		const state = wm.getState();
		const next = isCompact(width, height);
		if (next && !compact) {
			for (const win of Object.values(state.windows)) {
				if (
					(win.stage === "normal" || win.restoreStage === "normal") &&
					!saved.has(win.id)
				)
					saved.set(win.id, win.bounds);
			}
		}
		if (compact && !next) {
			// Windows launched on mobile have no earlier desktop geometry.
			for (const win of Object.values(state.windows)) {
				if (
					saved.has(win.id) ||
					!(win.stage === "normal" || win.restoreStage === "normal")
				)
					continue;
				const size = appFor(win.id).size;
				saved.set(win.id, {
					...size,
					x: Math.round((width - size.width) / 2),
					y: Math.round((height - size.height) / 2),
				});
			}
		}
		compact = next;
		wm.batch(() => {
			wm.setViewport({ width, height });
			for (const win of Object.values(state.windows)) {
				const app = appFor(win.id);
				wm.update(win.id, windowLimits({ width, height }, app));
				const updated = wm.get(win.id);
				if (updated) restore(updated);
			}
		});
	}
	fit();
	const observer = new ResizeObserver(fit);
	observer.observe(node);
	return () => {
		observer.disconnect();
		offStage();
		offClose();
		saved.clear();
	};
}
