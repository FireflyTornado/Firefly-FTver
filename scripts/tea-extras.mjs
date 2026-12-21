import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
export async function exercise({
	a,
	b,
	admin,
	who,
	stats,
	until,
	choose,
	submit,
	menu,
	sockets,
	dir,
	msg,
	mark,
}) {
	const first = stats.map(({ pins, reactions }) => ({ pins, reactions }));
	const stages = [];
	const stage = (name) => {
		mark(name);
		stages.push(name);
	};
	const input = a.locator("textarea");
	const suffix = String(Date.now()).slice(-5);
	const sample = `今晚八点 · 茶室读书会 ${suffix}`;
	const root = `清风与星光 ${suffix}`;
	const row = (p, text) => p.locator(".msg").filter({ hasText: text }).last();
	const more = async (p, text) => {
		const item = row(p, text);
		await item.hover();
		await item.getByTitle("消息操作").click();
	};
	const close = async (p) => {
		if (await p.locator(".msg-menu").count()) await p.keyboard.press("Escape");
		else await p.locator(".sheet").getByTitle("收起").click();
	};
	const reload = async () => {
		await a.reload({ waitUntil: "domcontentloaded" });
		await input.waitFor();
	};
	const snap = async (p, name) => {
		await p.mouse.move(1, 1);
		await p.screenshot({
			path: `${dir + name}.png`,
			animations: "disabled",
			style:
				".meta b,.roster b,.roster small,.identity b,.preview,.pinSheet small,.bubble:not([data-public]),.bubble:not([data-public]) * ,.sys span,textarea,footer .mention{color:transparent!important;text-shadow:none!important}",
		});
	};
	stage("draft");
	await submit(b, root);
	await row(a, root).hover();
	await row(a, root).getByTitle("回复").click();
	await input.fill(who[1]);
	await a.locator(".choices .chosen").waitFor();
	await input.press("Enter");
	await input.fill(sample);
	await wait(300);
	await reload();
	await until(async () => (await input.inputValue()) === sample);
	await a.getByText("取消回复").waitFor();
	assert.equal(await a.locator("footer .mention").count(), 1);
	assert.equal(await msg(b, sample).count(), 0);
	await choose(1);
	assert.equal(await input.inputValue(), "");
	await input.fill("大厅的茶点");
	await choose(0);
	assert.equal(await input.inputValue(), sample);
	stage("conflict");
	const tab = await a.context().newPage();
	await tab.route("**/*", (r) =>
		new URL(r.request().url()).origin === new URL(a.url()).origin
			? r.continue()
			: r.abort(),
	);
	await tab.goto(a.url(), { waitUntil: "domcontentloaded" });
	await tab.locator("textarea").waitFor();
	await tab.locator("textarea").fill("另一个窗口");
	await a.getByText("载入新版").click();
	assert.equal(await input.inputValue(), "另一个窗口");
	await tab.close();
	await menu(a, "清除本频道草稿");
	await reload();
	assert.equal(await input.inputValue(), "");
	stage("pending");
	await submit(a, sample);
	await input.fill("下一条草稿");
	await wait(1800);
	await reload();
	assert.equal(await input.inputValue(), "下一条草稿");
	assert.equal(await msg(b, sample).count(), 1);
	await input.fill("");
	stage("powers");
	const pre =
		"const r=room('local'),power=r+'state/m.room.power_levels',pins=r+'state/m.room.pinned_events',ext=await login();";
	const old = admin(`${pre}console.log(JSON.stringify(await api('',power)))`);
	const initial = admin(
		`${pre}console.log(JSON.stringify(await ext(pins).catch(e=>{if(e.status===404)return {pinned:[]};throw e})))`,
	);
	const external = (code) => admin(pre + code);
	const mx = JSON.stringify(who[0]);
	const setPins = (n) =>
		external(
			`const ids=[];for(let i=1;i<=${n};i++){ids.push((await ext(r+'send/m.room.message/'+crypto.randomUUID(),'PUT',{msgtype:'m.text',body:'星光茶会 · 第 '+i+' 期'})).event_id)}await ext(pins,'PUT',{pinned:ids})`,
		);
	const count = (p, n) => p.locator("#pin").getByText(`共 ${n} 条`);
	const loss = (endpoint) =>
		a.evaluate((endpoint) => {
			const original = window.fetch;
			window.fetch = async (url, init) => {
				const response = await original(url, init);
				if (
					String(url).endsWith(`/${endpoint}`) &&
					init?.method === "POST" &&
					JSON.parse(init.body).action !== "list" &&
					response.ok
				) {
					window.fetch = original;
					throw new TypeError("offline");
				}
				return response;
			};
		}, endpoint);
	try {
		external(
			`const old=${old};const level=old.events?.['m.room.pinned_events']??old.state_default??50;await api('',power,'PUT',{...old,users:{...old.users,[${mx}]:level,[observer]:level}})`,
		);
		setPins(0);
		await reload();
		await wait(900);
		assert(!(await a.locator("#pin").count()));
		await more(b, sample);
		assert.equal(await b.getByText("置顶", { exact: true }).count(), 0);
		await close(b);
		stage("one");
		await loss("pins");
		await more(a, sample);
		await a.locator(".msg-menu").getByText("置顶", { exact: true }).click();
		stage("pin-read");
		await count(a, 1).waitFor();
		await count(b, 1).waitFor();
		await b.locator("#pin .grow").click();
		await b.locator(".msg.hit").waitFor();
		await b.getByText("返回原位置").click();
		await count(a, 1).click();
		await a.getByText("取消置顶").click();
		await a.getByText("暂无置顶消息").waitFor();
		await close(a);
		stage("five");
		setPins(5);
		await count(a, 5).click();
		assert.equal(await a.locator("article").count(), 5);
		await snap(a, "pins-desktop");
		await close(a);
		stage("snap");
		await a
			.locator("[data-wm-drag]")
			.first()
			.hover({ position: { x: 180, y: 20 } });
		await a.mouse.down();
		await a.mouse.move(1, 250, { steps: 8 });
		await a.locator("[data-wm-snap-preview]").waitFor();
		await a.mouse.up();
		await a.locator('[data-wm-stage="snapped"] #app').waitFor();
		await count(a, 5).click();
		await snap(a, "pins-snapped");
		await close(a);
		stage("overflow");
		setPins(13);
		await count(b, 13).waitFor();
		await b.setViewportSize({ width: 390, height: 844 });
		await wait(500);
		await count(b, 13).click();
		assert(
			await b
				.locator(".pinSheet")
				.evaluate(
					(el) => el.scrollHeight > el.clientHeight && el.clientWidth > 340,
				),
		);
		await snap(b, "pins-mobile");
		await close(b);
		await b.setViewportSize({ width: 1440, height: 900 });
		await wait(500);
		stage("emoji");
		const title = `茉莉花茶 ${suffix}`;
		await submit(a, title);
		await msg(b, title).waitFor();
		stage("emoji-menu");
		await row(b, title).evaluate((el) => el.scrollIntoView());
		await loss("reactions");
		await more(a, title);
		await a.locator(".reactions").getByText("👍").click();
		const chip = (p) => row(p, title).locator(".react button");
		stage("emoji-b");
		await chip(b).filter({ hasText: "👍 1" }).waitFor();
		stage("emoji-a");
		await chip(a).waitFor();
		stage("emoji-two");
		await chip(b).click();
		await chip(a).filter({ hasText: "👍 2" }).waitFor();
		await row(a, title)
			.locator(".bubble")
			.evaluate((el) => (el.dataset.public = "1"));
		await snap(a, "emoji");
		await reload();
		await chip(a).filter({ hasText: "👍 2" }).waitFor();
		stage("offline");
		const caught = stats[1].caught;
		sockets[1]();
		await chip(a).click();
		stage("reconnect");
		await until(() => stats[1].caught >= caught + 2);
		await chip(b).filter({ hasText: "👍 1" }).waitFor();
		stage("rapid");
		await chip(b).dblclick();
		await chip(a).waitFor({ state: "detached" });
		stage("offline-add");
		const before = stats[1].caught;
		sockets[1]();
		await more(a, title);
		await a.locator(".reactions").getByText("🎉").click();
		await until(() => stats[1].caught >= before + 2);
		await chip(b).filter({ hasText: "🎉 1" }).waitFor();
		stage("withdraw");
		await row(a, title).hover();
		await row(a, title).getByTitle("撤回").click();
		await msg(b, title).waitFor({ state: "detached" });
		stage("unloaded");
		const oldID = await row(a, sample).evaluate((el) => el.dataset.event);
		external(
			`await ext(pins,"PUT",{pinned:[${JSON.stringify(oldID)}]});for(let i=0;i<16;i++)await ext(r+"send/m.room.message/"+crypto.randomUUID(),"PUT",{msgtype:"m.text",body:"茶室书单 · "+i})`,
		);
		await reload();
		await count(a, 1).waitFor();
		assert(!(await msg(a, sample).count()));
		await a.locator("#pin .grow").click();
		await a.locator(".msg.hit").filter({ hasText: sample }).waitFor();
		await a.getByText("返回原位置").click();
		stage("pin-tombstone");
		await row(a, sample).hover();
		await row(a, sample).getByTitle("撤回").click();
		await b.locator("#pin").getByText("原消息已撤回").waitFor();
		assert(!(await msg(b, sample).count()));
	} finally {
		try {
			external(`await ext(pins,'PUT',${initial})`);
		} finally {
			external(`await api('',power,'PUT',${old})`);
		}
	}
	stage("logout");
	await input.fill("离开前清理");
	await menu(a, "退出账号");
	await a.getByLabel("本地邮箱").waitFor();
	assert(
		!(await a.evaluate(() =>
			Object.keys(localStorage).some((k) => k.startsWith("firefly.tea.draft.")),
		)),
	);
	writeFileSync(
		`${dir}extras.json`,
		JSON.stringify({ first, stats, stages }, null, 2),
	);
}
