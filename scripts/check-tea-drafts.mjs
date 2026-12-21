import assert from "node:assert/strict";
import { test } from "node:test";
import { DraftSlot, forgetDrafts } from "../src/desktop/apps/chat/drafts.ts";

const store = Object.create(null);
Object.defineProperty(globalThis, "localStorage", {
	value: {
		getItem: (k) => store[k] ?? null,
		setItem: (k, v) => {
			store[k] = v;
		},
		removeItem: (k) => {
			delete store[k];
		},
		get length() {
			return Object.keys(store).length;
		},
		key: (i) => Object.keys(store)[i] ?? null,
	},
});
const slot = () => new DraftSlot("@demo:matrix.test", "local");
test("draft revision, isolation, removal and expiry", () => {
	const a = slot();
	const d = { text: "茶点", reply: "$demo", mentions: ["@b:matrix.test"] };
	assert(a.save(d));
	const b = slot();
	assert.equal(b.load().text, d.text);
	assert(b.save(d));
	assert(!a.changed());
	assert(!new DraftSlot("@demo:matrix.test", "lobby").load());
	assert(!new DraftSlot("@other:matrix.test", "local").load());
	assert(a.save({ ...d, text: "星光" }));
	assert(!b.save({ text: "", mentions: [] }));
	assert.equal(slot().load().text, "星光");
	assert(b.save(d, true));
	const entry = JSON.parse(store[a.key]);
	assert.deepEqual(Object.keys(entry).sort(), [
		"mentions",
		"reply",
		"revision",
		"text",
		"until",
		"v",
	]);
	for (const bad of [
		"{",
		JSON.stringify({ ...entry, v: 2 }),
		JSON.stringify({ ...entry, until: 1 }),
		JSON.stringify({ ...entry, mentions: ["@room"] }),
	]) {
		store[a.key] = bad;
		assert(!slot().load());
		assert(!(a.key in store));
	}
	assert(b.save(d, true));
	forgetDrafts("@demo:matrix.test");
	assert(!slot().load());
});
