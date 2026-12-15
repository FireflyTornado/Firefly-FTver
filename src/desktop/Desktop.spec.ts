import { expect, type Locator, type Page, test } from "@playwright/test";

const bar = (page: Page) => page.getByRole("navigation", { name: "任务栏" });
const task = (page: Page, name: string) =>
	bar(page).getByRole("button", { name, exact: true });
const frame = (page: Page, name: string) => page.getByRole("dialog", { name });
async function box(locator: Locator) {
	const bounds = await locator.boundingBox();
	if (!bounds) throw new Error("元素不可见");
	return bounds;
}
async function drag(page: Page, handle: Locator, dx: number, dy: number) {
	const { x, y, width, height } = await box(handle);
	const left = x + width / 2;
	const top = y + height / 2;
	await page.mouse.move(left, top);
	await page.mouse.down();
	await page.mouse.move(left + dx, top + dy, { steps: 12 });
	await page.mouse.up();
}
test.describe("Firefly Desktop", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/chat/");
		await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);
		await expect(bar(page)).toBeVisible();
	});
	test("standalone desktop, shortcuts, single instance and local messages", async ({
		page,
	}) => {
		await expect(page.locator("#swup-container,footer")).toHaveCount(0);
		await expect(bar(page).locator("time")).toHaveText(/\d\d:\d\d/);
		const shortcut = page
			.getByRole("navigation", { name: "桌面快捷方式" })
			.getByText("茶室");
		await shortcut.click();
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await shortcut.dblclick();
		const chat = frame(page, "茶室");
		await expect(chat).toBeVisible();
		await chat.getByRole("textbox").fill("一杯龙井");
		await chat.getByRole("button", { name: "发送" }).click();
		await shortcut.dblclick();
		await expect(chat).toHaveCount(1);
		await expect(chat.getByText("一杯龙井")).toBeVisible();
		await chat.getByLabel("关闭").click();
		await expect(page.locator("[data-wm-window]")).toHaveCount(0);
	});
	test("start menu dismisses with background and Escape, launches settings", async ({
		page,
	}) => {
		const start = task(page, "开始");
		const menu = page.getByRole("navigation", { name: "开始菜单" });
		await start.click();
		await expect(menu).toBeVisible();
		await page.mouse.click(900, 100);
		await expect(menu).toBeHidden();
		await start.click();
		await page.keyboard.press("Escape");
		await expect(start).toBeFocused();
		await start.click();
		await menu.getByText("设置").click();
		await expect(menu).toBeHidden();
		await frame(page, "设置").getByLabel("松绿").click();
		await expect(start).toHaveCSS("color", "rgb(0, 117, 99)");
	});
	test("move, resize from edge and corner, maximize and restore", async ({
		page,
	}) => {
		await task(page, "茶室").click();
		const win = frame(page, "茶室");
		const title = win.locator("[data-wm-drag]");
		const initial = await box(win);
		await drag(page, title, 70, 45);
		await expect.poll(async () => (await box(win)).x).toBe(initial.x + 70);
		await drag(page, win.locator('[data-wm-resize="e"]'), 60, 0);
		await expect
			.poll(async () => (await box(win)).width)
			.toBe(initial.width + 60);
		await drag(page, win.locator('[data-wm-resize="se"]'), 35, 25);
		await expect
			.poll(async () => (await box(win)).height)
			.toBe(initial.height + 25);
		const resized = await box(win);
		await title.dblclick();
		await expect(win).toHaveAttribute("data-wm-stage", "maximized");
		expect(await box(win)).toEqual(await box(page.locator(".workspace")));
		await win.getByLabel("还原").click();
		expect(await box(win)).toEqual(resized);
		await win.getByLabel("最大化").click();
		await title.dblclick();
		expect(await box(win)).toEqual(resized);
	});
	test("focus, minimize, restore and relaunch", async ({ page }) => {
		const chat = frame(page, "茶室");
		const icon = task(page, "茶室");
		await icon.click();
		await task(page, "关于").click();
		await expect(icon).toHaveAttribute("aria-pressed", "false");
		await chat.locator("[data-wm-drag]").click();
		await expect(icon).toHaveAttribute("aria-pressed", "true");
		await icon.click();
		await expect(chat).toBeHidden();
		await expect(frame(page, "关于")).toHaveAttribute("data-wm-focused", "");
		await icon.click();
		await expect(chat).toBeVisible();
		await chat.getByLabel("最小化").click();
		await page.locator(".shortcuts").getByText("茶室").dblclick();
		await expect(chat).toBeVisible();
		await expect(page.locator("[data-wm-window]")).toHaveCount(2);
	});
	test("keeps controls in bounds through resize and restore", async ({
		page,
	}) => {
		await task(page, "茶室").click();
		const win = frame(page, "茶室");
		await drag(page, win.locator("[data-wm-drag]"), 300, 100);
		await page.setViewportSize({ width: 610, height: 430 });
		await expect.poll(async () => (await box(win)).width).toBe(610);
		await expect(win.getByLabel("关闭")).toBeInViewport({ ratio: 1 });
		await win.getByLabel("最小化").click();
		await page.setViewportSize({ width: 320, height: 568 });
		await task(page, "茶室").click();
		await expect
			.poll(() => box(win))
			.toEqual(await box(page.locator(".workspace")));
		await win.getByLabel("关闭").click();
	});
	test("small screen", async ({ page }) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await task(page, "关于").click();
		const about = frame(page, "关于");
		await expect(about.getByText("返回主站")).toBeVisible();
		await about.getByLabel("关闭").click();
		await expect(about).toBeHidden();
		await expect(bar(page).getByLabel("返回主站")).toBeInViewport();
	});
});
test("Swup hands off to a fresh document on every desktop visit", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (err) => errors.push(err.message));
	await page.goto("/");
	for (let i = 0; i < 2; i++) {
		await expect(page.locator("#swup-container")).toBeVisible();
		await expect(page.locator(".desktop")).toHaveCount(0);
		await page.waitForFunction(() => Boolean(Reflect.get(window, "swup")));
		await page.evaluate(() => {
			Reflect.set(window, "__fromBlog", true);
			const link = document.createElement("a");
			link.href = "/chat/";
			link.textContent = "桌面测试入口";
			document.body.append(link);
			link.click();
		});
		await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);
		expect(await page.evaluate(() => Reflect.has(window, "__fromBlog"))).toBe(
			false,
		);
		await task(page, "关于").click();
		await expect(page.getByRole("dialog")).toHaveCount(1);
		await bar(page).getByLabel("返回主站").click();
		await expect(page).toHaveURL("/");
	}
	await expect(page.locator("#swup-container")).toBeVisible();
	expect(errors).toEqual([]);
});

