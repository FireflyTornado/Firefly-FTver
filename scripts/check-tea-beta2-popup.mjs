import assert from "node:assert/strict";
import {
	extractWalinePopupToken,
	walinePopupFeatures,
} from "../src/desktop/apps/chat/waline-popup.ts";

const origin = "https://waline.nightbugclub.cn";
const popupRef = { closed: false };
const otherRef = { closed: false };

// 1. Valid official Waline userInfo payload from exact origin & exact popup window
assert.equal(
	extractWalinePopupToken(
		{
			origin,
			source: popupRef,
			data: {
				type: "userInfo",
				data: {
					token: "eyJhbGciOiJIUzI1NiJ9.payload.sig",
					display_name: "茶友",
					objectId: 1,
				},
			},
		},
		origin,
		popupRef,
	),
	"eyJhbGciOiJIUzI1NiJ9.payload.sig",
);

// 2. Wrong origin rejected (even with valid source & payload)
assert.equal(
	extractWalinePopupToken(
		{
			origin: "https://evil.nightbugclub.cn",
			source: popupRef,
			data: { type: "userInfo", data: { token: "abc.def.ghi" } },
		},
		origin,
		popupRef,
	),
	null,
);

// 3. Wrong window source rejected (even with valid origin & payload)
assert.equal(
	extractWalinePopupToken(
		{
			origin,
			source: otherRef,
			data: { type: "userInfo", data: { token: "abc.def.ghi" } },
		},
		origin,
		popupRef,
	),
	null,
);

// 4. Null source or null expectedSource rejected
assert.equal(
	extractWalinePopupToken(
		{
			origin,
			source: null,
			data: { type: "userInfo", data: { token: "abc.def.ghi" } },
		},
		origin,
		popupRef,
	),
	null,
);
assert.equal(
	extractWalinePopupToken(
		{
			origin,
			source: popupRef,
			data: { type: "userInfo", data: { token: "abc.def.ghi" } },
		},
		origin,
		null,
	),
	null,
);

// 5. Unrelated message types / malformed payloads / unsafe tokens rejected
for (const bad of [
	null,
	"userInfo",
	{ type: "profile", data: { token: "abc.def.ghi" } },
	{ type: "TOKEN", data: "abc.def.ghi" },
	{ type: "userInfo", data: null },
	{ type: "userInfo", data: { token: "" } },
	{ type: "userInfo", data: { token: "   " } },
	{ type: "userInfo", data: { token: 12345 } },
	{ type: "userInfo", data: { token: "bad token with spaces" } },
	{ type: "userInfo", data: { token: "a\r\nb" } },
]) {
	assert.equal(
		extractWalinePopupToken(
			{ origin, source: popupRef, data: bad },
			origin,
			popupRef,
		),
		null,
	);
}

// 6. Popup features do NOT set noopener/noreferrer (required for window.opener & Referer)
const features = walinePopupFeatures({
	innerWidth: 1440,
	innerHeight: 900,
	screenX: 0,
	screenY: 0,
});
assert(!features.includes("noopener"));
assert(!features.includes("noreferrer"));
assert(features.includes("width=1024"));

console.log("PASS check-tea-beta2-popup");
