// Real Edge E2E & screenshot verification for Firefly v0.3.0.dev10 x tea-room-server v0.1.0-dev.12
// against isolated lab tea-fed-<labId>.
//
// Usage: node scripts/tea-dev10.mjs <labId> <cert.pem> [outDir]

import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const labId = process.argv[2] || "ff1012b";
const certPath = process.argv[3];
const outDir = resolve(process.argv[4] || "D:/Firefly-Desktop-Docs/desktop-v0.3.0.dev10");
if (!certPath)
	throw Error("Usage: node scripts/tea-dev10.mjs <labId> <cert.pem> [outDir]");
mkdirSync(outDir, { recursive: true });

const gateway = `tea-fed-${labId}-gateway-1`;
const docker = (...args) =>
	execFileSync("docker", args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
const inspect = JSON.parse(docker("inspect", gateway))[0];
if (
	inspect.Config.Labels["com.docker.compose.project"] !== `tea-fed-${labId}` ||
	!inspect.Config.Image.startsWith("tea-dev1-gateway:0.1.0-dev.12")
)
	throw Error(`Wrong federation lab image/project: ${inspect.Config.Image}`);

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
	timestamp: new Date().toISOString(),
	browser: browser.version(),
	image: inspect.Config.Image,
	imageId: inspect.Image,
	checks: {},
	screenshots: [],
};

