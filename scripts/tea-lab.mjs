// Only run against an explicitly selected disposable restore project.

import { execFileSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";

import { join, sep } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

let phase = "setup";
const trace = randomUUID().slice(0, 8);
function diagnostic(code) {
	return JSON.stringify({
		phase,
		code: ["FAIL", "TIMEOUT", "CALLBACK", "PAGE", "OK"].includes(code)
			? code
			: "FAIL",
		trace,
	});
}
function failed(e) {
	if (e?.message?.includes("strict mode violation")) phase += "-strict";
	if (e?.name === "ReferenceError") phase += "-ref";
	if (e?.name === "TypeError") phase += "-type";
	console.error(diagnostic(e?.name === "TimeoutError" ? "TIMEOUT" : "FAIL"));
	process.exitCode = 1;
}
process.on("uncaughtException", (e) => {
	failed(e);
	process.exit(1);
});
process.on("unhandledRejection", failed);
if (process.argv.includes("--sentinel"))
	throw Error("FAKE_TEA_SECRET_TEST_305");
const baseline = process.argv.includes("--baseline");
const lab = process.argv[2];
if (!/^ff[a-z0-9]{3,12}$/.test(lab ?? ""))
	throw Error("Specify a disposable ff restore ID");
const gateway = `tea-restore-${lab}-gateway-1`;
const docker = (...args) =>
	execFileSync("docker", args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
const inspect = JSON.parse(docker("inspect", gateway))[0];
if (
	inspect.Config.Labels["com.docker.compose.project"] !==
		`tea-restore-${lab}` ||
	(inspect.Config.Image !==
		(baseline
			? "tea-dev1-gateway:0.1.0-dev.4"
			: `tea-dev1-gateway:0.1.0-dev.9`) &&
	inspect.Config.Image !== `tea-dev1-gateway:0.1.0-dev.9-${lab}`) ||
	!inspect.NetworkSettings.Networks[`tea-restore-${lab}_default`]
)
	throw Error("Wrong laboratory");

const archive =
	process.env.FIREFLY_DESKTOP_DOCS ||
	(process.platform === "win32" && existsSync("D:/Firefly-Desktop-Docs")
		? "D:/Firefly-Desktop-Docs"
		: join(homedir(), "Firefly-Desktop-Docs"));
const dir = join(archive, "desktop-v0.3.0.dev7") + sep;
mkdirSync(dir, { recursive: true });
const log = (event) => {
	if (typeof event === "string" && event.startsWith("PASS"))
		console.log(diagnostic("OK"));
};
const hash = (id) => createHash("sha256").update(id).digest("hex").slice(0, 12);
const pin = createHash("sha256")
	.update(
		new X509Certificate(readFileSync(process.argv[3])).publicKey.export({
			type: "spki",
			format: "der",
		}),
	)
	.digest("base64");
const origin = "https://tea.test:19443";

const browser = await chromium.launch({
	channel: "msedge",
	args: [
		"--no-proxy-server",
		"--host-resolver-rules=MAP tea.test 127.0.0.1",
		`--ignore-certificate-errors-spki-list=${pin}`,
		"--disable-background-networking",
	],
});
let corrupt = false;
let hold = false;
let release;
let delayEcho = false;
const delays = [];
let timing;
const who = [];
const echoes = new Map();
const reported = new Map();
const clock = () => Math.round(performance.now());
const sockets = [];
phase = "start";
const pages = [];
const events = [];
const stats = [];
const users = [];
let fault = "";
let staleRules = true;
const insist = (v) => {
	if (!v) throw Error("check");
};
async function visitor(i) {
	phase = `page${i}`;
	const ctx = await browser.newContext({
		viewport: { width: 1440, height: 900 },
	});
	const p = await ctx.newPage();
	const s = {
		ws: 0,
		subs: 0,
		reads: 0,
		typing: 0,
		caught: 0,
		retry: 0,
		resync: 0,
		joins: 0,
		pins: 0,
		reactions: 0,
	};
	stats.push(s);
	pages.push(p);
	p.setDefaultTimeout(20000);
	p.on("pageerror", () => console.error(diagnostic("PAGE")));
	p.on("response", async (r) => {
		const path = new URL(r.url()).pathname;
		if (!path.startsWith("/api/")) return;
		if (path.endsWith("/pins")) s.pins++;
		if (path.endsWith("/reactions")) s.reactions++;
		if (path.endsWith("/tea/join")) {
			s.joins++;
			if (r.ok()) who[i] = (await r.json()).mxid;
		}
		if (r.status() === 202 && timing) timing.pending ??= clock();
		if (r.status() === 429 && timing) timing.limited = clock();
		if (path.endsWith("/refresh") && r.ok()) s.refresh = (s.refresh || 0) + 1;

		if (path.includes("/messages") && r.ok()) {
			try {
				const j = await r.json();
				if (j.eventId && j.txn) {
					reported.set(j.eventId, clock());
					events.push({ id: j.eventId, txn: j.txn, ch: path.split("/")[4] });
				}
			} catch {}
		}
	});
	await p.route("**/*", async (route) => {
		const req = route.request();
		const u = new URL(req.url());
		if (u.origin !== origin) return route.abort();
		if (i === 0 && staleRules && u.pathname.endsWith("/tea/join")) {
			staleRules = false;
			return route.continue({
				postData: JSON.stringify({ rulesVersion: "obsolete" }),
			});
		}
		if (i === 1 && hold && u.pathname.endsWith("/auth/me"))
			await new Promise((resolve) => (release = resolve));
		if (timing && req.method() === "POST" && u.pathname.endsWith("/messages"))
			timing.requests.push(clock());
		if (fault && req.method() === "POST" && u.pathname.endsWith("/messages")) {
			const code = fault;
			fault = "";
			if (code === "429")
				return route.fulfill({
					status: 429,
					json: { error: "SEND_LIMIT", retryMs: 800 },
				});
			return route.continue({
				headers: { ...req.headers(), "x-tea-lab-fault": code },
			});
		}
		return route.continue();
	});
	await p.addInitScript(
		(options) =>
			location.protocol === "https:" &&
			localStorage.setItem("firefly.tea.options.v1", JSON.stringify(options)),
		{
			theme: i ? "流萤" : "晨露",
			notify: process.argv.includes("--soak") ? "全部消息" : undefined,
		},
	);
	await p.routeWebSocket(/.*/, (ws) => {
		if (!ws.url().endsWith("/api/v1/realtime")) return ws.close();
		const server = ws.connectToServer();
		s.ws++;
		sockets[i] = () => {
			server.close();
			ws.close();
		};
		ws.onMessage((d) => {
			const f = JSON.parse(d);
			if (f.type === "subscribe") {
				s.subs++;
				if (f.cursor) {
					s.retry++;
					if (corrupt && f.channel === "local") {
						corrupt = false;
						return server.send(JSON.stringify({ ...f, cursor: "invalid" }));
					}
				}
			}
			if (f.type === "read") s.reads++;
			if (f.type === "typing" && f.active) s.typing++;
			server.send(d);
		});
		server.onMessage((d) => {
			const f = JSON.parse(d);
			if (f.type === "message" && i === 0) {
				if (delayEcho) {
					delayEcho = false;
					delays.push(() => {
						echoes.set(f.item.id, clock());
						ws.send(d);
					});
					return;
				}
				echoes.set(f.item.id, clock());
			}
			if (f.type === "read" && !f.private) s.public = (s.public || 0) + 1;
			if (f.type === "caught_up") s.caught++;
			if (f.type === "resync_required") s.resync++;
			ws.send(d);
		});
	});
	phase = `navigate${i}`;
	await p.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
	phase = `form${i}`;
	await p.getByLabel("本地邮箱").waitFor();
	phase = "register";
	const signup = async (name) => {
		const auth = {
			email: `${randomUUID()}@example.org`,
			password: randomUUID(),
		};
		const ok = await p.evaluate(
			async (body) =>
				(
					await fetch("/api/user", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(body),
					})
				).ok,
			{ ...auth, display_name: name },
		);
		insist(ok);
		return auth;
	};
	if (!i) await signup("值班员");
	users[i] = await signup(
		process.argv.includes("--relations") ? "同名茶友" : i ? "云杉" : "青禾",
	);
	await login(p, users[i]);
	return p;
}
async function login(p, u) {
	phase = "login";
	await p.getByLabel("本地邮箱").fill(u.email);
	await p.getByLabel("密码", { exact: true }).fill(u.password);
	await p.getByText("本地 Waline 登录").click();
	await p.locator("textarea").waitFor();
}
const msg = (p, t) => p.locator(".bubble").filter({ hasText: t });
async function submit(p, t, first = false) {
	if (first) phase = "join";
	await p.locator("textarea").fill(t);
	if (first) {
		await p.locator("textarea").press("Enter");
		await wait(250);
		insist(!stats[pages.indexOf(p)].joins);
	}
	await p.locator("#send").click();
	await msg(p, t).last().waitFor();
}
try {
	const a = await visitor(0);
	if (baseline) {
		phase = "baseline";
		staleRules = false;
		await submit(a, randomUUID(), true);
		await wait(1300);
		const cookie = (await a.context().cookies()).some(
			(c) => c.name === "__Host-tea" && c.httpOnly && c.secure,
		);
		let logout = 0;
		let refresh = 0;
		a.on("request", (r) => {
			if (r.url().endsWith("/auth/logout")) logout++;
			if (r.url().endsWith("/auth/refresh")) refresh++;
		});
		await a.reload({ waitUntil: "domcontentloaded" });
		await a.getByLabel("本地邮箱").waitFor();
		const valid = await a.evaluate(async () => {
			const r = await fetch("/api/v1/auth/me");
			const u = await r.json();
			return (
				r.status === 200 &&
				!!u.mxid &&
				!u.refreshRequired &&
				u.verifyAt > Date.now()
			);
		});
		insist(cookie && valid && !logout && !refresh);
		console.log(diagnostic("OK"));
	} else {
		const b = await visitor(1);

		phase = "rules";
		const draft = randomUUID();
		await a.locator("textarea").fill(draft);
		await a.locator("textarea").press("Enter");
		await wait(300);
		insist(!stats[0].joins);
		await a.locator("#send").click();
		await a.getByText(/RULES_CHANGED/).waitFor();
		await wait(650);
		insist(
			(await a.locator("textarea").inputValue()) === draft &&
				stats[0].joins === 1 &&
				!(await msg(b, draft).count()),
		);
		await a.locator("#send").click();
		await msg(a, draft).waitFor();
		log("PASS rules changed");
		await submit(b, randomUUID(), true);
		await wait(1800);
		log("admitted", stats);
		insist(
			stats.every(
				(s, i) => s.joins === (i ? 1 : 2) && s.ws === 1 && s.subs === 2,
			),
		);

		if (process.argv.includes("--media")) {
			phase = "media";
			const samples = [];
			for (const page of [a, b]) {
				page.on("response", async (r) => {
					if (/\/(media\?|upload\/|publish\/)/.test(r.url())) {
						const op = r.url().includes("full=1")
							? "full"
							: r.url().split("/")[7]?.split("?")[0];
						console.log(op, r.status());
						try {
							samples.push({
								op,
								status: r.status(),
								size: (await r.body()).length,
								ms: r.request().timing().responseEnd,
							});
						} catch {}
					}
				});
			}
			const file = a.locator("input[type=file]").last();
			const n = await b.locator(".tea-media").count();
			const caption = "下午茶 " + trace.slice(0, 4);
			let uploads = 0;
			await a.route("**/upload/*", async (route) => {
				uploads++;
				await route.continue();
			});
			await a.route(
				"**/publish/*",
				async (route) => {
					await route.continue({
						headers: {
							...route.request().headers(),
							"x-tea-lab-fault": "response-lost",
						},
					});
				},
				{ times: 1 },
			);
			await file.setInputFiles("public/tea/v1/2.webp");
			await a.getByPlaceholder("附文").fill(caption);
			await a.getByText("发送图片 (1)").click();
			phase = "retry-media";
			await a.locator(".queue").getByText("重试").click();
			await a.locator(".queue img").waitFor({ state: "detached" });
			insist(uploads === 1);
			const tile = b.locator(".tea-media").filter({ hasText: caption });
			phase = "tile";
			await tile.scrollIntoViewIfNeeded();
			await tile.locator("img").waitFor();
			await tile.click();
			await b.locator(".fancybox__container").waitFor({ timeout: 5000 });
			await b.keyboard.press("Escape");
			phase = "stickers";
			for (let i = 0; i < 2; i++) {
				await a.getByTitle("表情与贴纸").click();
				await a.locator(".grid button").filter({ hasText: "好耶" }).click();
				await b
					.locator(".tea-media")
					.nth(n + 1 + i)
					.waitFor();
				await wait(800);
			}
			await a.getByTitle("表情与贴纸").click();
			await a.locator(".panel").getByText("行内").click();
			await a.locator(".grid button").filter({ hasText: "谢谢" }).click();
			await a.locator("#send").click();
			await b.locator('img[alt="[茶友_谢谢]"]').last().waitFor();
			await wait(800);
			for (const [page, name] of [
				[a, "morning"],
				[b, "night"],
				[b, "mobile"],
			]) {
				if (name === "mobile")
					await page.setViewportSize({ width: 390, height: 844 });
				await wait(500);
				await page
					.locator("#stream")
					.evaluate((el) => (el.scrollTop = el.scrollHeight));
				await wait(350);
				await page.locator("#app").screenshot({
					path: dir + name + ".png",
					mask: [page.locator(".meta b,.face,.preview,.receipt")],
				});
			}
			phase = "animations";
			await b.setViewportSize({ width: 1440, height: 900 });
			await wait(700);
			for (const page of [a, b]) await page.locator(".rooms").nth(1).click();
			await wait(1000);
			const sharp = (await import("sharp")).default;
			const frames = Buffer.alloc(80 * 80 * 3 * 2);
			for (let i = 0; i < frames.length; i += 3) {
				frames[i] = i < frames.length / 2 ? 255 : 30;
				frames[i + 1] = 150;
				frames[i + 2] = 160;
			}
			const batch = [];
			for (const fmt of ["gif", "webp"]) {
				const buffer = await sharp(frames, {
					raw: { width: 80, height: 160, channels: 3, pageHeight: 80 },
				})
					[fmt]({ delay: [250, 250], loop: 0 })
					.toBuffer();
				insist((await sharp(buffer).metadata()).pages === 2);
				batch.push({ name: "tea." + fmt, mimeType: "image/" + fmt, buffer });
			}
			await file.setInputFiles(batch);
			const tag = trace.slice(0, 6);
			for (const [i, name] of ["gif", "webp"].entries())
				await a
					.getByPlaceholder("附文")
					.nth(i)
					.fill(tag + name);
			await a.getByText("发送图片 (2)").click();
			for (const name of ["gif", "webp"]) {
				phase = "animation-" + name;
				const target = b.locator(".tea-media").filter({ hasText: tag + name });
				await target.locator("img").waitFor();
				await target.scrollIntoViewIfNeeded();
				await wait(900);
				await b.bringToFront();
				const framesSeen = new Set();
				for (let k = 0; k < 8; k++) {
					framesSeen.add(
						createHash("sha256")
							.update(await target.locator("img").screenshot())
							.digest("hex"),
					);
					await wait(100);
				}
				console.log(name, framesSeen.size);
				insist(framesSeen.size > 1);
				await target.click();
				await b.locator(".fancybox__container").waitFor();
				await b.keyboard.press("Escape");
				await wait(500);
			}
			phase = "matrix-return";
			docker("exec", gateway, "node", "tests/integration/dev7.mjs");
			for (const label of [
				"观察端 m.room.message image/gif",
				"观察端 m.room.message image/webp",
			]) {
				const t = b.locator(".tea-media").filter({ hasText: label }).last();
				await t.scrollIntoViewIfNeeded();
				await t.locator("img").waitFor();
			}
			for (const page of [a, b]) await page.locator(".rooms").nth(0).click();
			await wait(1200);
			for (const label of [
				"观察端 m.room.message image/webp",
				"观察端 m.sticker image/webp",
			]) {
				const t = label.includes("m.sticker")
					? b.locator(`.tea-media[title="${label}"]`).last()
					: b.locator(".tea-media").filter({ hasText: label }).last();
				await t.scrollIntoViewIfNeeded();
				await t.locator("img").waitFor();
			}
			phase = "withdraw-media";
			const row = a.locator("[data-event]").filter({ hasText: caption }).last();
			const eventId = await row.getAttribute("data-event");
			await row.hover();
			await row.getByTitle("撤回", { exact: true }).click();
			await tile.waitFor({ state: "detached" });
			insist(
				await b.evaluate(
					async (id) =>
						(
							await fetch(
								"/api/v1/channels/local/media?eventId=" +
									encodeURIComponent(id),
							)
						).status === 404,
					eventId,
				),
			);

			phase = "media-reload";
			await b.reload({ waitUntil: "domcontentloaded" });
			await b.locator(".rooms").nth(1).click();
			for (const name of ["gif", "webp"]) {
				const t = b.locator(".tea-media").filter({ hasText: tag + name });
				await t.scrollIntoViewIfNeeded();
				await t.locator("img").waitFor();
			}
			writeFileSync(dir + "media.json", JSON.stringify(samples, null, 2));
			log("PASS media");
		} else if (process.argv.includes("--soak")) {
			const clock = performance.now();
			const now = () => Math.round(performance.now() - clock);
			const say = async (p, q) => {
				const t = randomUUID();
				await submit(p, t);
				await msg(q, t).waitFor();
				insist((await msg(q, t).count()) === 1);
				log("delivery", now());
			};
			const health = () =>
				JSON.parse(
					execFileSync(
						"docker",
						[
							"exec",
							gateway,
							"node",
							"-e",
							"fetch('http://127.0.0.1:9000/health/realtime').then(r=>r.text()).then(console.log)",
						],
						{ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
					),
				);
			const readings = [];
			const sample = async () => {
				readings.push({
					ms: now(),
					server: health(),
					heap: await Promise.all(
						pages.map((p) =>
							p.evaluate(() => performance.memory.usedJSHeapSize),
						),
					),
					stats,
				});
				writeFileSync(`${dir}soak.json`, JSON.stringify(readings, null, 2));
			};
			for (let minute = 0; minute <= 30; minute++) {
				await wait(Math.max(0, 60000 * minute - now()));
				await sample();
				try {
					if (minute === 2 || minute === 16) {
						await b.getByLabel("关闭", { exact: true }).click();
						const n = stats[1].reads;
						await submit(a, randomUUID());
						await b.locator(".tea-notice").waitFor();
						log("background", now(), stats[1].reads - n);
					}
					if (minute === 3 || minute === 17) {
						await b.locator(".tea-notice").click();
						log("restore", now());
					}
					if (minute === 6 || minute === 23) {
						sockets[0]();
						log("disconnect", now());
					}
					if (minute === 9 || minute === 21)
						for (const p of pages)
							await p
								.locator(".rooms")
								.nth(minute === 9 ? 1 : 0)
								.click();
					if ([0, 4, 7, 10, 12, 15, 18, 20, 24, 27, 30].includes(minute))
						await say(...(minute % 2 ? [b, a] : [a, b]));
				} catch (e) {
					failed(e);
				}
			}
			for (const p of pages) {
				await p.getByTitle("更多选项").click();
				await p.getByText("退出应用", { exact: true }).click();
			}
			await wait(3000);
			await sample();
		} else {
			const admin = (code) =>
				docker(
					"exec",
					gateway,
					"node",
					"--input-type=module",
					"-e",
					`import {api,login,observer,db,store} from './tests/integration/common.mjs';const room=id=>'rooms/'+db.prepare('SELECT room FROM channel_rooms WHERE id=?').get(id).room+'/';` +
						code,
				);
			const menu = async (p, name) => {
				await p.getByTitle("更多选项").click();
				await p.getByText(name, { exact: true }).click();
			};
			const choose = async (n) => {
				for (const p of pages) await p.locator(".rooms").nth(n).click();
			};
			async function until(check, ms = 16000) {
				const end = clock() + ms;
				while (clock() < end) {
					if (await check()) return;
					await wait(100);
				}
				throw Error("timeout");
			}
			const snap = async (p, name) => {
				await p.mouse.move(1, 1);
				await wait(250);
				await p.screenshot({
					path: `${dir + name}.png`,
					animations: "disabled",
					style:
						".bubble,.bubble *,.preview,.meta b,.roster b,.identity b,textarea,.sys span,.roster small,footer .mention {color:transparent!important;text-shadow:none!important} .bubble{background-image:repeating-linear-gradient(130deg,#8882 0 4px,transparent 4px 8px)!important}",
				});
			};
			const measured = [];
			async function send(i = 0, kind = "normal", text = randomUUID()) {
				phase = kind;
				const p = pages[i];
				const q = pages[1 - i];
				const n = await msg(q, text).count();
				await p.locator("textarea").fill(text);
				if (kind === "http-first") delayEcho = true;
				else if (kind !== "normal") fault = kind;
				timing = { requests: [], submit: clock() };
				await p.locator("#send").click();
				await msg(q, text).nth(n).waitFor();
				await msg(q, text)
					.nth(n)
					.evaluate(
						(el) =>
							new Promise((resolve) =>
								requestAnimationFrame(() => {
									const b = el.getBoundingClientRect();
									const s = el.closest("#stream").getBoundingClientRect();
									if (b.bottom <= s.bottom + 1 && b.top >= s.top) resolve();
									else {
										el.scrollIntoView();
										requestAnimationFrame(() => resolve());
									}
								}),
							),
					);
				const dom = clock();
				const id = await msg(q, text)
					.nth(n)
					.evaluate((el) => el.closest("[data-event]").dataset.event);
				await until(() => reported.has(id));
				if (kind === "http-first") {
					insist(delays.length === 1);
					await wait(100);
					delays.shift()();
					insist(echoes.get(id) > reported.get(id));
				}
				if (kind === "echo-first") insist(echoes.get(id) < reported.get(id));
				await wait(220);
				insist(
					(await msg(p, text).count()) === n + 1 &&
						(await msg(q, text).count()) === n + 1,
				);
				const { requests, submit, pending, limited } = timing;
				timing = null;
				const row = {
					kind,
					from: i,
					submit: dom - submit,
					request: dom - requests.at(-1),
					queue: pending ? reported.get(id) - pending : null,
					limit: limited ? requests.at(-1) - limited : null,
				};
				if (kind === "429") insist(row.limit >= 800);
				measured.push(row);
				log(row);
				return text;
			}
			const retract = async (p, t) => {
				await msg(p, t).hover();
				await msg(p, t).locator("..").getByTitle("撤回").click();
				await msg(p, t).waitFor({ state: "detached" });
			};
			if (process.argv.includes("--extras")) {
				await (await import("./tea-extras.mjs")).exercise({
					a,
					b,
					admin,
					who,
					stats,
					until,
					choose,
					submit,
					menu,
					sockets,
					dir,
					msg,
					mark: (v) => {
						phase = v;
						log("PASS");
					},
				});
			} else if (process.argv.includes("--p0")) {
				phase = "reload";
				const initial = { ...stats[0] };
				const reload = async () => {
					const me = a.waitForResponse(
						(r) => r.url().endsWith("/auth/me") && r.ok(),
					);
					await a.reload({ waitUntil: "domcontentloaded" });
					insist((await (await me).json()).mxid === who[0]);
					await a.locator("textarea").waitFor();
					await a.locator("#stream").waitFor();
				};
				for (let n = 0; n < 10; n++) await reload();
				insist(
					stats[0].joins === initial.joins &&
						stats[0].ws === initial.ws + 10 &&
						stats[0].subs === initial.subs + 20 &&
						!stats[0].refresh,
				);
				log("PASS");
				phase = "no-credential";
				const expire = () =>
					admin(
						`db.prepare('UPDATE devices SET verified=0 WHERE subject=(SELECT subject FROM accounts WHERE mxid=?)').run(${JSON.stringify(who[0])})`,
					);
				const kept = randomUUID();
				await a.locator("textarea").fill(kept);
				await wait(200);
				expire();
				await a.reload({ waitUntil: "domcontentloaded" });
				await a.getByText(/请使用原账号/).waitFor();
				insist(!(await a.locator("textarea").count()));
				await login(a, users[0]);
				await until(
					async () => (await a.locator("textarea").inputValue()) === kept,
				);
				phase = "tabs";
				const tab = await a.context().newPage();
				await tab.route("**/*", (r) =>
					new URL(r.request().url()).origin === origin
						? r.continue()
						: r.abort(),
				);
				await tab.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
				await tab.locator("textarea").waitFor();
				phase = "concurrent";
				const prev = stats[0].refresh;
				expire();
				await until(() => stats[0].refresh === prev + 1);
				await tab.locator("textarea").waitFor();
				await wait(1000);
				phase = "concurrent-result";
				insist(
					stats[0].refresh === prev + 1 &&
						(await tab.locator("textarea").isVisible()),
				);
				await tab.close();
				log("PASS");
				phase = "history";
				const first = await send(0);
				const target = await msg(a, first).evaluate(
					(el) => el.closest("[data-event]").dataset.event,
				);
				const another = await send(0);
				for (let n = 0; n < 32; n++) {
					await b.locator("textarea").fill(randomUUID());
					await b.locator("#send").click();
					await wait(300);
				}
				await until(
					() =>
						b
							.locator(".delivery")
							.count()
							.then((n) => !n),
					35000,
				);
				await reload();
				insist(!(await msg(a, first).count()));
				await a.getByText("加载更早消息").click();
				await msg(a, another).waitFor();
				await retract(a, another);
				await a.goto(
					`${origin}/os/chat/?channel=local&message=${encodeURIComponent(target)}`,
					{ waitUntil: "domcontentloaded" },
				);
				await a.locator(".msg.hit").waitFor();
				await a.getByText("返回原位置").click();
				log("PASS");
				phase = "second-device";
				await menu(b, "退出账号");
				await b.getByLabel("本地邮箱").waitFor();
				await b.getByTitle("更多选项").isEnabled();
				await wait(550);
				await login(b, users[0]);
				await b.getByText("加载更早消息").click();
				await msg(b, first).waitFor();
				sockets[1]();
				await until(() => stats[1].caught >= 2);
				await retract(b, first);
				await msg(a, first).waitFor({ state: "detached" });
				await menu(b, "退出账号");
				await wait(600);
				await b.reload({ waitUntil: "domcontentloaded" });
				await b.getByLabel("本地邮箱").waitFor();
				await wait(700);
				insist(!(await b.locator("textarea").count()));
				await login(b, users[1]);
				await menu(a, "退出账号");
				await wait(650);
				await login(a, users[1]);
				insist(!(await a.locator("textarea").inputValue()));
				writeFileSync(
					`${dir}p0.json`,
					JSON.stringify(
						{
							browser: browser.version(),
							reloads: 10,
							additionalSockets: 10,
							additionalSubscriptions: 20,
							stableIdentity: true,
							realHistory: true,
							pages: 2,
							stats,
						},
						null,
						2,
					),
				);
				log("PASS");
			} else if (process.argv.includes("--relations")) {
				const report = [];
				const mark = () => {
					log("PASS");
					report.push(phase);
				};
				const channelNotify = async (p, v) => {
					phase = v === "关闭" ? "channel-menu" : "channel-reset";
					insist((await p.locator("#app").count()) === 1);
					phase += "click";
					await p.locator("#app .room-head [title=更多选项]").click();
					phase = "channel-change";
					await p.getByLabel("本频道通知").selectOption(v);
					await p.locator(".sheet").getByTitle("收起").click();
				};
				const minimize = (p) => p.getByLabel("关闭", { exact: true }).click();
				const alert = b.locator(".tea-notice");
				const idFor = (p, t) =>
					msg(p, t)
						.last()
						.evaluate((el) => el.closest("[data-event]").dataset.event);
				const click = async (p, id, title) => {
					const row = p.locator(`[data-event="${id}"]`);
					await row.hover();
					await row.getByTitle(title, { exact: true }).click();
				};
				const sendDirect = async (p, q) => {
					const text = randomUUID();
					await submit(p, text);
					phase = "receiver";
					await msg(q, text).last().waitFor({ state: "attached" });
					await wait(320);
					return idFor(q, text);
				};
				for (const [index, ch] of ["local", "lobby"].entries()) {
					phase = `observer-join-${ch}`;
					await choose(index);
					admin(
						`const ext=await login();const r=room('${ch}');if(!(await ext('joined_rooms')).joined_rooms.includes(r.split('/')[1])){await api('',r+'invite','POST',{user_id:observer});await ext(r+'join','POST',{})}`,
					);
					const root = await sendDirect(b, a);
					phase = `plain-${ch}`;
					await minimize(b);
					await submit(a, `@同名茶友 ${randomUUID()}`);
					await wait(800);
					insist(!(await alert.count()));
					mark();
					phase = `reply-${ch}`;
					await click(a, root, "回复");
					const reply = await sendDirect(a, b);
					phase = `reply-alert-${ch}`;
					await alert.filter({ hasText: "回复你" }).waitFor();
					phase = `reply-click-${ch}`;
					await alert.click();
					await b.locator(".msg.hit").waitFor();
					phase = `quote-${ch}`;
					await b.locator(".msg.hit .quote").click();
					await b.locator(`[data-event="${root}"].hit`).waitFor();
					phase = `back-${ch}`;
					await b.getByText("返回原位置").click();
					mark();
					phase = `mention-${ch}`;
					await b
						.locator(".rooms")
						.nth(1 - index)
						.click();
					await minimize(b);
					await click(a, root, "回复");
					if (index === 0) {
						await a.locator("textarea").fill(who[1]);
						await a.locator(".choices .chosen").waitFor();
						await a.locator("textarea").press("Enter");
					} else {
						await a.setViewportSize({ width: 390, height: 844 });
						await wait(500);
						phase = "mobile-pick";
						await a.getByTitle("提及成员").click({ timeout: 3000 });
						phase = "mobile-choices";
						await a.locator(".choices").waitFor({ timeout: 3000 });
						phase = "mobile-member";
						const candidate = a
							.locator(".choices button")
							.filter({ hasText: who[1] });
						insist((await candidate.count()) === 1);
						phase = "mobile-select";
						await candidate.click({ timeout: 4000 });
					}
					insist((await a.locator("footer .mention").count()) === 1);
					if (index === 0) fault = "response-lost";
					phase = `submit-${ch}`;
					const text = randomUUID();
					await submit(a, text);
					phase = `mention-alert-${ch}`;
					await alert.filter({ hasText: "提及你" }).waitFor();
					await snap(b, `notice-${ch}`);
					await alert.click();
					phase = `mention-jump-${ch}`;
					await b.locator(".msg.hit").filter({ hasText: text }).waitFor();
					const sent = await idFor(b, text);
					await until(() => reported.has(sent));
					await snap(a, `reply-${ch}`);
					if (index === 1) {
						await a.setViewportSize({ width: 1440, height: 900 });
						await wait(400);
					}
					mark();
					phase = `matrix-${ch}`;
					const fallback = randomUUID();
					const observed =
						admin(`const ext=await login(),r=room('${ch}');const read=async id=>(await ext(r+'event/'+encodeURIComponent(id))).content;
 const x=await read(${JSON.stringify(sent)}), y=await read(${JSON.stringify(reply)});
 for(const e of [x,y])if(e["m.relates_to"]?.["m.in_reply_to"]?.event_id!==${JSON.stringify(root)}||e.formatted_body)throw Error();
 if(x["m.mentions"]?.user_ids?.length!==1||x["m.mentions"].user_ids[0]!==${JSON.stringify(who[1])}||x["m.mentions"].room)throw Error();
 const result=await ext(r+"send/m.room.message/"+crypto.randomUUID(),"PUT",{msgtype:"m.text",body:"> legacy\\n\\n"+${JSON.stringify(fallback)},format:"org.matrix.custom.html",formatted_body:"<mx-reply>old</mx-reply><b>hidden</b>","m.relates_to":{"m.in_reply_to":{event_id:${JSON.stringify(root)}}},"m.mentions":{user_ids:[${JSON.stringify(who[0])}]}});console.log(result.event_id)`);
					const inbound = a.locator(`[data-event="${observed}"]`);
					await inbound.waitFor();
					insist(
						(await inbound.locator(".bubble").textContent()).includes(
							"hidden",
						) &&
							!(await inbound.locator(".bubble").textContent()).includes(
								"old",
							) &&
							!(await inbound.locator(".bubble").textContent()).includes(
								"legacy",
							) &&
							(await inbound.locator(".mention").count()) === 1 &&
							(await inbound.locator(".quote").count()) === 1 &&
							(await inbound.locator(".bubble strong").count()) === 1 &&
							!(await inbound.locator(".bubble b").count()),
					);
					mark();
					phase = `mute-${ch}`;
					await channelNotify(b, "关闭");
					phase = "muted-before";
					insist(!(await alert.count()));
					await minimize(b);
					phase = "muted-reply";
					await click(a, root, "回复");
					await submit(a, randomUUID());
					await wait(1500);
					phase = "muted-after";
					insist(!(await alert.count()));
					phase = "restore-window";
					await b.locator(".shortcuts").getByText("茶室").dblclick();
					phase = "restored";
					await b.locator("#app").waitFor();
					await channelNotify(b, "与我相关");
					phase = `mute-${ch}`;
					mark();
					if (index === 0) {
						const presence = async (value) => {
							await b.locator("#app .room-head [title=更多选项]").click();
							await b.locator(".sheet select").last().selectOption(value);
							await b.locator(".sheet").getByTitle("收起").click();
							await wait(600);
						};
						phase = "dnd";
						await presence("dnd");
						await minimize(b);
						await click(a, root, "回复");
						const silent = randomUUID();
						await submit(a, silent);
						await msg(b, silent).waitFor({ state: "attached" });
						await wait(800);
						insist(!(await alert.count()));
						mark();
						await b.locator(".shortcuts").getByText("茶室").dblclick();
						await presence("online");
						phase = "replay";
						await minimize(b);
						const caught = stats[1].caught;
						hold = true;
						sockets[1]();
						await until(() => release);
						await click(a, root, "回复");
						const replay = randomUUID();
						await submit(a, replay);
						await wait(900);
						hold = false;
						release();
						await until(() => stats[1].caught >= caught + 2);
						await msg(b, replay).waitFor({ state: "attached" });
						await wait(600);
						insist(!(await alert.count()));
						mark();
						await b.locator(".shortcuts").getByText("茶室").dblclick();
						await b.locator("#app").waitFor();
						await wait(600);
					}
					phase = `tombstone-${ch}`;
					await click(b, root, "撤回");
					phase = "quote-cleared";
					await inbound
						.locator(".quote")
						.filter({ hasText: "原消息已撤回" })
						.waitFor();
					insist(!(await a.locator(`[data-event="${root}"]`).count()));
					phase = `tombstone-${ch}`;
					mark();
				}
				writeFileSync(
					`${dir}relations.json`,
					JSON.stringify(
						{ browser: browser.version(), report, stats },
						null,
						2,
					),
				);
			} else {
				phase = "single instance";
				await a.locator(".shortcuts").getByText("茶室").dblclick();
				await wait(600);
				insist(
					(await a.locator("#app").count()) === 1 &&
						stats[0].ws === 1 &&
						stats[0].subs === 2,
				);
				phase = "invisible";
				async function mode(value) {
					await a.getByTitle("更多选项").click();
					await a.locator(".sheet select").last().selectOption(value);
					await a.locator(".sheet").getByTitle("收起").click();
					await wait(800);
				}
				await mode("invisible");
				const typed = stats[0].typing;
				const published = stats[1].public ?? 0;
				const privateReads = stats[0].reads;
				await a.locator("textarea").fill(randomUUID());
				await wait(1100);
				insist(stats[0].typing === typed && stats[0].ws === 1);
				await submit(b, randomUUID());
				await until(() => stats[0].reads > privateReads);
				insist((stats[1].public ?? 0) === published);
				await a.locator("textarea").fill("");
				await mode("online");
				log("PASS invisible and single instance");
				phase = "typing";
				await a.locator("textarea").fill(randomUUID());
				await b.getByText(/正在输入/).waitFor();
				const shared = randomUUID();
				await send(0, "normal", shared);
				await send(1, "normal", shared);
				await send(0, "http-first");
				await send(0, "echo-first");
				await send(0, "response-lost");
				await send(0, "429");
				await snap(a, "morning");
				await snap(b, "night");
				phase = "redact";
				const gone = await send();
				await retract(a, gone);
				await msg(b, gone).waitFor({ state: "detached" });
				phase = "offline";
				const old = await send();
				hold = true;
				sockets[1]();
				await until(() => release);
				await retract(a, old);
				const duringOutage = randomUUID();
				await submit(a, duringOutage);
				hold = false;
				release();
				await until(() => stats[1].caught >= 2);
				await msg(b, duringOutage).waitFor();
				insist(!(await msg(b, old).count()));
				await snap(b, "recovered");
				phase = "late";
				const stale = await send();
				await b.evaluate(() => {
					const original = window.fetch;
					window.fetch = async (...args) => {
						const res = await original(...args);
						if (String(args[0]).endsWith("local/messages")) {
							window.fetch = original;
							await res.clone().arrayBuffer();
							await new Promise((resolve) => (window.acceptHistory = resolve));
						}
						return res;
					};
				});
				corrupt = true;
				sockets[1]();
				await until(() => b.evaluate(() => !!window.acceptHistory));
				await retract(a, stale);
				await wait(900);
				await b.evaluate(() => window.acceptHistory());
				await b.locator("#stream").waitFor();
				insist(!(await msg(b, stale).count()) && stats[1].resync > 0);
				log("PASS offline and late history", stats);
				phase = "mobile";
				await b.setViewportSize({ width: 390, height: 844 });
				await wait(500);
				await snap(b, "mobile");
				await b.setViewportSize({ width: 1440, height: 900 });
				await wait(500);
				phase = "switch";
				await choose(1);
				insist(!(await msg(b, shared).count()));
				await send(1, "normal", shared);
				await send(0, "normal", shared);
				await send(1);
				await send(0);
				phase = "observer";
				const mapped = events.map((e) => ({
					channel: e.ch,
					txn: hash(e.txn),
					event: hash(e.id),
				}));
				const count =
					admin(`const external=await login();for(const id of ['local','lobby']){const r=room(id);if(!(await external('joined_rooms')).joined_rooms.includes(r.split('/')[1])){await api('',r+'invite','POST',{user_id:observer});await external(r+'join','POST',{})}}
 let count=0;for(const [ch,id] of ${JSON.stringify(events.map((e) => [e.ch, e.id]))}){if((await external(room(ch)+'event/'+encodeURIComponent(id))).event_id===id)count++}console.log(count)`);
				log("Matrix", count, events.length);
				insist(Number(count.split("\n").at(-1)) === events.length);
				const samples = measured.slice();
				phase = "pause";
				admin("store.pause(true)");
				try {
					await until(
						async () =>
							(await b.getByText("频道暂停", { exact: true }).count()) > 0,
					);
					insist(!(await b.locator(".bubble,.roster").count()));
					await snap(b, "paused");
				} finally {
					admin("store.pause(false)");
				}
				for (const p of pages) {
					await menu(p, "重新连接");
					await p.locator("#stream").waitFor();
				}
				phase = "ban";
				const changeMember = (action) =>
					admin(
						"await api('',room('lobby')+'" +
							action +
							"','POST',{user_id:" +
							JSON.stringify(who[1]) +
							"})",
					);
				changeMember("ban");
				try {
					await b.getByText("当前无访问权限", { exact: true }).waitFor();
					insist(
						!(await b.locator(".bubble,.roster,.count,.tea-notice").count()),
					);
				} finally {
					changeMember("unban");
				}
				await menu(b, "加入频道");
				await b.locator("#stream").waitFor();
				log("PASS pause, ban and manual join");
				phase = "leave";
				await menu(b, "退出频道");
				await b.getByText("已退出频道", { exact: true }).waitFor();
				await menu(b, "加入频道");
				await b.locator("#stream").waitFor();
				await choose(0);
				phase = "mute";
				const power = "room('local')+'state/m.room.power_levels'";
				const original = admin(
					`console.log(JSON.stringify(await api('',${power})))`,
				);
				const changePower = (v) =>
					admin(`await api('',${power},'PUT',${JSON.stringify(v)})`);
				const state = JSON.parse(original);
				changePower({
					...state,
					events: { ...state.events, "m.room.message": 50 },
				});
				try {
					await b.getByText("当前只读，草稿已保留").waitFor();
					insist((await b.locator(".bubble").count()) > 0);
				} finally {
					changePower(state);
				}
				await b.getByText("当前只读，草稿已保留").waitFor({ state: "hidden" });
				phase = "restart";
				const prev = stats[0].caught;
				docker("restart", "-t", "2", gateway);
				await until(() => stats[0].caught >= prev + 2, 50000);
				await send(1);
				log("PASS restart, read-only", stats);
				phase = "refresh";
				const waline = `tea-restore-${lab}-waline-1`;
				const unavailable = a.waitForResponse(
					(r) => r.url().endsWith("/auth/refresh") && r.status() === 503,
				);
				docker("stop", "-t", "2", waline);
				try {
					admin(
						"db.prepare('UPDATE devices SET verified=0 WHERE subject=(SELECT subject FROM accounts WHERE mxid=?)').run(" +
							JSON.stringify(who[0]) +
							")",
					);
					await unavailable;
					insist(!(await a.locator(".bubble,.roster").count()));
				} finally {
					docker("start", waline);
				}
				await until(() => stats[0].refresh, 60000);
				await a.locator("#stream").waitFor();
				phase = "switch account";
				await a.locator("textarea").fill(randomUUID());
				await menu(a, "退出账号");
				await a.getByLabel("本地邮箱").waitFor();
				await wait(1200);
				insist(!(await a.locator("textarea").count()));
				await login(a, users[1]);
				insist(!(await a.locator("textarea").inputValue()));
				await menu(a, "退出应用");
				await a.locator("#app").waitFor({ state: "detached" });
				await a.locator(".shortcuts").getByText("茶室").dblclick();
				await a.locator("#stream").waitFor();
				insist((await a.locator("#app").count()) === 1);
				log("PASS switch", stats);
				phase = "revoked";
				const revoked = b.waitForResponse(
					(r) =>
						new URL(r.url()).pathname.startsWith("/api/v1/") &&
						r.status() === 401,
				);
				admin(
					`db.prepare("UPDATE devices SET reason='SESSION_REVOKED' WHERE subject=(SELECT subject FROM accounts WHERE mxid=?)").run(${JSON.stringify(who[1])})`,
				);
				await revoked;
				phase = "revoked-ui";
				await b.getByLabel("本地邮箱").waitFor();
				const before = stats[1].ws;
				await wait(2200);
				insist(
					before === stats[1].ws &&
						!(await b.locator(".bubble,.roster").count()),
				);
				log("PASS Waline outage, refresh and revoked session");
				for (const p of pages) await menu(p, "退出应用");
				await wait(1200);
				const health = JSON.parse(
					admin(
						"console.log(await (await fetch('http://127.0.0.1:9000/health/realtime')).text())",
					),
				);
				insist(!health.connections && !health.subscriptions);
				log("PASS cleanup", health);
				writeFileSync(
					`${dir}measurements.json`,
					JSON.stringify({ measured: samples, mapped, stats, health }, null, 2),
				);
			}
		}
	}
} catch (e) {
	failed(e);
} finally {
	await browser.close();
}
