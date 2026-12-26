import { expect, type Page, test } from "@playwright/test";

const key = "firefly.desktop.preferences";
const task = (page: Page, id: string) =>
	page.locator(`.bar [data-app="${id}"]`);
const win = (page: Page) => page.locator(".window-host");
async function enter(page: Page) {
	await page.goto("/os/");
	await expect(task(page, "chat")).toBeVisible();
}
const stored = (page: Page) =>
	page.evaluate((k) => localStorage.getItem(k), key);
test.describe("RC compatibility", () => {
	test("two tabs merge edits, propagate reset and preserve unknown versions", async ({
		page,
		context,
	}) => {
		const other = await context.newPage();
		for (const p of [page, other]) {
			await enter(p);
			await task(p, "settings").click();
		}
		const slider = other.getByRole("slider");
		await Promise.all([page.getByLabel("松绿").click(), slider.fill("60")]);
		await expect(page.getByRole("slider")).toHaveValue("60");
		await expect(other.getByLabel("松绿")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(JSON.parse((await stored(page)) ?? "null").values).toEqual({
			brightness: 60,
			accent: "松绿",
		});
		await page.locator(".settings nav").getByText("系统").click();
		await page.getByText("恢复默认设置", { exact: true }).click();
		await page.getByText("确认恢复", { exact: true }).click();
		await expect(slider).toHaveValue("100");
		await expect(other.getByLabel("靛蓝")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(await stored(other)).toBeNull();
		const future = JSON.stringify({ version: 2, values: { future: true } });
		await other.evaluate(([k, v]) => localStorage.setItem(k, v), [key, future]);
		await page.getByText("恢复默认设置", { exact: true }).click();
		await page.getByText("确认恢复", { exact: true }).click();
		await other.getByLabel("松绿").click();
		await other.reload();
		expect(await stored(page)).toBe(future);
	});
	test("clearing the last color override preserves another tab's pending slider", async ({
		page,
		context,
	}) => {
		const other = await context.newPage();
		for (const p of [page, other]) {
			await enter(p);
			await task(p, "settings").click();
		}
		await page.getByLabel("松绿").click();
		await expect(other.getByLabel("松绿")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await other.clock.install();
		await other.clock.pauseAt(new Date(Date.now() + 2000));
		await other.getByRole("slider").fill("45");
		await page.getByLabel("靛蓝").click();
		await expect(other.getByLabel("靛蓝")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await other.clock.fastForward(300);
		await expect(page.getByRole("slider")).toHaveValue("45");
	});
	test("legacy order appends newly registered apps and keeps explicit pins", async ({
		page,
	}) => {
		await enter(page);
		await page.evaluate(
			(k) =>
				localStorage.setItem(
					k,
					JSON.stringify({
						version: 1,
						values: {
							order: ["settings", "removed", "chat", "chat"],
							taskPins: ["settings", "chat", "removed"],
						},
					}),
				),
			key,
		);
		await page.reload();
		await expect(task(page, "about")).toHaveCount(0);
		await page.locator(".shortcuts").getByText("关于").dblclick();
		await expect(page.locator(".dock [data-app]")).toHaveCount(3);
		expect(
			await page
				.locator(".dock [data-app]")
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-app"))),
		).toEqual(["settings", "chat", "about"]);
	});
	test("touch-sized chat, keyboard viewport, rotation and menus", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("http://127.0.0.1:4337/os/");
		await page.locator(".shortcuts").getByText("茶室").click();
		const input = page.getByRole("textbox", { name: "消息" });
		await input.fill("茶室输入测试");
		for (const [width, height] of [
			[390, 440],
			[844, 390],
			[390, 844],
		]) {
			await page.setViewportSize({ width, height });
			await expect
				.poll(() =>
					input.evaluate(
						(el) =>
							el.getBoundingClientRect().bottom <=
							(document.querySelector(".bar")?.getBoundingClientRect().top ??
								0),
					),
				)
				.toBe(true);
			await expect(input).toHaveValue("茶室输入测试");
			await expect(page.locator(".bar")).toBeInViewport({ ratio: 1 });
		}
		await input.press("Enter");
		await expect(page.getByRole("log")).toContainText("茶室输入测试");
		await task(page, "chat").click({ button: "right" });
		await expect(page.getByRole("menu")).toBeInViewport({ ratio: 1 });
		await page.keyboard.press("Escape");
		await page.locator(".start").click();
		await expect(page.locator(".menu")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.locator(".start")).toBeFocused();
	});
	test("snap, maximize, restore, show desktop, focus and theme", async ({
		page,
	}) => {
		await page.addInitScript(() => localStorage.setItem("theme", "system"));
		await page.emulateMedia({ colorScheme: "dark" });
		await enter(page);
		await expect(page.locator(".desktop")).toHaveClass(/dark/);
		await task(page, "chat").click();
		const chat = page.getByRole("dialog", { name: "茶室" });
		await chat.locator("header").hover({ position: { x: 140, y: 20 } });
		await page.mouse.down();
		await page.mouse.move(1, 310, { steps: 10 });
		await page.mouse.up();
		await expect(chat).toHaveAttribute("data-wm-stage", "snapped");
		await chat.getByLabel("最大化").click();
		await expect(chat).toHaveAttribute("data-wm-stage", "maximized");
		await chat.getByLabel("还原").click();
		await expect(chat).toHaveAttribute("data-wm-stage", "snapped");
		await task(page, "about").click();
		for (let i = 0; i < 2; i++) await page.locator(".show-desktop").click();
		await expect(task(page, "about")).toHaveAttribute("aria-pressed", "true");
		await expect(chat).toHaveAttribute("data-wm-stage", "snapped");
		await page.emulateMedia({ colorScheme: "light" });
		await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
		await expect(page.locator(".exit-copy")).toHaveCount(0);
	});
});

// Rapid cycles intentionally interrupt running animations. Real mouse paths are
// exercised separately for snapping, and the functional suite covers hit tests.
test("RC endurance and deterministic mixed workload", async ({
	page,
	browserName,
}) => {
	test.skip(browserName !== "chromium", "Chromium CDP memory sampling");
	test.setTimeout(240000);
	const errors: string[] = [];
	page.on("pageerror", (err) => errors.push(err.message));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	// 生产茶室已默认开放：关闭后台驻留以便压测窗口真实关闭/销毁路径，并向离线回环提供确定性空响应。
	await page.addInitScript(() => {
		localStorage.setItem(
			"firefly.tea.options.v1",
			JSON.stringify({ background: false }),
		);
		localStorage.setItem("firefly.tea.explicit-logout", "1");
	});
	await page.route("https://chat.nightbugclub.cn/api/v1/**", async (route) => {
		const url = route.request().url();
		const body = url.endsWith("/tea")
			? { membership: "guest" }
			: url.endsWith("/channels")
				? []
				: url.endsWith("/directory")
					? { joinGuideUrl: "", sites: [] }
					: {};
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify(body),
		});
	});
	await enter(page);
	const session = await page.context().newCDPSession(page);
	async function sample(label: string) {
		await expect(page.locator(".exit-copy")).toHaveCount(0);
		await page.waitForTimeout(300);
		await session.send("HeapProfiler.collectGarbage");
		const { usedSize } = await session.send("Runtime.getHeapUsage");
		const counters = await session.send("Memory.getDOMCounters");
		const live = await page.locator("*").count();
		console.log(JSON.stringify({ label, usedSize, live, ...counters }));
		return live;
	}
	async function cycles(action: string, count: number, seed = 1) {
		const result = await page.evaluate(
			async ({ action, count, seed }) => {
				let random = seed;
				const get = (q: string) => document.querySelector<HTMLElement>(q);
				const click = (q: string) => {
					const node = get(q);
					if (!node) throw Error(q);
					node.click();
				};
				const next = () =>
					new Promise<void>((resolve) => setTimeout(resolve, 0));
				const ids = ["chat", "settings", "about"];
				const chat = ".dock [data-app=chat]";
				const active = ".window-host[data-wm-focused]";
				const minimized = ".window-host[data-wm-stage=minimized]";
				const start = performance.now();
				for (let i = 0; i < count; i++) {
					switch (action) {
						case "open":
							click(chat);
							await next();
							click(`${active} [data-wm-close]`);
							break;
						case "minimize":
							click(chat);
							await next();
							if (!get(minimized)) throw Error("minimize");
							click(chat);
							break;
						case "maximize":
							click(`${active} [data-wm-maximize]`);
							await next();
							if (!get(".window-host[data-wm-stage=maximized]"))
								throw Error("maximize");
							click(`${active} [data-wm-maximize]`);
							break;
						case "show":
							click(".show-desktop");
							await next();
							if (document.querySelectorAll(minimized).length !== 3)
								throw Error("show desktop");
							click(".show-desktop");
							break;
						case "start":
							click(".start");
							await next();
							if (!get(".menu")) throw Error("start");
							click(".start");
							break;
						case "menu":
							get(chat)?.dispatchEvent(
								new MouseEvent("contextmenu", {
									bubbles: true,
									cancelable: true,
								}),
							);
							await next();
							if (!get(".context")) throw Error("context");
							window.dispatchEvent(
								new KeyboardEvent("keydown", { key: "Escape" }),
							);
							break;
						case "settings":
							click(
								i % 2
									? ".settings [aria-label=靛蓝]"
									: ".settings [aria-label=松绿]",
							);
							break;
						case "mixed": {
							random = (1664525 * random + 1013904223) >>> 0;
							const choice = random % 9;
							if (choice === 8) click(".show-desktop");
							else if (choice >= 5 && get(active))
								click(
									active +
										(choice === 5
											? " [data-wm-close]"
											: choice === 6
												? " [data-wm-minimize]"
												: " [data-wm-maximize]"),
								);
							else click(`.dock [data-app=${ids[random % 3]}]`);
							break;
						}
					}
					await next();
					const nodes = Array.from(document.querySelectorAll(".window-host"));
					if (
						new Set(
							nodes.map((n) => n.querySelector("[data-wm-title]")?.textContent),
						).size !== nodes.length
					)
						throw Error("duplicate");
					const focused = document.querySelectorAll(active).length;
					if (
						focused > 1 ||
						focused !==
							document.querySelectorAll(".dock [aria-pressed=true]").length
					)
						throw Error("focus mismatch");
					if (
						get(active)?.getAttribute("data-wm-window") !==
						get(".dock [aria-pressed=true]")?.getAttribute("data-task")
					)
						throw Error("wrong task");
					if (action === "open" && nodes.length) throw Error("close");
					if (
						(action === "minimize" || action === "maximize") &&
						!get(`${active}[data-wm-stage="normal"]`)
					)
						throw Error("stage");
					if (
						action === "show" &&
						document.querySelectorAll(".window-host:not([hidden])").length !== 3
					)
						throw Error("restore");
					if (get(".menu,.context")) throw Error("menu leak");
				}
				return Math.round(performance.now() - start);
			},
			{ action, count, seed },
		);
		console.log(action, count, result);
	}
	async function closeAll() {
		for (let i = 0; i < 3; i++) {
			if (!(await page.locator(".dock .running").count())) break;
			const id = await page
				.locator(".dock .running")
				.first()
				.getAttribute("data-app");
			if (!id) break;
			const el = task(page, id);
			if ((await el.getAttribute("aria-pressed")) !== "true") await el.click();
			await page
				.locator(".window-host[data-wm-focused] [data-wm-close]")
				.click();
		}
		await expect(win(page)).toHaveCount(0);
	}
	const base = await sample("initial");
	const baseBody = await page.locator("body *").count();
	await cycles("open", 100);
	const opened = await sample("opened");
	// 首次动态加载生产 LiveRoom chunk 仅向 <head> 一次性注入样式 <link>；验证 <body> 零残留且后续 2500 次混合操作零增长。
	expect(await page.locator("body *").count()).toBe(baseBody);
	await task(page, "chat").click();
	await cycles("minimize", 100);
	await cycles("maximize", 100);
	for (let i = 0; i < 50; i++) {
		await win(page)
			.locator("header")
			.hover({ position: { x: 140, y: 20 } });
		await page.mouse.down();
		await page.mouse.move(i % 2 ? 1279 : 1, 300, { steps: 4 });
		await page.mouse.up();
		await expect(win(page)).toHaveAttribute("data-wm-stage", "snapped");
		await expect
			.poll(async () => (await win(page).boundingBox())?.x)
			.toBe(i % 2 ? 640 : 0);
	}
	await task(page, "about").click();
	await task(page, "settings").click();
	await cycles("show", 50);
	await cycles("start", 100);
	await cycles("menu", 100);
	await cycles("settings", 100);
	for (let i = 0; i < 30; i++) {
		await page.setViewportSize({ width: 390, height: 844 });
		await expect
			.poll(
				async () =>
					(await page.locator(".window-host[data-wm-focused]").boundingBox())
						?.width,
			)
			.toBe(390);
		await page.setViewportSize({ width: 1280, height: 720 });
		await expect
			.poll(
				async () =>
					(await page.locator(".window-host[data-wm-focused]").boundingBox())
						?.width,
			)
			.toBe(736);
	}
	await closeAll();
	// wmkit allocates a single reusable snap preview on the first drag.
	const preview = page.locator("[data-wm-snap-preview]");
	await expect(preview).toHaveCount(1);
	await expect(preview).toBeHidden();
	expect(await sample("cycles")).toBe(opened + 1);
	// Extend the sample beyond warm-up to distinguish heap retention from JIT costs.
	for (let i = 1; i <= 25; i++) {
		await cycles("mixed", 100, i * 719);
		await closeAll();
		await expect(preview).toHaveCount(1);
		await expect(preview).toBeHidden();
		expect(await sample(`mixed-${i}`)).toBe(opened + 1);
	}
	expect(opened).toBeGreaterThanOrEqual(base);
	expect(errors).toEqual([]);
});

test("RC 30 full blog round trips", async ({ page }) => {
	test.setTimeout(360000);
	// The round trip exercises local documents, never third-party requests.
	await page.route(/^https?:\/\/(?!127\.0\.0\.1:|localhost:)/, (route) =>
		route.abort(),
	);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.goto("/", { waitUntil: "domcontentloaded" });
	for (let i = 0; i < 30; i++) {
		await page.waitForFunction(() => Boolean(Reflect.get(window, "swup")));
		await expect(page.locator(".desktop")).toHaveCount(0);
		await page.evaluate(() => {
			const link = document.createElement("a");
			link.href = "/os/";
			document.body.append(link);
			link.click();
		});
		await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);
		await task(page, "chat").click();
		await expect(win(page)).toHaveCount(1);
		await page.locator(".bar a").click();
		await expect(page.locator("#swup-container")).toBeVisible();
	}
	expect(errors).toEqual([]);
});
