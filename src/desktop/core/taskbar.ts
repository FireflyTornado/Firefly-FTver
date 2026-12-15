import type { DesktopApp } from "../types/apps";
import type { MenuEntry } from "./context-menu";
import type { Task, WindowCommand } from "./window-manager";

export type AppMenu = (
	app: DesktopApp,
	source: "shortcut" | "taskbar",
) => MenuEntry[];

export function visibleApps(
	order: string[],
	apps: readonly DesktopApp[],
	pins: ReadonlySet<string>,
	tasks: Task[],
): DesktopApp[] {
	const registry = new Map(apps.map((app) => [app.id, app]));
	return order.flatMap((id) => {
		const app = registry.get(id);
		return app && (pins.has(id) || tasks.some((task) => task.app.id === id))
			? [app]
			: [];
	});
}

export function appActions(
	app: DesktopApp,
	task: Task | undefined,
	source: "shortcut" | "taskbar",
	pinned: boolean,
	togglePin: () => void,
	launch: (app: DesktopApp) => void,
	command: WindowCommand,
): MenuEntry[] {
	const items: MenuEntry[] = [
		{
			label: task && source === "taskbar" ? "切换到窗口" : "打开",
			icon: app.icon,
			run: () => launch(app),
		},
	];
	if (task && source === "taskbar") {
		if (task.stage !== "normal")
			items.push({
				label: "还原",
				icon: "restore-line",
				run: () => command(task.id, "restore"),
			});
		if (task.stage !== "minimized")
			items.push({
				label: "最小化",
				icon: "minimize-line",
				run: () => command(task.id, "minimize"),
			});
		if (task.canMaximize && !task.maximized)
			items.push({
				label: "最大化",
				icon: "square-line",
				run: () => command(task.id, "maximize"),
			});
	}
	items.push("separator", {
		label: pinned ? "从任务栏取消固定" : "固定到任务栏",
		icon: "pin-line",
		run: togglePin,
	});
	if (task)
		items.push({
			label: "关闭窗口",
			icon: "close-line",
			run: () => command(task.id, "close"),
		});
	return items;
}
