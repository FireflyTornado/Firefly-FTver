<script lang="ts">
// RFC 1951 逆向 DEFLATE 膨胀 + 标准 ZIP 封装（纯前端零依赖，兼容 SSR 静态快照）
const CL_ORDER = [
	16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
];

class BitWriter {
	buf: number[] = [];
	cur = 0;
	nbits = 0;

	write(val: number, count: number) {
		for (let i = 0; i < count; i++) {
			this.cur |= ((val >>> i) & 1) << this.nbits;
			this.nbits++;
			if (this.nbits === 8) {
				this.buf.push(this.cur);
				this.cur = 0;
				this.nbits = 0;
			}
		}
	}

	writeHuff(code: number, length: number) {
		for (let i = length - 1; i >= 0; i--) {
			this.write((code >>> i) & 1, 1);
		}
	}

	finish(): Uint8Array {
		if (this.nbits > 0) {
			this.buf.push(this.cur);
		}
		return new Uint8Array(this.buf);
	}
}

function canonicalCodes(lengths: number[]): Map<number, [number, number]> {
	const maxLen = Math.max(...lengths);
	const blCount = new Array<number>(maxLen + 1).fill(0);
	for (const l of lengths) {
		if (l > 0) blCount[l]++;
	}
	const nextCode = new Array<number>(maxLen + 1).fill(0);
	let code = 0;
	for (let bits = 1; bits <= maxLen; bits++) {
		code = (code + blCount[bits - 1]) << 1;
		nextCode[bits] = code;
	}
	const codes = new Map<number, [number, number]>();
	lengths.forEach((l, sym) => {
		if (l > 0) {
			codes.set(sym, [nextCode[l], l]);
			nextCode[l]++;
		}
	});
	return codes;
}

function bloatDeflate(data: Uint8Array): Uint8Array {
	const clLengths = [...new Array<number>(16).fill(7), 1, 2, 3];
	const clCodes = canonicalCodes(clLengths);
	const bw = new BitWriter();

	if (data.length === 0) {
		// 空输入写入最小合法空固定块
		bw.write(1, 1);
		bw.write(1, 2);
		bw.writeHuff(0, 7);
		return bw.finish();
	}

	for (let idx = 0; idx < data.length; idx++) {
		const byte = data[idx];
		bw.write(idx === data.length - 1 ? 1 : 0, 1);
		bw.write(2, 2);
		bw.write(286 - 257, 5);
		bw.write(30 - 1, 5);
		bw.write(19 - 4, 4);

		for (const sym of CL_ORDER) {
			bw.write(clLengths[sym], 3);
		}

		const litLengths = new Array<number>(286).fill(0);
		litLengths[byte] = 15;
		litLengths[256] = 15;
		let depth = 1;
		for (let s = 0; s < 256 && depth <= 14; s++) {
			if (s !== byte) {
				litLengths[s] = depth;
				depth++;
			}
		}

		const distLengths = [1, 1, ...new Array<number>(28).fill(0)];
		const litCodes = canonicalCodes(litLengths);

		for (const l of litLengths) {
			const pair = clCodes.get(l);
			if (pair) bw.writeHuff(pair[0], pair[1]);
		}
		for (const l of distLengths) {
			const pair = clCodes.get(l);
			if (pair) bw.writeHuff(pair[0], pair[1]);
		}

		const payloadPair = litCodes.get(byte);
		const eobPair = litCodes.get(256);
		if (payloadPair) bw.writeHuff(payloadPair[0], payloadPair[1]);
		if (eobPair) bw.writeHuff(eobPair[0], eobPair[1]);
	}

	return bw.finish();
}

const CRC_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let k = 0; k < 8; k++) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[i] = c >>> 0;
	}
	return table;
})();

