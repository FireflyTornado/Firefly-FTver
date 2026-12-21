import assert from "node:assert/strict";
import { test } from "node:test";
import { serverFrame } from "../src/desktop/apps/chat/frames.ts";

test("reaction WS frame validates valid eventIds and rejects invalid payloads", () => {
	assert.equal(
		serverFrame({
			channel: "lobby",
			type: "reaction",
			eventIds: ["$ev1", "$ev2"],
		}),
		true,
	);
	for (const bad of [
		{ channel: "lobby", type: "reaction", eventIds: [] },
		{ channel: "lobby", type: "reaction", eventIds: ["not-event"] },
		{ channel: "lobby", type: "reaction", eventIds: Array(33).fill("$ev") },
		{ channel: "lobby", type: "reaction", eventIds: "bad" },
	]) {
		assert.equal(serverFrame(bad), false, JSON.stringify(bad));
	}
});

test("member frame accepts federated remote status values and site fields", () => {
	assert.equal(
		serverFrame({
			channel: "lobby",
			type: "member",
			mxid: "@xiaoman:bell.test",
			member: {
				mxid: "@xiaoman:bell.test",
				name: "小满",
				avatar: "mxc://bell.test/avatar1",
				source: "matrix",
				status: "online",
				typing: false,
				siteKey: "bell",
				siteName: "风铃小筑",
				siteUrl: "https://bell.example",
				siteAccent: "amber",
				lastActiveAt: 1797724800000,
			},
		}),
		true,
	);
});
