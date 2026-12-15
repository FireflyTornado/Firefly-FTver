// Run with a production preview already listening on port 4336.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	const cdp = await page.context().newCDPSession(page);
	await cdp.send("Network.enable");
	await cdp.send("Performance.enable");
	let requests = new Map();
	cdp.on("Network.requestWillBeSent", ({ requestId, request }) => {
		if (request.url.startsWith("http"))
			requests.set(requestId, { path: new URL(request.url).pathname });
	});
	cdp.on("Network.requestServedFromCache", ({ requestId }) => {
		const entry = requests.get(requestId);
		if (entry) entry.cache = true;
	});
	cdp.on("Network.responseReceivedExtraInfo", ({ requestId, statusCode }) => {
		const entry = requests.get(requestId);
		if (entry) entry.wireStatus = statusCode;
	});
	cdp.on("Network.responseReceived", ({ requestId, response }) => {
		const entry = requests.get(requestId);
		if (entry)
			Object.assign(entry, {
				status: response.status,
				encoding: response.headers["Content-Encoding"] ?? "identity",
				cache: entry.cache || response.fromDiskCache,
			});
	});
	cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
		const entry = requests.get(requestId);
		if (entry) entry.bytes = encodedDataLength;
	});
	function network(label) {
		const files = Array.from(requests.values());
		console.log(
			JSON.stringify({
				label,
				count: files.length,
				bytes: files.reduce((sum, f) => sum + (f.bytes ?? 0), 0),
				files,
			}),
		);
		requests = new Map();
	}
	async function metrics() {
		const { metrics } = await cdp.send("Performance.getMetrics");
		return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
	}
	await page.addInitScript(() => {
		localStorage.setItem("theme", "dark");
		// Record the first frame with an interactive desktop separately from wallpaper load.
		const sample = { wrongFrames: 0, ready: 0, wallpaper: 0 };
		Reflect.set(window, "desktopSample", sample);
		function observe() {
			const desktop = document.querySelector(".desktop");
			if (desktop && !desktop.classList.contains("dark")) sample.wrongFrames++;
			if (!sample.ready && document.querySelector(".dock [data-app=chat]"))
				sample.ready = performance.now();
			if (
				document
					.querySelector(".wallpaper")
					?.style.backgroundImage.startsWith("url(")
			) {
				sample.wallpaper = performance.now();
				return;
			}
			requestAnimationFrame(observe);
		}
		requestAnimationFrame(observe);
	});
	for (const pass of ["cold", "warm"]) {
		await page.goto("http://127.0.0.1:4336/chat/");
		await page.waitForFunction(
			() => Reflect.get(window, "desktopSample").wallpaper,
		);
		await page.waitForTimeout(500);
		console.log(
			pass,
			await page.evaluate(() => Reflect.get(window, "desktopSample")),
		);
		network(pass);
		const elapsed = await page.evaluate(async () => {
			const t = performance.now();
			document.querySelector(".bar [data-app=chat]").click();
			while (!document.querySelector(".chat input"))
				await new Promise(requestAnimationFrame);
			return performance.now() - t;
		});
		console.log("chat-frame-ms", elapsed);
		await page.locator(".window-host [data-wm-close]").click();
		await page.waitForTimeout(400);
		network("first-window");
	}
	const before = await metrics();
	await page.waitForTimeout(65000);
	const after = await metrics();
	console.log(
		"idle",
		JSON.stringify({
			seconds: after.Timestamp - before.Timestamp,
			mainThreadPercent:
				(100 * (after.TaskDuration - before.TaskDuration)) /
				(after.Timestamp - before.Timestamp),
			heapBefore: before.JSHeapUsedSize,
			heapAfter: after.JSHeapUsedSize,
		}),
	);
	network("idle");
	await page.locator(".bar [data-app=settings]").click();
	await page.waitForFunction(
		() =>
			Array.from(document.querySelectorAll(".papers img")).length === 4 &&
			Array.from(document.querySelectorAll(".papers img")).every(
				(i) => i.complete,
			),
	);
	network("thumbnails");
	for (const label of ["海风", "萤火之夜", "海风"]) {
		const old = await page
			.locator(".wallpaper")
			.evaluate((node) => node.style.backgroundImage);
		await page.getByRole("button", { name: label }).click();
		await page.waitForFunction(
			(previous) =>
				document.querySelector(".wallpaper").style.backgroundImage !== previous,
			old,
		);
		network(label);
	}
} finally {
	await browser.close();
}
