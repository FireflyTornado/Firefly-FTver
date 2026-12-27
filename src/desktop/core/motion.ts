import type { Bounds, WindowManager, WindowStage } from "@surdeddd/wmkit";

const timing = {
	open: 170,
	close: 140,
	move: 200,
	easing: "cubic-bezier(.2,.8,.2,1)",
};

export function windowMotion(
	wm: WindowManager,
	enabled: () => boolean,
): {
	mount(id: string, node: HTMLElement): () => void;
	destroy(): void;
} {
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
	const frames = new Map<string, HTMLElement>();
	const active = new Map<string, () => void>();
	function stop(id: string) {
		active.get(id)?.();
		active.delete(id);
	}
	function clear() {
		for (const id of active.keys()) stop(id);
	}
	reduced.addEventListener("change", clear);
	window.addEventListener("resize", clear);

	function play(
		id: string,
		node: HTMLElement,
		keyframes: Keyframe[],
		duration: number,
		cleanup?: () => void,
	) {
		const animation = node.animate(keyframes, {
			duration,
			easing: timing.easing,
		});
		function finish() {
			animation.onfinish = animation.oncancel = null;
			cleanup?.();
			active.delete(id);
		}
		active.set(id, () => {
			animation.cancel();
			finish();
		});
		animation.onfinish = animation.oncancel = finish;
	}
	function pose(from: Bounds, to: Bounds) {
		return {
			transform: `translate(${from.x - to.x}px,${from.y - to.y}px) scale(${from.width / to.width},${from.height / to.height})`,
		};
	}
	const rest = { transform: "none", opacity: 1 };
	const small = { transform: "translate(2%,4%) scale(.96)", opacity: 0 };

	// Stage events precede the binder's change notification. The host still
	// has its old box, while the event already contains the new bounds.
	function transition(
		id: string,
		stage: WindowStage | "closed",
		bounds: Bounds,
		previous: WindowStage,
	) {
		stop(id);
		const host = frames.get(id);
		if (
			!host ||
			!enabled() ||
			reduced.matches ||
			host.hasAttribute("data-wm-resizing")
		)
			return;
		const leaving = stage === "closed" || stage === "minimized";
		if (!leaving && stage === "normal" && host.hasAttribute("data-wm-dragging"))
			return;
		const panel = host.querySelector<HTMLElement>(".frame");
		const workspace = host.parentElement;
		if (!panel || !workspace) return;
		const icon =
			stage === "minimized" || previous === "minimized"
				? workspace.parentElement
						?.querySelector(`[data-task="${id}"]`)
						?.getBoundingClientRect()
				: null;
		const restoring = previous === "minimized" && !leaving;
		if (leaving || restoring) {
			if (leaving && host.hidden) return;
			const old = restoring ? bounds : host.getBoundingClientRect();
			// Keep real controls at their final hit targets throughout taskbar motion.
			const ghost = panel.cloneNode(true) as HTMLElement;
			ghost.inert = true;
			ghost.setAttribute("aria-hidden", "true");
			for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id");
			ghost.classList.add("exit-copy");
			Object.assign(ghost.style, {
				left: `${old.x}px`,
				top: `${old.y}px`,
				width: `${old.width}px`,
				height: `${old.height}px`,
				zIndex: restoring ? "2147483645" : host.style.zIndex,
			});
			workspace.append(ghost);
			const end = icon?.width ? { ...pose(icon, old), opacity: 0 } : small;
			if (restoring) panel.style.opacity = "0";
			play(
				id,
				ghost,
				restoring ? [end, rest] : [rest, end],
				stage === "closed" ? timing.close : timing.move,
				() => {
					ghost.remove();
					if (restoring) panel.style.removeProperty("opacity");
				},
			);
		} else {
			const from = host.getBoundingClientRect();
			play(id, panel, [pose(from, bounds), rest], timing.move);
		}
	}
	const offStage = wm.on("stage", ({ window: win, previous }) =>
		transition(win.id, win.stage, win.bounds, previous),
	);
	const offClose = wm.on("close", ({ window: win }) =>
		transition(win.id, "closed", win.bounds, win.stage),
	);
	return {
		mount(id, node) {
			frames.set(id, node);
			const interrupt = () => stop(id);
			node.addEventListener("pointerdown", interrupt, true);
			const panel = node.querySelector<HTMLElement>(".frame");
			if (panel && enabled() && !reduced.matches)
				play(id, panel, [{ opacity: 0 }, { opacity: 1 }], timing.open);
			return () => {
				node.removeEventListener("pointerdown", interrupt, true);
				frames.delete(id);
			};
		},
		destroy() {
			clear();
			offStage();
			offClose();
			reduced.removeEventListener("change", clear);
			window.removeEventListener("resize", clear);
			frames.clear();
		},
	};
}