function crc32(data: Uint8Array): number {
	let crc = 0xffffffff;
	for (const b of data) {
		crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function buildBloatedZip(filename: string, raw: Uint8Array): Uint8Array {
	const nameBytes = new TextEncoder().encode(filename);
	const compressed = bloatDeflate(raw);
	const crc = crc32(raw);

	const localHeaderLen = 30 + nameBytes.length;
	const centralHeaderLen = 46 + nameBytes.length;
	const eocdLen = 22;
	const totalLen =
		localHeaderLen + compressed.length + centralHeaderLen + eocdLen;

	const out = new Uint8Array(totalLen);
	const view = new DataView(out.buffer);
	let pos = 0;

	// Local File Header
	view.setUint32(pos, 0x04034b50, true);
	view.setUint16(pos + 4, 20, true); // version needed
	view.setUint16(pos + 6, 0x0800, true); // UTF-8 flag
	view.setUint16(pos + 8, 8, true); // method: DEFLATE
	view.setUint32(pos + 14, crc, true);
	view.setUint32(pos + 18, compressed.length, true);
	view.setUint32(pos + 22, raw.length, true);
	view.setUint16(pos + 26, nameBytes.length, true);
	out.set(nameBytes, pos + 30);
	pos += localHeaderLen;

	// Compressed payload
	out.set(compressed, pos);
	pos += compressed.length;

	// Central Directory Header
	const cdOffset = pos;
	view.setUint32(pos, 0x02014b50, true);
	view.setUint16(pos + 4, 20, true);
	view.setUint16(pos + 6, 20, true);
	view.setUint16(pos + 8, 0x0800, true);
	view.setUint16(pos + 10, 8, true);
	view.setUint32(pos + 16, crc, true);
	view.setUint32(pos + 20, compressed.length, true);
	view.setUint32(pos + 24, raw.length, true);
	view.setUint16(pos + 28, nameBytes.length, true);
	view.setUint32(pos + 42, 0, true); // local header offset
	out.set(nameBytes, pos + 46);
	pos += centralHeaderLen;

	// End of Central Directory Record
	view.setUint32(pos, 0x06054b50, true);
	view.setUint16(pos + 8, 1, true);
	view.setUint16(pos + 10, 1, true);
	view.setUint32(pos + 12, centralHeaderLen, true);
	view.setUint32(pos + 16, cdOffset, true);

	return out;
}

let message = $state("Hello, Evihcra!");
let downloaded = $state(false);

const rawBytes = $derived(new TextEncoder().encode(message));
const rawLen = $derived(rawBytes.length);
const deflateLen = $derived(rawLen === 0 ? 2 : Math.ceil((rawLen * 2316) / 8));
const zipLen = $derived(deflateLen + 30 + 46 + 22 + "hello.txt".length * 2);
const ratioText = $derived(
	rawLen === 0 ? "—" : `${((deflateLen / rawLen) * 100).toFixed(1)}%`,
);

function downloadZip() {
	const zipBytes = buildBloatedZip("hello.txt", rawBytes);
	const blob = new Blob([new Uint8Array(zipBytes)], {
		type: "application/zip",
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = "evihcra-demo.zip";
	a.click();
	URL.revokeObjectURL(url);
	downloaded = true;
}
</script>

<div class="bloat-card">
	<div class="bloat-header">
		<span class="bloat-title">浏览器端逆压缩实验室（RFC 1951 实算）</span>
		<span class="bloat-badge">膨胀率 {ratioText}</span>
	</div>

	<label class="input-wrap">
		<span class="field-label">输入任意短文本（上限 120 字符，将打包为压缩包内的 hello.txt）</span>
		<input
			type="text"
			maxlength="120"
			bind:value={message}
			oninput={() => (downloaded = false)}
			class="text-input"
		/>
	</label>

	<div class="stats-grid">
		<div class="stat-box">
			<span class="stat-label">原始文本（UTF-8）</span>
			<span class="stat-value">{rawLen.toLocaleString()} B</span>
		</div>
		<div class="stat-box accent">
			<span class="stat-label">逆向 DEFLATE 流</span>
			<span class="stat-value">{deflateLen.toLocaleString()} B</span>
		</div>
		<div class="stat-box">
			<span class="stat-label">最终合法 .zip 文件</span>
			<span class="stat-value">{zipLen.toLocaleString()} B</span>
		</div>
	</div>

	<div class="action-row">
		<button type="button" class="download-btn" onclick={downloadZip}>
			现场生成并下载 evihcra-demo.zip
		</button>
		<span class="action-note">
			{downloaded
				? "已生成并触发下载！丢进 7-Zip 或系统解压器试试看。"
				: "纯浏览器本地计算，不上传任何内容；可用任意标准解压软件还原。"}
		</span>
	</div>
</div>

<style>
	.bloat-card {
		margin: 1.5rem 0;
		padding: 1.15rem 1.25rem;
		border: 1px solid var(--line-divider);
		border-radius: var(--radius-large);
		background: color-mix(in srgb, var(--card-bg) 92%, var(--primary) 8%);
	}
	.bloat-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.9rem;
	}
	.bloat-title {
		font-weight: 700;
		font-size: 0.98rem;
		color: var(--deep-text);
	}
	:global(.dark) .bloat-title {
		color: #f3f4f6;
	}
	.bloat-badge {
		padding: 0.2rem 0.65rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--primary) 16%, transparent);
		color: var(--primary);
		font-size: 0.78rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.input-wrap {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-bottom: 1rem;
	}
	.field-label {
		font-size: 0.8rem;
		color: var(--content-meta);
	}
	:global(.dark) .field-label {
		color: rgba(255, 255, 255, 0.7);
	}
	.text-input {
		width: 100%;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--line-divider);
		border-radius: 0.55rem;
		background: var(--card-bg);
		color: inherit;
		font-size: 0.92rem;
	}
	.stats-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
		margin-bottom: 1rem;
	}
	@media (max-width: 640px) {
		.stats-grid {
			grid-template-columns: 1fr;
		}
	}
	.stat-box {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		padding: 0.7rem 0.85rem;
		border-radius: 0.65rem;
		border: 1px solid var(--line-divider);
		background: var(--card-bg);
	}
	.stat-box.accent {
		border-color: color-mix(in srgb, var(--primary) 45%, transparent);
	}
	.stat-label {
		font-size: 0.76rem;
		opacity: 0.75;
	}
	.stat-value {
		font-size: 1.15rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--primary);
	}
	.action-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}
	.download-btn {
		padding: 0.5rem 1rem;
		border: none;
		border-radius: 0.6rem;
		background: var(--primary);
		color: #fff;
		font-size: 0.86rem;
		font-weight: 600;
		cursor: pointer;
		transition: opacity 0.15s ease;
	}
	.download-btn:hover {
		opacity: 0.88;
	}
	.action-note {
		font-size: 0.8rem;
		opacity: 0.76;
	}
</style>
