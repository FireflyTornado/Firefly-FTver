// Real Edge E2E verification & screenshots for Firefly v0.3.0.dev8 x tea-room-server v0.1.0-dev.10
// against the isolated dual-homeserver A/B Matrix federation lab (tea-fed-<labId>).
//
// Usage: node scripts/tea-dev8.mjs <labId> <cert.pem>

import { execFileSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const labId = process.argv[2] || "ff810";
const certPath = process.argv[3];
if (!certPath) throw Error("Usage: node scripts/tea-dev8.mjs <labId> <cert.pem>");

const gateway = `tea-fed-${labId}-gateway-1`;
const docker = (...args) =>
	execFileSync("docker", args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
const inspect = JSON.parse(docker("inspect", gateway))[0];
if (
	inspect.Config.Labels["com.docker.compose.project"] !== `tea-fed-${labId}` ||
	!inspect.Config.Image.startsWith("tea-dev1-gateway:0.1.0-dev.10")
)
	throw Error(`Wrong federation lab image/project: ${inspect.Config.Image}`);

const outDir = resolve("docs/desktop-v0.3.0.dev8");
mkdirSync(outDir, { recursive: true });

const pin = createHash("sha256")
	.update(
		new X509Certificate(readFileSync(certPath)).publicKey.export({
			type: "spki",
			format: "der",
		}),
	)
	.digest("base64");
const origin = "https://tea.test:19443";
const insist = (cond, msg) => {
	if (!cond) throw Error(msg || "assertion failed");
};
const realtimeHealth = () =>
	JSON.parse(
		docker(
			"exec",
			gateway,
			"node",
			"-e",
			"fetch('http://127.0.0.1:9000/health/realtime').then(r=>r.text()).then(console.log)",
		),
	);

const browser = await chromium.launch({
	channel: "msedge",
	args: [
		"--no-proxy-server",
		"--host-resolver-rules=MAP tea.test 127.0.0.1",
		`--ignore-certificate-errors-spki-list=${pin}`,
		"--disable-background-networking",
	],
});

const evidence = {
	labId,
	browser: browser.version(),
	image: inspect.Config.Image,
	imageId: inspect.Image,
	checks: {},
	health: {},
	screenshots: [],
};

async function openVisitor(theme, viewport = { width: 1440, height: 900 }) {
	const ctx = await browser.newContext({ viewport });
	const page = await ctx.newPage();
	page.setDefaultTimeout(25000);
	const errors = [];
	const blockedExternal = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	await page.route("**/*", (route) => {
		const u = new URL(route.request().url());
		if (u.origin === origin || u.protocol === "blob:" || u.protocol === "data:")
			return route.continue();
		blockedExternal.push(u.href);
		return route.abort();
	});
	await page.addInitScript(
		(opts) => {
			if (location.protocol === "https:")
				localStorage.setItem("firefly.tea.options.v1", JSON.stringify(opts));
		},
		{ theme },
	);
	await page.goto(`${origin}/os/chat/?channel=lobby`, {
		waitUntil: "domcontentloaded",
	});
	await page.locator("#app").waitFor();
	return { ctx, page, errors, blockedExternal };
}

async function snap(page, filename) {
	await page.mouse.move(2, 2);
	await wait(300);
	const full = join(outDir, filename);
	await page.screenshot({ path: full, animations: "disabled" });
	evidence.screenshots.push(filename);
	console.log("CAPTURED", filename);
}

try {
	// Ensure @xiaoman:bell.test has real "online" presence and @xiaoman2:bell.test has "unavailable" (away)
	let bToken = "";
	for (const [user, pres, msg] of [
		["xiaoman", "online", "泡茶中"],
		["xiaoman2", "unavailable", "暂离"],
	]) {
		const login = await fetch("http://127.0.0.1:18008/_matrix/client/v3/login", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				type: "m.login.password",
				identifier: { type: "m.id.user", user },
				password: "TestPassB!123456",
			}),
		}).then((r) => r.json());
		if (login.access_token) {
			if (user === "xiaoman") bToken = login.access_token;
			await fetch(
				`http://127.0.0.1:18008/_matrix/client/v3/presence/${encodeURIComponent(login.user_id)}/status`,
				{
					method: "PUT",
					headers: {
						Authorization: `Bearer ${login.access_token}`,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ presence: pres, status_msg: msg }),
				},
			);
		}
	}

	// 1. Guest check on lobby: interconnectNotice must be visible to guest & dismissible without repeat!
	const guest = await openVisitor("晨露");
	await guest.page.locator(".interconnect-banner").waitFor();
	const noticeText = await guest.page.locator(".interconnect-banner").innerText();
	insist(noticeText.includes("风铃小筑"), "Guest lobby banner must show site notice");
	await guest.page.getByRole("button", { name: "收起互联提示" }).click();
	await guest.page.locator(".interconnect-banner").waitFor({ state: "detached" });
	await guest.page.reload({ waitUntil: "domcontentloaded" });
	await guest.page.locator("#app").waitFor();
	await wait(600);
	insist(
		(await guest.page.locator(".interconnect-banner").count()) === 0,
		"Dismissed notice must not re-pop for same version",
	);
	evidence.checks.guestBannerDismissNoRepeat = true;
	await guest.ctx.close();

	// 2. Logged-in user in Morning theme (1440x900) viewing federated lobby!
	const vMorning = await openVisitor("晨露", { width: 1440, height: 900 });
	const email = `dev8-ui-${randomUUID().slice(0, 8)}@example.org`;
	const password = randomUUID();
	const reg = await vMorning.page.evaluate(
		async (u) => {
			const r = await fetch("/api/user", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(u),
			});
			return r.json();
		},
		{ email, password, display_name: "白露" },
	);
	insist(reg.errno === 0, "Waline register failed");
	await vMorning.page.getByLabel("本地邮箱").fill(email);
	await vMorning.page.getByLabel("密码", { exact: true }).fill(password);
	await vMorning.page.getByRole("button", { name: "本地 Waline 登录" }).click();
	await vMorning.page.locator("footer textarea").waitFor();
	// First join confirmation on local, then switch to federated lobby
	await vMorning.page.locator("nav .rooms", { hasText: "站内交流" }).click();
	await vMorning.page.locator("footer textarea").fill("夜萤客栈本站消息");
	await vMorning.page.locator("#send").click();
	await wait(1400);
	await vMorning.page.locator("nav .rooms", { hasText: "互联大厅" }).click();
	await vMorning.page.locator("#stream [data-event]").first().waitFor();
	await wait(800);

	// Now that vMorning is joined to the invite-only lobby, Site B posts a live federated
	// remote image, inline emoticon, and reaction so they stream live into the visible viewport!
	if (bToken) {
		const lobbyRow = JSON.parse(
			docker(
				"exec",
				gateway,
				"node",
				"--input-type=module",
				"-e",
				'import {DatabaseSync} from "node:sqlite";const db=new DatabaseSync("/data/tea.sqlite",{readOnly:true});console.log(JSON.stringify(db.prepare("SELECT room FROM channel_rooms WHERE id=?").get("lobby")));db.close();',
			),
		);
		if (lobbyRow?.room) {
			const art0 = readFileSync(resolve("public/tea/v1/0.webp"));
			const art1 = readFileSync(resolve("public/tea/v1/1.webp"));
			const up0 = await fetch("http://127.0.0.1:18008/_matrix/media/v3/upload?filename=bell-art.webp", {
				method: "POST",
				headers: { Authorization: `Bearer ${bToken}`, "Content-Type": "image/webp" },
				body: art0,
			}).then((r) => r.json());
			const up1 = await fetch("http://127.0.0.1:18008/_matrix/media/v3/upload?filename=bell-emo.webp", {
				method: "POST",
				headers: { Authorization: `Bearer ${bToken}`, "Content-Type": "image/webp" },
				body: art1,
			}).then((r) => r.json());
			if (up0.content_uri && up1.content_uri) {
				await fetch(
					`http://127.0.0.1:18008/_matrix/client/v3/rooms/${encodeURIComponent(lobbyRow.room)}/send/m.room.message/ui-img-${randomUUID().slice(0, 8)}`,
					{
						method: "PUT",
						headers: { Authorization: `Bearer ${bToken}`, "Content-Type": "application/json" },
						body: JSON.stringify({
							msgtype: "m.image",
							body: "风铃小筑茶会插画",
							url: up0.content_uri,
							info: { w: 128, h: 128, mimetype: "image/webp" },
						}),
					},
				);
				const emoMsg = await fetch(
					`http://127.0.0.1:18008/_matrix/client/v3/rooms/${encodeURIComponent(lobbyRow.room)}/send/m.room.message/ui-emo-${randomUUID().slice(0, 8)}`,
					{
						method: "PUT",
						headers: { Authorization: `Bearer ${bToken}`, "Content-Type": "application/json" },
						body: JSON.stringify({
							msgtype: "m.text",
							body: "跨站联邦实测 :bell_tea:",
							format: "org.matrix.custom.html",
							formatted_body: `<p>跨站联邦实测 <img data-mx-emoticon src="${up1.content_uri}" alt=":bell_tea:" height="28"></p>`,
						}),
					},
				).then((r) => r.json());
				if (emoMsg.event_id) {
					await fetch(
						`http://127.0.0.1:18008/_matrix/client/v3/rooms/${encodeURIComponent(lobbyRow.room)}/send/m.reaction/ui-rx-${randomUUID().slice(0, 8)}`,
						{
							method: "PUT",
							headers: { Authorization: `Bearer ${bToken}`, "Content-Type": "application/json" },
							body: JSON.stringify({
								"m.relates_to": { rel_type: "m.annotation", event_id: emoMsg.event_id, key: "🎉" },
							}),
						},
					);
				}
			}
		}
	}

	// Send a message into federated lobby and verify remote media & remote members render!
	await vMorning.page.locator("footer textarea").fill("来自夜萤客栈的跨站问候 **双服联邦实测**");
	await vMorning.page.locator("#send").click();
	await vMorning.page.locator(".bubble", { hasText: "双服联邦实测" }).last().waitFor();
	await vMorning.page.locator(".tea-media img").last().waitFor();
	await wait(1200);

	// Verify remote avatar, remote image/sticker, remote inline emoticon, and 0 blocked external requests!
	const domAudit = await vMorning.page.evaluate(() => {
		const faces = Array.from(document.querySelectorAll("img.face-img")).filter(
			(i) => i.complete && i.naturalWidth > 0,
		).length;
		const medias = Array.from(document.querySelectorAll(".tea-media img")).filter(
			(i) => i.complete && i.naturalWidth > 0,
		).length;
		const emos = Array.from(document.querySelectorAll("img.tea-inline")).filter(
			(i) => i.complete && i.naturalWidth > 0,
		).length;
		const rosterText = document.getElementById("panel")?.innerText || "";
		const hasDupSuffix = rosterText.includes("小满 · 风铃小筑");
		const hasBellSite = rosterText.includes("风铃小筑");
		return { faces, medias, emos, hasDupSuffix, hasBellSite };
	});
	insist(domAudit.faces >= 1, `Expected loaded remote avatar, got ${JSON.stringify(domAudit)}`);
	insist(domAudit.medias >= 1, `Expected loaded remote media/sticker, got ${JSON.stringify(domAudit)}`);
	insist(domAudit.emos >= 1, `Expected loaded remote inline emoticon, got ${JSON.stringify(domAudit)}`);
	insist(!domAudit.hasDupSuffix, "Must NOT display duplicate site suffix");
	insist(domAudit.hasBellSite, "Must show mapped site name 风铃小筑");
	insist(vMorning.blockedExternal.length === 0, `Blocked external URLs: ${vMorning.blockedExternal.join(",")}`);
	insist(vMorning.errors.length === 0, `Page errors: ${vMorning.errors.join(";")}`);
	evidence.checks.federatedUiAudit = domAudit;

	await snap(vMorning.page, "dev8-morning-fed-1440x900.png");

	// 3. Night theme (1440x900) + open remote member card (@xiaoman:bell.test)
	const vNight = await openVisitor("流萤", { width: 1440, height: 900 });
	await vNight.page.getByLabel("本地邮箱").fill(email);
	await vNight.page.getByLabel("密码", { exact: true }).fill(password);
	await vNight.page.getByRole("button", { name: "本地 Waline 登录" }).click();
	await vNight.page.locator("nav .rooms", { hasText: "互联大厅" }).click();
	await vNight.page.locator("#stream [data-event]").first().waitFor();
	await wait(1200);
	// Click remote user 小满 in roster to show MemberCard with full MXID & real presence
	await vNight.page.evaluate(() => {
		for (const d of document.querySelectorAll("#panel details.roster-group"))
			d.open = true;
	});
	const remoteRow = vNight.page.locator('#panel button.roster[title="@xiaoman:bell.test"]');
	await remoteRow.waitFor();
	await remoteRow.click();
	await vNight.page.locator("#profile").waitFor();
	await vNight.page.locator("#profile details.more-info summary").click();
	await wait(400);
	const cardText = await vNight.page.locator("#profile").innerText();
	insist(cardText.includes("@xiaoman:bell.test"), "MemberCard must show full MXID");
	insist(cardText.includes("风铃小筑"), "MemberCard must show site name");
	await snap(vNight.page, "dev8-night-fed-1440x900.png");

	// 4. Snapped half-screen (720x900)
	await vNight.page.locator("#profile button[aria-label='收起名片']").click();
	await vNight.page.setViewportSize({ width: 720, height: 900 });
	await wait(500);
	await snap(vNight.page, "dev8-snapped-720x900.png");

	// 5. Mobile narrow screen (390x844)
	await vNight.page.setViewportSize({ width: 390, height: 844 });
	await wait(500);
	await snap(vNight.page, "dev8-mobile-390x844.png");

	insist(vNight.errors.length === 0, `Night page errors: ${vNight.errors.join(";")}`);
	await vMorning.ctx.close();
	await vNight.ctx.close();

	// 6. Repeated open/close timer leak check (3 cycles) + immediate & post-grace sampling
	const cycleTimers = [];
	for (let i = 0; i < 3; i++) {
		const c = await openVisitor("晨露", { width: 1280, height: 800 });
		await c.page.getByLabel("本地邮箱").fill(email);
		await c.page.getByLabel("密码", { exact: true }).fill(password);
		await c.page.getByRole("button", { name: "本地 Waline 登录" }).click();
		await c.page.locator("nav .rooms", { hasText: "互联大厅" }).click();
		await c.page.locator("#stream [data-event]").first().waitFor();
		await wait(800);
		await c.ctx.close();
		await wait(400);
		cycleTimers.push(realtimeHealth());
	}
	const immediate = realtimeHealth();
	console.log("Health immediate after exit:", JSON.stringify(immediate));
	await wait(35000);
	const afterGrace = realtimeHealth();
	console.log("Health after 35s grace:", JSON.stringify(afterGrace));
	insist(afterGrace.connections === 0 && afterGrace.subscriptions === 0 && afterGrace.pumps === 0 && afterGrace.grace === 0);
	insist(afterGrace.timers === cycleTimers[0].timers, "Permanent timers must not accumulate across open/close");

	evidence.health = { cycleTimers, immediate, afterGrace };
	writeFileSync(join(outDir, "dev8-evidence.json"), JSON.stringify(evidence, null, 2));
	console.log("DEV8 BROWSER E2E + SCREENSHOTS + TIMER CHECK PASSED!");
} finally {
	await browser.close();
}
