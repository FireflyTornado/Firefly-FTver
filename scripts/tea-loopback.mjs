// Local dev4 only. Compose publishes the test proxy on loopback port 19444.

import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { join } from "node:path";
import tls from "node:tls";

const pem = (name) => readFileSync(join(process.argv[2], `${name}.pem`));
const cert = pem("cert");
const host = "tea.test:19443";
const upstream = {
	host: "127.0.0.1",
	port: 19444,
	servername: "tea.test",
	ca: cert,
};
const server = https.createServer({ key: pem("key"), cert }, (req, res) => {
	if (req.headers.host !== host || !req.url.startsWith("/"))
		return res.destroy();
	const api = req.url.startsWith("/api/");
	const headers = { ...req.headers };
	if (!api) {
		if (!["GET", "HEAD"].includes(req.method)) return res.destroy();
		headers.host = "127.0.0.1:4338";
		delete headers.cookie;
		delete headers.authorization;
		delete headers.origin;
	}
	const proxy = (api ? https : http).request(
		{
			...(api ? upstream : { host: "127.0.0.1", port: 4338 }),
			headers,
			path: req.url,
			method: req.method,
		},
		(r) => {
			if (!api)
				r.headers["content-security-policy"] =
					"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self' wss://" +
					host +
					"; form-action 'self'; frame-src 'none'";
			res.writeHead(r.statusCode, r.headers);
			r.pipe(res);
		},
	);
	proxy.on("error", () => res.destroy());
	req.pipe(proxy);
});
server.on("upgrade", (req, socket, head) => {
	if (
		req.headers.host !== host ||
		req.url !== "/api/v1/realtime" ||
		req.headers.origin !== `https://${host}`
	)
		return socket.destroy();
	const up = tls.connect(upstream, () => {
		up.write(
			[
				"GET /api/v1/realtime HTTP/1.1",
				...Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`),
				"",
				"",
			].join("\r\n"),
		);
		up.write(head);
		socket.pipe(up).pipe(socket);
	});
	for (const [a, b] of [
		[socket, up],
		[up, socket],
	]) {
		a.on("error", () => b.destroy());
		a.on("close", () => b.destroy());
	}
});
server.listen(19443, "127.0.0.1");
