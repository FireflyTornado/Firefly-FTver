import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";
import b1 from "@/assets/images/DesktopWallpaper/b1.png";
import d1 from "@/assets/images/DesktopWallpaper/d1.avif";
import d2 from "@/assets/images/DesktopWallpaper/d2.avif";
import d4 from "@/assets/images/DesktopWallpaper/d4.avif";

const images = [
	{ id: "b1", name: "萤火之夜", src: b1 as ImageMetadata },
	{ id: "d1", name: "海风", src: d1 as ImageMetadata },
	{ id: "d2", name: "林间", src: d2 as ImageMetadata },
	{ id: "d4", name: "花月", src: d4 as ImageMetadata },
] as const;
export type WallpaperId = (typeof images)[number]["id"];
export type Wallpaper = {
	id: WallpaperId;
	name: string;
	src: string;
	thumbnail: string;
};
export async function wallpapers(): Promise<Wallpaper[]> {
	return Promise.all(
		images.map(async ({ id, name, src }) => ({
			id,
			name,
			src:
				id === "b1"
					? (await getImage({ src, width: 1920, format: "webp", quality: 83 }))
							.src
					: src.src,
			thumbnail: (await getImage({ src, width: 240, format: "webp" })).src,
		})),
	);
}
