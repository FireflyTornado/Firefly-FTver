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
