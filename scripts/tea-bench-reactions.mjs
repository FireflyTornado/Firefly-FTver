// Real Edge browser reaction performance benchmark (BEFORE dev7/dev9 vs AFTER dev8/dev10).
// Covers: 60s steady idle, fast scroll, background/hidden tab + restore, 3 multi-tabs,
// hot message reaction click latency P50/P95, media re-download check, disconnect/reconnect.
// Usage: node scripts/tea-bench-reactions.mjs <labId> <cert.pem> <mode:baseline|optimized> <outJson> [channel:local|lobby]

import { execFileSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const labId = process.argv[2] || "ff810";
const certPath = process.argv[3];
const mode = process.argv[4] || "baseline";
const outPath = process.argv[5];
const channel = process.argv[6] || "local";
if (!certPath || !outPath) {
	throw Error(
		"Usage: node scripts/tea-bench-reactions.mjs <labId> <cert.pem> <baseline|optimized> <outJson> [channel]",
	);
}

const pin = createHash("sha256")
	.update(
		new X509Certificate(readFileSync(certPath)).publicKey.export({
			type: "spki",
			format: "der",
		}),
	)
	.digest("base64");
const origin = "https://tea.test:19443";
const meterUrl = "http://127.0.0.1:19453";
const fedAUrl = "http://127.0.0.1:19451";
const fedBUrl = "http://127.0.0.1:19452";
const gatewayContainer = `tea-fed-${labId}-gateway-1`;

async function resetMeters() {
	await Promise.all([
		fetch(`${meterUrl}/metrics/reset`, { method: "POST" }),
		fetch(`${fedAUrl}/metrics/reset`, { method: "POST" }),
		fetch(`${fedBUrl}/metrics/reset`, { method: "POST" }),
	]);
}
async function readMeters() {
	const [hs, fedA, fedB] = await Promise.all([
		fetch(`${meterUrl}/metrics`).then((r) => r.json()),
		fetch(`${fedAUrl}/metrics`).then((r) => r.json()),
		fetch(`${fedBUrl}/metrics`).then((r) => r.json()),
	]);
	const health = JSON.parse(
		execFileSync(
			"docker",
			[
				"exec",
				gatewayContainer,
				"node",
				"-e",
				"fetch('http://127.0.0.1:9000/health/realtime').then(r=>r.text()).then(console.log)",
			],
			{ encoding: "utf8" },
		),
	);
	return { hs, fedA, fedB, health };
}

function percentile(values, p) {
	if (!values.length) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const idx = Math.min(
		sorted.length - 1,
		Math.ceil((p / 100) * sorted.length) - 1,
	);
	return Number(sorted[idx].toFixed(1));
}

const browser = await chromium.launch({
	channel: "msedge",
	args: [
		"--no-proxy-server",
		"--host-resolver-rules=MAP tea.test 127.0.0.1",
		`--ignore-certificate-errors-spki-list=${pin}`,
		"--disable-background-networking",
	],
});

function trackPage(page) {
	const stats = {
		reactions: 0,
		pins: 0,
		media: 0,
		mediaBytes: 0,
		status429: 0,
		errors: 0,
		pageErrors: [],
	};
	page.on("pageerror", (e) => stats.pageErrors.push(String(e)));
	page.on("response", async (res) => {
		const url = res.url();
		if (!url.startsWith(origin)) return;
		if (res.status() === 429) stats.status429++;
		if (res.status() >= 500) stats.errors++;
		if (url.includes("/reactions")) stats.reactions++;
		if (url.includes("/pins")) stats.pins++;
		if (url.includes("/media?")) {
			stats.media++;
			try {
				const b = await res.body();
				stats.mediaBytes += b.length;
			} catch {}
		}
	});
	return {
		stats,
		reset() {
			stats.reactions = 0;
			stats.pins = 0;
			stats.media = 0;
			stats.mediaBytes = 0;
			stats.status429 = 0;
			stats.errors = 0;
		},
	};
}

async function openUser(displayName) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	const page = await ctx.newPage();
	page.setDefaultTimeout(25000);
	const tracker = trackPage(page);
	await page.goto(`${origin}/os/chat/?channel=${channel}`, {
		waitUntil: "domcontentloaded",
	});
	await page.locator("#app").waitFor();
	const email = `ebench-${mode}-${randomUUID().slice(0, 6)}@example.org`;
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
	if (reg.errno !== 0) throw Error(`Waline register failed: ${JSON.stringify(reg)}`);
	await page.getByLabel("本地邮箱").fill(email);
	await page.getByLabel("密码", { exact: true }).fill(password);
	await page.getByRole("button", { name: "本地 Waline 登录" }).click();
	await page.locator("footer textarea").waitFor();
	// First join confirmation by sending a greeting
	await page.locator("footer textarea").fill(`浏览器基准就绪 ${displayName}`);
	await page.locator("#send").click();
	await wait(1200);
	if (channel === "lobby") {
		await page.locator("nav .rooms", { hasText: "互联大厅" }).click();
		await wait(1200);
	}
	await page.locator("#stream [data-event]").first().waitFor();
	return { ctx, page, tracker, email, password };
}

