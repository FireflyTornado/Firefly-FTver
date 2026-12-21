import assert from "node:assert/strict";
import test from "node:test";
import {
	countGraphemes,
	groupRoster,
	relativeTime,
	safeExternalUrl,
	validateBioInput,
} from "../src/desktop/apps/chat/format-utils.ts";

test("100 synthetic members grouping, deduplication, search and stable ordering", () => {
	const members = [];
	for (let i = 0; i < 100; i++) {
		const status =
			i < 35 ? "online" : i < 45 ? "dnd" : i < 65 ? "away" : i < 85 ? "offline" : "unknown";
		members.push({
			mxid:
				i === 99
					? "@very_long_member_identifier_0123456789abcdef_tea:mystery.example"
					: `@_chat_u${String(i).padStart(3, "0")}:${i >= 85 ? "bell.example" : "matrix.test"}`,
			name: i < 4 ? "同名茶友" : `茶友${String(i).padStart(3, "0")}`,
			avatar: "",
			source: i >= 85 ? "matrix" : "tea",
			status,
			typing: false,
			siteKey: i >= 85 ? (i === 99 ? undefined : "bell") : "inn",
			siteName: i >= 85 ? (i === 99 ? undefined : "风铃小筑") : "夜萤客栈",
		});
	}
	// Duplicate entry must deduplicate cleanly
	members.push({ ...members[0], name: "同名茶友" });

	const t0 = performance.now();
	const all = groupRoster(members, "");
	const tGroup = performance.now() - t0;

	assert.equal(all.totalCount, 100);
	assert.equal(all.onlineCount, 45);
	assert.equal(all.filteredCount, 100);
	assert.equal(all.groups[0].items.length, 45);
	assert.equal(all.groups[1].items.length, 20);
	assert.equal(all.groups[2].items.length, 20);
	assert.equal(all.groups[3].items.length, 15);
	assert(tGroup < 100, `Expected fast grouping, got ${tGroup}ms`);

	// Search by nickname, site, and full MXID
	const byName = groupRoster(members, "同名茶友");
	assert.equal(byName.filteredCount, 4);
	assert.equal(byName.totalCount, 100);

	const bySite = groupRoster(members, "风铃小筑");
	assert.equal(bySite.filteredCount, 14);

	const byMxid = groupRoster(
		members,
		"@very_long_member_identifier_0123456789abcdef_tea:mystery.example",
	);
	assert.equal(byMxid.filteredCount, 1);
	assert.equal(byMxid.groups[3].items[0].mxid.includes("mystery.example"), true);

	const noMatch = groupRoster(members, "不存在的茶友xyz");
	assert.equal(noMatch.filteredCount, 0);
});

test("bio validation matches backend 80-grapheme single-line plain text rules", () => {
	const emoji = "👨‍👩‍👧‍👦";
	assert.equal(countGraphemes(emoji), 1);
	assert.equal(validateBioInput("茶".repeat(79) + emoji).ok, true);
	assert.equal(validateBioInput("茶".repeat(80) + emoji).ok, false);
	assert.equal(validateBioInput("第一行\n第二行").ok, false);
	assert.equal(validateBioInput("<b>粗体</b>").ok, false);
	assert.equal(validateBioInput("   ").ok, true);
	assert.equal(validateBioInput("   ").normalized, "");
});

test("URL safety and relative time formatting", () => {
	assert.equal(safeExternalUrl("https://inn.example/a"), "https://inn.example/a");
	assert.equal(safeExternalUrl("javascript:alert(1)"), "");
	assert.equal(safeExternalUrl("data:text/html,hi"), "");
	assert.equal(safeExternalUrl("https://u:p@inn.example"), "");
	const now = 1800000000000;
	assert.equal(relativeTime(now - 20000, now), "刚刚");
	assert.equal(relativeTime(now - 5 * 60000, now), "5 分钟前");
	assert.equal(relativeTime(now - 3 * 3600000, now), "3 小时前");
	assert.equal(relativeTime(now - 4 * 86400000, now), "4 天前");
	assert.equal(relativeTime(null, now), "未知");
});
