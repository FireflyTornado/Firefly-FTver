import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
// Aggregate output pacing for synthetic local transfers, no credentials or files served by path.
const tile = readFileSync("public/tea/v1/0.webp");
const bytesPerSecond = 5000000 / 8;
async function trial(users, bytes) {
	const payload = Buffer.alloc(bytes, tile);
	const clients = [];
	const server = createServer((req, res) => {
		if (req.url !== "/sample" || clients.length >= users)
			return res.writeHead(404).end();
		clients.push(res);
		if (clients.length === users) void send();
	});
	async function send() {
		const start = performance.now();
		let sent = 0;
		for (let offset = 0; offset < bytes; offset += 16384) {
			const chunk = payload.subarray(offset, offset + 16384);
			for (const res of clients) {
				sent += chunk.length;
				await wait(
					Math.max(
						0,
						start + (sent * 1000) / bytesPerSecond - performance.now(),
					),
				);
				res.write(chunk);
			}
		}
		for (const r of clients) r.end();
	}
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	try {
		const start = performance.now();
		const ms = await Promise.all(
			Array.from({ length: users }, async () => {
				const r = await fetch(
					"http://127.0.0.1:" + server.address().port + "/sample",
					{ signal: AbortSignal.timeout(20000) },
				);
				assert.equal((await r.arrayBuffer()).byteLength, bytes);
				return Math.round(performance.now() - start);
			}),
		);
		return { users, bytes, ms };
	} finally {
		server.close();
		server.closeAllConnections();
	}
}
const samples = [];
for (const bytes of [7840, 9402, 1048576])
	for (const users of [1, 4]) samples.push(await trial(users, bytes));
console.log(JSON.stringify(samples, null, 2));
