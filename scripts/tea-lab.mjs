// Only run against an explicitly selected disposable restore project.

import { execFileSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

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
	inspect.Config.Image !== "tea-dev1-gateway:0.1.0-dev.4" ||
	!inspect.NetworkSettings.Networks[`tea-restore-${lab}_default`]
)
	throw Error("Wrong laboratory");
const dir = "docs/desktop-v0.3.0.dev2/";
const log = (...args) => console.log(...args);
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
process.on("unhandledRejection", () => {
	console.error("test callback failed");
	process.exitCode = 1;
});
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
let phase = "start";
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
	const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	const s = {
		ws: 0,
		subs: 0,
		reads: 0,
		typing: 0,
		caught: 0,
		retry: 0,
		resync: 0,
		joins: 0,
	};
	stats.push(s);
	pages.push(p);
	p.setDefaultTimeout(20000);
	p.on("pageerror", (e) => log("pageerror", e.name));
	p.on("requestfailed", (r) => {
		if (r.isNavigationRequest()) log("nav fail", r.failure().errorText);
	});
	p.on("response", async (r) => {
		const path = new URL(r.url()).pathname;
		if (!path.startsWith("/api/")) {
			if (r.status() >= 400) log("resource", r.status(), path.slice(0, 65));
			return;
		}
		if (path.endsWith("/tea/join")) {
			s.joins++;
			if (r.ok()) who[i] = (await r.json()).mxid;
		}
		if (r.status() === 202 && timing) timing.pending ??= clock();
		if (r.status() === 429 && timing) timing.limited = clock();
		if (path.endsWith("/refresh") && r.ok()) s.refresh = (s.refresh || 0) + 1;
		if (r.status() >= 400)
			log(
				i,
				r.request().method(),
				path.split("/").slice(0, 6).join("/"),
				r.status(),
			);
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
		(theme) =>
			location.protocol === "https:" &&
			localStorage.setItem(
				"firefly.tea.options.v1",
				JSON.stringify({ theme, notify: "全部消息" }),
			),
		i ? "流萤" : "晨露",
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
	await p.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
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
	users[i] = await signup(i ? "云杉" : "青禾");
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
	phase = first ? "join" : "send";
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

	if (process.argv.includes("--soak")) {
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
					{ encoding: "utf8" },
				),
			);
		const sample = async () =>
			log(
				JSON.stringify({
					ms: now(),
					server: health(),
					heap: await Promise.all(
						pages.map((p) =>
							p.evaluate(() => performance.memory.usedJSHeapSize),
						),
					),
					stats,
				}),
			);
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
				log("interruption", minute, e.name);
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
					".bubble,.preview,.meta b,.roster b,.identity b,textarea,.sys span {color:transparent!important;text-shadow:none!important} .bubble{background-image:repeating-linear-gradient(130deg,#8882 0 4px,transparent 4px 8px)!important}",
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
			await a.locator(".sheet select").selectOption(value);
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
			insist(!(await b.locator(".bubble,.roster,.count,.tea-notice").count()));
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
			(r) => r.url().endsWith("/auth/me") && r.status() === 401,
		);
		admin(
			`db.prepare("UPDATE devices SET reason='SESSION_REVOKED' WHERE subject=(SELECT subject FROM accounts WHERE mxid=?)").run(${JSON.stringify(who[1])})`,
		);
		await revoked;
		await b.getByLabel("本地邮箱").waitFor();
		const before = stats[1].ws;
		await wait(2200);
		insist(
			before === stats[1].ws && !(await b.locator(".bubble,.roster").count()),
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
} catch (e) {
	log(
		"failed",
		phase,
		e.name,
		e.stack
			?.split("\n")
			.filter((x) => x.includes("at ") && x.includes("tea-"))
			.slice(-3)
			.map((x) => x.slice(-16)),
	);
	process.exitCode = 1;
} finally {
	await browser.close();
}
