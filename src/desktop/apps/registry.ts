import { teaRoomConfig } from "@/config/teaRoomConfig";
import { applicationRoutes } from "../config/routes";
import type { DesktopApp } from "../types/apps";
import About from "./about/About.svelte";
import Chat from "./chat/Chat.svelte";
import TeaSettings from "./chat/TeaSettings.svelte";
import Settings from "./settings/Settings.svelte";

const defaults = { singleInstance: true, shortcut: true, start: true };

export const apps: readonly DesktopApp[] = [
	{
		...defaults,
		id: applicationRoutes[0],
		name: "茶室",
		icon: "teacup-fill",
		color: "#008c75",
		component: Chat,
		size: { width: 620, height: 460 },
		min: { width: 340, height: 300 },
	},
	{
		...defaults,
		id: "settings",
		name: "设置",
		icon: "settings-2-fill",
		color: "#536c96",
		component: Settings,
		size: { width: 736, height: 542 },
		min: { width: 340, height: 270 },
	},
	{
		...defaults,
		id: "about",
		name: "关于",
		icon: "information-fill",
		color: "#506de8",
		component: About,
		size: { width: 430, height: 350 },
		min: { width: 320, height: 260 },
	},
];

export const teaSettings: DesktopApp = {
	...defaults,
	id: "tea-settings",
	name: "茶室设置",
	icon: "settings-2-fill",
	color: "#168575",
	component: import.meta.env.DEV || teaRoomConfig.enable ? TeaSettings : Chat,
	size: { width: 484, height: 570 },
	min: { width: 320, height: 280 },
	shortcut: false,
	start: false,
};
if (new Set(apps.map((app) => app.id)).size !== apps.length)
	throw new Error("桌面应用 ID 必须唯一");
