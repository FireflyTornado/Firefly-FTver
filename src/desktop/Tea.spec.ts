import { expect, type Page, test } from "@playwright/test";
import { highlightCode } from "./apps/chat/code-highlight";
import {
	applyFormatToolbar,
	parseMarkdownBlocks,
	redactSpoilers,
	safePlainText,
} from "./apps/chat/markdown";
import { Mock, people } from "./apps/chat/mock";
import { applyPage, merge, redact, validText } from "./apps/chat/model";

const dev = "http://127.0.0.1:4337";
const out = "docs/desktop-v0.3.0.dev1/";
const button = (p: Page, name: string) =>
	p.getByRole("button", { name, exact: true });
const shot = async (p: Page, name: string) => {
	if (!process.env.TEA_SCREENSHOTS) return;
	await p.mouse.move(1, 1);
	await p.waitForTimeout(300);
	await p.screenshot({ path: `${out + name}.png`, animations: "disabled" });
};
async function start(p: Page, suffix = "") {
	await p.goto(`${dev}/os/chat/${suffix}`);
	await expect(p.locator("#app")).toBeVisible();
}
async function scenario(p: Page, name: string) {
	await p.getByTitle("更多选项").click();
	await button(p, "模拟场景").click();
	await button(p, name).click();
}
test.use({ viewport: { width: 1440, height: 900 } });
test("production routes, startup priority, no mock or blog imports", async ({
	page,
	request,
}) => {
	await page.addInitScript(() => localStorage.setItem("theme", "light"));
	await page.route("**/os/**", async (r) => {
		const response = await r.fetch();
		const html = await response.text();
		const body = html.replace(
			"startup&quot;:[0,null]",
			"startup&quot;:[0,&quot;about&quot;]",
		);
		expect(body).not.toBe(html);
		await r.fulfill({ response, body });
	});
	await page.goto("/os/");
	await expect(page.getByRole("dialog", { name: "关于" })).toBeVisible();
	await page.goto("/chat/?channel=lobby&message=%247#tea");
	await expect(page).toHaveURL(/\/os\/chat\/\?channel=lobby&message=%247#tea$/);
	await expect(page.getByRole("dialog", { name: "茶室" })).toBeVisible();
	await expect(page.locator("#app")).toBeVisible();
	await expect(page.locator(".beta-pill")).toHaveText("公开 Beta");
	await expect(page.getByText("茶室服务暂不可用")).toBeVisible();
	await expect(page.getByRole("button", { name: "重新连接" })).toBeVisible();
	await expect(page.locator("#app")).not.toContainText("桂花乌龙");
	await expect(page.locator("#app")).not.toContainText("风铃小筑");
	await expect(page.locator("#app")).not.toContainText("本地联调");
	await page.getByTitle("茶室设置", { exact: true }).click();
	const settings = page.getByRole("dialog", { name: "茶室设置" });
	await expect(settings.getByText("聊天与外观")).toBeVisible();
	await expect(settings.getByLabel("主题")).toHaveCount(0);
	await expect(page.locator("#app.d")).toBeVisible();
	const blog = await (await request.get("/")).text();
	expect(blog).not.toMatch(
		/Desktop\.|Room\.svelte|LiveRoom\.svelte|茶室暂未开放|桂花乌龙|风铃小筑/,
	);
	// Homepage only contains the expected standalone nav links to /os/chat/ (desktop + mobile) with data-no-swup
	const chatHrefMatches = blog.match(/href="\/os\/chat\/"/g) ?? [];
	expect(chatHrefMatches.length).toBeGreaterThanOrEqual(2);
	expect(chatHrefMatches.length).toBeLessThanOrEqual(4);
});
test("main-site social menu Terminal entry navigates cleanly across desktop, mobile, keyboard, and history with zero preload", async ({
	page,
}) => {
	const errors: string[] = [];
	const requests: string[] = [];
	const wsUrls: string[] = [];
	const startTime = Date.now();
	const mark = (stage: string) =>
		console.log(
			"navigation",
			stage,
			Date.now() - startTime,
			requests.filter((u) => !u.startsWith("http://127.0.0.1")).length,
		);
	await page.context().route("**/*", (route) => {
		const host = new URL(route.request().url()).hostname;
		return host && host !== "127.0.0.1" && host !== "localhost"
			? route.abort()
			: route.continue();
	});
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("request", (req) => requests.push(req.url()));
	page.on("websocket", (ws) => wsUrls.push(ws.url()));

	// 1. Homepage: verify social menu order (友链, 留言, 终端), icon SVG, data-no-swup, and zero preload
	await page.goto("/", { waitUntil: "domcontentloaded" });
	mark("DOM");
	await page.waitForFunction(() => Boolean(Reflect.get(window, "swup")));
	mark("Swup");
	const socialDropdown = page.locator("#navbar [data-dropdown]").filter({
		has: page.locator("[data-dropdown-trigger]", { hasText: "社交" }),
	});
	const socialBtn = socialDropdown.locator("[data-dropdown-trigger]");
	await expect(socialBtn).toBeVisible();
	await socialBtn.hover();
	const socialItems = socialDropdown.locator(".dropdown-item");
	await expect(socialItems).toHaveCount(3);
	expect((await socialItems.allInnerTexts()).map((t) => t.trim())).toEqual([
		"友链",
		"留言",
		"终端",
	]);
	const terminalDesktop = socialItems.nth(2);
	await expect(terminalDesktop).toHaveAttribute("href", "/os/chat/");
	await expect(terminalDesktop).toHaveAttribute("data-no-swup", "");
	await expect(terminalDesktop.locator("svg")).toBeVisible();
	if (process.env.TEA_BETA4_SHOTS) {
		await page.waitForTimeout(250);
		await page.screenshot({
			path: `${process.env.TEA_BETA4_SHOTS}/nav-desktop-social-terminal.png`,
			animations: "disabled",
		});
	}

	// Hovering/focusing the Terminal link must NOT trigger Swup preload, tea API, Waline, or WSS
	await terminalDesktop.hover();
	await page.waitForTimeout(400);
	expect(
		requests.filter((u) =>
			/\/os\/chat\/|chat\.nightbugclub\.cn|waline\.nightbugclub\.cn|LiveRoom|Desktop\./i.test(
				u,
			),
		),
	).toEqual([]);
	expect(wsUrls).toEqual([]);

	// 2. Keyboard access from homepage -> full-document navigation (Swup NOT intercepting)
	await page.evaluate(() => Reflect.set(window, "__fromBlogHome", true));
	await socialBtn.focus();
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("ArrowDown");
	await expect(terminalDesktop).toBeFocused();
	mark("keyboard");
	await Promise.all([
		page.waitForURL(/\/os\/chat\/$/),
		page.keyboard.press("Enter"),
	]);
	await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);
	await expect(page.getByRole("dialog", { name: "茶室" })).toBeVisible();
	mark("desktop");
	expect(await page.evaluate(() => Reflect.has(window, "__fromBlogHome"))).toBe(
		false,
	);

	// 3. Browser back & forward between main site and /os/chat/
	await page.goBack({ waitUntil: "domcontentloaded" });
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator("#swup-container")).toBeVisible();
	await page.goForward({ waitUntil: "domcontentloaded" });
	await expect(page).toHaveURL(/\/os\/chat\/$/);
	await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);

	// 4. Return to main site via taskbar button, navigate to an article page, then enter /os/chat/
	await page
		.getByRole("navigation", { name: "任务栏" })
		.getByLabel("返回主站")
		.click();
	await expect(page).toHaveURL(/\/$/);
	const firstPostHref = await page
		.locator('#swup-container a[href^="/posts/"]')
		.first()
		.getAttribute("href");
	expect(firstPostHref).toBeTruthy();
	await page.goto(firstPostHref as string, { waitUntil: "domcontentloaded" });
	mark("DOM");
	await page.waitForFunction(() => Boolean(Reflect.get(window, "swup")));
	mark("Swup");
	await expect(
		page.locator("#swup-container #post-container").first(),
	).toBeVisible();
	mark("article");
	const postRequestsStart = requests.length;
	await page.evaluate(() => Reflect.set(window, "__fromBlogPost", true));
	await socialBtn.hover();
	await terminalDesktop.hover();
	await page.waitForTimeout(300);
	expect(
		requests
			.slice(postRequestsStart)
			.filter((u) =>
				/\/os\/chat\/|chat\.nightbugclub\.cn|waline\.nightbugclub\.cn/i.test(u),
			),
	).toEqual([]);
	await Promise.all([
		page.waitForURL(/\/os\/chat\/$/),
		terminalDesktop.click(),
	]);
	await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);
	expect(await page.evaluate(() => Reflect.has(window, "__fromBlogPost"))).toBe(
		false,
	);

	// 5. Mobile drawer: social submenu order, icon SVG, collapse on click, enter /os/chat/ & goBack
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await page.locator("#nav-menu-switch").click();
	const mobilePanel = page.locator("#nav-menu-panel");
	await expect(mobilePanel).not.toHaveClass(/float-panel-closed/);
	const mobileSocialGroup = mobilePanel
		.locator("[data-mobile-dropdown]")
		.filter({
			has: page.locator("[data-mobile-dropdown-trigger]", { hasText: "社交" }),
		});
	const mobileSocialTrigger = mobileSocialGroup.locator(
		"[data-mobile-dropdown-trigger]",
	);
	await mobileSocialTrigger.click();
	const mobileItems = mobileSocialGroup.locator(".mobile-submenu a");
	await expect(mobileItems).toHaveCount(3);
	expect((await mobileItems.allInnerTexts()).map((t) => t.trim())).toEqual([
		"友链",
		"留言",
		"终端",
	]);
	const terminalMobile = mobileItems.nth(2);
	await expect(terminalMobile).toHaveAttribute("href", "/os/chat/");
	await expect(terminalMobile).toHaveAttribute("data-no-swup", "");
	await expect(terminalMobile.locator("svg")).toBeVisible();
	if (process.env.TEA_BETA4_SHOTS) {
		await page.waitForTimeout(250);
		await page.screenshot({
			path: `${process.env.TEA_BETA4_SHOTS}/nav-mobile-social-terminal.png`,
			animations: "disabled",
		});
	}
	await Promise.all([page.waitForURL(/\/os\/chat\/$/), terminalMobile.click()]);
	await expect(page.locator("[data-wm-desktop]")).toHaveCount(1);
	await page.goBack({ waitUntil: "domcontentloaded" });
	await expect(page).toHaveURL(/\/$/);
	await expect(mobilePanel).toHaveClass(/float-panel-closed/);

	expect(errors).toEqual([]);
});
test("themes follow main site, ignore legacy tea theme, preserve other settings and profile", async ({
	page: p,
}) => {
	await p.addInitScript(() => {
		if (!localStorage.getItem("theme")) localStorage.setItem("theme", "light");
		localStorage.setItem(
			"firefly.tea.options.v1",
			JSON.stringify({ theme: "流萤", compact: true, font: 18 }),
		);
	});
	await start(p);
	await expect(p.locator(".desktop")).not.toHaveClass(/dark/);
	await expect(p.locator("#app.d.compact")).toBeVisible();
	await shot(p, "morning");
	await p.locator(".roster").nth(1).click();
	await expect(p.getByText(/@man:bell/)).not.toBeVisible();
	await shot(p, "profile");
	await p.getByText("更多资料").click();
	await expect(p.getByText(/@man:bell/)).toBeVisible();
	await p.keyboard.press("Escape");
	await p.getByTitle("茶室设置", { exact: true }).click();
	const settings = p.getByRole("dialog", { name: "茶室设置" });
	await expect(settings.getByLabel("主题")).toHaveCount(0);
	await expect(settings.getByLabel("单侧紧凑排列")).toBeChecked();
	await settings.getByLabel("最小化").click();
	await p.getByTitle("茶室设置", { exact: true }).click();
	await expect(settings).toHaveCount(1);
	await settings.getByLabel("单侧紧凑排列").uncheck();
	await shot(p, "settings");
	await p.evaluate(() => {
		localStorage.setItem("theme", "dark");
		window.dispatchEvent(new Event("theme-change"));
	});
	await expect(p.locator(".desktop")).toHaveClass(/dark/);
	await expect(p.locator("#app.n")).toBeVisible();
	await p.reload();
	await expect(p.locator("#app.n")).toBeVisible();
	await shot(p, "night");
});
test("five ordered pins, unavailable history, permissions, redaction", async ({
	page: p,
}) => {
	await start(p);
	await p.locator("#pin .grow").click();
	await expect(p.locator(".hit")).toHaveAttribute("data-event", "$7");
	await button(p, "返回原位置").click();
	await button(p, "共 5 条").click();
	await expect(p.locator("article")).toHaveCount(5);
	await shot(p, "pins");
	await p.locator("article").first().getByText("取消置顶").click();
	await expect(p.locator("article")).toHaveCount(4);
	await p.keyboard.press("Escape");
	await scenario(p, "置顶 0 条");
	await expect(p.locator("#pin")).toHaveCount(0);
	await scenario(p, "置顶 1 条");
	await expect(button(p, "共 1 条")).toBeVisible();
	await scenario(p, "未加载历史与不可用消息");
	await p.locator("#pin .grow").click();
	await expect(p.locator(".hit")).toContainText("上周的观星记录");
	await scenario(p, "管理员");
	await scenario(p, "撤回最新置顶");
	await expect(p.locator("#app")).not.toContainText("今晚泡了桂花乌龙");
	await expect(p.locator(".quote")).toContainText("消息已撤回");
	await scenario(p, "重新同步");
	await expect(p.locator("#app")).not.toContainText("今晚泡了桂花乌龙");
	await scenario(p, "普通成员");
	await button(p, "共 5 条").click();
	await expect(p.getByText("取消置顶")).toHaveCount(0);
});
test("guest isolation, explicit join, rules and paused channel", async ({
	page: p,
}) => {
	await start(p, "?as=guest&channel=lobby&message=%247");
	await p.locator(".rooms").last().click();
	await expect(p.locator("#app")).not.toContainText("桂花乌龙");
	await expect(p.locator("#pin,#panel,#stream,textarea")).toHaveCount(0);
	await p.locator(".rooms").first().click();
	await button(p, "使用 Waline 登录 · 模拟").click();
	const input = p.locator("textarea");
	await input.fill("初次发言");
	await input.press("Enter");
	await expect(input).toHaveValue("初次发言");
	await button(p, "加入并发送").click();
	await expect(p.getByRole("log")).toContainText("初次发言");
	await p.locator(".rooms").last().click();
	await expect(button(p, "发送")).toBeVisible();
	await scenario(p, "规则更新");
	await scenario(p, "暂停 / 恢复发言");
	await input.fill("暂停中");
	await button(p, "加入并发送").click();
	await expect(input).toHaveValue("暂停中");
	await expect(p.getByRole("log")).not.toContainText("暂停中");
});
test("retry, late echo, drafts, exit cleanup", async ({ page: p }) => {
	await start(p);
	const input = p.locator("textarea");
	await scenario(p, "失败");
	await input.fill("只发送一次");
	await input.press("Enter");
	await button(p, "重试").click();
	await expect(
		p
			.getByText("只发送一次", { exact: true })
			.filter({ visible: true })
			.first(),
	).toBeVisible();
	await expect(
		p.locator("#stream .bubble").filter({ hasText: "只发送一次" }),
	).toHaveCount(1);
	await scenario(p, "迟到回声");
	await input.fill("延迟发送");
	await input.press("Enter");
	await expect(p.locator(".delivery")).toContainText("确认中");
	await expect(p.locator(".delivery")).toHaveCount(0);
	await expect(
		p.locator("#stream .bubble").filter({ hasText: "延迟发送" }),
	).toHaveCount(1);
	await input.fill("草稿");
	await p.locator(".rooms").first().click();
	await expect(input).toHaveValue("");
	await p.locator(".rooms").last().click();
	await expect(input).toHaveValue("草稿");
	await p.reload();
	await expect(input).toHaveValue("草稿");
	await scenario(p, "3 秒后提及我");
	await p.getByTitle("更多选项").click();
	await button(p, "退出应用").click();
	await expect(p.locator(".window-host")).toHaveCount(0);
	await p.waitForTimeout(3200);
	await expect(p.locator(".tea-badge,.tea-notice")).toHaveCount(0);
});
test("background mention, restore and locate", async ({ page: p }) => {
	await start(p);
	await scenario(p, "3 秒后提及我");
	await p.getByLabel("关闭", { exact: true }).click();
	await expect(p.locator("#app")).toBeHidden();
	await expect(p.locator(".tea-notice")).toBeVisible();
	await shot(p, "notification");
	await p.locator(".tea-notice").click();
	await expect(p.locator(".hit")).toContainText("新茶泡好了");
	await shot(p, "jump");
});
test("snap, mobile drawer, full screen pins and member details", async ({
	page: p,
}) => {
	await start(p);
	await p.locator("textarea").fill("保留草稿");
	await p.locator("[data-wm-drag]").hover({ position: { x: 130, y: 20 } });
	await p.mouse.down();
	await p.mouse.move(1, 400, { steps: 12 });
	await p.mouse.up();
	await expect(p.locator(".window-host")).toHaveAttribute(
		"data-wm-stage",
		"snapped",
	);
	await expect(p.locator("#panel")).toHaveCount(0);
	await expect(p.locator("#app nav")).toBeVisible();
	await shot(p, "snap");
	await p.setViewportSize({ width: 390, height: 844 });
	await expect(p.locator("textarea")).toHaveValue("保留草稿");
	await shot(p, "mobile");
	await button(p, "共 5 条").click();
	await expect(p.locator(".full")).toBeVisible();
	await shot(p, "mobile-pins");
	await p.keyboard.press("Escape");
	await p.getByTitle("频道详情").click();
	await expect(p.locator("#panel")).toBeVisible();
	await p.getByTitle("收起成员").click();
	await p.getByTitle("频道列表").click();
	await expect(p.locator(".rooms")).toHaveCount(2);
});
test("redactions dominate late originals and duplicate Matrix events", () => {
	const source = new Mock();
	const c = source.rooms[0];
	const m = { ...c.items[0] };
	merge(c, m);
	redact(c, m.id);
	merge(c, m);
	expect(c.items.filter((x) => x.id === m.id)).toHaveLength(1);
	expect(c.items[0].text).toBe("");
});
test("composer limits, IME, edit, react, pin, recall and local viewer", async ({
	page: p,
}) => {
	await start(p, "?channel=local");
	const input = p.locator("textarea");
	await input.fill("🌙".repeat(2000));
	await expect(button(p, "发送")).toBeEnabled();
	await input.fill("🌙".repeat(2001));
	await expect(button(p, "发送")).toBeDisabled();
	await input.fill("合成输入");
	await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
	await expect(input).toHaveValue("合成输入");
	await input.fill("<b>原文</b>");
	await expect(button(p, "发送")).toBeEnabled();
	await input.press("Enter");
	await expect(p.locator("#stream .msg").last().locator(".bubble")).toHaveText(
		"<b>原文</b>",
	);
	await input.fill("原文");
	await input.press("Enter");
	const last = p.locator("#stream .msg").last();
	await expect(last.locator(".bubble")).toHaveText("原文");
	const more = last.getByTitle("消息操作");
	await more.click();
	await button(p, "编辑").click();
	await input.fill("已修改原文");
	await input.press("Enter");
	await more.click();
	await button(p, "置顶").click();
	await expect(p.locator("#pin")).toContainText("已修改原文");
	await more.click();
	await p.locator(".reactions button").first().click();
	await expect(last.locator(".react")).toContainText("👍");
	await more.click();
	await button(p, "撤回").click();
	await expect(p.locator("#app")).not.toContainText("已修改原文");
	await p.locator(".rooms").last().click();
	await button(p, "共 5 条").click();
	// Room loads both assets on demand. Check the actual click-triggered imports
	// before testing the rendered dialog, including a cold Vite transform.
	const [script, style] = await Promise.all([
		p.waitForResponse((r) =>
			/fancyapps.*\.js$/i.test(new URL(r.url()).pathname),
		),
		p.waitForResponse((r) =>
			/fancyapps.*fancybox\.css$/i.test(new URL(r.url()).pathname),
		),
		p.locator("article .photo").click(),
	]);
	expect(script.ok()).toBe(true);
	expect(style.ok()).toBe(true);
	await expect(p.locator(".fancybox__container")).toBeVisible();
	await p.keyboard.press("Escape");
	await expect(p.locator(".fancybox__container")).toHaveCount(0);
});
test("deep link and scrolling up never lose the reading position", async ({
	page: p,
}) => {
	await start(p, "?channel=lobby&message=%242");
	await expect(p.locator(".hit")).toHaveAttribute("data-event", "$2");
	await button(p, "返回原位置").click();
	const log = p.getByRole("log");
	await log.evaluate((el) => (el.scrollTop = 60));
	await expect(p.getByText(/最新消息/)).toBeVisible();
	await scenario(p, "收到新消息");
	await expect(log).toContainText("新茶泡好了");
	expect(await log.evaluate((el) => el.scrollTop)).toBe(60);
	await scenario(p, "切换大厅权限");
	await expect(log).toHaveCount(0);
	await expect(p.locator(".tea-notice,#panel,#pin")).toHaveCount(0);
});
test.describe("touch gestures", () => {
	test.use({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
	});
	test("swipe reply and long press survive touch release", async ({
		page: p,
		browserName,
	}) => {
		test.skip(browserName !== "chromium", "Chromium CDP touch injection");
		await start(p);
		const c = await p.context().newCDPSession(p);
		async function gesture(selector: string, move = 0) {
			const el = p.locator("#stream .msg").last().locator(selector);
			await el.scrollIntoViewIfNeeded();
			const box = await el.boundingBox();
			if (!box) throw Error("消息不可见");
			const x = box.x + box.width / 2;
			const y = box.y + box.height / 2;
			await c.send("Input.dispatchTouchEvent", {
				type: "touchStart",
				touchPoints: [{ x, y }],
			});
			if (move) {
				for (let i = 1; i <= 6; i++)
					await c.send("Input.dispatchTouchEvent", {
						type: "touchMove",
						touchPoints: [{ x: x + (move * i) / 6, y }],
					});
			} else await p.waitForTimeout(600);
			await c.send("Input.dispatchTouchEvent", {
				type: "touchEnd",
				touchPoints: [],
			});
		}
		await gesture(".bubble", 85);
		await expect(p.locator("footer")).toContainText("回复 ·");
		await gesture(".face");
		await expect(p.locator("textarea")).toHaveValue("@阿澈 ");
		await gesture(".bubble");
		await button(p, "回复").tap();
		await expect(p.locator("footer")).toContainText("回复 ·");
	});
});

