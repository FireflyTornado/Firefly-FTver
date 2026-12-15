import type { Bounds, WindowManager, WindowStage } from "@surdeddd/wmkit";

const timing = {
	open: 170,
	close: 140,
	move: 200,
	easing: "cubic-bezier(.2,.8,.2,1)",
};

export function windowMotion(wm: WindowManager): {
	mount(id: string, node: HTMLElement): () => void;
	destroy(): void;
} {
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
	const frames = new Map<string, HTMLElement>();
	const active = new Map<string, Animation>();
	function stop(id: string) {
		active.get(id)?.cancel();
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
		remove = false,
	) {
		const animation = node.animate(keyframes, {
			duration,
			easing: timing.easing,
		});
		active.set(id, animation);
		animation.onfinish = animation.oncancel = () => {
			if (remove) node.remove();
			if (active.get(id) === animation) active.delete(id);
		};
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
		if (!host || reduced.matches || host.hasAttribute("data-wm-resizing"))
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
		if (leaving) {
			if (host.hidden) return;
			const old = host.getBoundingClientRect();
			// An inert visual snapshot outlives the real component only for the exit.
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
				zIndex: host.style.zIndex,
			});
			workspace.append(ghost);
			const end = icon?.width ? { ...pose(icon, old), opacity: 0 } : small;
			play(
				id,
				ghost,
				[rest, end],
				stage === "closed" ? timing.close : timing.move,
				true,
			);
		} else {
			const from =
				previous === "minimized" ? icon : host.getBoundingClientRect();
			const start = from?.width
				? { ...pose(from, bounds), opacity: previous === "minimized" ? 0.2 : 1 }
				: small;
			play(id, panel, [start, rest], timing.move);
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
			if (panel && !reduced.matches)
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
