type Session = {
	move: (dx: number, dy: number) => void;
	finish: (cancelled: boolean) => void;
};
type Start = (event: PointerEvent) => Session | undefined;

// Keep high-frequency pointer updates local to the dragged element.
export function drag(
	node: HTMLButtonElement,
	start: Start,
): { update: (next: Start) => void; destroy: () => void } {
	let begin = start;
	let cancel: (() => void) | undefined;
	let suppress = false;
	function down(event: PointerEvent) {
		if (event.button !== 0 || cancel) return;
		suppress = false;
		if (event.pointerType !== "mouse") return;
		const session = begin(event);
		if (!session) return;
		const { pointerId, clientX, clientY } = event;
		const width = window.innerWidth;
		const height = window.innerHeight;
		const controller = new AbortController();
		const { signal } = controller;
		node.setPointerCapture(pointerId);
		function finish(cancelled: boolean) {
			controller.abort();
			cancel = undefined;
			if (node.hasPointerCapture(pointerId))
				node.releasePointerCapture(pointerId);
			node.classList.remove("dragging");
			// Pointerup can precede the queued resize event.
			if (suppress)
				session?.finish(
					cancelled ||
						width !== window.innerWidth ||
						height !== window.innerHeight,
				);
		}
		cancel = () => finish(true);
		node.addEventListener(
			"pointermove",
			(e) => {
				if (e.pointerId !== pointerId) return;
				const dx = e.clientX - clientX;
				const dy = e.clientY - clientY;
				if (!suppress && Math.hypot(dx, dy) < 5) return;
				suppress = true;
				node.classList.add("dragging");
				session.move(dx, dy);
			},
			{ signal },
		);
		node.addEventListener(
			"pointerup",
			(e) => {
				if (e.pointerId === pointerId) finish(false);
			},
			{ signal },
		);
		for (const type of ["lostpointercapture", "pointercancel"] as const)
			node.addEventListener(
				type,
				(e) => {
					if (e.pointerId === pointerId) finish(true);
				},
				{ signal },
			);
		window.addEventListener("blur", cancel, { signal });
		window.addEventListener("resize", cancel, { signal });
		window.addEventListener(
			"keydown",
			(e) => {
				if (e.key === "Escape") finish(true);
			},
			{ signal },
		);
	}
	function block(e: MouseEvent) {
		if (suppress && e.detail) {
			e.preventDefault();
			e.stopImmediatePropagation();
		}
	}
	node.addEventListener("pointerdown", down);
	node.addEventListener("click", block, true);
	node.addEventListener("dblclick", block, true);
	return {
		update(next) {
			begin = next;
		},
		destroy() {
			cancel?.();
			node.removeEventListener("pointerdown", down);
			node.removeEventListener("click", block, true);
			node.removeEventListener("dblclick", block, true);
		},
	};
}
