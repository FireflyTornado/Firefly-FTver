const MB = 1048576;
export async function prepare(
	file: File,
	original: boolean,
): Promise<{ blob: Blob; kind: string }> {
	if (file.size > 10 * MB || !/^image\/(png|webp|gif|jpeg)$/.test(file.type))
		throw Error("仅支持 10 MiB 内的 JPEG、PNG、WebP 和 GIF");
	const bytes = new Uint8Array(await file.arrayBuffer());
	const header = String.fromCharCode(...bytes.slice(0, 12));
	const animated =
		header.startsWith("GIF") ||
		(header.endsWith("WEBP") &&
			!!(bytes[20] & 2) &&
			String.fromCharCode(...bytes.slice(12, 16)) === "VP8X");
	if (animated && file.size > 2 * MB) throw Error("动图上限 2 MiB");
	if (
		file.type === "image/png" &&
		new TextDecoder("latin1").decode(bytes).includes("acTL")
	)
		throw Error("暂不支持 APNG");
	if (animated || original) return { blob: file, kind: "original" };
	const bitmap = await createImageBitmap(file);
	try {
		const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(bitmap.width * scale));
		canvas.height = Math.max(1, Math.round(bitmap.height * scale));
		canvas
			.getContext("2d")
			?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob>((resolve, reject) =>
			canvas.toBlob(
				(b) => (b ? resolve(b) : reject(Error("转码失败"))),
				"image/webp",
				0.85,
			),
		);
		if (blob.size > 5 * MB) throw Error("压缩后超过 5 MiB，可改选原图");
		return { blob, kind: "compressed" };
	} finally {
		bitmap.close();
	}
}
