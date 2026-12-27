import type { Component } from "svelte";

export const glyphs = [
	"butterfly-fill",
	"teacup-fill",
	"settings-2-fill",
	"information-fill",
	"home-4-fill",
	"send-plane-fill",
	"close-line",
	"check-line",
	"leaf-fill",
	"moon-fill",
	"restore-line",
	"minimize-line",
	"square-line",
	"pin-line",
	"eye-line",
	"grid-line",
	"grid-3x3-line",
	"refresh-1-line",
	"palette-2-line",
] as const;
export type Glyph = (typeof glyphs)[number];
type Size = { width: number; height: number };

export interface DesktopApp {
	id: string;
	name: string;
	icon: Glyph;
	color: string;
	component: Component;
	size: Size;
	min: Size;
	singleInstance: boolean;
	shortcut: boolean;
	start: boolean;
}