test("dev3 transaction outcomes, identity scope and message validation", () => {
	const source = new Mock();
	expect(source.join({ rulesVersion: source.rulesVersion })).toEqual({
		error: "SESSION_REQUIRED",
	});
	source.actor = people[0];
	expect(source.join({ rulesVersion: "old" })).toEqual({
		error: "RULES_CHANGED",
	});
	const body = { txn: "tx-1", text: "原文" };
	source.next = "失败";
	const failed = source.send("local", body);
	expect(failed).toMatchObject({ status: "failed", eventId: null });
	expect(source.send("local", body)).toEqual(failed);
	expect(source.send("local", { ...body, text: "覆盖" })).toEqual({
		error: "TXN_CONFLICT",
	});
	expect(source.lookup("lobby", body.txn)).toEqual({ error: "TXN_NOT_FOUND" });
	expect(source.send("local", { ...body, txn: "tx-2" })).toMatchObject({
		status: "sent",
	});
	source.actor = people[7];
	expect(source.lookup("local", body.txn)).toEqual({ error: "TXN_NOT_FOUND" });
	source.next = "结果未知";
	expect(source.send("local", body)).toBeUndefined();
	expect(source.lookup("local", body.txn)).toMatchObject({
		status: "sent",
		txn: body.txn,
	});
	source.next = "限流";
	expect(source.send("lobby", body)).toEqual({
		error: "SEND_LIMIT",
		retryMs: 3000,
	});
	expect(source.lookup("lobby", body.txn)).toEqual({ error: "TXN_NOT_FOUND" });
	for (const text of ["  ", "a\u0000b", "\ud800", "🌙".repeat(2001)])
		expect(validText(text)).toBe(false);
	for (const text of [
		"茶\t水\n1 < 2",
		"<hello>",
		"<u>测试</u>",
		"<https://example.com>",
		"<em>内容</em>",
	])
		expect(validText(text)).toBe(true);
});
test("dev3 history isolates channels, preserves cursors and removes redacted text", () => {
	const c = new Mock().rooms[0];
	c.after = "latest";
	const original = c.items[0];
	const item = {
		...original,
		type: "redacted",
		text: null,
		replyTo: null,
		channelId: c.id,
	};
	applyPage(
		c,
		{
			before: "older",
			after: "previous",
			hasMore: true,
			items: [
				item,
				{ ...item, id: "$wrong", channelId: "lobby" },
				{ ...item, id: "$img", type: "image" },
			],
		},
		"older",
	);
	expect(c.after).toBe("latest");
	expect(c.before).toBe("older");
	expect(c.items.find((m) => m.id === "$wrong")).toBeUndefined();
	expect(c.items.find((m) => m.id === "$img")?.text).toBe("[图片]");
	merge(c, original);
	expect(c.items.find((m) => m.id === original.id)).toMatchObject({
		withdrawn: true,
		text: "",
	});
});
test("dev3 waiting admission and explicit channel leave preserve independent rights", async ({
	page: p,
}) => {
	await start(p, "?as=new");
	await scenario(p, "等待邀请");
	await p.locator("textarea").fill("先在站内加入");
	await button(p, "加入并发送").click();
	await expect(p.getByRole("log")).toContainText("先在站内加入");
	await p.locator(".rooms").last().click();
	await expect(p.locator(".empty")).toContainText("等待邀请");
	await expect(p.locator("#stream,#pin,#panel")).toHaveCount(0);
	await p.locator(".rooms").first().click();
	await p.getByTitle("更多选项").click();
	await button(p, "退出频道").click();
	await expect(p.getByRole("log")).toBeVisible();
	await p.locator("textarea").fill("保留");
	await expect(button(p, "发送")).toBeDisabled();
	await p.getByTitle("更多选项").click();
	await button(p, "重新加入频道").click();
	await expect(button(p, "发送")).toBeEnabled();
	await expect(p.locator("textarea")).toHaveValue("保留");
});

