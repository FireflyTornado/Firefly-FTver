import {
	type DesktopController,
	type DropHit,
	detectSnapZone,
	zoneBounds,
} from "@surdeddd/wmkit";

const edges = { threshold: 12, cornerSize: 32 };
const cornerSlop = 4;

export function installSnap(controller: DesktopController): () => void {
	const { wm, element } = controller;
	let last: { id: string; zone: string; hit: DropHit } | undefined;

	// Drop targets run only after wmkit's drag threshold, in workspace coordinates.
	const detach = controller.addDropTarget((_x, _y, id, point) => {
		const viewport = wm.getState().viewport;
		const win = wm.get(id);
		// Keep a selected corner through small movements along the same edge.
		const corner = last?.id === id && last.zone.includes("-");
		const zone = detectSnapZone(
			point.x,
			point.y,
			viewport,
			corner ? { ...edges, cornerSize: edges.cornerSize + cornerSlop } : edges,
		);
		if (!win?.draggable || !zone || zone === "bottom") {
			last = undefined;
			return null;
		}
		if (last?.id === id && last.zone === zone) return last.hit;
		const preview =
			zone === "top" ? { x: 0, y: 0, ...viewport } : zoneBounds(zone, viewport);
		if (
			preview.width < win.minSize.width ||
			preview.height < win.minSize.height
		) {
			last = undefined;
			return null;
		}
		// A normalized snapRect survives maximize/restore in 0.15.0, unlike snapZone.
		const rect = zoneBounds(zone, { width: 2, height: 2 });
		const hit: DropHit = {
			preview,
			commit() {
				if (zone === "top") wm.maximize(id);
				else
					wm.snapTo(id, {
						x: rect.x / 2,
						y: rect.y / 2,
						width: rect.width / 2,
						height: rect.height / 2,
					});
			},
		};
		last = { id, zone, hit };
		return hit;
	});

	// The native controller handles Escape and pointercancel, but a blur alone
	// doesn't cancel a captured title-bar drag.
	let capture: { handle: HTMLElement; pointerId: number } | undefined;
	const events = new AbortController();
	const { signal } = events;
	element.addEventListener(
		"pointerdown",
		(event) => {
			const handle =
				event.target instanceof Element
					? event.target.closest<HTMLElement>("[data-wm-drag]")
					: null;
			if (handle?.hasPointerCapture(event.pointerId)) {
				capture = { handle, pointerId: event.pointerId };
				last = undefined;
			}
		},
		{ signal },
	);
	function release(event: PointerEvent) {
		if (event.pointerId === capture?.pointerId) {
			capture = undefined;
			last = undefined;
		}
	}
	for (const type of [
		"pointerup",
		"pointercancel",
		"lostpointercapture",
	] as const)
		document.addEventListener(type, release, { signal, capture: true });
	function cancel() {
		last = undefined;
		if (!capture) return;
		const { handle, pointerId } = capture;
		capture = undefined;
		if (handle.hasPointerCapture(pointerId))
			handle.dispatchEvent(
				new PointerEvent("pointercancel", { pointerId, bubbles: true }),
			);
	}
	window.addEventListener("blur", cancel, { signal });
	window.addEventListener("resize", cancel, { signal });
	return () => {
		cancel();
		events.abort();
		detach();
	};
}
