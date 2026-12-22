import { safeExternalUrl } from "./format-utils";
import { stickers } from "./tea-packs";

export type MdInline =
	| { kind: "text"; text: string }
	| { kind: "strong"; children: MdInline[] }
	| { kind: "em"; children: MdInline[] }
	| { kind: "del"; children: MdInline[] }
	| { kind: "code"; text: string }
	| { kind: "link"; href: string; label: string }
	| { kind: "spoiler"; reason: string; children: MdInline[] }
	| { kind: "sticker"; code: string; url: string }
	| { kind: "emoticon"; alt: string; mxc: string }
	| { kind: "br" };

export type MdBlock =
	| { kind: "paragraph"; inlines: MdInline[] }
	| { kind: "codeBlock"; lang: string; code: string }
	| { kind: "blockquote"; inlines: MdInline[] }
	| { kind: "list"; ordered: boolean; items: MdInline[][] };

export type FormatAction =
	| "bold"
	| "italic"
	| "strike"
	| "code"
	| "codeBlock"
	| "quote"
	| "link"
	| "list"
	| "spoiler";

const STICKER_MAP = new Map<string, string>(
	stickers.map((s) => [s.code, s.url]),
);

function parsePlainWithStickers(text: string): MdInline[] {
	if (!text) return [];
	const parts = text.split(/(\[[^[\]\n]{1,32}\])/g);
	const out: MdInline[] = [];
	for (const part of parts) {
		if (!part) continue;
		const url = STICKER_MAP.get(part);
		if (url) out.push({ kind: "sticker", code: part, url });
		else out.push({ kind: "text", text: part });
	}
	return out;
}

function parseInlineMarkdown(raw: string, depth = 0): MdInline[] {
	if (!raw) return [];
	if (depth > 4) return parsePlainWithStickers(raw);

	const out: MdInline[] = [];
	let pos = 0;

	const tokenRe =
		/`([^`\n]+)`|\|\|([^|\n]{1,500})\|\||\*\*([^\n*](?:[^\n]*?[^\n*])?)\*\*|~~([^\n~](?:[^\n]*?[^\n~])?)~~|(?<!\*)\*([^\n*\s](?:[^\n]*?[^\n*\s])?)\*(?!\*)|\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)<>]{1,1024})\)|(https?:\/\/[^\s<>"'`]{1,1024})/g;

	for (let m = tokenRe.exec(raw); m !== null; m = tokenRe.exec(raw)) {
		if (m.index > pos) {
			out.push(...parsePlainWithStickers(raw.slice(pos, m.index)));
		}
		if (m[1] !== undefined) {
			// Inline code: no nested formatting, stickers, or links
			out.push({ kind: "code", text: m[1] });
		} else if (m[2] !== undefined) {
			out.push({
				kind: "spoiler",
				reason: "",
				children: parseInlineMarkdown(m[2], depth + 1),
			});
		} else if (m[3] !== undefined) {
			out.push({
				kind: "strong",
				children: parseInlineMarkdown(m[3], depth + 1),
			});
		} else if (m[4] !== undefined) {
			out.push({
				kind: "del",
				children: parseInlineMarkdown(m[4], depth + 1),
			});
		} else if (m[5] !== undefined) {
			out.push({
				kind: "em",
				children: parseInlineMarkdown(m[5], depth + 1),
			});
		} else if (m[6] !== undefined && m[7] !== undefined) {
			const href = safeExternalUrl(m[7]);
			if (href) out.push({ kind: "link", href, label: m[6] });
			else out.push({ kind: "text", text: m[0] });
		} else if (m[8] !== undefined) {
			const trimmed = m[8].replace(/[.,;:!?)}\]]+$/, "");
			const suffix = m[8].slice(trimmed.length);
			const href = safeExternalUrl(trimmed);
			if (href) {
				out.push({ kind: "link", href, label: trimmed });
				if (suffix) out.push({ kind: "text", text: suffix });
			} else {
				out.push({ kind: "text", text: m[0] });
			}
		}
		pos = m.index + m[0].length;
	}
	if (pos < raw.length) {
		out.push(...parsePlainWithStickers(raw.slice(pos)));
	}
	return out;
}