test("dev17 markdown parser, syntax highlighter, and XSS-safe rendering semantics", () => {
	const unclosedFence =
		"```javascript\n// JavaScript 代码块\nfunction hello() {\n  console.log(\"Hello Markdown!\")\n}\n'''";
	const blocks = parseMarkdownBlocks(unclosedFence);
	expect(blocks).toEqual([
		{
			kind: "codeBlock",
			lang: "javascript",
			code: "// JavaScript 代码块\nfunction hello() {\n  console.log(\"Hello Markdown!\")\n}\n'''",
		},
	]);

	const rich = parseMarkdownBlocks(
		[
			"# 标题一",
			"## 标题二",
			"<u>测试</u> ==高亮== x^2^ H~2~O ~~删~~ ||秘||",
			"<https://example.com>",
			"- [ ] 待办",
			"- [x] 完成",
			"",
			"| 列A | 列B |",
			"| :--- | ---: |",
			"| 1 | 2 |",
			"",
			"---",
			"![图](https://example.com/a.png)",
		].join("\n"),
	);
	expect(rich.some((b) => b.kind === "heading" && b.level === 1)).toBe(true);
	expect(rich.some((b) => b.kind === "heading" && b.level === 2)).toBe(true);
	expect(rich.some((b) => b.kind === "list" && b.taskList === true)).toBe(true);
	expect(rich.some((b) => b.kind === "table")).toBe(true);
	expect(rich.some((b) => b.kind === "hr")).toBe(true);

	expect(redactSpoilers("前文 ||隐藏|| 与 `||代码||`")).toBe(
		"前文 [剧透内容] 与 `||代码||`",
	);
	expect(safePlainText("# 标题\n> 引用\n||剧透||")).toBe(
		"标题 引用 [剧透内容]",
	);

	const tokens = highlightCode('const x = "hi"; // comment', "ts");
	expect(tokens.some((t) => t.cls === "kw" && t.text === "const")).toBe(true);
	expect(tokens.some((t) => t.cls === "str" && t.text === '"hi"')).toBe(true);
	expect(tokens.some((t) => t.cls === "cmt")).toBe(true);

	// Technical expressions must not be misparsed by custom extensions
	const exprBlocks = parseMarkdownBlocks(
		"a==1 && b==2 与 foo || bar || baz 与 www.example.com/~alice/~bob",
	);
	expect(exprBlocks[0]?.kind).toBe("paragraph");
	if (exprBlocks[0]?.kind === "paragraph") {
		expect(exprBlocks[0].inlines.some((n) => n.kind === "mark")).toBe(false);
		expect(exprBlocks[0].inlines.some((n) => n.kind === "spoiler")).toBe(false);
		expect(exprBlocks[0].inlines.some((n) => n.kind === "sub")).toBe(false);
	}

	// Format toolbar actions (including new extended actions) preserve selection & wrapping
	expect(applyFormatToolbar("hello world", 6, 11, "highlight")).toMatchObject({
		value: "hello ==world==",
		selectionStart: 8,
		selectionEnd: 13,
	});
	expect(applyFormatToolbar("测试", 0, 2, "underline")).toMatchObject({
		value: "<u>测试</u>",
		selectionStart: 3,
		selectionEnd: 5,
	});
	expect(applyFormatToolbar("标题", 0, 2, "heading")).toMatchObject({
		value: "## 标题",
		selectionStart: 3,
		selectionEnd: 5,
	});
	expect(applyFormatToolbar("一\n二", 0, 3, "taskList").value).toBe(
		"- [ ] 一\n- [ ] 二",
	);
	expect(applyFormatToolbar("x", 1, 1, "sup").value).toBe("x^上标^");
	expect(applyFormatToolbar("H", 1, 1, "sub").value).toBe("H~下标~");
	expect(applyFormatToolbar("前文", 2, 2, "table").value).toContain(
		"| 列1 | 列2 |",
	);
	expect(applyFormatToolbar("前文", 2, 2, "hr").value).toBe("前文\n\n---\n");
});
