import { createContext } from "svelte";

export const accents = {
	靛蓝: "#385dc9",
	松绿: "#007563",
	紫藤: "#8048bb",
	赤陶: "#ae4930",
} as const;
export type Appearance = { accent: keyof typeof accents; dim: boolean };
const [read, provide] = createContext<Appearance>();
export const getAppearance: () => Appearance = read;
export const setAppearance: (value: Appearance) => Appearance = provide;