test.describe("Window interactions", () => {
	test.use({ viewport: { width: 1281, height: 821 } });
	const preview = (page: Page) => page.locator("[data-wm-snap-preview]");
	const chat = (page: Page) => frame(page, "茶室");
	const title = (page: Page) => chat(page).locator("[data-wm-drag]");
	const left = { x: 0, y: 0, width: 641, height: 763 };
	const right = { x: 641, y: 0, width: 640, height: 763 };
	const full = { x: 0, y: 0, width: 1281, height: 763 };
	async function begin(page: Page, x: number, y: number) {
		await title(page).hover({ position: { x: 180, y: 20 } });
		await page.mouse.down();
		await page.mouse.move(x, y, { steps: 8 });
	}
	async function snap(page: Page, x: number, y: number, expected: typeof full) {
		await begin(page, x, y);
		await expect(preview(page)).toBeVisible();
		expect(await box(preview(page))).toEqual(expected);
		await page.mouse.up();
		await expect.poll(() => box(chat(page))).toEqual(expected);
		await expect(preview(page)).toBeHidden();
	}
	test.beforeEach(async ({ page }) => {
		await page.goto("/chat/");
		await task(page, "茶室").click();
		await expect(chat(page)).toBeVisible();
	});
	test("odd halves, maximize from snap and restore through taskbar", async ({
		page,
	}) => {
		await snap(page, 1, 250, left);
		await chat(page).getByLabel("最大化").click();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "maximized");
		await chat(page).getByLabel("还原").click();
		expect(await box(chat(page))).toEqual(left);
		await snap(page, 1280, 360, right);
		await task(page, "茶室").click();
		await expect(chat(page)).toBeHidden();
		await task(page, "茶室").click();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "snapped");
		expect(await box(chat(page))).toEqual(right);
	});
	test("four corners win over edges and repeated snapping preserves normal size", async ({
		page,
	}) => {
		await snap(page, 1, 25, { ...left, height: 382 });
		await snap(page, 1260, 1, { ...right, height: 382 });
		await snap(page, 1, 745, { ...left, y: 382, height: 381 });
		await snap(page, 1279, 760, { ...right, y: 382, height: 381 });
		await begin(page, 620, 300);
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "normal");
		await page.mouse.move(650, 320);
		await page.mouse.up();
		expect(await box(chat(page))).toMatchObject({ width: 620, height: 460 });
	});
	test("top maximize, minimize, tiny movement and proportional drag restore", async ({
		page,
	}) => {
		await snap(page, 600, 2, full);
		await task(page, "茶室").click();
		await task(page, "茶室").click();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "maximized");
		await title(page).hover({ position: { x: 640, y: 18 } });
		await page.mouse.down();
		await page.mouse.move(640, 19);
		await page.mouse.up();
		expect(await box(chat(page))).toEqual(full);
		await page.mouse.down();
		await page.mouse.move(640, 195, { steps: 10 });
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "normal");
		await page.mouse.move(700, 250);
		await page.mouse.up();
		const b = await box(chat(page));
		expect(b.width).toBe(620);
		expect(Math.abs(b.x + b.width / 2 - 700)).toBeLessThan(2);
		expect(b.y).toBe(231);
	});
	test("preview changes targets without resizing, exits and ignores bottom center", async ({
		page,
	}) => {
		await page.mouse.move(1, 200);
		await expect(preview(page)).toBeHidden();
		await begin(page, 2, 200);
		await expect(preview(page)).toBeVisible();
		await expect(preview(page)).toHaveCSS("pointer-events", "none");
		await page.mouse.move(1279, 350);
		await expect.poll(() => box(preview(page))).toEqual(right);
		expect((await box(chat(page))).width).toBe(620);
		await page.mouse.move(600, 400);
		await expect(preview(page)).toBeHidden();
		await page.mouse.move(601, 762);
		await page.mouse.up();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "normal");
	});
	for (const reason of ["Escape", "pointercancel", "blur"]) {
		test(`cancel drag on ${reason}`, async ({ page }) => {
			const initial = await box(chat(page));
			await begin(page, 1, 320);
			await expect(preview(page)).toBeVisible();
			if (reason === "Escape") await page.keyboard.press("Escape");
			else if (reason === "blur")
				await page.evaluate(() => window.dispatchEvent(new Event("blur")));
			else await title(page).dispatchEvent("pointercancel", { pointerId: 1 });
			await expect(preview(page)).toBeHidden();
			await page.mouse.up();
			expect(await box(chat(page))).toEqual(initial);
		});
	}
	test("rejects undersized halves and quarters and ignores resize", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 650, height: 570 });
		await begin(page, 1, 200);
		await expect(preview(page)).toBeHidden();
		await page.mouse.up();
		await expect(preview(page)).toBeHidden();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "normal");
		await page.setViewportSize({ width: 940, height: 570 });
		await begin(page, 1, 1);
		await expect(preview(page)).toBeHidden();
		await page.mouse.up();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "normal");
		await chat(page).locator('[data-wm-resize="e"]').hover();
		await page.mouse.down();
		await page.mouse.move(939, 230, { steps: 8 });
		await expect(preview(page)).toBeHidden();
		await page.mouse.up();
		expect((await box(chat(page))).width).toBeGreaterThan(620);
	});
	test("compact round trip preserves visible and minimized layouts and forgets closed windows", async ({
		page,
	}) => {
		await snap(page, 2, 200, left);
		await task(page, "设置").click();
		const settings = frame(page, "设置");
		const normal = await box(settings);
		await task(page, "设置").click();
		await task(page, "关于").click();
		const about = frame(page, "关于");
		await page.setViewportSize({ width: 390, height: 844 });
		await expect
			.poll(() => box(about))
			.toEqual({ x: 0, y: 0, width: 390, height: 786 });
		await about.getByLabel("关闭").click();
		await begin(page, 1, 240);
		await page.mouse.up();
		await expect(preview(page)).toBeHidden();
		expect((await box(chat(page))).width).toBe(390);
		await page.setViewportSize({ width: 1281, height: 821 });
		await expect.poll(() => box(chat(page))).toEqual(left);
		await expect(settings).toBeHidden();
		await expect(about).toHaveCount(0);
		await task(page, "设置").click();
		expect(await box(settings)).toEqual(normal);
		await page.setViewportSize({ width: 1000, height: 700 });
		await expect
			.poll(() => box(chat(page)))
			.toEqual({ x: 0, y: 0, width: 500, height: 642 });
	});
	test("two windows can share a target and keep separate restore sizes", async ({
		page,
	}) => {
		await snap(page, 1, 220, left);
		await task(page, "关于").click();
		const about = frame(page, "关于");
		await about
			.locator("[data-wm-drag]")
			.hover({ position: { x: 115, y: 21 } });
		await page.mouse.down();
		await page.mouse.move(1, 220, { steps: 10 });
		await page.mouse.up();
		await expect.poll(() => box(about)).toEqual(left);
		expect(await box(chat(page))).toEqual(left);
		await task(page, "茶室").click();
		await expect(chat(page)).toHaveAttribute("data-wm-focused", "");
		await begin(page, 760, 280);
		await page.mouse.up();
		expect(await box(chat(page))).toMatchObject({ width: 620, height: 460 });
		expect(await box(about)).toEqual(left);
	});
	test("desktop geometry survives compact mode including a mobile launch", async ({
		page,
	}) => {
		await drag(page, title(page), -71, 27);
		const normal = await box(chat(page));
		await task(page, "关于").click();
		const about = frame(page, "关于");
		await about.getByLabel("最大化").click();
		await page.setViewportSize({ width: 375, height: 667 });
		await expect
			.poll(() => box(about))
			.toEqual({ x: 0, y: 0, width: 375, height: 609 });
		await task(page, "设置").click();
		await page.setViewportSize({ width: 1281, height: 821 });
		await expect.poll(() => box(chat(page))).toEqual(normal);
		expect(await box(about)).toEqual(full);
		expect(await box(frame(page, "设置"))).toMatchObject({
			width: 480,
			height: 380,
		});
		await expect(task(page, "设置")).toHaveAttribute("aria-pressed", "true");
	});
	test("rapid stage reversals interrupt motion, close cleans up", async ({
		page,
	}) => {
		const icon = task(page, "茶室");
		await chat(page).getByLabel("最大化").click();
		expect(
			await chat(page)
				.locator(".frame")
				.evaluate((el) => el.getAnimations().length),
		).toBeGreaterThan(0);
		for (let i = 0; i < 4; i++) await icon.click();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "maximized");
		await chat(page).getByLabel("关闭").click();
		await expect(page.locator(".exit-copy")).toHaveCount(0);
		await icon.click();
		await expect(chat(page)).toHaveAttribute("data-wm-stage", "normal");
		await expect(page.locator("[data-wm-window]")).toHaveCount(1);
	});
	test("reduced motion skips transitions without changing geometry", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await snap(page, 1, 230, left);
		await chat(page).getByLabel("最大化").click();
		expect(
			await chat(page).evaluate(
				(el) => el.getAnimations({ subtree: true }).length,
			),
		).toBe(0);
		await task(page, "茶室").click();
		await expect(page.locator(".exit-copy")).toHaveCount(0);
		await task(page, "茶室").click();
		expect(await box(chat(page))).toEqual(full);
	});
});