export function parseMarkdownBlocks(text: string): MdBlock[] {
	const lines = text.replace(/\r\n?/g, "\n").split("\n");
	const blocks: MdBlock[] = [];
	let i = 0;

	while (i < lines.length) {
		const line = lines[i];
		const fence = line.match(/^```([a-zA-Z0-9_+-]{0,24})\s*$/);
		if (fence) {
			const lang = fence[1];
			const codeLines: string[] = [];
			let j = i + 1;
			let closed = false;
			while (j < lines.length) {
				if (/^```\s*$/.test(lines[j])) {
					closed = true;
					j++;
					break;
				}
				codeLines.push(lines[j]);
				j++;
			}
			if (closed) {
				blocks.push({ kind: "codeBlock", lang, code: codeLines.join("\n") });
				i = j;
				continue;
			}
		}

		if (/^>\s?/.test(line)) {
			const qInlines: MdInline[] = [];
			while (i < lines.length && /^>\s?/.test(lines[i])) {
				if (qInlines.length) qInlines.push({ kind: "br" });
				qInlines.push(...parseInlineMarkdown(lines[i].replace(/^>\s?/, "")));
				i++;
			}
			blocks.push({ kind: "blockquote", inlines: qInlines });
			continue;
		}

		if (/^[-*]\s+/.test(line)) {
			const items: MdInline[][] = [];
			while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
				items.push(parseInlineMarkdown(lines[i].replace(/^[-*]\s+/, "")));
				i++;
			}
			blocks.push({ kind: "list", ordered: false, items });
			continue;
		}

		if (/^\d+\.\s+/.test(line)) {
			const items: MdInline[][] = [];
			while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
				items.push(parseInlineMarkdown(lines[i].replace(/^\d+\.\s+/, "")));
				i++;
			}
			blocks.push({ kind: "list", ordered: true, items });
			continue;
		}

		const pInlines: MdInline[] = [];
		while (
			i < lines.length &&
			!/^```[a-zA-Z0-9_+-]{0,24}\s*$/.test(lines[i]) &&
			!/^>\s?/.test(lines[i]) &&
			!/^[-*]\s+/.test(lines[i]) &&
			!/^\d+\.\s+/.test(lines[i])
		) {
			if (pInlines.length) pInlines.push({ kind: "br" });
			pInlines.push(...parseInlineMarkdown(lines[i]));
			i++;
		}
		if (pInlines.length) {
			blocks.push({ kind: "paragraph", inlines: pInlines });
		}
	}
	return blocks;
}

/**
 * Parse sanitized Matrix HTML into the exact same safe AST as Markdown (using DOMParser in browser).
 * Falls back cleanly to parseMarkdownBlocks(plainText) if HTML is absent or unparseable.
 */
export function parseMessageBlocks(
	text: string,
	formatted?: string,
): MdBlock[] {
	if (
		!formatted ||
		typeof DOMParser === "undefined" ||
		typeof Node === "undefined"
	) {
		return parseMarkdownBlocks(text);
	}
	try {
		const doc = new DOMParser().parseFromString(formatted, "text/html");
		const walkInlines = (node: Node): MdInline[] => {
			if (node.nodeType === Node.TEXT_NODE) {
				return parsePlainWithStickers(node.textContent ?? "");
			}
			if (node.nodeType !== Node.ELEMENT_NODE) return [];
			const el = node as HTMLElement;
			const tag = el.tagName.toLowerCase();
			if (tag === "mx-reply" || tag === "script" || tag === "style") return [];
			if (tag === "br") return [{ kind: "br" }];
			if (tag === "code") return [{ kind: "code", text: el.textContent ?? "" }];
			if (tag === "img") {
				const alt = el.getAttribute("alt") ?? "";
				const localUrl = STICKER_MAP.get(alt);
				if (localUrl) return [{ kind: "sticker", code: alt, url: localUrl }];
				const src = el.getAttribute("src") ?? "";
				if (
					el.hasAttribute("data-mx-emoticon") &&
					/^mxc:\/\/[a-z0-9.-]{1,128}(?::\d{1,5})?\/[\w-]{1,200}$/i.test(src)
				) {
					return [{ kind: "emoticon", alt: alt || ":emoji:", mxc: src }];
				}
				return alt ? [{ kind: "text", text: alt }] : [];
			}
			const children = Array.from(el.childNodes).flatMap(walkInlines);
			if (tag === "strong" || tag === "b")
				return [{ kind: "strong", children }];
			if (tag === "em" || tag === "i") return [{ kind: "em", children }];
			if (tag === "del" || tag === "s") return [{ kind: "del", children }];
			if (tag === "a") {
				const href = safeExternalUrl(el.getAttribute("href"));
				const label = el.textContent || href;
				return href
					? [{ kind: "link", href, label }]
					: [{ kind: "text", text: label }];
			}
			if (tag === "span" && el.hasAttribute("data-mx-spoiler")) {
				return [
					{
						kind: "spoiler",
						reason: el.getAttribute("data-mx-spoiler") ?? "",
						children,
					},
				];
			}
			return children;
		};

		const blocks: MdBlock[] = [];
		let pending: MdInline[] = [];
		const flush = () => {
			if (pending.length) {
				blocks.push({ kind: "paragraph", inlines: pending });
				pending = [];
			}
		};

		for (const child of Array.from(doc.body.childNodes)) {
			if (child.nodeType === Node.ELEMENT_NODE) {
				const el = child as HTMLElement;
				const tag = el.tagName.toLowerCase();
				if (tag === "pre") {
					flush();
					const codeEl = el.querySelector("code");
					const cls = codeEl?.getAttribute("class") ?? "";
					const lang = cls.match(/language-([a-zA-Z0-9_+-]{1,24})/)?.[1] ?? "";
					blocks.push({
						kind: "codeBlock",
						lang,
						code: (codeEl ?? el).textContent ?? "",
					});
					continue;
				}
				if (tag === "blockquote") {
					flush();
					blocks.push({
						kind: "blockquote",
						inlines: Array.from(el.childNodes).flatMap(walkInlines),
					});
					continue;
				}
				if (tag === "ul" || tag === "ol") {
					flush();
					const items = Array.from(el.children)
						.filter((c) => c.tagName.toLowerCase() === "li")
						.map((li) => Array.from(li.childNodes).flatMap(walkInlines));
					if (items.length)
						blocks.push({ kind: "list", ordered: tag === "ol", items });
					continue;
				}
				if (tag === "p") {
					flush();
					blocks.push({
						kind: "paragraph",
						inlines: Array.from(el.childNodes).flatMap(walkInlines),
					});
					continue;
				}
			}
			pending.push(...walkInlines(child));
		}
		flush();
		return blocks.length ? blocks : parseMarkdownBlocks(text);
	} catch {
		return parseMarkdownBlocks(text);
	}
}

export function redactSpoilers(text: string): string {
	const saved: string[] = [];
	const masked = text
		.replace(/```[^\n]*\n[\s\S]*?```/g, (m) => {
			const i = saved.push(m) - 1;
			return `\uE000S${i}\uE001`;
		})
		.replace(/`[^`\n]+`/g, (m) => {
			const i = saved.push(m) - 1;
			return `\uE000S${i}\uE001`;
		})
		.replace(/\|\|[^|\n]{1,500}\|\|/g, "[剧透内容]");
	return masked.replace(/\uE000S(\d+)\uE001/g, (_m, i) => saved[Number(i)]);
}

