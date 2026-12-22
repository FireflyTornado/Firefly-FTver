// Real Edge cross-origin same-site browser verification for Firefly v0.3.0.dev11 x tea-room-server v0.1.0-dev.13.
// Verifies:
// - inn.tea.test:19443 (frontend) <-> chat.tea.test:19445 (API/WSS) <-> waline.tea.test:19446 (Waline)
// - __Host-tea cookie scoped ONLY to chat.tea.test (Secure, HttpOnly, Path=/, SameSite=Strict, no Domain)
// - Real OPTIONS preflight (204 empty body, single ACAO, ACAC=true, Vary: Origin), no duplicate CORS headers
// - Login, page reload, WSS live delivery, WSS reconnect after gateway restart, image upload/render,
//   file upload/download filename, owner credential verification + local hide + high-risk CLI gate, logout
// - Negative tests from spoofed same-site subdomain (evil.tea.test:19447) and cross-site (outsider.test:19448)
//
// Usage: node scripts/tea-dev11-cross-origin.mjs <gatewayContainer> <walineContainer> <gatewayHostPort> <walineHostPort> <astroPort> [outDir]

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	createHash,
	createSign,
	generateKeyPairSync,
	randomBytes,
	X509Certificate,
} from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const gatewayContainer = process.argv[2];
const walineContainer = process.argv[3];
const gatewayPort = Number(process.argv[4]);
const walinePort = Number(process.argv[5]);
const astroPort = Number(process.argv[6] || 4339);
const outDir = resolve(
	process.argv[7] || "D:/Firefly-Desktop-Docs/desktop-v0.3.0.dev11",
);
if (!gatewayContainer || !walineContainer || !gatewayPort || !walinePort) {
	throw Error(
		"Usage: node scripts/tea-dev11-cross-origin.mjs <gatewayContainer> <walineContainer> <gatewayHostPort> <walineHostPort> <astroPort> [outDir]",
	);
}
mkdirSync(outDir, { recursive: true });

