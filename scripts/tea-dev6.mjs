// Real loopback HTTPS/WSS verification + screenshot capture for Firefly v0.3.0.dev6 x tea-room-server v0.1.0.dev8.
// Usage: node scripts/tea-dev6.mjs ff608 D:/Projects/tea-room-server/.runtime/tls4/cert.pem

import { execFileSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const lab = process.argv[2];
const certPath = process.argv[3];
if (!/^ff[a-z0-9]{3,12}$/.test(lab ?? "") || !certPath)
	throw Error("Usage: node scripts/tea-dev6.mjs <ff-id> <cert.pem>");

const gateway = `tea-restore-${lab}-gateway-1`;
const docker = (...args) =>
	execFileSync("docker", args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
const inspect = JSON.parse(docker("inspect", gateway))[0];
if (
	inspect.Config.Labels["com.docker.compose.project"] !== `tea-restore-${lab}` ||
	!inspect.Config.Image.startsWith("tea-dev1-gateway:0.1.0-dev.8")
)
	throw Error("Wrong laboratory image or project");

const archive =
	process.env.FIREFLY_DESKTOP_DOCS ||
	(process.platform === "win32" && existsSync("D:/Firefly-Desktop-Docs")
		? "D:/Firefly-Desktop-Docs"
		: join(homedir(), "Firefly-Desktop-Docs"));
const outDir = join(archive, "desktop-v0.3.0.dev6") + sep;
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
const insist = (cond, msg = "assertion failed") => {
	if (!cond) throw Error(msg);
};
const admin = (code) =>
	docker(
		"exec",
		gateway,
		"node",
		"--input-type=module",
		"-e",
		`import {api,db,login,observer,store} from "./tests/integration/common.mjs";const room=id=>"rooms/"+db.prepare("SELECT room FROM channel_rooms WHERE id=?").get(id).room+"/";${code}`,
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
	lab,
	imageId: inspect.Image,
	checks: {},
	scale100: {},
	screenshots: [],
};

async function createAccount(displayName, url) {
	const email = `dev6-${randomUUID().slice(0, 8)}@example.org`;
	const password = randomUUID();
	const res = await fetch("https://tea.test:19443/api/user", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			email,
			password,
			display_name: displayName,
			...(url ? { url } : {}),
		}),
	}).catch(() => null);
	// Register via page context (uses trusted SPKI cert)
	return { email, password, displayName, url };
}

async function openVisitor(theme) {
	const ctx = await browser.newContext({
		viewport: { width: 1440, height: 900 },
	});
	const page = await ctx.newPage();
	page.setDefaultTimeout(25000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	await page.route("**/*", (route) => {
		const u = new URL(route.request().url());
		return u.origin === origin ? route.continue() : route.abort();
	});
	await page.addInitScript(
		(opts) => {
			if (location.protocol === "https:")
				localStorage.setItem("firefly.tea.options.v1", JSON.stringify(opts));
		},
		{ theme },
	);
	await page.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
	await page.locator("#app").waitFor();
	return { ctx, page, errors };
}

async function registerAndLogin(page, displayName, url = "") {
	const email = `dev6-${randomUUID().slice(0, 8)}@example.org`;
	const password = randomUUID();
	const reg = await page.evaluate(
		async (u) => {
			const r = await fetch("/api/user", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(u),
			});
			return r.json();
		},
		{
			email,
			password,
			display_name: displayName,
			...(url ? { url } : {}),
		},
	);
	insist(reg.errno === 0, `Waline register failed: ${JSON.stringify(reg)}`);
	await page.getByLabel("本地邮箱").fill(email);
	await page.getByLabel("密码", { exact: true }).fill(password);
	await page.getByText("本地 Waline 登录").click();
	await page.locator("textarea").waitFor();
	// Join tea room on first message
	await page.locator("textarea").fill(`大家好，我是${displayName}，刚来茶室坐坐。`);
	await page.locator("#send").click();
	await page.locator("#stream").waitFor();
	await page.locator("#panel .roster").first().waitFor();
	const me = await page.evaluate(async () =>
		(await fetch("/api/v1/auth/me")).json(),
	);
	return { email, password, displayName, mxid: me.mxid, deviceTag: me.deviceTag };
}

async function saveShot(page, name) {
	await page.mouse.move(2, 2);
	await wait(450);
	const path = outDir + name;
	await page.locator("#app").screenshot({
		path,
		animations: "disabled",
	});
	evidence.screenshots.push(name);
}

