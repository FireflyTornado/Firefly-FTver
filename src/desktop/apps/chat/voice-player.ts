// Shared single-active voice playback coordinator, runtime format probing,
// played-status persistence, and PCM WAV fallback encoder.

let activeStop: (() => void) | null = null;
let activeId = "";

const PLAYED_KEY = "firefly.tea.voice.played.v1";
const playedMemory = new Set<string>();

function loadPlayedSet(): Set<string> {
	try {
		const raw = sessionStorage.getItem(PLAYED_KEY);
		if (raw) {
			const arr = JSON.parse(raw);
			if (Array.isArray(arr)) {
				for (const id of arr) if (typeof id === "string") playedMemory.add(id);
			}
		}
	} catch {}
	return playedMemory;
}

export function isVoicePlayed(id: string): boolean {
	return loadPlayedSet().has(id);
}

export function markVoicePlayed(id: string): void {
	const set = loadPlayedSet();
	if (set.has(id)) return;
	set.add(id);
	try {
		sessionStorage.setItem(PLAYED_KEY, JSON.stringify([...set].slice(-200)));
	} catch {}
}

export function claimActiveVoice(id: string, stopFn: () => void): void {
	if (activeStop && activeId !== id) {
		try {
			activeStop();
		} catch {}
	}
	activeId = id;
	activeStop = stopFn;
}

export function releaseActiveVoice(id: string): void {
	if (activeId === id) {
		activeId = "";
		activeStop = null;
	}
}

export function stopAllVoices(): void {
	if (activeStop) {
		try {
			activeStop();
		} catch {}
		activeId = "";
		activeStop = null;
	}
}

export interface RecordingFormatProbe {
	mimeType: string;
	ext: string;
	mode: "mediarecorder" | "wav-fallback" | "unsupported";
}

export function probeRecordingFormat(): RecordingFormatProbe {
	if (typeof MediaRecorder !== "undefined") {
		const candidates: Array<{ mime: string; ext: string }> = [
			{ mime: "audio/ogg;codecs=opus", ext: "ogg" },
			{ mime: "audio/webm;codecs=opus", ext: "webm" },
			{ mime: "audio/mp4;codecs=mp4a.40.2", ext: "m4a" },
			{ mime: "audio/mp4", ext: "m4a" },
			{ mime: "audio/webm", ext: "webm" },
		];
		for (const c of candidates) {
			try {
				if (MediaRecorder.isTypeSupported(c.mime)) {
					return { mimeType: c.mime, ext: c.ext, mode: "mediarecorder" };
				}
			} catch {}
		}
	}
	if (typeof AudioContext !== "undefined") {
		return { mimeType: "audio/wav", ext: "wav", mode: "wav-fallback" };
	}
	return { mimeType: "", ext: "", mode: "unsupported" };
}

export function probePlaybackFormats(): Record<string, string> {
	if (typeof document === "undefined") return {};
	const audio = document.createElement("audio");
	return {
		"audio/ogg;codecs=opus": audio.canPlayType("audio/ogg;codecs=opus"),
		"audio/webm;codecs=opus": audio.canPlayType("audio/webm;codecs=opus"),
		"audio/mp4": audio.canPlayType("audio/mp4"),
		"audio/wav": audio.canPlayType("audio/wav"),
		"audio/mpeg": audio.canPlayType("audio/mpeg"),
	};
}

export function formatVoiceDuration(ms: number): string {
	const totalSec = Math.max(0, Math.round(ms / 1000));
	const m = Math.floor(totalSec / 60);
	const s = totalSec % 60;
	return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatFileSize(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KiB`;
	return `${(bytes / 1048576).toFixed(2)} MiB`;
}

export function encodeMonoWav(
	samples: Float32Array[],
	sampleRate: number,
): Blob {
	let total = 0;
	for (const chunk of samples) total += chunk.length;
	const dataSize = total * 2;
	const buf = new ArrayBuffer(44 + dataSize);
	const view = new DataView(buf);
	const writeStr = (offset: number, s: string) => {
		for (let i = 0; i < s.length; i++)
			view.setUint8(offset + i, s.charCodeAt(i));
	};
	writeStr(0, "RIFF");
	view.setUint32(4, 36 + dataSize, true);
	writeStr(8, "WAVE");
	writeStr(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	writeStr(36, "data");
	view.setUint32(40, dataSize, true);
	let offset = 44;
	for (const chunk of samples) {
		for (let i = 0; i < chunk.length; i++) {
			const clamped = Math.max(-1, Math.min(1, chunk[i]));
			view.setInt16(
				offset,
				clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
				true,
			);
			offset += 2;
		}
	}
	return new Blob([buf], { type: "audio/wav" });
}
