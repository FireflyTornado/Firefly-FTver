import sharp from "sharp";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
// Adapted from Firefly Avatar.svelte. No fonts or third-party packs.
const labels = ["好耶", "收到", "喝茶吗", "晚安", "谢谢", "抱抱"];
const art = {};
for (const [i, name] of labels.entries()) {
	const ears = [
		'<path d="M7 23 8 6 22 17M41 23 40 6 26 17"/>',
		'<ellipse cx="15" cy="16" rx="5" ry="13"/><ellipse cx="33" cy="16" rx="5" ry="13"/>',
		'<circle cx="11" cy="16" r="7"/><circle cx="37" cy="16" r="7"/>',
	][i % 3];
	const prop = [
		'<path fill="#ffcb50" d="M24 1l2 5 5 1-4 4 1 5-4-3-5 3 1-5-4-4 6-1Z"/>',
		'<path stroke="#40b795" stroke-width="4" d="m33 10 4 4 8-10"/>',
		'<path d="M29 37q10-3 1 5" fill="none"/><path fill="#81d6be" d="M16 36h16l-3 9H19Z"/><ellipse fill="#926049" cx="24" cy="36" rx="8" ry="2"/>',
		'<path fill="#b8afff" d="M29 4h8l-8 9h8M17 10h5l-5 5h5"/>',
		'<path fill="#ff8997" d="M24 45C4 35 21 29 24 36C30 28 42 36 24 45Z"/>',
		'<path fill="#ff8997" d="M24 44C-1 31 18 26 24 33C30 26 49 31 24 44Z"/>',
	][i];
	const eyes =
		i === 3
			? "M12 29q4 4 8 0m8 0q4 4 8 0"
			: i % 2
				? "M16 27v2m16-2v2"
				: "M12 29q4-6 8 0m8 0q4-6 8 0";
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 0 56 50" width="336" height="300"><g stroke="#674448" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" fill="${["#fff4ce", "#f7fbff", "#ebaa73"][i % 3]}">${ears}<path d="M7 22Q24 9 41 22C50 46 35 44 24 45S-2 46 7 22Z"/><path d="${eyes}" fill="none" stroke-width="2.2"/><path d="M21 31q3 6 6 0" fill="#ff9292"/><path d="M10 33h5m18 0h5" stroke="#ef9d94" stroke-width="3"/>${prop}<g transform="translate(0 ${i === 0 ? -16 : i === 1 ? -5 : 0})"><ellipse cx="${i === 5 ? 15 : 7}" cy="40" rx="5" ry="6"/><ellipse cx="${i === 5 ? 33 : 41}" cy="40" rx="5" ry="6"/></g></g></svg>`;
	const bytes = await sharp(Buffer.from(svg))
		.webp({ lossless: true })
		.toBuffer();
	writeFileSync("public/tea/v1/" + i + ".webp", bytes);
	art[createHash("sha256").update(bytes).digest("hex")] = name;
}
console.log(JSON.stringify(art, null, 2));
