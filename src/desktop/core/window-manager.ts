import {
	createDesktop,
	createManager,
	type SvelteDesktop,
} from "@surdeddd/wmkit/svelte";
import type { DesktopApp } from "../types/apps";

export type Task = {
	id: string;
	app: DesktopApp;
	active: boolean;
	maximized: boolean;
};

export function createWindows(
	apps: readonly DesktopApp[],
	render: (tasks: Task[]) => void,
): {
	desktop: SvelteDesktop["desktop"];
	bindWindow: SvelteDesktop["window"];
	launch(app: DesktopApp): void;
	toggle(task: Task): void;
} {
	const wm = createManager({
		historyLimit: 0,
		keepInViewport: true,
		// wmkit caps visibility at each window's dimensions.
		minVisible: Number.MAX_SAFE_INTEGER,
	});
	const bindings = createDesktop(wm, {
		autoViewport: false,
		snap: false,
		grouping: false,
		animation: false,
	});
	const registry = new Map(apps.map((app) => [app.id, app]));
	function appFor(id: string) {
		const app = registry.get(String(wm.get(id)?.meta.app));
		if (!app) throw new Error(`窗口 ${id} 未关联已注册应用`);
		return app;
	}
	let serial = 0;

	// Geometry is written directly by the binder. Only publish changes to the shell.
	function publish() {
		const { windows, focusedId } = wm.getState();
		render(
			Object.values(windows).map((win) => ({
				id: win.id,
				app: appFor(win.id),
				active: win.id === focusedId,
				maximized: win.stage === "maximized",
			})),
		);
	}
	for (const event of ["open", "close", "focus", "stage", "order"] as const)
		wm.on(event, publish);

	function limits(app: DesktopApp) {
		const { width, height } = wm.getState().viewport;
		const compact = width < 600 || height < 340;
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

	function desktop(node: HTMLElement) {
		const binding = bindings.desktop(node);
		function fit() {
			const width = node.clientWidth;
			const height = node.clientHeight;
			if (!width || !height) return;
			wm.batch(() => {
				wm.setViewport({ width, height });
				for (const win of Object.values(wm.getState().windows)) {
					wm.update(win.id, limits(appFor(win.id)));
				}
			});
		}
		fit();
		const observer = new ResizeObserver(fit);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
				binding.destroy();
				wm.destroy();
			},
		};
	}

	function activate(id: string) {
		if (wm.get(id)?.stage === "minimized") wm.restore(id);
		wm.focus(id);
	}

	function launch(app: DesktopApp) {
		const { windows, viewport } = wm.getState();
		const existing = Object.values(windows).find(
			(win) => win.meta.app === app.id,
		);
		if (app.singleInstance && existing) return activate(existing.id);
		const options = limits(app);
		const width = Math.min(viewport.width, app.size.width);
		const height = Math.min(viewport.height, app.size.height);
		const offset = (Object.keys(windows).length % 4) * 38;
		const id = `app-${++serial}`;
		wm.open({
			id,
			title: app.name,
			meta: { app: app.id },
			width,
			height,
			x: Math.round((viewport.width - width) / 2) + offset,
			y: Math.round((viewport.height - height) / 2) + offset,
			minWidth: options.minSize.width,
			minHeight: options.minSize.height,
			maxWidth: viewport.width,
			maxHeight: viewport.height,
			draggable: options.draggable,
			resizable: options.resizable,
			maximizable: options.maximizable,
			snappable: false,
		});
	}

	function toggle(task: Task) {
		if (task.active) wm.minimize(task.id);
		else activate(task.id);
	}
	return { desktop, bindWindow: bindings.window, launch, toggle };
}