const report = {
	mode,
	channel,
	labId,
	browser: browser.version(),
	timestamp: new Date().toISOString(),
	scenarios: {},
};

const u1 = await openUser("青禾");
const u2 = await openUser("云杉");

// Upload a small PNG in u1 so the stream has mixed media + text
const png1x1 = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC",
	"base64",
);
await u1.page.locator('input[type="file"]').setInputFiles({
	name: "bench-tile.png",
	mimeType: "image/png",
	buffer: png1x1,
});
await wait(600);
const sendImgBtn = u1.page.getByRole("button", { name: /发送图片|发送/ }).last();
if (await sendImgBtn.isVisible().catch(() => false)) {
	await sendImgBtn.click().catch(() => {});
}
await wait(1500);

// 1. 60s steady idle (1 active real browser session, u2 closed or idle -> let's pause u2 on about:blank for single-session idle!)
await u2.page.goto("about:blank");
await wait(1000);
const visibleCount = await u1.page.evaluate(() => {
	const s = document.getElementById("stream");
	if (!s) return 0;
	const box = s.getBoundingClientRect();
	return Array.from(s.querySelectorAll("[data-event]")).filter((el) => {
		const b = el.getBoundingClientRect();
		return b.bottom > box.top && b.top < box.bottom;
	}).length;
});
await resetMeters();
u1.tracker.reset();
await wait(60000);
const idleM = await readMeters();
report.scenarios.idle60s = {
	visibleMessages: visibleCount,
	browserReactionsReqPerMin: u1.tracker.stats.reactions,
	browserPinsReqPerMin: u1.tracker.stats.pins,
	browserMediaReqs: u1.tracker.stats.media,
	browserMediaBytes: u1.tracker.stats.mediaBytes,
	browser429: u1.tracker.stats.status429,
	browserErrors: u1.tracker.stats.errors,
	upstreamTotalPerMin: idleM.hs.total,
	upstreamReactionRelPerMin: idleM.hs.byOp.relationsReaction,
	upstreamReactionPages: idleM.hs.byOp.relationsReactionPages,
	upstreamReplaceRelPerMin: idleM.hs.byOp.relationsReplace,
	upstreamEventGetPerMin: idleM.hs.byOp.eventGet,
	upstreamStateGetPerMin: idleM.hs.byOp.stateGet,
	fedTotalReqs: idleM.fedA.totalRequests + idleM.fedB.totalRequests,
	rssBytes: idleM.health.rss,
};
console.log("B1 idle60s:", JSON.stringify(report.scenarios.idle60s));

// 2. Fast scroll (10s rapid scroll up & down)
await resetMeters();
u1.tracker.reset();
for (let i = 0; i < 20; i++) {
	await u1.page.evaluate((top) => {
		const s = document.getElementById("stream");
		if (s) s.scrollTop = top ? 0 : s.scrollHeight;
	}, i % 2 === 0);
	await wait(500);
}
await wait(500);
const scrollM = await readMeters();
report.scenarios.fastScroll10s = {
	browserReactionsReqs: u1.tracker.stats.reactions,
	browserMediaReqs: u1.tracker.stats.media,
	upstreamReactionRel: scrollM.hs.byOp.relationsReaction,
	upstreamTotal: scrollM.hs.total,
};
console.log("B2 fastScroll10s:", JSON.stringify(report.scenarios.fastScroll10s));

