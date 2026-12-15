import type { Glyph } from "../types/apps";
export type MenuEntry =
	| {
			label: string;
			icon?: Glyph;
			shortcut?: string;
			disabled?: boolean;
			checked?: boolean;
			run: () => void;
	  }
	| "separator";
export type OpenMenu = (event: MouseEvent, items: () => MenuEntry[]) => void;
