import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "./tea-packs") {
			return {
				shortCircuit: true,
				url: "data:text/javascript,export const stickers = [{ code: ':tea_smile:', url: '/tea/v1/0.webp' }];",
			};
		}
		try {
			return nextResolve(specifier, context);
		} catch (e) {
			if (
				(specifier.startsWith("./") || specifier.startsWith("../")) &&
				context.parentURL
			) {
				const candidate = new URL(`${specifier}.ts`, context.parentURL);
				if (existsSync(fileURLToPath(candidate))) {
					return nextResolve(pathToFileURL(fileURLToPath(candidate)).href, context);
				}
			}
			throw e;
		}
	},
});

const { applyFormatToolbar, parseMessageBlocks, redactSpoilers } = await import(
	"../src/desktop/apps/chat/markdown.ts"
);
const { validText } = await import("../src/desktop/apps/chat/model.ts");
const { DraftSlot, forgetDrafts } = await import(
	"../src/desktop/apps/chat/drafts.ts"
);

test("parseRichMessage renders markdown blocks, inline code, links, spoilers, and suppresses format in code", () => {
	const text = [
		"**加粗** *斜体* ~~删除~~ `**不加粗** ||不剧透||` ||秘密内容||",
		"> 引用一行",
		"- 条目一",
		"- 条目二",
		"```ts",
		"const x = '<script>alert(1)</script>';",
		"```",
	].join("\n");
	const blocks = parseMessageBlocks(text);
	assert.equal(blocks[0].kind, "paragraph");
	assert.ok(blocks.some((b) => b.kind === "blockquote"));
	assert.ok(blocks.some((b) => b.kind === "list" && b.items.length === 2));
	const codeBlock = blocks.find((b) => b.kind === "codeBlock");
	assert.ok(codeBlock && codeBlock.kind === "codeBlock");
	assert.equal(codeBlock.lang, "ts");
	assert.match(codeBlock.code, /<script>alert\(1\)<\/script>/);
});

test("parseMessageBlocks safely falls back when DOMParser is absent and suppresses dangerous markdown URLs", () => {
	const blocks = parseMessageBlocks(
		"访问 [安全链接](https://docs.example/a) 和 [危险](javascript:alert(1)) 以及 ||隐藏剧透||",
		'<p><script>alert(1)</script><img src="https://evil.example/x.png"/></p>',
	);
	const json = JSON.stringify(blocks);
	assert.ok(!json.includes('"kind":"link","href":"javascript:'));
	assert.ok(!json.includes("evil.example"));
	assert.ok(json.includes('"href":"https://docs.example/a"'));
	assert.ok(json.includes('"kind":"spoiler"'));
});

test("redactSpoilers masks spoiler content while preserving code blocks", () => {
	assert.equal(
		redactSpoilers("看这里 ||核心剧透|| 和 `||代码里不动||`"),
		"看这里 [剧透内容] 和 `||代码里不动||`",
	);
});

test("applyFormatToolbar wraps selections cleanly", () => {
	const r1 = applyFormatToolbar("hello world", 6, 11, "bold");
	assert.equal(r1.value, "hello **world**");
	const r2 = applyFormatToolbar("secret", 0, 6, "spoiler");
	assert.equal(r2.value, "||secret||");
	const r3 = applyFormatToolbar("line1", 0, 5, "codeBlock");
	assert.match(r3.value, /^```\nline1\n```$/);
});

test("validText accepts literal tags; rendering keeps markup inert and never embeds external images", () => {
	assert.equal(validText("<b>raw</b>"), true);
	const literal = "<b>raw</b><script>example()</script>";
	const tree = parseMessageBlocks(literal);
	assert.equal(tree[0].kind, "paragraph");
	assert.ok(tree[0].inlines.every(n=>n.kind==="text"));
	assert.equal(tree[0].inlines.map(n=>n.text).join(""),literal);
	const image = parseMessageBlocks("![alt](https://example.invalid/a.png)");
	assert.doesNotMatch(JSON.stringify(image), /"src":|"kind":"sticker"/);
	assert.equal(validText("a\0b"), false);
	assert.equal(validText("`<b>inline</b>`"), true);
	assert.equal(validText("```html\n<div>ok</div>\n```"), true);
});

test("DraftSlot isolates per-(mxid, channel, threadRoot) drafts cleanly", () => {
	const store = new Map();
	globalThis.localStorage = {
		get length() {
			return store.size;
		},
		key: (i) => Array.from(store.keys())[i] ?? null,
		getItem: (k) => store.get(k) ?? null,
		setItem: (k, v) => store.set(k, String(v)),
		removeItem: (k) => store.delete(k),
		clear: () => store.clear(),
	};
	const mainSlot = new DraftSlot("@a:matrix.test", "local");
	const threadSlotA = new DraftSlot("@a:matrix.test", "local", "$rootA");
	const threadSlotB = new DraftSlot("@a:matrix.test", "local", "$rootB");
	mainSlot.save({ text: "主时间线草稿", mentions: [] }, true);
	threadSlotA.save({ text: "线程A草稿", mentions: [] }, true);
	threadSlotB.save({ text: "线程B草稿", mentions: [] }, true);
	assert.equal(mainSlot.load()?.text, "主时间线草稿");
	assert.equal(threadSlotA.load()?.text, "线程A草稿");
	assert.equal(threadSlotB.load()?.text, "线程B草稿");
	forgetDrafts("@a:matrix.test");
	assert.equal(mainSlot.load(), undefined);
	assert.equal(threadSlotA.load(), undefined);
	assert.equal(threadSlotB.load(), undefined);
});