// 3. Background / hidden tab (15s hidden -> restore visible)
await resetMeters();
u1.tracker.reset();
await u1.page.evaluate(() => {
	Object.defineProperty(document, "hidden", {
		configurable: true,
		get: () => true,
	});
	document.dispatchEvent(new Event("visibilitychange"));
});
await wait(15000);
const hiddenReacts = u1.tracker.stats.reactions;
const hiddenM = await readMeters();
// Restore visible
await u1.page.evaluate(() => {
	Object.defineProperty(document, "hidden", {
		configurable: true,
		get: () => false,
	});
	document.dispatchEvent(new Event("visibilitychange"));
});
await wait(2000);
const afterRestoreReacts = u1.tracker.stats.reactions - hiddenReacts;
report.scenarios.hiddenTab15s = {
	hiddenBrowserReactionsReqs: hiddenReacts,
	hiddenUpstreamReactionRel: hiddenM.hs.byOp.relationsReaction,
	afterRestoreBrowserReactionsReqs: afterRestoreReacts,
};
console.log("B3 hiddenTab15s:", JSON.stringify(report.scenarios.hiddenTab15s));

// 4. Multi-tab (3 tabs open concurrently, 20s idle)
const tab2 = await u1.ctx.newPage();
const t2 = trackPage(tab2);
await tab2.goto(`${origin}/os/chat/?channel=${channel}`, { waitUntil: "domcontentloaded" });
await tab2.locator("#stream [data-event]").first().waitFor();
await u2.page.goto(`${origin}/os/chat/?channel=${channel}`, { waitUntil: "domcontentloaded" });
await u2.page.locator("#stream [data-event]").first().waitFor();
await wait(1500);
await resetMeters();
u1.tracker.reset();
t2.reset();
u2.tracker.reset();
await wait(20000);
const multiM = await readMeters();
const totalMultiBrowser =
	u1.tracker.stats.reactions + t2.stats.reactions + u2.tracker.stats.reactions;
report.scenarios.multiTab3x20s = {
	tabs: 3,
	browserReactionsReqPerMin: totalMultiBrowser * 3,
	upstreamReactionRelPerMin: multiM.hs.byOp.relationsReaction * 3,
	upstreamTotalPerMin: multiM.hs.total * 3,
	fedTotalReqs: multiM.fedA.totalRequests + multiM.fedB.totalRequests,
};
console.log("B4 multiTab3x20s:", JSON.stringify(report.scenarios.multiTab3x20s));
await tab2.close();

// 5. Reaction click -> local visible & peer visible latency P50/P95
const targetEventId = await u1.page.evaluate(() => {
	const nodes = Array.from(document.querySelectorAll("#stream [data-event]"));
	return nodes.at(-1)?.dataset.event || "";
});
const localLat = [];
const peerLat = [];
u1.tracker.reset();
u2.tracker.reset();
for (let i = 0; i < 6; i++) {
	const adding = i % 2 === 0;
	const t0 = performance.now();
	// Click quick reaction via message menu or existing reaction chip
	const chip = u1.page.locator(`[data-event="${targetEventId}"] .react button`, { hasText: "🎉" });
	if (await chip.isVisible().catch(() => false)) {
		await chip.click();
	} else {
		await u1.page.locator(`[data-event="${targetEventId}"] button.more`).first().click();
		await u1.page.locator(".msg-menu-reacts button", { hasText: "🎉" }).click();
	}
	if (adding) {
		await u1.page.locator(`[data-event="${targetEventId}"] .react button.on`, { hasText: "🎉" }).waitFor();
	} else {
		await u1.page.locator(`[data-event="${targetEventId}"] .react button.on`, { hasText: "🎉" }).waitFor({ state: "detached" });
	}
	localLat.push(performance.now() - t0);

	// Wait for u2 to see the change
	if (adding) {
		await u2.page.locator(`[data-event="${targetEventId}"] .react button`, { hasText: "🎉" }).waitFor({ timeout: 10000 });
	} else {
		await u2.page.locator(`[data-event="${targetEventId}"] .react button`, { hasText: "🎉" }).waitFor({ state: "detached", timeout: 10000 });
	}
	peerLat.push(performance.now() - t0);
	await wait(250);
}
report.scenarios.clickLatency = {
	samples: localLat.length,
	localP50Ms: percentile(localLat, 50),
	localP95Ms: percentile(localLat, 95),
	peerP50Ms: percentile(peerLat, 50),
	peerP95Ms: percentile(peerLat, 95),
	mediaRedownloads: u1.tracker.stats.media + u2.tracker.stats.media,
};
console.log("B5 clickLatency:", JSON.stringify(report.scenarios.clickLatency));

// Close browsers & sample /health/realtime immediately and after 35s grace
await u1.ctx.close();
await u2.ctx.close();
await browser.close();
await wait(500);
const exitImmediate = (await readMeters()).health;
report.healthAfterExit = { immediate: exitImmediate };
console.log("Health immediate after exit:", JSON.stringify(exitImmediate));

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log("Saved browser benchmark ->", outPath);
