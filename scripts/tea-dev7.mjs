// Real loopback HTTPS/WSS verification + Chinese search benchmark + screenshots
// for Firefly v0.3.0.dev7 x tea-room-server v0.1.0-dev.9.
// Usage: node scripts/tea-dev7.mjs ff709 D:/Projects/tea-room-server/.runtime/tls-ff709/cert.pem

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
	throw Error("Usage: node scripts/tea-dev7.mjs <ff-id> <cert.pem>");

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
	!inspect.Config.Image.startsWith("tea-dev1-gateway:0.1.0-dev.9")
)
	throw Error(`Wrong laboratory image or project: ${inspect.Config.Image}`);

const archive =
	process.env.FIREFLY_DESKTOP_DOCS ||
	(process.platform === "win32" && existsSync("D:/Firefly-Desktop-Docs")
		? "D:/Firefly-Desktop-Docs"
		: join(homedir(), "Firefly-Desktop-Docs"));
const outDir = join(archive, "desktop-v0.3.0.dev7") + sep;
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
	lab,
	browser: browser.version(),
	image: inspect.Config.Image,
	imageId: inspect.Image,
	checks: {},
	benchmark: {},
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
		if (u.origin === origin) return route.continue();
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
	await page.goto(`${origin}/os/chat/`, { waitUntil: "domcontentloaded" });
	await page.locator("#app").waitFor();
	return { ctx, page, errors, blockedExternal };
}

async function registerAndLogin(page, displayName) {
	const email = `dev7-${randomUUID().slice(0, 8)}@example.org`;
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
		{ email, password, display_name: displayName },
	);
	insist(reg.errno === 0, `Waline register failed: ${JSON.stringify(reg)}`);
	await loginExisting(page, email, password);
	return { email, password, displayName };
}

async function loginExisting(page, email, password) {
	await page.getByLabel("本地邮箱").fill(email);
	await page.getByLabel("密码", { exact: true }).fill(password);
	await page.getByRole("button", { name: "本地 Waline 登录" }).click();
	await page.locator("footer textarea").waitFor();
}

async function sendText(page, text, firstJoin = false) {
	const box = page.locator("footer textarea");
	await box.fill(text);
	await page.locator("#send").click();
	if (firstJoin) await wait(1200);
	await page
		.locator(".bubble")
		.filter({ hasText: text.slice(0, 14) })
		.last()
		.waitFor();
}

async function snap(page, filename) {
	await page.mouse.move(2, 2);
	await wait(250);
	const full = join(outDir, filename);
	await page.screenshot({ path: full, animations: "disabled" });
	evidence.screenshots.push(filename);
	console.log("CAPTURED", filename);
}

const tag = randomUUID().slice(0, 6);
const contexts = [];
let phase = "boot";