async function openChat(theme, viewport = { width: 1440, height: 900 }) {
	const ctx = await browser.newContext({ viewport });
	const page = await ctx.newPage();
	page.setDefaultTimeout(25000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	await page.route("**/*", (route) => {
		const u = new URL(route.request().url());
		if (u.origin === origin || u.protocol === "blob:" || u.protocol === "data:")
			return route.continue();
		return route.abort();
	});
	await page.addInitScript(
		({ opts }) => {
			if (location.protocol === "https:" && !localStorage.getItem("firefly.tea.options.v1"))
				localStorage.setItem("firefly.tea.options.v1", JSON.stringify(opts));
		},
		{ opts: { theme } },
	);
	await page.goto(`${origin}/os/chat/?channel=local`, {
		waitUntil: "domcontentloaded",
	});
	await page.locator("#app").waitFor();
	return { ctx, page, errors };
}

try {
	// 1. Regular member (Alice) logs in, sends message, reports a message, confirms zero owner UI
	const aliceSession = await openChat("晨露", { width: 1440, height: 900 });
	const ap = aliceSession.page;
	await ap.locator("#guestbar input[type='email']").fill(`alice-${labId}@tea.test`);
	await ap.locator("#guestbar input[type='password']").fill("AlicePass123!");
	await ap.locator("#guestbar button").click();
	await ap.locator("textarea[aria-label='消息']").waitFor();

	// Ensure Alice does NOT see owner report button
	const aliceOwnerBtns = await ap.locator("button[aria-label='举报与应急管理']").count();
	insist(aliceOwnerBtns === 0, "Regular user saw owner report button!");
	evidence.checks.regularUserNoOwnerUi = true;

	// Alice sends two messages: one to be local-hidden, one to be Matrix-redacted
	const hideMarker = `浏览器本站隐藏演示_${Date.now()}`;
	const redactMarker = `浏览器Matrix撤回演示_${Date.now()}`;
	await ap.locator("textarea[aria-label='消息']").fill(hideMarker);
	await ap.locator("#send").click();
	await ap.locator(`.msg:has-text("${hideMarker}")`).waitFor();

	await wait(400);
	await ap.locator("textarea[aria-label='消息']").fill(redactMarker);
	await ap.locator("#send").click();
	await ap.locator(`.msg:has-text("${redactMarker}")`).waitFor();

	// Alice reports the hideMarker message via MessageMenu
	const targetRow = ap.locator(`.msg:has-text("${hideMarker}")`).first();
	await targetRow.locator("button[aria-label='消息操作']").click();
	await ap.locator(".msg-menu button:has-text('举报消息')").click();
	await ap.locator("section.sheet[aria-label='举报消息']").waitFor();
	await ap.locator("section.sheet textarea").fill("浏览器实测举报补充说明");
	await ap.locator("section.sheet button[type='submit']").click();
	await ap.locator("#toast:has-text('举报已提交')").waitFor();
	evidence.checks.memberSubmittedReportViaMenu = true;

	// 2. Brand-new member registers in local Waline, clicks instant-join button, and immediately gets image/file/voice tools!
	const freshEmail = `newcomer-${Date.now()}@tea.test`;
	const daveSession = await openChat("晨露", { width: 1440, height: 900 });
	const dp = daveSession.page;
	await dp.evaluate(async (email) => {
		await fetch("/api/user", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				email,
				password: "NewPass123!",
				display_name: "新入茶友",
				url: "",
			}),
		});
	}, freshEmail);
	await dp.locator("#guestbar input[type='email']").fill(freshEmail);
	await dp.locator("#guestbar input[type='password']").fill("NewPass123!");
	await dp.locator("#guestbar button").click();
	await dp.locator(".consent .join-now-btn").waitFor();
	await dp.locator(".consent .join-now-btn").click();
	await dp.locator("button[aria-label='发送图片']").waitFor();
	await dp.locator("button[aria-label='发送文件']").waitFor();
	await dp.locator("button[aria-label='录制语音']").waitFor();
	evidence.checks.instantJoinUnlocksMediaToolsImmediately = true;
	await daveSession.ctx.close();

	// 3. Verified Owner (Desktop 1440x900)
	const ownerSession = await openChat("晨露", { width: 1440, height: 900 });
	const op = ownerSession.page;
	await op.locator("#guestbar input[type='email']").fill(`owner-${labId}@tea.test`);
	await op.locator("#guestbar input[type='password']").fill("OwnerPass123!");
	await op.locator("#guestbar button").click();
	await op.locator("button[aria-label='举报与应急管理']").waitFor();

	// Open Pending Reports & Emergency Switches sheet
	await op.locator("button[aria-label='举报与应急管理']").click();
	await op.locator("section.sheet[aria-label='待处理举报']").waitFor();
	await op.locator(".report-item").first().waitFor();
	const reportSheetText = await op.locator("section.sheet").innerText();
	insist(reportSheetText.includes("邮件提醒未配置"), "Missing explicit unconfigured mail warning");
	insist(!reportSheetText.includes(hideMarker), "Report sheet leaked original chat text!");
	await op.locator(".gov-switches summary").click();
	const repShot = join(outDir, "dev10-owner-reports-1440x900.png");
	await op.screenshot({ path: repShot });
	evidence.screenshots.push(repShot);
	evidence.checks.ownerReportsSheetAndMailWarningVerified = true;
	await op.locator("section.sheet button[aria-label='收起']").click();

	// Open Alice's MemberCard from the roster -> click 禁言 -> verify confirmation dialog defaults to 整个本站茶室
	await op.locator("#panel .roster:has-text('茶友小露')").first().click();
	await op.locator("#profile .owner-mod-box").waitFor();
	await op.locator("#profile .owner-mod-actions button:has-text('禁言')").first().click();
	await op.locator("section.sheet[aria-label='管理确认']").waitFor();
	const defaultScopeChecked = await op
		.locator("section.sheet input[name='modScope'][value='site']")
		.isChecked();
	insist(defaultScopeChecked, "Moderation dialog did not default to site scope!");
	const modShot = join(outDir, "dev10-moderation-confirm-1440x900.png");
	await op.screenshot({ path: modShot });
	evidence.screenshots.push(modShot);
	evidence.checks.moderationDialogDefaultSiteScopeVerified = true;
	await op.locator("section.sheet button[aria-label='收起']").click();

	// Hide hideMarker locally -> triggers Owner Reverify -> test FAILED reverify does NOT interrupt chat -> valid reverify succeeds!
	await op.locator(`.msg:has-text("${hideMarker}") button[aria-label='消息操作']`).first().click();
	await op.locator(".msg-menu button:has-text('本站隐藏消息')").click();
	await op.locator("section.sheet[aria-label='管理确认']").waitFor();
	await op.locator("section.sheet input[type='text']").fill("桌面端本站隐藏测试");
	await op.locator("section.sheet button[type='submit']").click();

	// Should prompt for owner re-verification
	await op.locator("section.sheet[aria-label='站长身份复核']").waitFor();
	// Try wrong password first -> rejected cleanly without dropping chat!
	await op.locator("section.sheet input[type='email']").fill(`owner-${labId}@tea.test`);
	await op.locator("section.sheet input[type='password']").fill("WrongPass999!");
	await op.locator("section.sheet button[type='submit']").click();
	await op.locator("section.sheet .gov-err").waitFor();
	insist(
		(await op.locator("#guestbar").count()) === 0,
		"Failed reverify wrongly logged out the owner!",
	);
	evidence.checks.failedReverifyUiDidNotInterruptChat = true;

	// Now submit correct password -> auto-completes local hide!
	await op.locator("section.sheet input[type='password']").fill("OwnerPass123!");
	await op.locator("section.sheet button[type='submit']").click();
	await op.locator(".sys.hidden-msg").first().waitFor();

	// Now trigger Matrix Redact on redactMarker -> renders distinctly as 消息已撤回
	await op.locator(`.msg:has-text("${redactMarker}") button[aria-label='消息操作']`).first().click();
	await op.locator(".msg-menu button:has-text('Matrix 撤回消息')").click();
	await op.locator("section.sheet[aria-label='管理确认']").waitFor();
	await op.locator("section.sheet input[type='text']").fill("桌面端 Matrix 撤回测试");
	await op.locator("section.sheet button[type='submit']").click();
	await op.locator(`.msg:has-text("${redactMarker}")`).waitFor({ state: "detached" });
	await op.locator(".sys:has-text('消息已撤回')").first().waitFor();

	// Verify Alice's browser ALSO receives live WS hide AND live WS Matrix redaction (zero original text!)
	await ap.locator(`.msg:has-text("${hideMarker}")`).waitFor({ state: "detached" });
	await ap.locator(`.msg:has-text("${redactMarker}")`).waitFor({ state: "detached" });
	await ap.locator(".sys.hidden-msg").first().waitFor();
	const aliceStreamText = await ap.locator("#stream").innerText();
	insist(!aliceStreamText.includes(hideMarker), "Hidden text still visible in regular member stream!");
	insist(!aliceStreamText.includes(redactMarker), "Redacted text still visible in regular member stream!");
	evidence.checks.hideVsRedactDistinctOnBothClients = true;

	const diffShot = join(outDir, "dev10-hide-vs-redact-1440x900.png");
	await op.screenshot({ path: diffShot });
	evidence.screenshots.push(diffShot);

	// 4. Narrow / Mobile viewport (390x844) screenshot & overflow check
	await op.setViewportSize({ width: 390, height: 844 });
	await wait(400);
	const mobileOverflow = await op.evaluate(
		() => document.documentElement.scrollWidth > window.innerWidth + 2,
	);
	insist(!mobileOverflow, "Horizontal overflow on 390x844 mobile viewport");
	const mobShot = join(outDir, "dev10-mobile-390x844.png");
	await op.screenshot({ path: mobShot });
	evidence.screenshots.push(mobShot);
	evidence.checks.mobile390NoOverflow = true;

	insist(aliceSession.errors.length === 0, `Alice page errors: ${aliceSession.errors}`);
	insist(ownerSession.errors.length === 0, `Owner page errors: ${ownerSession.errors}`);
	evidence.checks.zeroPageErrors = true;

	await aliceSession.ctx.close();
	await ownerSession.ctx.close();
	writeFileSync(
		join(outDir, "dev10-evidence.json"),
		`${JSON.stringify(evidence, null, 2)}\n`,
	);
	console.log("FIREFLY DEV10 BROWSER VERIFICATION PASSED ->", outDir);
} finally {
	await browser.close();
}