// --- Pure-Node X.509v3 Lab CA & multi-domain leaf certs ---
function derLen(len) {
	if (len < 0x80) return Buffer.from([len]);
	const bytes = [];
	let v = len;
	while (v > 0) {
		bytes.unshift(v & 0xff);
		v >>= 8;
	}
	return Buffer.from([0x80 | bytes.length, ...bytes]);
}
function derTag(tag, content) {
	const buf = Buffer.isBuffer(content) ? content : Buffer.concat(content);
	return Buffer.concat([Buffer.from([tag]), derLen(buf.length), buf]);
}
const seq = (...items) => derTag(0x30, items);
const set = (...items) => derTag(0x31, items);
const intBuf = (buf) => {
	let b = Buffer.from(buf);
	while (b.length > 1 && b[0] === 0 && (b[1] & 0x80) === 0) b = b.subarray(1);
	if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
	return derTag(0x02, b);
};
const intVal = (n) => {
	if (n === 0) return derTag(0x02, Buffer.from([0]));
	const bytes = [];
	let v = n;
	while (v > 0) {
		bytes.unshift(v & 0xff);
		v >>= 8;
	}
	return intBuf(Buffer.from(bytes));
};
const bitString = (buf) => derTag(0x03, Buffer.concat([Buffer.from([0]), buf]));
const octetString = (buf) => derTag(0x04, buf);
const derNull = () => Buffer.from([0x05, 0x00]);
const oid = (dot) => {
	const parts = dot.split(".").map(Number);
	const out = [parts[0] * 40 + parts[1]];
	for (let i = 2; i < parts.length; i++) {
		let v = parts[i];
		const enc = [v & 0x7f];
		v >>= 7;
		while (v > 0) {
			enc.unshift((v & 0x7f) | 0x80);
			v >>= 7;
		}
		out.push(...enc);
	}
	return derTag(0x06, Buffer.from(out));
};
const utf8 = (s) => derTag(0x0c, Buffer.from(s, "utf8"));
const utcTime = (d) => {
	const p = (n) => String(n).padStart(2, "0");
	const str =
		String(d.getUTCFullYear()).slice(-2) +
		p(d.getUTCMonth() + 1) +
		p(d.getUTCDate()) +
		p(d.getUTCHours()) +
		p(d.getUTCMinutes()) +
		p(d.getUTCSeconds()) +
		"Z";
	return derTag(0x17, Buffer.from(str, "ascii"));
};
const ctx = (num, content) => derTag(0xa0 | num, content);
const nameCn = (cn) => seq(set(seq(oid("2.5.4.3"), utf8(cn))));
const sha256WithRSA = () => seq(oid("1.2.840.113549.1.1.11"), derNull());
function ext(oidStr, critical, valueDer) {
	const parts = [oid(oidStr)];
	if (critical) parts.push(derTag(0x01, Buffer.from([0xff])));
	parts.push(octetString(valueDer));
	return seq(...parts);
}
function toPem(label, der) {
	const b64 = der.toString("base64").match(/.{1,64}/g).join("\n");
	return `-----BEGIN ${label}-----\n${b64}\n-----END ${label}-----\n`;
}
function makeCert({ cn, issuerCn, issuerKey, pubKeyDer, isCa, dnsNames = [] }) {
	const serial = randomBytes(12);
	serial[0] &= 0x7f;
	serial[0] |= 0x01;
	const now = new Date(Date.now() - 120000);
	const exp = new Date(Date.now() + 2 * 86400000);
	const extensions = [];
	if (isCa) {
		extensions.push(
			ext("2.5.29.19", true, seq(derTag(0x01, Buffer.from([0xff])))),
		);
		extensions.push(
			ext("2.5.29.15", true, derTag(0x03, Buffer.from([0x01, 0x06]))),
		);
	} else {
		extensions.push(ext("2.5.29.19", true, seq()));
		extensions.push(
			ext("2.5.29.15", true, derTag(0x03, Buffer.from([0x05, 0xa0]))),
		);
		extensions.push(
			ext(
				"2.5.29.37",
				false,
				seq(oid("1.3.6.1.5.5.7.3.1"), oid("1.3.6.1.5.5.7.3.2")),
			),
		);
		if (dnsNames.length) {
			extensions.push(
				ext(
					"2.5.29.17",
					false,
					seq(...dnsNames.map((d) => derTag(0x82, Buffer.from(d, "ascii")))),
				),
			);
		}
	}
	const tbs = seq(
		ctx(0, intVal(2)),
		intBuf(serial),
		sha256WithRSA(),
		nameCn(issuerCn),
		seq(utcTime(now), utcTime(exp)),
		nameCn(cn),
		pubKeyDer,
		ctx(3, seq(...extensions)),
	);
	const signer = createSign("RSA-SHA256");
	signer.update(tbs);
	const sig = signer.sign(issuerKey);
	return toPem("CERTIFICATE", seq(tbs, sha256WithRSA(), bitString(sig)));
}

const caKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const caCert = makeCert({
	cn: "Tea Cross-Origin Lab CA",
	issuerCn: "Tea Cross-Origin Lab CA",
	issuerKey: caKeys.privateKey,
	pubKeyDer: caKeys.publicKey.export({ type: "spki", format: "der" }),
	isCa: true,
});
const caSpkiPin = createHash("sha256")
	.update(
		new X509Certificate(caCert).publicKey.export({
			type: "spki",
			format: "der",
		}),
	)
	.digest("base64");

function issueHostCert(hostname) {
	const kp = generateKeyPairSync("rsa", { modulusLength: 2048 });
	const leaf = makeCert({
		cn: hostname,
		issuerCn: "Tea Cross-Origin Lab CA",
		issuerKey: caKeys.privateKey,
		pubKeyDer: kp.publicKey.export({ type: "spki", format: "der" }),
		isCa: false,
		dnsNames: [hostname],
	});
	return {
		cert: leaf + caCert,
		key: kp.privateKey.export({ type: "pkcs8", format: "pem" }),
		pin: createHash("sha256")
			.update(
				new X509Certificate(leaf).publicKey.export({
					type: "spki",
					format: "der",
				}),
			)
			.digest("base64"),
	};
}