try {
	// 1. Dual users + multi-device + guest
	phase = "login";
	const vA = await openVisitor("晨露");
	const vB = await openVisitor("流萤");
	contexts.push(vA.ctx, vB.ctx);
	const userA = await registerAndLogin(vA.page, "青禾");
	await registerAndLogin(vB.page, "云杉");

	await sendText(vA.page, `欢迎来到秋日茶会 ${tag}`, true);
	await sendText(vB.page, `刚泡好一壶白毫银针 ${tag}`, true);
	await vB.page.locator(".bubble").filter({ hasText: `欢迎来到秋日茶会 ${tag}` }).waitFor();

	// Join Matrix observer to both rooms
	admin(`const ext=await login();for(const id of ['local','lobby']){const r=room(id);if(!(await ext('joined_rooms')).joined_rooms.includes(r.split('/')[1])){await api('',r+'invite','POST',{user_id:observer});await ext(r+'join','POST',{})}}`);

	// 2. Markdown & Rich Text + Format Toolbar + Spoiler + Trusted/Untrusted Link Previews
	phase = "markdown-and-preview";
	await vA.page.getByTitle("格式工具栏").click();
	await vA.page.locator(".fmt-bar").waitFor();
	const richMsg = [
		`青瓷旧词${tag} **桂花乌龙** *慢焙香气* ~~旧配方~~ \`<script>safe()</script>\` ||白露秘方${tag}||`,
		"> 山风拂过竹帘，茶汤渐清。",
		"- 备好建盏与滤网",
		"- 关注受信任友站：https://bell.example/tea-notes",
		"```ts",
		'const tea = "白露乌龙";',
		"console.log(tea);",
		"```",
	].join("\n");
	await vA.page.locator("footer textarea").fill(richMsg);
	await vA.page.locator("#send").click();

	const richRowB = vB.page.locator(".msg").filter({ hasText: `桂花乌龙` }).last();
	await richRowB.waitFor();
	insist((await richRowB.locator("strong").filter({ hasText: "桂花乌龙" }).count()) === 1, "bold missing");
	insist((await richRowB.locator("em").filter({ hasText: "慢焙香气" }).count()) === 1, "italic missing");
	insist((await richRowB.locator("del").filter({ hasText: "旧配方" }).count()) === 1, "strike missing");
	insist((await richRowB.locator(".tea-inline-code").count()) === 1, "inline code missing");
	insist((await richRowB.locator(".tea-code-block").count()) === 1, "code block missing");
	insist((await richRowB.locator(".tea-blockquote").count()) === 1, "blockquote missing");
	insist((await richRowB.locator(".tea-list li").count()) === 2, "list items missing");

	// Spoiler masked initially, click-to-reveal works, sidebar masks spoiler
	const spoilerBtn = richRowB.locator(".tea-spoiler");
	insist((await spoilerBtn.getAttribute("aria-pressed")) === "false", "spoiler should start hidden");
	const navPreview = await vB.page.locator(".rooms.on .preview").textContent();
	insist(!navPreview?.includes(`白露秘方${tag}`), `sidebar leaked spoiler: ${navPreview}`);
	await spoilerBtn.click();
	insist((await spoilerBtn.getAttribute("aria-pressed")) === "true", "spoiler reveal failed");

	// Trusted link preview loads asynchronously + WebP cover image renders + collapse works
	const previewCard = richRowB.locator(".tea-preview");
	await previewCard.waitFor({ timeout: 10000 });
	insist(
		(await previewCard.textContent())?.includes("风铃小筑 · 秋日煮茶手记"),
		"trusted preview title missing",
	);
	const coverOk = await previewCard.locator("img.tea-preview-cover").evaluate((img) => {
		if (img.complete && img.naturalWidth > 0) return true;
		return new Promise((resolve) => {
			img.onload = () => resolve(img.naturalWidth > 0);
			img.onerror = () => resolve(false);
			setTimeout(() => resolve(img.naturalWidth > 0), 4000);
		});
	});
	insist(coverOk, "trusted preview cover image did not load");
	await previewCard.locator(".tea-preview-toggle").click();
	insist((await previewCard.locator(".tea-preview-body").count()) === 0, "preview did not collapse");
	await previewCard.locator(".tea-preview-toggle").click();
	await previewCard.locator(".tea-preview-body").waitFor();

	// Untrusted site URL must NOT fetch preview card
	const untrustedMsg = `未授信友站链接仅保留纯链接 https://star.example/draft-${tag}`;
	await sendText(vA.page, untrustedMsg);
	const untrustedRowB = vB.page.locator(".msg").filter({ hasText: `star.example/draft-${tag}` }).last();
	await untrustedRowB.waitFor();
	await wait(800);
	insist((await untrustedRowB.locator(".tea-preview").count()) === 0, "untrusted site produced preview");

	// External Matrix HTML sanitization check via observer
	phase = "external-matrix-html";
	admin(`const ext=await login();await ext(room('local')+'send/m.room.message/'+crypto.randomUUID(),'PUT',{msgtype:'m.text',body:'外站富文本测试 ${tag}',format:'org.matrix.custom.html',formatted_body:'<p style="color:red">安全正文 ${tag} <a href="javascript:alert(1)" onclick="window.__xss=1">险链</a> <img src="https://evil.example/track.png" onerror="window.__xss=1"/><span data-mx-spoiler>外站剧透</span><script>window.__xss=1</script></p>'})`);
	const extRowB = vB.page.locator(".msg").filter({ hasText: `安全正文 ${tag}` }).last();
	await extRowB.waitFor();
	insist(await vB.page.evaluate(() => window.__xss === undefined), "XSS executed!");
	insist((await extRowB.locator("img").count()) === 0, "external img rendered!");
	insist(!vB.blockedExternal.some((u) => u.includes("evil.example")), "external img requested!");
	evidence.checks.markdownAndPreview = "PASS";

	// 3. Edit Own Message + Draft Isolation + Multi-device 409 Conflict
	phase = "edit-and-conflict";
	const richRowA = vA.page.locator(".msg").filter({ hasText: `桂花乌龙` }).last();
	const richEventId = await richRowA.getAttribute("data-event");
	insist(Boolean(richEventId), "missing richEventId");

	// Keep an unsent draft in main composer while editing
	const preservedDraft = `正常频道草稿不丢失 ${tag}`;
	await vA.page.locator("footer textarea").fill(preservedDraft);
	// Right-click opens unified context menu
	await richRowA.locator(".bubble").click({ button: "right" });
	await vA.page.locator(".msg-menu").waitFor();
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: "编辑消息" }).click();
	await vA.page.locator(".edit-bar").waitFor();
	insist(
		(await vA.page.locator("footer > textarea").inputValue()) === preservedDraft,
		"normal draft modified by edit",
	);

	const editedMsg = richMsg.replace(`青瓷旧词${tag}`, `翠微新词${tag}`);
	await vA.page.locator(".edit-bar textarea").fill(editedMsg);
	await vA.page.locator(".edit-bar").getByRole("button", { name: "保存编辑" }).click();
	await vA.page.locator(".edit-bar").waitFor({ state: "detached" });
	insist(
		(await vA.page.locator("footer > textarea").inputValue()) === preservedDraft,
		"normal draft lost after save edit",
	);
	await vB.page.locator(`[data-event="${richEventId}"] .edited-tag`).first().waitFor();
	insist(
		(await vB.page.locator(`[data-event="${richEventId}"]`).textContent())?.includes(`翠微新词${tag}`),
		"edited text not synced to B",
	);
	// Clear A's normal draft for clean subsequent steps
	await vA.page.locator("footer textarea").fill("");

	// Multi-device conflict (409 EDIT_CONFLICT)
	const vA2 = await openVisitor("晨露");
	contexts.push(vA2.ctx);
	await loginExisting(vA2.page, userA.email, userA.password);
	const conflictTarget = `冲突测试消息 ${tag}`;
	await sendText(vA.page, conflictTarget);
	const conflictRowA = vA.page.locator(".msg").filter({ hasText: conflictTarget }).last();
	const conflictId = await conflictRowA.getAttribute("data-event");
	await vA2.page.locator(`[data-event="${conflictId}"]`).waitFor();

	// Start editing on device2 first (captures old expectedEditId)
	await vA2.page.locator(`[data-event="${conflictId}"] .bubble`).click({ button: "right" });
	await vA2.page.locator(".msg-menu").getByRole("menuitem", { name: "编辑消息" }).click();
	await vA2.page.locator(".edit-bar textarea").fill(`设备二输入保留 ${tag}`);

	// Device1 saves an edit first
	await conflictRowA.locator(".bubble").click({ button: "right" });
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: "编辑消息" }).click();
	await vA.page.locator(".edit-bar textarea").fill(`设备一先保存 ${tag}`);
	await vA.page.locator(".edit-bar").getByRole("button", { name: "保存编辑" }).click();
	await vA.page.locator(".edit-bar").waitFor({ state: "detached" });

	// Device2 submits stale edit -> 409 conflict UI preserves input
	await vA2.page.locator(".edit-bar").getByRole("button", { name: "保存编辑" }).click();
	await vA2.page.locator(".edit-error").waitFor();
	insist(
		(await vA2.page.locator(".edit-bar textarea").inputValue()) === `设备二输入保留 ${tag}`,
		"device2 edit input not preserved on conflict",
	);
	// Capture degraded/conflict screenshot before resolving!
	await snap(vA2.page, "dev7-degraded-1440x900.png");
	await vA2.page.locator(".edit-bar").getByRole("button", { name: "确认覆盖" }).click();
	await vA2.page.locator(".edit-bar").waitFor({ state: "detached" });
	await vB.page.locator(`[data-event="${conflictId}"]`).filter({ hasText: `设备二输入保留 ${tag}` }).waitFor();
	evidence.checks.editAndConflict = "PASS";

	// 4. Full Threads + Draft Isolation + Deep-link + Root Redaction
	phase = "threads";
	await richRowA.locator(".bubble").click({ button: "right" });
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: /开启线程|查看线程/ }).click();
	await vA.page.locator(".thread-panel").waitFor();

	// Thread draft isolation vs main draft
	await vA.page.locator("footer > textarea").fill(`主频道草稿 ${tag}`);
	await vA.page.locator(".thread-composer textarea").fill(`线程草稿保留 ${tag}`);
	await wait(250);
	await vA.page.locator(".thread-panel").getByLabel("收起线程栏").click();
	insist((await vA.page.locator("footer > textarea").inputValue()) === `主频道草稿 ${tag}`, "main draft lost");
	await richRowA.locator(".bubble").click({ button: "right" });
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: /开启线程|查看线程/ }).click();
	await vA.page.locator(".thread-composer textarea").waitFor();
	insist(
		(await vA.page.locator(".thread-composer textarea").inputValue()) === `线程草稿保留 ${tag}`,
		"thread draft did not restore",
	);

	// Send thread reply 1 (plain) and reply 2 (explicit in-thread quote)
	const tReply1 = `线程首条回复：茶温建议 90 度 ${tag}`;
	await vA.page.locator(".thread-composer textarea").fill(tReply1);
	await vA.page.locator(".thread-send").click();
	const tItem1 = vA.page.locator(".thread-reply").filter({ hasText: tReply1 }).last();
	await tItem1.waitFor();
	const tReply1Id = await tItem1.getAttribute("data-thread-event");

	// B opens thread from root's thread badge on main timeline!
	const badgeB = vB.page.locator(`[data-event="${richEventId}"] .thread-badge`);
	await badgeB.waitFor();
	insist((await vB.page.locator("#stream .bubble").filter({ hasText: tReply1 }).count()) === 0, "thread reply duplicated into main timeline");
	await badgeB.click();
	await vB.page.locator(".thread-reply").filter({ hasText: tReply1 }).waitFor();

	// B quotes tReply1 inside thread via unified menu
	await vB.page.locator(".thread-reply").filter({ hasText: tReply1 }).locator(".mini-more").click();
	await vB.page.locator(".msg-menu").getByRole("menuitem", { name: "回复" }).click();
	const tReply2 = `线程引用回复：收到，已控温 ${tag} 🍵`;
	await vB.page.locator(".thread-composer textarea").fill(tReply2);
	await vB.page.locator(".thread-send").click();
	const tItem2 = vB.page.locator(".thread-reply").filter({ hasText: tReply2 }).last();
	await tItem2.waitFor();
	const tReply2Id = await tItem2.getAttribute("data-thread-event");

	// Wait for A to receive tReply2 in open thread panel, then capture 晨露 1440x900 screenshot!
	await vA.page.locator(".thread-reply").filter({ hasText: tReply2 }).waitFor();
	await vA.page.locator("footer > textarea").fill("");
	if ((await vA.page.locator(".fmt-bar").count()) === 0) {
		await vA.page.getByTitle("格式工具栏").click();
	}
	await snap(vA.page, "dev7-morning-1440x900.png");

	// Verify Matrix observer sees proper m.thread + is_falling_back semantics
	const rawThreadCheck = JSON.parse(
		admin(`const ext=await login();const r1=await ext(room('local')+'event/'+encodeURIComponent(${JSON.stringify(tReply1Id)}));const r2=await ext(room('local')+'event/'+encodeURIComponent(${JSON.stringify(tReply2Id)}));console.log(JSON.stringify({r1:r1.content['m.relates_to'],r2:r2.content['m.relates_to']}))`),
	);
	insist(rawThreadCheck.r1.rel_type === "m.thread" && rawThreadCheck.r1.is_falling_back === true, "r1 fallback wrong");
	insist(
		rawThreadCheck.r2.rel_type === "m.thread" &&
			rawThreadCheck.r2.is_falling_back === false &&
			rawThreadCheck.r2["m.in_reply_to"]?.event_id === tReply1Id,
		"r2 explicit quote wrong",
	);

	// Thread root redaction keeps replies readable
	const redRootText = `待撤回线程根消息 ${tag}`;
	await sendText(vA.page, redRootText);
	const redRootRow = vA.page.locator(".msg").filter({ hasText: redRootText }).last();
	const redRootId = await redRootRow.getAttribute("data-event");
	await redRootRow.locator(".bubble").click({ button: "right" });
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: "开启线程" }).click();
	await vA.page.locator(".thread-composer textarea").fill(`根撤回后仍可读的回复 ${tag}`);
	await vA.page.locator(".thread-send").click();
	await vA.page.locator(".thread-reply").filter({ hasText: `根撤回后仍可读的回复 ${tag}` }).waitFor();
	// Redact root via unified menu two-step confirmation
	await redRootRow.locator(".bubble").click({ button: "right" });
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: "撤回消息" }).click();
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: "再次点击确认撤回" }).click();
	await vA.page.locator(".thread-root-box").filter({ hasText: "原消息已撤回" }).waitFor();
	insist(
		(await vA.page.locator(".thread-reply").filter({ hasText: `根撤回后仍可读的回复 ${tag}` }).count()) === 1,
		"thread reply disappeared after root redact",
	);
	evidence.checks.threads = "PASS";

	// 5. Seed lobby + extra history for Cross-channel Search & Chinese Benchmark
	phase = "search-and-benchmark";
	// Send lobby message from A
	await vA.page.locator(".rooms").nth(1).click();
	await vA.page.locator("#stream").waitFor();
	await sendText(vA.page, `互联大厅检索翠微新词${tag} 🍵`);
	await vA.page.locator(".rooms").nth(0).click();
	await vA.page.locator("#stream").waitFor();

	// Seed 28 filler messages via gateway AS in local so early richEventId is pushed older
	admin(`const ext=await login();for(let i=1;i<=28;i++){await ext(room('local')+'send/m.room.message/'+crypto.randomUUID(),'PUT',{msgtype:'m.text',body:'茶席记录第'+i+'条 寻香问茶 '+${JSON.stringify(tag)}})}`);
	await wait(400);

	// Reload B so early messages are unloaded from B's initial page
	await vB.page.reload({ waitUntil: "domcontentloaded" });
	await vB.page.locator("#stream").waitFor();

	// Open SearchModal on B (流萤 night theme), benchmark cross-channel Chinese search!
	let searchReqs = 0;
	vB.page.on("request", (req) => {
		if (req.url().includes("/api/v1/search")) searchReqs++;
	});
	await vB.page.getByTitle("搜索消息").click();
	await vB.page.locator(".search-modal").waitFor();
	await vB.page.getByLabel("搜索范围").selectOption("all");
	await vB.page.getByLabel("搜索关键词").fill(`翠微新词${tag}`);
	const t0 = performance.now();
	await vB.page.locator(".search-submit").click();
	await vB.page.locator(".search-hit").first().waitFor();
	const firstBatchMs = Math.round(performance.now() - t0);
	const hitCount = await vB.page.locator(".search-hit").count();
	const metaText = await vB.page.locator(".search-meta").textContent();
	insist(hitCount >= 2, `Expected >=2 cross-channel hits, got ${hitCount}`);
	// Spoiler in search snippet must be masked!
	const allSnippets = await vB.page.locator(".search-hit-snippet").allTextContents();
	insist(!allSnippets.some((s) => s.includes(`白露秘方${tag}`)), "search snippet leaked spoiler!");

	// Capture 流萤 1440x900 screenshot with SearchModal open!
	await snap(vB.page, "dev7-night-1440x900.png");

	// Verify OLD pre-edit Chinese keyword returns 0 hits
	await vB.page.getByLabel("搜索关键词").fill(`青瓷旧词${tag}`);
	await vB.page.locator(".search-submit").click();
	await vB.page.locator(".search-state").filter({ hasText: /未找到|当前范围未命中/ }).waitFor();

	// Search thread reply keyword and jump directly into thread!
	await vB.page.getByLabel("搜索关键词").fill(`线程引用回复`);
	await vB.page.locator(".search-submit").click();
	const threadHit = vB.page.locator(".search-hit").filter({ hasText: `线程引用回复` }).first();
	await threadHit.waitFor();
	await threadHit.click();
	await vB.page.locator(".thread-panel").waitFor();
	await vB.page.locator(`.thread-reply.hit[data-thread-event="${tReply2Id}"]`).waitFor();
	// Return to search button restores search modal!
	await vB.page.getByRole("button", { name: "返回搜索" }).click();
	await vB.page.locator(".search-modal").waitFor();
	insist((await vB.page.getByLabel("搜索关键词").inputValue()) === "线程引用回复", "search state not preserved");
	await vB.page.keyboard.press("Escape");

	// Guest isolation check (local is guest-readable; lobby is guest-forbidden and MUST NOT leak)
	const vGuest = await openVisitor("晨露");
	contexts.push(vGuest.ctx);
	const guestSearch = await vGuest.page.evaluate(async (q) => {
		const r = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}&channels=all`);
		return { status: r.status, data: await r.json() };
	}, `翠微新词${tag}`);
	insist(guestSearch.status === 200, "guest search failed");
	insist(
		guestSearch.data.channels.every((c) => c.channelId === "local") &&
			guestSearch.data.items.every((i) => i.channelId === "local") &&
			!guestSearch.data.channels.some((c) => c.channelId === "lobby"),
		`guest search leaked lobby: ${JSON.stringify(guestSearch.data)}`,
	);

	evidence.benchmark = {
		query: `翠微新词${tag}`,
		scope: "all",
		hitCount,
		firstBatchMs,
		requests: searchReqs,
		metaText,
		oldKeywordHits: 0,
		guestLeakedForbiddenChannel: false,
	};
	evidence.checks.crossChannelSearch = "PASS";

	// 6. Responsive 720x900 (Unified Menu + Details) & 390x844 (Converged Mobile Actions)
	phase = "responsive-and-menu";
	await vA.page.setViewportSize({ width: 720, height: 900 });
	await wait(400);
	const latestMsgA = vA.page.locator(".msg").last();
	await latestMsgA.scrollIntoViewIfNeeded();
	await latestMsgA.locator(".more").first().click();
	await vA.page.locator(".msg-menu").waitFor();
	await snap(vA.page, "dev7-snapped-720x900.png");
	// Open Details sheet & verify no raw sensitive JSON or edit history
	await vA.page.locator(".msg-menu").getByRole("menuitem", { name: "消息详情" }).click();
	const detailsText = await vA.page.locator(".details-list").textContent();
	insist(detailsText?.includes("事件标识") && !detailsText?.includes("authorization"), "bad details sheet");
	await vA.page.keyboard.press("Escape");

	// Narrow 390x844: desktop-quick buttons hidden (only 1 discoverable More button)
	await vA.page.setViewportSize({ width: 390, height: 844 });
	await wait(400);
	const desktopQuickVisible = await latestMsgA.locator(".desktop-quick").first().isVisible().catch(() => false);
	insist(!desktopQuickVisible, "mobile cluttered desktop-quick icons still visible!");
	await snap(vA.page, "dev7-mobile-390x844.png");
	await vA.page.setViewportSize({ width: 1440, height: 900 });
	evidence.checks.unifiedMenuAndResponsive = "PASS";

	// 7. Deep-link to thread reply & unavailable deep-link unified hint
	phase = "deep-links";
	await vB.page.goto(
		`${origin}/os/chat/?channel=local&thread=${encodeURIComponent(richEventId)}&message=${encodeURIComponent(tReply2Id)}`,
		{ waitUntil: "domcontentloaded" },
	);
	await vB.page.locator(`.thread-reply.hit[data-thread-event="${tReply2Id}"]`).waitFor({ timeout: 20000 });

	await vB.page.goto(
		`${origin}/os/chat/?channel=local&message=${encodeURIComponent("$nonexistent_evt_dev7")}`,
		{ waitUntil: "domcontentloaded" },
	);
	await vB.page.locator("#net").filter({ hasText: "消息已撤回或不可访问" }).waitFor({ timeout: 20000 });
	evidence.checks.deepLinks = "PASS";

	// 8. Gateway restart recovery check
	phase = "gateway-restart";
	docker("restart", "-t", "2", gateway);
	await wait(3500);
	const afterRestart = `网关重启后实时恢复 ${tag}`;
	await vA.page.goto(`${origin}/os/chat/?channel=local`, { waitUntil: "domcontentloaded" });
	await vA.page.locator("#stream").waitFor();
	await vB.page.goto(`${origin}/os/chat/?channel=local`, { waitUntil: "domcontentloaded" });
	await vB.page.locator("#stream").waitFor();
	await sendText(vA.page, afterRestart);
	await vB.page.locator(".bubble").filter({ hasText: afterRestart }).waitFor({ timeout: 20000 });
	evidence.checks.gatewayRestartRecovery = "PASS";

	insist(vA.errors.length === 0 && vB.errors.length === 0, `pageerrors: ${JSON.stringify([vA.errors, vB.errors])}`);
	evidence.checks.zeroPageErrors = "PASS";
} finally {
	for (const c of contexts) await c.close().catch(() => {});
	await browser.close();
}

// 9. Post-exit immediate & post-grace /health/realtime sampling
evidence.health.immediateAfterExit = realtimeHealth();
console.log("HEALTH immediate:", JSON.stringify(evidence.health.immediateAfterExit));
await wait(35000);
evidence.health.afterGrace35s = realtimeHealth();
console.log("HEALTH afterGrace35s:", JSON.stringify(evidence.health.afterGrace35s));

writeFileSync(join(outDir, "dev7-evidence.json"), JSON.stringify(evidence, null, 2));
console.log("DEV7_E2E_ALL_PASS", JSON.stringify(evidence.checks));