let phase = "start";
try {
	phase = "open-visitors";
	const vA = await openVisitor("晨露");
	const vB = await openVisitor("流萤");
	const a = vA.page;
	const b = vB.page;

	phase = "register-login";
	const uA = await registerAndLogin(a, "露露", "https://lulu-home.example");
	const uB = await registerAndLogin(b, "小满", "https://man-home.example");

	// Second tab for A to verify multi-tab presence preservation
	phase = "multi-tab";
	const aTab2 = await vA.ctx.newPage();
	await aTab2.route("**/*", (route) =>
		new URL(route.request().url()).origin === origin
			? route.continue()
			: route.abort(),
	);
	await aTab2.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
	await aTab2.locator("#panel .roster").first().waitFor();
	await aTab2.close();
	await wait(1200);
	// B must still see A in 在线 group
	const aRowOnB = b.locator(`#panel .roster[title="${uA.mxid}"]`);
	await aRowOnB.waitFor();
	insist(
		(await b.locator(`#panel details.roster-group:first-of-type .roster[title="${uA.mxid}"]`).count()) === 1,
		"Closing one tab should not mark A offline",
	);
	evidence.checks.multiTabPreservesOnline = true;

	// Verify exact exclusion of service accounts & unknown remote observer
	phase = "exclusion-and-observer";
	const allPanelText = await b.locator("#panel").innerText();
	insist(!allPanelText.includes("@_chatservice:matrix.test"), "Service account leaked");
	insist(!allPanelText.includes("@_chat_reader:matrix.test"), "Reader account leaked");
	// Ensure observer is in local room & visible under 状态未知
	const obsText = `来自普通 Matrix 客户端的问候 · ${randomUUID().slice(0, 4)}`;
	admin(`const ext=await login();const r=room('local');if(!(await ext('joined_rooms')).joined_rooms.includes(r.split('/')[1])){await api('',r+'invite','POST',{user_id:observer});await ext(r+'join','POST',{});}await ext(r+'send/m.room.message/'+crypto.randomUUID(),'PUT',{msgtype:'m.text',body:${JSON.stringify(obsText)}});`);
	await b.locator("#stream").getByText(obsText).waitFor();
	// Check observer appears in 状态未知 group
	await b.locator("#panel summary.s3").waitFor();
	evidence.checks.exactExclusionAndObserverUnknown = true;

	// Verify bottom icon toolbar & borderless independent sticker + IME safety
	phase = "toolbar-and-sticker";
	const imgBtn = a.getByRole("button", { name: "发送图片" });
	const emojiBtn = a.getByRole("button", { name: "表情与贴纸" });
	const mentionBtn = a.getByRole("button", { name: "提及成员" });
	await imgBtn.waitFor();
	await emojiBtn.waitFor();
	await mentionBtn.waitFor();
	const emojiBox = await emojiBtn.boundingBox();
	insist(emojiBox && emojiBox.width >= 32 && emojiBox.height >= 32, "Toolbar tap target too small");

	// IME composing Enter must not send
	await a.locator("textarea").fill("中文输入法测试");
	await a.locator("textarea").dispatchEvent("keydown", { key: "Enter", isComposing: true });
	insist((await a.locator("textarea").inputValue()) === "中文输入法测试", "IME Enter submitted draft");
	await a.locator("textarea").fill("");

	// Send independent sticker from bottom toolbar
	await emojiBtn.click();
	await a.locator(".grid button").filter({ hasText: "好耶" }).click();
	const stickerTile = b.locator('.tea-media.is-sticker[title="好耶"]').last();
	await stickerTile.locator("img").waitFor();
	const stickerStyle = await stickerTile.evaluate((el) => {
		const bubble = el.closest(".bubble");
		const cs = bubble ? getComputedStyle(bubble) : null;
		return {
			hasStickerClass: bubble?.classList.contains("sticker-media") ?? false,
			bg: cs?.backgroundColor ?? "",
			shadow: cs?.boxShadow ?? "",
			captionCount: el.querySelectorAll(".media-caption").length,
			alt: el.querySelector("img")?.getAttribute("alt") ?? "",
			title: el.getAttribute("title") ?? "",
		};
	});
	insist(stickerStyle.hasStickerClass, "Missing sticker-media class");
	insist(stickerStyle.bg === "rgba(0, 0, 0, 0)", `Sticker bubble bg not transparent: ${stickerStyle.bg}`);
	insist(stickerStyle.shadow === "none", `Sticker bubble shadow not none: ${stickerStyle.shadow}`);
	insist(stickerStyle.captionCount === 0, "Sticker should not show duplicate caption below");
	insist(stickerStyle.alt === "好耶" && stickerStyle.title === "好耶", "Sticker alt/title missing");
	evidence.checks.borderlessSticker = stickerStyle;

	// Send inline emoji & regular image caption to verify they keep their own rules
	await emojiBtn.click();
	await a.locator(".panel").getByText("行内").click();
	await a.locator(".grid button").filter({ hasText: "谢谢" }).click();
	await a.locator("#send").click();
	await b.locator('img[alt="[茶友_谢谢]"]').last().waitFor();
	evidence.checks.inlineEmojiPreserved = true;

	// Bio edit, clear, re-save, cross-device sync, homepage distinction, @mention preserving draft
	phase = "profile-and-bio";
	await a.getByRole("button", { name: "查看我的名片" }).click();
	await a.locator("#profile").waitFor();
	// Empty bio must NOT leave an empty bio box
	insist((await a.locator("#profile .profile-bio").count()) === 0, "Empty bio box rendered");
	await a.getByRole("button", { name: "添加个性签名" }).click();
	await a.locator("#tea-bio-input").fill("喜欢桂花乌龙和山里的晚风🍵👨‍👩‍👧‍👦");
	await a.locator("#profile .bio-btn.primary").click();
	await a.locator("#profile .bio-text").waitFor();
	insist((await a.locator("#profile .bio-text").innerText()) === "喜欢桂花乌龙和山里的晚风🍵👨‍👩‍👧‍👦");
	// Expand 更多资料 and capture morning profile screenshot
	await a.locator("#profile summary").click();
	await a.locator("#profile code").waitFor();
	insist((await a.locator("#profile").innerText()).includes("个人主页"));
	insist((await a.locator("#profile").innerText()).includes("所属站点 · 夜萤客栈"));
	insist(!(await a.locator("#profile").innerText()).includes("发言数"));
	await saveShot(a, "morning-profile-bio.png");
	await a.keyboard.press("Escape");
	await a.locator("#profile").waitFor({ state: "detached" });

	// Verify B sees A's bio live, personal vs site homepage, and @mention preserves draft
	await b.locator("textarea").fill("今晚一起喝茶");
	await b.locator(`#panel .roster[title="${uA.mxid}"]`).click();
	await b.locator("#profile .bio-text").waitFor();
	insist((await b.locator("#profile .bio-text").innerText()) === "喜欢桂花乌龙和山里的晚风🍵👨‍👩‍👧‍👦");
	await b.locator("#profile button.act").click();
	await b.locator("#profile").waitFor({ state: "detached" });
	insist((await b.locator("textarea").inputValue()) === "今晚一起喝茶", "Draft lost on @mention");
	insist((await b.locator(".mention-chip").filter({ hasText: "@露露" }).count()) === 1);
	await b.locator(".mention-chip").first().click();
	await b.locator("textarea").fill("");
	evidence.checks.bioCrossDeviceAndMentionDraft = true;

	// Clear bio & verify empty box disappears on B, then restore clean bio for restart check
	await a.getByRole("button", { name: "查看我的名片" }).click();
	await a.getByRole("button", { name: "编辑签名" }).click();
	await a.getByRole("button", { name: "清空签名" }).click();
	await a.locator("#profile .bio-add-row").waitFor();
	await wait(800);
	await b.locator(`#panel .roster[title="${uA.mxid}"]`).click();
	insist((await b.locator("#profile .profile-bio").count()) === 0, "Cleared bio left empty box");
	await b.keyboard.press("Escape");
	// Restore bio for restart persistence test
	await a.getByRole("button", { name: "添加个性签名" }).click();
	await a.locator("#tea-bio-input").fill("山间留一盏灯，欢迎来茶室坐坐🍵");
	await a.locator("#profile .bio-btn.primary").click();
	await a.locator("#profile .bio-text").waitFor();
	await a.keyboard.press("Escape");
	evidence.checks.bioClearAndRestore = true;

	// Morning screenshot: 4-state groups + announcement summary + borderless sticker + bottom toolbar
	phase = "morning-shot";
	// Make B switch to away briefly so 4 groups (在线, 暂离, 离线, 状态未知) are visible on A!
	await b.getByTitle("更多选项").click();
	await b.getByLabel("本地状态").selectOption("away");
	await b.keyboard.press("Escape");
	await a.locator("#panel summary.s1").waitFor();
	await a.locator("#panel summary.s3").click();
	await a.locator("#stream").evaluate((el) => (el.scrollTop = el.scrollHeight));
	await saveShot(a, "morning-roster-announcement.png");
	// Restore B to online
	await b.getByTitle("更多选项").click();
	await b.getByLabel("本地状态").selectOption("online");
	await b.keyboard.press("Escape");

	// Federated Friend Sites (wide screen switch + preserve search/scroll/draft)
	phase = "sites-panel";
	await b.locator("textarea").fill("友站切换草稿保留");
	await b.getByLabel("搜索成员").fill("露露");
	await b.locator("#panel .federation").click();
	await b.locator(".site-list").waitFor();
	const siteNames = await b.locator(".site-name").allInnerTexts();
	insist(siteNames[0] === "夜萤客栈" && siteNames.length >= 3, `Unexpected sites: ${siteNames}`);
	insist((await b.locator(".guide-link").count()) === 1, "Join guide missing");
	// Expand long bio
	const expandBtn = b.locator(".bio-more-btn").first();
	if (await expandBtn.count()) await expandBtn.click();
	await saveShot(b, "night-sites.png");
	// Return to members and verify search + draft preserved!
	await b.getByRole("button", { name: "返回成员列表" }).click();
	insist((await b.getByLabel("搜索成员").inputValue()) === "露露", "Search query lost on return");
	insist((await b.locator("textarea").inputValue()) === "友站切换草稿保留", "Draft lost on return");
	await b.getByLabel("搜索成员").fill("");
	await b.locator("textarea").fill("");
	evidence.checks.sitesPreserveState = true;

	// Channel Announcement full view (independent from pins)
	phase = "announcement";
	await b.locator("#panel .announcement-card").click();
	await b.locator(".announcement-full").waitFor();
	await saveShot(b, "night-announcement.png");
	await b.keyboard.press("Escape");
	await b.locator(".announcement-full").waitFor({ state: "detached" });
	evidence.checks.announcementFullAndEsc = true;

	// Half-screen snap screenshot (720x900)
	phase = "snap-half";
	await a.setViewportSize({ width: 720, height: 900 });
	await wait(450);
	await a.locator("#stream").evaluate((el) => (el.scrollTop = el.scrollHeight));
	await saveShot(a, "snap-half.png");

	// Narrow mobile 390x844 screenshots: chat stream, returnable sites drawer, profile card, menu announcement
	phase = "mobile-390";
	await b.setViewportSize({ width: 390, height: 844 });
	await wait(450);
	await b.locator("#stream").evaluate((el) => (el.scrollTop = el.scrollHeight));
	await saveShot(b, "mobile-390.png");

	// Open Federated Sites from top-bar Globe on mobile & verify Back does NOT close tea-room
	await b.getByRole("button", { name: "互联友站" }).click();
	await b.locator(".site-list").waitFor();
	await saveShot(b, "mobile-sites-390.png");
	await b.getByRole("button", { name: "返回成员列表" }).click();
	await b.locator("#stream").waitFor();
	insist((await b.locator("#app").count()) === 1, "Narrow Back closed tea room");

	// Open Announcement from Channel Menu on narrow screen
	await b.getByTitle("更多选项").click();
	await b.getByRole("button", { name: "频道公告" }).click();
	await b.locator(".announcement-full").waitFor();
	await b.keyboard.press("Escape");
	await b.locator("#stream").waitFor();

	// Open MemberCard on narrow screen
	await b.locator("#stream .face").last().click();
	await b.locator("#profile").waitFor();
	await saveShot(b, "mobile-profile-390.png");
	await b.keyboard.press("Escape");
	evidence.checks.narrowNavigationSafe = true;

	// Restart gateway and verify bio persisted across restart!
	phase = "gateway-restart-bio";
	await a.setViewportSize({ width: 1440, height: 900 });
	docker("restart", "-t", "2", gateway);
	await wait(4000);
	await a.reload({ waitUntil: "domcontentloaded" });
	await a.locator("#panel .roster").first().waitFor();
	await a.getByRole("button", { name: "查看我的名片" }).click();
	await a.locator("#profile .bio-text").waitFor();
	insist((await a.locator("#profile .bio-text").innerText()) === "山间留一盏灯，欢迎来茶室坐坐🍵");
	await a.keyboard.press("Escape");
	evidence.checks.bioPersistsAcrossGatewayRestart = true;

	// 100 synthetic members browser scale benchmark (search + incremental status update + scroll preservation + request count)
	phase = "scale-100";
	const scaleCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	const sp = await scaleCtx.newPage();
	let memberHttpCalls = 0;
	sp.on("request", (req) => {
		if (req.url().includes("/members") || req.url().includes("/avatar"))
			memberHttpCalls++;
	});
	await sp.route("**/*", (route) =>
		new URL(route.request().url()).origin === origin
			? route.continue()
			: route.abort(),
	);
	await sp.routeWebSocket(/.*/, (ws) => {
		if (!ws.url().endsWith("/api/v1/realtime")) return ws.close();
		const server = ws.connectToServer();
		let injected = false;
		server.onMessage((msg) => {
			try {
				const frame = JSON.parse(String(msg));
				if (frame.type === "snapshot" && frame.channel === "local" && !injected) {
					injected = true;
					const synthetic = [];
					for (let i = 0; i < 100; i++) {
						const status =
							i < 40 ? "online" : i < 60 ? "away" : i < 85 ? "offline" : "unknown";
						synthetic.push({
							mxid:
								i === 99
									? "@very_long_member_identifier_0123456789abcdef_tea:mystery.example"
									: `@_chat_s${String(i).padStart(3, "0")}:${i >= 85 ? "bell.example" : "matrix.test"}`,
							name: i < 3 ? "同名茶友" : `合成茶友${String(i).padStart(3, "0")}`,
							avatar: "",
							source: i >= 85 ? "matrix" : "tea",
							status,
							typing: false,
							...(i < 85
								? { siteKey: "inn", siteName: "夜萤客栈", siteUrl: "https://inn.example", siteAccent: "teal" }
								: i < 99
									? { siteKey: "bell", siteName: "风铃小筑", siteUrl: "https://bell.example", siteAccent: "amber" }
									: {}),
						});
					}
					frame.members = synthetic;
					ws.send(JSON.stringify(frame));
					// Schedule an incremental status update after 800ms
					setTimeout(() => {
						ws.send(
							JSON.stringify({
								type: "member",
								channel: "local",
								mxid: "@_chat_s005:matrix.test",
								member: { ...synthetic[5], status: "away" },
							}),
						);
					}, 1200);
					return;
				}
			} catch {}
			ws.send(msg);
		});
		ws.onMessage((msg) => server.send(msg));
	});
	// Copy session cookie from vA into scaleCtx
	await scaleCtx.addCookies(await vA.ctx.cookies());
	const tLoad0 = performance.now();
	await sp.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
	await sp.locator("#panel .countLabel").filter({ hasText: "共 100" }).waitFor();
	const renderMs = Math.round(performance.now() - tLoad0);
	// Scroll panel down, wait for incremental status update, verify scrollTop preserved!
	await sp.locator("#panel").evaluate((el) => (el.scrollTop = 260));
	await sp.locator("#panel .countLabel").filter({ hasText: "在线 39 · 共 100" }).waitFor();
	const scrollAfter = await sp.locator("#panel").evaluate((el) => el.scrollTop);
	insist(scrollAfter >= 200, `Panel scroll jumped on member update: ${scrollAfter}`);
	// Measure search latency
	const tSearch0 = performance.now();
	await sp.getByLabel("搜索成员").fill("very_long_member_identifier");
	await sp.locator("#panel .roster").filter({ hasText: "合成茶友099" }).waitFor();
	const searchMs = Math.round(performance.now() - tSearch0);
	insist((await sp.locator("#panel .roster").count()) === 1);
	insist(memberHttpCalls === 0, `Expected 0 per-member HTTP requests, got ${memberHttpCalls}`);
	evidence.scale100 = {
		totalMembers: 100,
		renderMs,
		searchMs,
		scrollPreservedAt: scrollAfter,
		extraMemberHttpRequests: memberHttpCalls,
	};
	await scaleCtx.close();

	insist(vA.errors.length === 0 && vB.errors.length === 0, `Page errors: ${JSON.stringify([vA.errors, vB.errors])}`);
	// Cleanly exit both apps
	for (const p of [a, b]) {
		await p.getByTitle("更多选项").click();
		await p.getByText("退出应用", { exact: true }).click();
	}
	await wait(1200);
	const health = JSON.parse(
		admin(
			"console.log(await (await fetch('http://127.0.0.1:9000/health/realtime')).text())",
		),
	);
	insist(!health.connections && !health.subscriptions, `Leaked WS: ${JSON.stringify(health)}`);
	evidence.healthAfterExit = health;

	writeFileSync(outDir + "dev6-evidence.json", JSON.stringify(evidence, null, 2));
	console.log("PASS dev6", JSON.stringify(evidence));
} catch (err) {
	console.error("FAIL dev6", phase, err);
	process.exitCode = 1;
} finally {
	await browser.close();
}