const innCert = issueHostCert("inn.tea.test");
const chatCert = issueHostCert("chat.tea.test");
const walineCert = issueHostCert("waline.tea.test");
const evilCert = issueHostCert("evil.tea.test");
const outsiderCert = issueHostCert("outsider.test");

const innOrigin = "https://inn.tea.test:19443";
const chatOrigin = "https://chat.tea.test:19445";
const walineOrigin = "https://waline.tea.test:19446";
const evilOrigin = "https://evil.tea.test:19447";
const outsiderOrigin = "https://outsider.test:19448";

// Track CORS & preflight observations at chat.tea.test proxy (WITHOUT adding any CORS header in proxy!)
const chatObservations = {
	optionsPreflights: [],
	methodCounts: {},
	duplicateCorsDetected: false,
	rejectedOrigins: [],
	wsUpgrades: [],
};

// 1. Frontend HTTPS server (inn.tea.test:19443) -> Astro dev server (never proxies /api/v1/!)
const innServer = https.createServer(
	{ cert: innCert.cert, key: innCert.key },
	(req, res) => {
		if (req.url?.startsWith("/api/v1/")) {
			// Prove frontend NEVER accidentally falls back to relative /api/v1/ on inn!
			res.writeHead(418, { "content-type": "application/json" });
			res.end(JSON.stringify({ error: "UNEXPECTED_RELATIVE_API_ON_INN" }));
			return;
		}
		const headers = { ...req.headers, host: `127.0.0.1:${astroPort}` };
		delete headers.cookie;
		delete headers.authorization;
		const up = http.request(
			{
				host: "127.0.0.1",
				port: astroPort,
				path: req.url,
				method: req.method,
				headers,
			},
			(r) => {
				const outHeaders = { ...r.headers };
				if (
					String(outHeaders["content-type"] || "").includes("text/html")
				) {
					outHeaders["content-security-policy"] =
						`default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; ` +
						`connect-src 'self' ${chatOrigin} wss://chat.tea.test:19445 ${walineOrigin} ws://127.0.0.1:${astroPort}; ` +
						`img-src 'self' data: blob: ${chatOrigin}; ` +
						`media-src 'self' blob: ${chatOrigin}; ` +
						`form-action 'self'; frame-src 'none'`;
				}
				res.writeHead(r.statusCode || 502, outHeaders);
				r.pipe(res);
			},
		);
		up.on("error", () => res.destroy());
		req.pipe(up);
	},
);

