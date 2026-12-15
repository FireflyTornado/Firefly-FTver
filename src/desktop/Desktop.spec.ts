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

test.describe("Desktop shell", () => {
	const shortcut = (page: Page, name: string) =>
		page.locator(".shortcuts").getByRole("button", { name });
	const menu = (page: Page) => page.getByRole("menu");
	const item = (page: Page, name: string) =>
		menu(page).getByText(name, { exact: true });
	const rightClick = async (locator: Locator) =>
		locator.click({ button: "right" });
	const background = async (page: Page) =>
		page.mouse.click(1230, 80, { button: "right" });
	const show = (page: Page) => task(page, "显示桌面").click();
	const order = (page: Page) =>
		page
			.locator(".dock [data-app]")
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-app")));
	test.beforeEach(async ({ page }) => {
		await page.goto("/chat/");
		await expect(task(page, "开始")).toBeVisible();
	});
	test("unpinned app enters at launch, leaves at close and can be pinned again", async ({
		page,
	}) => {
		const icon = task(page, "茶室");
		const link = shortcut(page, "茶室");
		await rightClick(icon);
		await item(page, "从任务栏取消固定").click();
		await expect(icon).toHaveCount(0);
		await rightClick(link);
		await expect(link).toHaveAttribute("aria-pressed", "true");
		await item(page, "打开").click();
		await expect(icon).toHaveAttribute("aria-pressed", "true");
		await rightClick(icon);
		await item(page, "关闭窗口").click();
		await expect(icon).toHaveCount(0);
		await expect(page.locator(".exit-copy")).toHaveCount(0);
		await rightClick(link);
		await item(page, "固定到任务栏").click();
		await expect(icon).toBeVisible();
		await icon.click();
		await rightClick(icon);
		await item(page, "从任务栏取消固定").click();
		await expect(icon).toBeVisible();
		await rightClick(link);
		await item(page, "关闭窗口").click();
		await expect(icon).toHaveCount(0);
	});
	test("task menu follows minimized, active and maximized state", async ({
		page,
	}) => {
		const icon = task(page, "设置");
		await rightClick(icon);
		await item(page, "打开").click();
		for (const [action, state] of [
			["最大化", "maximized"],
			["最小化", "minimized"],
			["切换到窗口", "maximized"],
			["还原", "normal"],
		]) {
			await rightClick(icon);
			await item(page, action).click();
			await expect(icon).toHaveAttribute("data-stage", state);
		}
		await rightClick(icon);
		await item(page, "关闭窗口").click();
		await expect(icon).toBeVisible();
		await expect(icon).not.toHaveAttribute("data-task", /.+/);
	});
	test("menu stays inside viewport, keyboard traversal and focus return", async ({
		page,
	}) => {
		await page.mouse.click(1278, 657, { button: "right" });
		await expect(menu(page)).toBeInViewport({ ratio: 1 });
		await expect(
			menu(page).getByRole("menuitemcheckbox").first(),
		).toBeFocused();
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await background(page);
		await expect(item(page, "自动排列图标")).toHaveAttribute(
			"aria-checked",
			"true",
		);
		await expect(item(page, "对齐到网格")).toBeDisabled();
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("ArrowDown");
		await expect(item(page, "刷新桌面")).toBeFocused();
		await page.mouse.click(650, 250);
		await expect(menu(page)).toHaveCount(0);
		await rightClick(task(page, "关于"));
		await expect(menu(page)).toBeInViewport({ ratio: 1 });
		await page.keyboard.press("Escape");
		await expect(task(page, "关于")).toBeFocused();
		await rightClick(shortcut(page, "关于"));
		await rightClick(task(page, "设置"));
		await expect(menu(page)).toHaveCount(1);
	});
	test("custom menus leave application inputs native, refresh preserves drafts", async ({
		page,
	}) => {
		await task(page, "茶室").click();
		const input = page.getByRole("textbox");
		await input.fill("本地草稿");
		expect(
			await input.evaluate((el) =>
				el.dispatchEvent(
					new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
				),
			),
		).toBe(true);
		await rightClick(input);
		await expect(menu(page)).toHaveCount(0);
		await background(page);
		await item(page, "刷新桌面").click();
		await expect(input).toHaveValue("本地草稿");
		await background(page);
		await item(page, "显示桌面图标").click();
		await expect(shortcut(page, "茶室")).toHaveCount(0);
		await background(page);
		await item(page, "显示桌面图标").click();
		await expect(shortcut(page, "茶室")).toBeVisible();
		await background(page);
		await item(page, "个性化").click();
		await expect(frame(page, "设置")).toBeVisible();
	});
	test("taskbar drag sorts by id, cancels cleanly and does not launch", async ({
		page,
	}) => {
		const chat = task(page, "茶室");
		await chat.hover();
		await expect(page.getByRole("tooltip")).toHaveText("茶室");
		await drag(page, chat, 104, 0);
		await expect(page.getByRole("tooltip")).toHaveCount(0);
		expect(await order(page)).toEqual(["settings", "about", "chat"]);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await chat.click();
		await chat.hover();
		await page.mouse.down();
		await page.mouse.move(520, 690, { steps: 6 });
		await page.keyboard.press("Escape");
		await page.mouse.up();
		expect(await order(page)).toEqual(["settings", "about", "chat"]);
		await expect(chat).toHaveAttribute("aria-pressed", "true");
		await drag(page, chat, -100, 0);
		expect(await order(page)).toEqual(["chat", "settings", "about"]);
		await expect(chat).toHaveAttribute("aria-pressed", "true");
	});
	test("shortcut selection, Enter, blank deselection and double click", async ({
		page,
	}) => {
		const link = shortcut(page, "关于");
		await link.click();
		await expect(link).toHaveAttribute("aria-pressed", "true");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await page.mouse.click(450, 250);
		await expect(link).toHaveAttribute("aria-pressed", "false");
		await link.click();
		await page.keyboard.press("Enter");
		await expect(frame(page, "关于")).toBeVisible();
		await shortcut(page, "茶室").dblclick();
		await expect(frame(page, "茶室")).toBeVisible();
	});
	test("grid, free positioning, collision avoidance, resize and auto layout", async ({
		page,
	}) => {
		const link = shortcut(page, "茶室");
		const first = await box(link);
		await drag(page, link, 203, 118);
		const moved = await box(link);
		expect(moved).toMatchObject({ x: 200, y: 116 });
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await drag(page, link, -188, 0);
		expect(await box(link)).not.toEqual(await box(shortcut(page, "设置")));
		await background(page);
		await item(page, "对齐到网格").click();
		const old = await box(link);
		await drag(page, link, 257, 117);
		expect(await box(link)).toMatchObject({ x: old.x + 257, y: old.y + 117 });
		await drag(page, link, 1200, 800);
		const edge = await box(link);
		expect(edge.x + edge.width).toBe(1280);
		expect(edge.y + edge.height).toBe((await box(bar(page))).y);
		await page.setViewportSize({ width: 390, height: 844 });
		await expect.poll(() => box(link)).toEqual(first);
		await page.setViewportSize({ width: 1280, height: 720 });
		await expect.poll(() => box(link)).toEqual(edge);
		await background(page);
		await item(page, "自动排列图标").click();
		expect(await box(link)).toEqual(first);
		await drag(page, link, 300, 150);
		expect(await box(link)).toEqual(first);
	});
	test("shortcut drag cancels on blur, pointer cancellation and viewport changes", async ({
		page,
	}) => {
		const link = shortcut(page, "设置");
		const first = await box(link);
		for (const reason of ["blur", "pointercancel", "resize"]) {
			await link.hover();
			await page.mouse.down();
			await page.mouse.move(650, 500, { steps: 6 });
			await expect(link).toHaveClass(/dragging/);
			if (reason === "resize")
				await page.setViewportSize({ width: 1050, height: 690 });
			else if (reason === "blur")
				await page.evaluate(() => window.dispatchEvent(new Event("blur")));
			else await link.dispatchEvent("pointercancel", { pointerId: 1 });
			await page.mouse.up();
			await expect.poll(() => box(link)).toEqual(first);
		}
		await expect(page.getByRole("dialog")).toHaveCount(0);
	});
	test("mobile tap launches, switches, minimizes and restores", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await shortcut(page, "茶室").click();
		const chat = frame(page, "茶室");
		await expect
			.poll(() => box(chat))
			.toEqual({ x: 0, y: 0, width: 390, height: 786 });
		await task(page, "设置").click();
		await task(page, "茶室").click();
		await expect(chat).toHaveAttribute("data-wm-focused", "");
		await task(page, "茶室").click();
		await expect(chat).toBeHidden();
		await task(page, "茶室").click();
		await expect(chat).toBeVisible();
		await rightClick(task(page, "茶室"));
		await expect(menu(page)).toBeInViewport({ ratio: 1 });
	});

	async function snapChat(page: Page, x: number, y: number) {
		await task(page, "茶室").click();
		const chat = frame(page, "茶室");
		const title = chat.locator("[data-wm-drag]");
		await title.hover({ position: { x: 190, y: 20 } });
		await page.mouse.down();
		await page.mouse.move(x, y, { steps: 8 });
		const preview = page.locator("[data-wm-snap-preview]");
		await expect(preview).toBeVisible();
		const z = async (node: Locator) =>
			Number(await node.evaluate((el) => getComputedStyle(el).zIndex));
		expect(await z(chat)).toBeGreaterThan(await z(preview));
		await page.mouse.up();
		await expect(chat).toHaveAttribute("data-wm-stage", "snapped");
		await expect(chat.locator(".frame")).toHaveCSS("box-shadow", "none");
		await expect(chat.locator(".frame")).toHaveCSS("border-radius", "0px");
		return chat;
	}
	test("show desktop restores visible geometry, stack and focus only", async ({
		page,
	}) => {
		const chat = await snapChat(page, 1, 350);
		const half = await box(chat);
		await task(page, "关于").click();
		const about = frame(page, "关于");
		await about.getByLabel("最大化").click();
		await task(page, "设置").click();
		const settings = frame(page, "设置");
		const normal = await box(settings);
		const stack = () =>
			page
				.locator("[data-wm-window]")
				.evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).zIndex));
		const before = await stack();
		await show(page);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await show(page);
		await expect(settings).toHaveAttribute("data-wm-focused", "");
		expect(await stack()).toEqual(before);
		expect(await box(settings)).toEqual(normal);
		expect(await box(chat)).toEqual(half);
		expect(await box(about)).toEqual(await box(page.locator(".workspace")));
		await task(page, "设置").click();
		await show(page);
		await show(page);
		await expect(settings).toBeHidden();
		await expect(about).toHaveAttribute("data-wm-focused", "");
	});
	test("show desktop skips closed tasks and ends on manual activation or launch", async ({
		page,
	}) => {
		await task(page, "设置").click();
		await task(page, "茶室").click();
		await show(page);
		await rightClick(task(page, "茶室"));
		await item(page, "关闭窗口").click();
		await show(page);
		await expect(frame(page, "设置")).toBeVisible();
		await expect(page.locator("[data-wm-window]")).toHaveCount(1);
		await show(page);
		await task(page, "关于").click();
		await show(page);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await show(page);
		await expect(frame(page, "设置")).toBeHidden();
		await task(page, "设置").click();
		await show(page);
		await task(page, "关于").click();
		await show(page);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await show(page);
		await expect(frame(page, "设置")).toBeHidden();
	});
	test("half to maximize to half and drag out preserves normal bounds", async ({
		page,
	}) => {
		const chat = await snapChat(page, 1, 250);
		const half = await box(chat);
		await chat.getByLabel("最大化").click();
		await chat.getByLabel("还原").click();
		expect(await box(chat)).toEqual(half);
		await chat.locator("header").hover();
		await drag(page, chat.locator("header"), 240, 160);
		expect(await box(chat)).toMatchObject({ width: 620, height: 460 });
	});
	test("quarter survives minimize and restore before drag out", async ({
		page,
	}) => {
		const chat = await snapChat(page, 1, 1);
		const quarter = await box(chat);
		await task(page, "茶室").click();
		await task(page, "茶室").click();
		expect(await box(chat)).toEqual(quarter);
		await chat.locator("header").hover();
		await drag(page, chat.locator("header"), 180, 100);
		expect(await box(chat)).toMatchObject({ width: 620, height: 460 });
	});
	test("maximize, minimize and restore to normal", async ({ page }) => {
		const icon = task(page, "茶室");
		await icon.click();
		const chat = frame(page, "茶室");
		const normal = await box(chat);
		await chat.getByLabel("最大化").click();
		await icon.click();
		await icon.click();
		expect((await box(chat.getByLabel("关闭"))).width).toBe(46);
		await chat.getByLabel("还原").click();
		expect(await box(chat)).toEqual(normal);
	});
	test("undersized snap becomes an accessible floating window", async ({
		page,
	}) => {
		const chat = await snapChat(page, 1279, 1);
		await page.setViewportSize({ width: 660, height: 520 });
		await expect(chat).toHaveAttribute("data-wm-stage", "normal");
		await expect(chat.getByLabel("关闭")).toBeInViewport({ ratio: 1 });
	});
});
