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
					return nextResolve(
						pathToFileURL(fileURLToPath(candidate)).href,
						context,
					);
				}
			}
			throw e;
		}
	},
});

const { serverFrame } = await import("../src/desktop/apps/chat/frames.ts");
const { safePlainText } = await import("../src/desktop/apps/chat/markdown.ts");
const {
	claimActiveVoice,
	encodeMonoWav,
	formatFileSize,
	formatVoiceDuration,
	releaseActiveVoice,
	stopAllVoices,
} = await import("../src/desktop/apps/chat/voice-player.ts");

test("safePlainText strips Markdown formatting and preserves spoiler masking", () => {
	assert.equal(
		safePlainText("来自夜萤客栈的 **联邦编辑后正文**"),
		"来自夜萤客栈的 联邦编辑后正文",
	);
	assert.equal(
		safePlainText("秘密 ||隐藏剧情|| 和 [链接](https://inn.example)"),
		"秘密 [剧透内容] 和 链接",
	);
	assert.equal(
		safePlainText("```js\nconsole.log(1)\n```\n> 引用 *强调*"),
		"[代码] console.log(1) 引用 强调",
	);
});

test("frames validates file and voice message payloads strictly", () => {
	assert.equal(
		serverFrame({
			channel: "lobby",
			type: "message",
			cursor: "1.abc",
			item: {
				id: "$f1",
				channelId: "lobby",
				sender: "@xiaoman:bell.test",
				time: 1797724900000,
				type: "file",
				text: null,
				replyTo: null,
				file: {
					name: "guide.pdf",
					ext: "pdf",
					mimetype: "application/pdf",
					size: 1024,
					isAudio: false,
					remote: true,
					expires: null,
				},
			},
		}),
		true,
	);
	assert.equal(
		serverFrame({
			channel: "lobby",
			type: "message",
			cursor: "2.def",
			item: {
				id: "$v1",
				channelId: "lobby",
				sender: "@_chat_alice:matrix.test",
				time: 1797724905000,
				type: "voice",
				text: null,
				replyTo: null,
				voice: {
					name: "voice.ogg",
					mimetype: "audio/ogg",
					size: 4096,
					durationMs: 3200,
					waveform: [120, 420, 880],
					remote: false,
					expires: 1805500905000,
				},
			},
		}),
		true,
	);
	assert.equal(
		serverFrame({
			channel: "lobby",
			type: "message",
			cursor: "3.ghi",
			item: {
				id: "$v2",
				channelId: "lobby",
				sender: "@_chat_alice:matrix.test",
				time: 1797724905000,
				type: "voice",
				text: null,
				replyTo: null,
				voice: {
					name: "voice.ogg",
					mimetype: "audio/ogg",
					size: 4096,
					durationMs: 3200,
					waveform: [9999],
					remote: false,
					expires: null,
				},
			},
		}),
		false,
	);
});

test("voice-player enforces single active playback and formats sizes/durations", () => {
	let stoppedA = 0;
	let stoppedB = 0;
	claimActiveVoice("$a", () => stoppedA++);
	claimActiveVoice("$b", () => stoppedB++);
	assert.equal(stoppedA, 1);
	assert.equal(stoppedB, 0);
	stopAllVoices();
	assert.equal(stoppedB, 1);
	releaseActiveVoice("$b");

	assert.equal(formatVoiceDuration(62000), "1:02");
	assert.equal(formatFileSize(1536), "1.5 KiB");
	const wav = encodeMonoWav([new Float32Array(800)], 8000);
	assert.equal(wav.type, "audio/wav");
	assert.equal(wav.size, 44 + 1600);
});