// 2. Chat API/WSS HTTPS server (chat.tea.test:19445) -> mimics Baota Nginx snippet cleanly!
const chatServer = https.createServer(
	{ cert: chatCert.cert, key: chatCert.key },
	(req, res) => {
		chatObservations.methodCounts[req.method] =
			(chatObservations.methodCounts[req.method] || 0) + 1;
		if (!req.url?.startsWith("/api/v1/")) {
			res.writeHead(404);
			res.end();
			return;
		}
		const headers = {
			...req.headers,
			"x-real-ip": "127.0.0.1",
			"x-forwarded-proto": "https",
		};
		const up = http.request(
			{
				host: "127.0.0.1",
				port: gatewayPort,
				path: req.url,
				method: req.method,
				headers,
			},
			(r) => {
				const acaoCount = r.rawHeaders.filter(
					(h, i) => i % 2 === 0 && h.toLowerCase() === "access-control-allow-origin",
				).length;
				if (acaoCount > 1) chatObservations.duplicateCorsDetected = true;
				if (req.method === "OPTIONS") {
					chatObservations.optionsPreflights.push({
						path: req.url,
						origin: req.headers.origin || "",
						status: r.statusCode,
						acao: r.headers["access-control-allow-origin"] || null,
						acac: r.headers["access-control-allow-credentials"] || null,
						vary: r.headers.vary || null,
						acaoCount,
					});
				}
				if (
					req.headers.origin &&
					req.headers.origin !== innOrigin &&
					r.statusCode === 403
				) {
					chatObservations.rejectedOrigins.push({
						origin: req.headers.origin,
						method: req.method,
						path: req.url,
						status: r.statusCode,
						acao: r.headers["access-control-allow-origin"] || null,
					});
				}
				res.writeHead(r.statusCode || 502, r.headers);
				r.pipe(res);
			},
		);
		up.on("error", () => {
			if (!res.headersSent) {
				res.writeHead(502);
				res.end();
			} else res.destroy();
		});
		req.pipe(up);
	},
);
chatServer.on("upgrade", (req, socket, head) => {
	chatObservations.wsUpgrades.push({
		origin: req.headers.origin || "",
		url: req.url || "",
		hasCookie: Boolean(req.headers.cookie?.includes("__Host-tea=")),
	});
	if (req.url !== "/api/v1/realtime") return socket.destroy();
	const up = net.connect(gatewayPort, "127.0.0.1", () => {
		up.write(
			`GET /api/v1/realtime HTTP/1.1\r\n` +
				Object.entries(req.headers)
					.map(([k, v]) => `${k}: ${v}`)
					.join("\r\n") +
				`\r\n\r\n`,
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

// 3. Waline HTTPS server (waline.tea.test:19446) -> mimics waline.nightbugclub.cn
const walineServer = https.createServer(
	{ cert: walineCert.cert, key: walineCert.key },
	(req, res) => {
		const reqOrigin = req.headers.origin || "";
		if (req.method === "OPTIONS") {
			res.writeHead(204, {
				"Access-Control-Allow-Origin": reqOrigin === innOrigin ? innOrigin : "*",
				"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
				"Access-Control-Allow-Headers": "Content-Type, Authorization",
				Vary: "Origin",
			});
			res.end();
			return;
		}
		const headers = { ...req.headers, host: `127.0.0.1:${walinePort}` };
		delete headers.cookie;
		const up = http.request(
			{
				host: "127.0.0.1",
				port: walinePort,
				path: req.url,
				method: req.method,
				headers,
			},
			(r) => {
				const out = { ...r.headers };
				if (!out["access-control-allow-origin"]) {
					out["access-control-allow-origin"] =
						reqOrigin === innOrigin ? innOrigin : "*";
				}
				res.writeHead(r.statusCode || 502, out);
				r.pipe(res);
			},
		);
		up.on("error", () => res.destroy());
		req.pipe(up);
	},
);

// 4 & 5. Unauthorized origin test hosts (evil.tea.test & outsider.test)
const probeHtml = "<!doctype html><html><body>origin-probe</body></html>";
const evilServer = https.createServer(
	{ cert: evilCert.cert, key: evilCert.key },
	(_req, res) => {
		res.writeHead(200, { "content-type": "text/html" });
		res.end(probeHtml);
	},
);
const outsiderServer = https.createServer(
	{ cert: outsiderCert.cert, key: outsiderCert.key },
	(_req, res) => {
		res.writeHead(200, { "content-type": "text/html" });
		res.end(probeHtml);
	},
);

const servers = [
	[innServer, 19443],
	[chatServer, 19445],
	[walineServer, 19446],
	[evilServer, 19447],
	[outsiderServer, 19448],
];
for (const [srv, port] of servers) {
	await new Promise((r) => srv.listen(port, "127.0.0.1", r));
}

const docker = (...args) =>
	execFileSync("docker", args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

const spkiPins = [
	caSpkiPin,
	innCert.pin,
	chatCert.pin,
	walineCert.pin,
	evilCert.pin,
	outsiderCert.pin,
].join(",");

const browser = await chromium.launch({
	channel: "msedge",
	args: [
		"--no-proxy-server",
		"--host-resolver-rules=MAP inn.tea.test 127.0.0.1, MAP chat.tea.test 127.0.0.1, MAP waline.tea.test 127.0.0.1, MAP evil.tea.test 127.0.0.1, MAP outsider.test 127.0.0.1, MAP * ~NOTFOUND",
		`--ignore-certificate-errors-spki-list=${spkiPins}`,
		"--disable-background-networking",
	],
});

const evidence = {
	timestamp: new Date().toISOString(),
	browser: browser.version(),
	gatewayImage: docker("inspect", gatewayContainer, "--format", "{{.Config.Image}}"),
	gatewayImageId: docker("inspect", gatewayContainer, "--format", "{{.Image}}"),
	origins: { innOrigin, chatOrigin, walineOrigin, evilOrigin, outsiderOrigin },
	checks: {},
	screenshots: [],
};

const pageErrors = [];
const cspViolations = [];
const consoleLogs = [];
const badResponses = [];
const relativeApiHits = [];

try {
	const ctx = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		acceptDownloads: true,
	});
	const page = await ctx.newPage();
	page.setDefaultTimeout(25000);
	page.on("pageerror", (e) => pageErrors.push(String(e)));
	page.on("console", (msg) => {
		if (msg.type() === "error" || msg.type() === "warning")
			consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
		if (msg.text().includes("Content Security Policy"))
			cspViolations.push(msg.text());
	});
	page.on("requestfailed", (req) => {
		badResponses.push(`FAILED ${req.method()} ${req.url()} -> ${req.failure()?.errorText}`);
	});
	page.on("response", (r) => {
		if (r.status() >= 400) badResponses.push(`${r.status()} ${r.request().method()} ${r.url()}`);
		if (r.url().startsWith(`${innOrigin}/api/v1/`)) {
			relativeApiHits.push(r.url());
		}
	});

	// Seed owner account in isolated Waline via waline.tea.test
	const ownerEmail = `xorigin-owner-${Date.now()}@tea.test`;
	const ownerPass = "XOriginOwner13!";
	const regRes = await fetch(`http://127.0.0.1:${walinePort}/api/user`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			email: ownerEmail,
			password: ownerPass,
			display_name: "跨源站长",
			url: "",
		}),
	});
	assert.equal(regRes.status, 200, "Failed to seed owner in Waline");

	// Open Firefly at inn.tea.test:19443/os/chat/
	await page.goto(`${innOrigin}/os/chat/?channel=local`, {
		waitUntil: "domcontentloaded",
	});
	await page.locator("#app").waitFor();

	// 1. Login -> cross-origin Waline -> cross-origin chat.tea.test -> instant join
	await page.locator("#guestbar input[type='email']").fill(ownerEmail);
	await page.locator("#guestbar input[type='password']").fill(ownerPass);
	await page.locator("#guestbar button").click();
	await page.locator(".consent .join-now-btn").waitFor();
	await page.locator(".consent .join-now-btn").click();
	await page.locator(".consent .join-now-btn").waitFor({ state: "detached" });
	await page.locator("textarea[aria-label='消息']").waitFor();

	// Inspect cookies across inn.tea.test and chat.tea.test!
	const cookies = await ctx.cookies([innOrigin, chatOrigin]);
	const chatCookie = cookies.find(
		(c) => c.name === "__Host-tea" && c.domain === "chat.tea.test",
	);
	const innCookie = cookies.find(
		(c) => c.name === "__Host-tea" && c.domain === "inn.tea.test",
	);
	assert.ok(chatCookie, "Missing __Host-tea cookie on chat.tea.test!");
	assert.equal(innCookie, undefined, "__Host-tea leaked to inn.tea.test!");
	assert.equal(chatCookie.httpOnly, true);
	assert.equal(chatCookie.secure, true);
	assert.equal(chatCookie.sameSite, "Strict");
	assert.equal(chatCookie.path, "/");
	evidence.checks.hostCookieScopedStrictlyToChatOrigin = true;

	// Bind this user as owner via CLI so we can test owner reverify + moderation cross-origin
	const mapped = JSON.parse(
		docker(
			"exec",
			gatewayContainer,
			"node",
			"-e",
			"import('node:sqlite').then(({DatabaseSync})=>{const db=new DatabaseSync('/data/tea.sqlite');const r=db.prepare('SELECT subject,mxid FROM accounts ORDER BY id DESC LIMIT 1').get();console.log(JSON.stringify(r));db.close();})",
		),
	);
	assert.ok(mapped?.subject && mapped?.mxid);
	docker(
		"exec",
		gatewayContainer,
		"node",
		"dist/admin-cli.js",
		"owner",
		"bind",
		"--subject",
		String(mapped.subject),
		"--mxid",
		String(mapped.mxid),
		"--reason",
		"cross_origin_browser_owner",
	);

	// 2. Send a text message over cross-origin API + verify live WS echo
	const msgText = `跨源同站直连消息_${Date.now()}`;
	await page.locator("textarea[aria-label='消息']").fill(msgText);
	await page.locator("#send").click();
	await page.locator(`.msg:has-text("${msgText}")`).waitFor();
	evidence.checks.crossOriginLoginJoinAndWssSendVerified = true;

	// 3. Reload page -> verify __Host-tea cookie restores session + WSS reconnects!
	await page.reload({ waitUntil: "domcontentloaded" });
	await page.locator(`.msg:has-text("${msgText}")`).waitFor();
	await page.locator("button[aria-label='举报与应急管理']").waitFor();
	evidence.checks.pageReloadRestoredCrossOriginSession = true;

	// 4. Upload PNG image + verify cross-origin thumbnail render!
	const png24x24 = Buffer.from(
		"iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAMUlEQVRIiWNw2FLxn5aYYdQCh9EgchhNRQ6jGW3LaFGxZbQ03TJa4VSMVpkVg7tVAQDj7XEMCMGaWAAAAABJRU5ErkJggg==",
		"base64",
	);
	await page.locator("button[aria-label='发送图片']").click();
	await page.locator("input[type='file'][accept*='image']").setInputFiles({
		name: "xorigin-pic.png",
		mimeType: "image/png",
		buffer: png24x24,
	});
	await page.locator(".tray button:has-text('发送')").click();
	await page.locator(".tea-media img").first().waitFor();
	const imgNaturalW = await page
		.locator(".tea-media img")
		.first()
		.evaluate((el) => el.naturalWidth);
	assert.ok(imgNaturalW > 0, "Cross-origin media image failed to decode");
	evidence.checks.crossOriginImageUploadAndRenderVerified = true;

	// 5. Upload file attachment + download and check filename!
	const fileName = `cross-origin-note-${Date.now()}.txt`;
	await page.locator("button[aria-label='发送文件']").click();
	await page.locator("input[type='file'][accept*='.pdf']").setInputFiles({
		name: fileName,
		mimeType: "text/plain",
		buffer: Buffer.from("Tea Room cross-origin file download check\n", "utf8"),
	});
	await page.locator(".tray button:has-text('发送')").click();
	await page.locator(`.tea-file-card:has-text('${fileName}')`).waitFor();
	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page
			.locator(
				`.tea-file-card:has-text('${fileName}') button:has-text('下载')`,
			)
			.click(),
	]);
	assert.equal(download.suggestedFilename(), fileName);
	evidence.checks.crossOriginFileUploadAndDownloadFilenameVerified = true;

	// 6. Owner credential reverify + routine local hide cross-origin + high-risk switch blocked!
	await page
		.locator(`.msg:has-text("${msgText}") button[aria-label='消息操作']`)
		.first()
		.click();
	await page.locator(".msg-menu button:has-text('本站隐藏消息')").click();
	await page.locator("section.sheet[aria-label='管理确认']").waitFor();
	await page.locator("section.sheet input[type='text']").fill("跨源管理复核测试");
	await page.locator("section.sheet button[type='submit']").click();
	await page.locator("section.sheet[aria-label='站长身份复核']").waitFor();
	await page.locator("section.sheet input[type='email']").fill(ownerEmail);
	await page.locator("section.sheet input[type='password']").fill(ownerPass);
	await page.locator("section.sheet button[type='submit']").click();
	await page.locator(".sys.hidden-msg").first().waitFor();
	evidence.checks.crossOriginOwnerReverifyAndHideVerified = true;

	// Verify high-risk switch in web UI shows CLI-only warning & rejects with WEB_HIGH_RISK_DISABLED
	await page.locator("button[aria-label='举报与应急管理']").click();
	await page.locator("section.sheet[aria-label='待处理举报']").waitFor();
	await page.locator(".gov-switches summary").click();
	const switchSheetText = await page.locator("section.sheet").innerText();
	assert.ok(
		switchSheetText.includes("离线 CLI"),
		"Missing CLI-only high-risk admin notice in web UI",
	);
	await page.locator(".switch-row button").first().click();
	await page.locator("section.sheet[aria-label='管理确认']").waitFor();
	await page.locator("section.sheet input[type='text']").fill("测试高危拦截");
	await page.locator("section.sheet button[type='submit']").click();
	await page.locator("section.sheet .gov-err:has-text('离线 CLI')").waitFor();
	evidence.checks.crossOriginWebHighRiskBlockedWithNotice = true;
	await page.locator("section.sheet button[aria-label='收起']").click();

	const shotPath = join(outDir, "dev11-cross-origin-direct-1440x900.png");
	await page.screenshot({ path: shotPath });
	evidence.screenshots.push(shotPath);

	// 7. Gateway restart -> verify browser WSS reconnects cleanly!
	const wsCountBeforeRestart = chatObservations.wsUpgrades.length;
	docker("restart", gatewayContainer);
	for (let i = 0; i < 40; i++) {
		try {
			docker(
				"exec",
				gatewayContainer,
				"node",
				"-e",
				"fetch('http://127.0.0.1:9000/health/ready').then(r=>process.exit(+!r.ok)).catch(()=>process.exit(1))",
			);
			break;
		} catch {
			await wait(400);
		}
	}
	for (let i = 0; i < 30; i++) {
		if (chatObservations.wsUpgrades.length > wsCountBeforeRestart) break;
		await wait(500);
	}
	assert.ok(
		chatObservations.wsUpgrades.length > wsCountBeforeRestart,
		"Browser did not reconnect WSS to chat.tea.test after gateway restart",
	);
	await page.locator("textarea[aria-label='消息']").waitFor();
	evidence.checks.crossOriginWssReconnectVerified = true;

	// 8. Negative unauthorized-origin browser tests (WHILE logged in with valid __Host-tea cookie!)
	async function probeUnauthorized(targetOrigin) {
		const probePage = await ctx.newPage();
		await probePage.goto(targetOrigin, { waitUntil: "domcontentloaded" });
		const result = await probePage.evaluate(async (apiBase) => {
			let fetchBlocked = false;
			try {
				const r = await fetch(`${apiBase}/api/v1/auth/me`, {
					credentials: "include",
				});
				fetchBlocked = !r.ok;
			} catch {
				fetchBlocked = true;
			}
			const wsBlocked = await new Promise((resolve) => {
				const ws = new WebSocket(`wss://chat.tea.test:19445/api/v1/realtime`);
				const t = setTimeout(() => {
					try {
						ws.close();
					} catch {}
					resolve(true);
				}, 4000);
				ws.onopen = () => {
					clearTimeout(t);
					ws.close();
					resolve(false);
				};
				ws.onerror = () => {
					clearTimeout(t);
					resolve(true);
				};
				ws.onclose = () => {
					clearTimeout(t);
					resolve(true);
				};
			});
			return { fetchBlocked, wsBlocked };
		}, chatOrigin);
		await probePage.close();
		return result;
	}

	const evilProbe = await probeUnauthorized(evilOrigin);
	assert.equal(evilProbe.fetchBlocked, true, "Spoofed same-site evil.tea.test fetch was NOT blocked!");
	assert.equal(evilProbe.wsBlocked, true, "Spoofed same-site evil.tea.test WebSocket was NOT blocked!");

	const outsiderProbe = await probeUnauthorized(outsiderOrigin);
	assert.equal(outsiderProbe.fetchBlocked, true, "Cross-site outsider.test fetch was NOT blocked!");
	assert.equal(outsiderProbe.wsBlocked, true, "Cross-site outsider.test WebSocket was NOT blocked!");
	evidence.checks.unauthorizedSameSiteSubdomainAndCrossSiteBlocked = true;

	// 9. Logout clears __Host-tea on chat.tea.test!
	await page.locator("button[aria-label='更多选项']").click();
	const [logoutResp] = await Promise.all([
		page.waitForResponse(
			(r) => r.url().endsWith("/api/v1/auth/logout") && r.request().method() === "POST",
		),
		page.locator("section.sheet button:has-text('退出账号')").click(),
	]);
	assert.equal(logoutResp.status(), 204, `Expected 204 on logout, got ${logoutResp.status()}`);
	await page.locator("#guestbar").waitFor();
	const cookiesAfterLogout = await ctx.cookies([chatOrigin]);
	const remainingCookie = cookiesAfterLogout.find(
		(c) => c.name === "__Host-tea" && c.value !== "",
	);
	assert.equal(remainingCookie, undefined, "__Host-tea not cleared on logout!");
	evidence.checks.crossOriginLogoutClearedCookie = true;

	// 10. Verify CORS observations: real OPTIONS preflight occurred, ZERO duplicate ACAO, ZERO relative /api/v1/ hits, ZERO page/CSP errors
	assert.ok(
		chatObservations.optionsPreflights.some(
			(p) =>
				p.origin === innOrigin &&
				p.status === 204 &&
				p.acao === innOrigin &&
				p.acac === "true" &&
				String(p.vary || "").includes("Origin"),
		),
		`Missing valid OPTIONS preflight observation: ${JSON.stringify(chatObservations.optionsPreflights)}`,
	);
	assert.equal(
		chatObservations.duplicateCorsDetected,
		false,
		"Duplicate Access-Control-Allow-Origin headers detected!",
	);
	assert.equal(
		relativeApiHits.length,
		0,
		`Relative /api/v1/ requests accidentally hit inn origin: ${relativeApiHits}`,
	);
	assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors}`);
	assert.equal(cspViolations.length, 0, `CSP violations: ${cspViolations}`);
	assert.ok(
		chatObservations.rejectedOrigins.some(
			(r) => r.origin === evilOrigin && r.status === 403 && r.acao === null,
		),
		"Server did not record 403 without ACAO for evil.tea.test",
	);

	evidence.checks.realOptionsPreflightSingleCorsAndZeroRelativeFallback = true;
	evidence.checks.zeroPageErrorsAndZeroCspViolations = true;
	evidence.observations = {
		optionsPreflightCount: chatObservations.optionsPreflights.length,
		duplicateCorsDetected: chatObservations.duplicateCorsDetected,
		rejectedOriginCount: chatObservations.rejectedOrigins.length,
		wsUpgradeCount: chatObservations.wsUpgrades.length,
	};

	await ctx.close();
	writeFileSync(
		join(outDir, "dev11-cross-origin-evidence.json"),
		`${JSON.stringify(evidence, null, 2)}\n`,
	);
	console.log("CROSS-ORIGIN DIRECT BROWSER VERIFICATION PASSED ->", outDir);
} catch (err) {
	console.error("DIAG_PAGE_ERRORS:", pageErrors);
	console.error("DIAG_CSP:", cspViolations);
	console.error("DIAG_CONSOLE:", consoleLogs.slice(-15));
	console.error("DIAG_BAD_RESP:", badResponses.slice(-20));
	console.error("DIAG_CHAT_OBS:", JSON.stringify(chatObservations));
	throw err;
} finally {
	await browser.close();
	for (const [srv] of servers) {
		srv.close();
	}
}
