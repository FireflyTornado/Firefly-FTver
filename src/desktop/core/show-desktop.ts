import type { WindowManager } from "@surdeddd/wmkit";

export function showDesktop(wm: WindowManager): () => void {
	let hidden: { order: string[]; focused: string | null } | undefined;
	// Explicit launches and restores start a new session, including keyboard actions.
	wm.on("open", () => {
		hidden = undefined;
	});
	wm.on("stage", ({ previous }) => {
		if (previous === "minimized") hidden = undefined;
	});
	wm.on("close", ({ window: win }) => {
		if (!hidden) return;
		hidden.order = hidden.order.filter((id) => id !== win.id);
		if (!hidden.order.length) hidden = undefined;
	});
	return () => {
		const snapshot = hidden;
		if (snapshot) {
			hidden = undefined;
			wm.batch(() => {
				for (const id of snapshot.order)
					if (wm.get(id)?.stage === "minimized") wm.restore(id);
				if (snapshot.focused && snapshot.order.includes(snapshot.focused))
					wm.focus(snapshot.focused);
			});
			return;
		}
		const { windows, order, focusedId } = wm.getState();
		const visible = order.filter(
			(id) => windows[id].stage !== "minimized" && windows[id].minimizable,
		);
		if (!visible.length) return;
		hidden = { order: visible, focused: focusedId };
		wm.batch(() => {
			for (const id of visible) wm.minimize(id);
		});
	};
}
