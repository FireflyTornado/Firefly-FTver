import { commentConfig } from "@/config/commentConfig";
export const walineSources: string[] = (commentConfig.waline?.emoji ?? []).map(
	(url) => url.split("/").at(-1) ?? "",
);
export const packs: Array<{
	name: string;
	enabled: boolean;
	order: number;
	version: string;
	source: string;
	cover: number;
	labels: string[];
}> = [
	{
		name: "茶友",
		enabled: true,
		order: 1,
		version: "v1",
		source: "Firefly Avatar",
		cover: 0,
		labels: ["好耶", "收到", "喝茶吗", "晚安", "谢谢", "抱抱"],
	},
]
	.filter((p) => p.enabled)
	.sort((a, b) => a.order - b.order);
export const stickers: Array<{ label: string; code: string; url: string }> =
	packs.flatMap((p) =>
		p.labels.map((label, i) => ({
			label,
			code: "[" + p.name + "_" + label + "]",
			url: "/tea/" + p.version + "/" + i + ".webp",
		})),
	);
