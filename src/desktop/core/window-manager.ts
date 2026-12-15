import type { WindowStage } from "@surdeddd/wmkit";
import {
	createDesktop,
	createManager,
	type SvelteDesktop,
} from "@surdeddd/wmkit/svelte";
import type { DesktopApp } from "../types/apps";
import { windowMotion } from "./motion";
import { showDesktop } from "./show-desktop";
import { installSnap } from "./snap";
import { observeWorkspace, windowLimits } from "./workspace";
export type WindowCommand = (
	id: string,
	action: "restore" | "minimize" | "maximize" | "close",
) => void;
export type Task = {
	id: string;
	app: DesktopApp;
	active: boolean;
	maximized: boolean;
	stage: WindowStage;
	canMaximize: boolean;
};

export function createWindows(
	apps: readonly DesktopApp[],
	render: (tasks: Task[]) => void,
	animations: () => boolean,
): {
	desktop: SvelteDesktop["desktop"];
	bindWindow: SvelteDesktop["window"];
	launch(app: DesktopApp): void;
	toggle(task: Task): void;
	command: WindowCommand;
	show: () => void;
} {
	const wm = createManager({
		historyLimit: 0,
		keepInViewport: true,
		// wmkit caps visibility at each window's dimensions.
		minVisible: Number.MAX_SAFE_INTEGER,
	});
	const motion = windowMotion(wm, animations);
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
				maximized:
					win.stage === "maximized" || win.restoreStage === "maximized",
				stage: win.stage,
				canMaximize: win.maximizable,
			})),
		);
	}
	for (const event of [
		"open",
		"close",
		"focus",
		"stage",
		"order",
		"update",
	] as const)
		wm.on(event, publish);

	function desktop(node: HTMLElement) {
		const binding = bindings.desktop(node);
		const controller = bindings.binder.controller();
		if (!controller) throw new Error("窗口管理器未就绪");
		const removeSnap = installSnap(controller);
		const disconnect = observeWorkspace(node, wm, appFor);
		return {
			destroy() {
				disconnect();
				removeSnap();
				motion.destroy();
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
		const options = windowLimits(viewport, app);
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
			// Direct keyboard snap bypasses the minimum-size check in our drop target.
			snappable: false,
		});
	}

	function toggle(task: Task) {
		if (task.active) wm.minimize(task.id);
		else activate(task.id);
	}
	const bindWindow: SvelteDesktop["window"] = (node, params) => {
		const binding = bindings.window(node, params);
		const unmount = motion.mount(params.id, node);
		return {
			destroy() {
				unmount();
				binding.destroy();
			},
		};
	};
	const command: WindowCommand = (id, action) => {
		const win = wm.get(id);
		if (!win) return;
		if (action === "close") {
			void wm.requestClose(id);
			return;
		}
		if (action === "maximize") {
			if (!win.maximizable) return;
			if (win.stage === "minimized") wm.restore(id);
		}
		wm[action](id);
	};
	return {
		desktop,
		bindWindow,
		launch,
		toggle,
		command,
		show: showDesktop(wm),
	};
}