/**
 * Safe single-line plain text for pins, quotes, search snippets, thread summaries,
 * and channel sidebar previews — strips Markdown formatting while keeping spoiler masking.
 */
export function safePlainText(text: string, maxLen = 140): string {
	if (!text) return "";
	let out = redactSpoilers(text).replace(/\r\n?/g, "\n");
	out = out.replace(
		/```[a-zA-Z0-9_+-]{0,24}\s*\n([\s\S]*?)```/g,
		(_m, body: string) => {
			const compact = body.replace(/\s+/g, " ").trim();
			return compact ? `[代码] ${compact.slice(0, 60)}` : "[代码块]";
		},
	);
	out = out.replace(/`([^`\n]+)`/g, "$1");
	out = out
		.split("\n")
		.map((line) =>
			line.replace(/^\s*>\s?/, "").replace(/^\s*(?:[-*]|\d+\.)\s+/, ""),
		)
		.join(" ");
	out = out.replace(
		/\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)<>]{1,1024})\)/g,
		"$1",
	);
	for (let i = 0; i < 2; i++) {
		out = out
			.replace(/\*\*([^\n*](?:[^\n]*?[^\n*])?)\*\*/g, "$1")
			.replace(/~~([^\n~](?:[^\n]*?[^\n~])?)~~/g, "$1")
			.replace(/(?<!\*)\*([^\n*\s](?:[^\n*]*?[^\n*\s])?)\*(?!\*)/g, "$1");
	}
	return out.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function applyFormatToolbar(
	value: string,
	start: number,
	end: number,
	action: FormatAction,
): { value: string; selectionStart: number; selectionEnd: number } {
	const selected = value.slice(start, end);
	const before = value.slice(0, start);
	const after = value.slice(end);
	const wrap = (left: string, right: string, placeholder: string) => {
		const inner = selected || placeholder;
		const next = before + left + inner + right + after;
		return {
			value: next,
			selectionStart: start + left.length,
			selectionEnd: start + left.length + inner.length,
		};
	};
	switch (action) {
		case "bold":
			return wrap("**", "**", "粗体文字");
		case "italic":
			return wrap("*", "*", "斜体文字");
		case "strike":
			return wrap("~~", "~~", "删除线");
		case "code":
			return wrap("`", "`", "code");
		case "spoiler":
			return wrap("||", "||", "剧透内容");
		case "link": {
			const label = selected || "链接说明";
			const left = `[${label}](`;
			const url = "https://";
			const next = `${before + left + url})${after}`;
			return {
				value: next,
				selectionStart: start + left.length,
				selectionEnd: start + left.length + url.length,
			};
		}
		case "codeBlock": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = selected || "// 代码内容";
			const left = `${prefix}\`\`\`\n`;
			const right = `\n\`\`\`${after && !after.startsWith("\n") ? "\n" : ""}`;
			const next = before + left + inner + right + after;
			return {
				value: next,
				selectionStart: start + left.length,
				selectionEnd: start + left.length + inner.length,
			};
		}
		case "quote": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = (selected || "引用内容")
				.split("\n")
				.map((l) => `> ${l}`)
				.join("\n");
			const next = before + prefix + inner + after;
			return {
				value: next,
				selectionStart: start + prefix.length + 2,
				selectionEnd: start + prefix.length + inner.length,
			};
		}
		case "list": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = (selected || "列表项")
				.split("\n")
				.map((l) => `- ${l}`)
				.join("\n");
			const next = before + prefix + inner + after;
			return {
				value: next,
				selectionStart: start + prefix.length + 2,
				selectionEnd: start + prefix.length + inner.length,
			};
		}
	}
}
