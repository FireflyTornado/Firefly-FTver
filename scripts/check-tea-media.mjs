import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { prepare } from "../src/desktop/apps/chat/media-file.ts";
test("preserves GIF and animated WebP without passing through canvas", async () => {
	const raw = Buffer.alloc(96);
	raw.fill(255, 48);
	for (const type of ["gif", "webp"]) {
		const data = await sharp(raw, {
			raw: { width: 4, height: 8, pageHeight: 4, channels: 3 },
		})
			[type]({ delay: [100, 100] })
			.toBuffer();
		assert.equal((await sharp(data).metadata()).pages, 2);
		const file = new File([data], "tea." + type, { type: "image/" + type });
		assert.equal((await prepare(file, false)).blob, file);
		for (const original of [true, false])
			await assert.rejects(
				prepare(
					new File([data, Buffer.alloc(2097152)], file.name, {
						type: file.type,
					}),
					original,
				),
				/2 MiB/,
			);
	}
});
test("rejects other formats and oversized originals", async () => {
	await assert.rejects(
		prepare(new File(["<svg/>"], "tea.svg", { type: "image/svg+xml" }), true),
	);
	await assert.rejects(
		prepare(
			new File([Buffer.alloc(10485761)], "tea.png", { type: "image/png" }),
			true,
		),
	);
});
