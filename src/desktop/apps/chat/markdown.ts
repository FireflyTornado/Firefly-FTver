import MarkdownIt, {
	type Env,
	type MarkdownIt as MarkdownItInstance,
	type StateBlock,
	type StateCore,
	type StateInline,
	type Token,
} from "markdown-it";
import { stickers } from "./tea-packs";

export const MAX_MD_INPUT_CHARS = 16_000;
export const MAX_MD_LINES = 500;
export const MAX_MD_NESTING = 20;
export const MAX_MD_TOKENS = 4_000;
export const MAX_CUSTOM_INLINE_EXPANSIONS = 256;
const MAX_AST_DEPTH = 16;

export type MdInline =
	| { kind: "text"; text: string }
	| { kind: "strong"; children: MdInline[] }
	| { kind: "em"; children: MdInline[] }
	| { kind: "del"; children: MdInline[] }
	| { kind: "u"; children: MdInline[] }
	| { kind: "mark"; children: MdInline[] }
	| { kind: "sup"; children: MdInline[] }
	| { kind: "sub"; children: MdInline[] }
	| { kind: "code"; text: string }
	| { kind: "link"; href: string; title?: string; children: MdInline[] }
	| { kind: "image"; alt: string; href?: string; title?: string }
	| { kind: "spoiler"; reason: string; children: MdInline[] }
	| { kind: "sticker"; code: string; url: string }
	| { kind: "emoticon"; alt: string; mxc: string }
	| { kind: "br" };

export type MdListItem = {
	checked?: boolean;
	blocks: MdBlock[];
};

export type MdTableCell = {
	align?: "left" | "center" | "right";
	inlines: MdInline[];
};

export type MdBlock =
	| { kind: "paragraph"; inlines: MdInline[] }
	| { kind: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; inlines: MdInline[] }
	| { kind: "codeBlock"; lang: string; code: string }
	| { kind: "blockquote"; blocks: MdBlock[] }
	| {
			kind: "list";
			ordered: boolean;
			start?: number;
			taskList?: boolean;
			items: MdListItem[];
	  }
	| { kind: "table"; headers: MdTableCell[]; rows: MdTableCell[][] }
	| { kind: "hr" };

export type FormatAction =
	| "bold"
	| "italic"
	| "strike"
	| "code"
	| "codeBlock"
	| "quote"
	| "link"
	| "list"
	| "spoiler"
	| "heading"
	| "taskList"
	| "table"
	| "highlight"
	| "underline"
	| "sup"
	| "sub"
	| "hr";

const STICKER_MAP = new Map<string, string>(
	stickers.map((s) => [s.code, s.url]),
);

export function safeMessageHref(
	raw?: string | null,
	allowMailto = true,
): string {
	if (!raw) return "";
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > 1024 || /[\s\p{Cc}\p{Cf}]/u.test(trimmed))
		return "";
	try {
		const u = new URL(trimmed);
		if (u.protocol === "mailto:") {
			if (!allowMailto) return "";
			const addr = u.pathname.trim();
			if (!addr || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) return "";
			return `mailto:${addr}`;
		}
		if (
			(u.protocol !== "https:" && u.protocol !== "http:") ||
			u.username ||
			u.password ||
			!u.hostname ||
			u.hostname.includes("..")
		)
			return "";
		return u.href;
	} catch {
		return "";
	}
}

function parsePlainWithStickers(text: string): MdInline[] {
	if (!text) return [];
	if (!text.includes("[")) return [{ kind: "text", text }];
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

function isTeaTerminatorChar(ch: number): boolean {
	switch (ch) {
		case 0x0a:
		case 0x21:
		case 0x23:
		case 0x24:
		case 0x25:
		case 0x26:
		case 0x2a:
		case 0x2b:
		case 0x2d:
		case 0x3a:
		case 0x3c:
		case 0x3d:
		case 0x3e:
		case 0x40:
		case 0x5b:
		case 0x5c:
		case 0x5d:
		case 0x5e:
		case 0x5f:
		case 0x60:
		case 0x7b:
		case 0x7c:
		case 0x7d:
		case 0x7e:
			return true;
		default:
			return false;
	}
}

function teaTextRule(state: StateInline, silent: boolean): boolean {
	let pos = state.pos;
	while (
		pos < state.posMax &&
		!isTeaTerminatorChar(state.src.charCodeAt(pos))
	) {
		pos++;
	}
	if (pos === state.pos) return false;
	if (!silent) state.pending += state.src.slice(state.pos, pos);
	state.pos = pos;
	return true;
}

function skipBacktickSpan(src: string, pos: number, max: number): number {
	let tickEnd = pos;
	while (tickEnd < max && src.charCodeAt(tickEnd) === 0x60) tickEnd++;
	const tickLen = tickEnd - pos;
	let cursor = tickEnd;
	while (cursor < max) {
		if (src.charCodeAt(cursor) === 0x60) {
			let runEnd = cursor;
			while (runEnd < max && src.charCodeAt(runEnd) === 0x60) runEnd++;
			if (runEnd - cursor === tickLen) return runEnd;
			cursor = runEnd;
		} else {
			cursor++;
		}
	}
	return tickEnd;
}

interface ParseEnv extends Env {
	tokenCount: number;
	customExpansions: number;
	budgetExceeded: boolean;
}

function createParseEnv(): ParseEnv {
	return {
		tokenCount: 0,
		customExpansions: 0,
		budgetExceeded: false,
		referenceBudget: 10_000,
		tableCellBudget: 1_000,
	};
}

function isAsciiWordChar(ch: number): boolean {
	return (
		(ch >= 0x30 && ch <= 0x39) ||
		(ch >= 0x41 && ch <= 0x5a) ||
		(ch >= 0x61 && ch <= 0x7a) ||
		ch === 0x5f
	);
}

function teaBlockBudgetGuard(
	state: StateBlock,
	startLine: number,
	endLine: number,
	silent: boolean,
): boolean {
	const env = state.env as ParseEnv;
	if (!env) return false;
	if (env.budgetExceeded || state.tokens.length >= MAX_MD_TOKENS) {
		env.budgetExceeded = true;
		if (!silent) state.line = endLine;
		return true;
	}
	if (startLine >= MAX_MD_LINES) {
		env.budgetExceeded = true;
		if (!silent) state.line = endLine;
		return true;
	}
	return false;
}

function teaInlineBudgetGuard(state: StateInline, silent: boolean): boolean {
	const env = state.env as ParseEnv;
	if (!env) return false;
	if (
		env.budgetExceeded ||
		env.tokenCount + state.tokens.length >= MAX_MD_TOKENS
	) {
		env.budgetExceeded = true;
		if (!silent) state.pos = state.posMax;
		return true;
	}
	return false;
}

const SAFE_INLINE_HTML_TAGS = new Set(["u", "mark", "sup", "sub"]);

function teaSafeHtmlRule(state: StateInline, silent: boolean): boolean {
	const env = state.env as ParseEnv;
	if (
		env?.budgetExceeded ||
		(env && env.customExpansions >= MAX_CUSTOM_INLINE_EXPANSIONS)
	)
		return false;
	const start = state.pos;
	const max = state.posMax;
	const src = state.src;
	if (src.charCodeAt(start) !== 0x3c) return false;

	const slice = src.slice(start, Math.min(max, start + 16));
	const brMatch = slice.match(/^<br\s*\/?>/i);
	if (brMatch) {
		if (!silent) {
			if (env) env.customExpansions++;
			state.push("hardbreak", "br", 0);
		}
		state.pos = start + brMatch[0].length;
		return true;
	}

	const openMatch = slice.match(/^<(u|mark|sup|sub)>/i);
	if (!openMatch) return false;
	const tag = openMatch[1].toLowerCase();
	if (!SAFE_INLINE_HTML_TAGS.has(tag)) return false;

	const contentStart = start + openMatch[0].length;
	const openToken = `<${tag}>`;
	const closeToken = `</${tag}>`;
	const limit = Math.min(max, contentStart + 1000);
	let depth = 1;
	let pos = contentStart;
	let closePos = -1;

	while (pos < limit) {
		const ch = src.charCodeAt(pos);
		if (ch === 0x5c && pos + 1 < limit) {
			pos += 2;
			continue;
		}
		if (ch === 0x60) {
			pos = skipBacktickSpan(src, pos, limit);
			continue;
		}
		if (ch === 0x3c) {
			const lower = src.slice(pos, pos + closeToken.length).toLowerCase();
			if (lower === closeToken) {
				depth--;
				if (depth === 0) {
					closePos = pos;
					break;
				}
				pos += closeToken.length;
				continue;
			}
			if (src.slice(pos, pos + openToken.length).toLowerCase() === openToken) {
				depth++;
				pos += openToken.length;
				continue;
			}
		}
		pos++;
	}

	if (closePos === -1 || closePos === contentStart) return false;

	if (!silent) {
		if (env) env.customExpansions++;
		const prevMax = state.posMax;
		const open = state.push(`tea_${tag}_open`, tag, 1);
		open.markup = openToken;
		state.pos = contentStart;
		state.posMax = closePos;
		state.md.inline.tokenize(state);
		const close = state.push(`tea_${tag}_close`, tag, -1);
		close.markup = closeToken;
		state.posMax = prevMax;
	}
	state.pos = closePos + closeToken.length;
	return true;
}

function teaSpoilerRule(state: StateInline, silent: boolean): boolean {
	const env = state.env as ParseEnv;
	if (
		env?.budgetExceeded ||
		(env && env.customExpansions >= MAX_CUSTOM_INLINE_EXPANSIONS)
	)
		return false;
	const start = state.pos;
	const max = state.posMax;
	const src = state.src;
	if (
		start + 4 > max ||
		src.charCodeAt(start) !== 0x7c ||
		src.charCodeAt(start + 1) !== 0x7c
	)
		return false;
	if (start > 0 && src.charCodeAt(start - 1) === 0x5c) return false;

	const contentStart = start + 2;
	const limit = Math.min(max, contentStart + 500);
	let pos = contentStart;
	let closePos = -1;
	while (pos < limit) {
		const ch = src.charCodeAt(pos);
		if (ch === 0x0a) break;
		if (ch === 0x5c && pos + 1 < limit) {
			pos += 2;
			continue;
		}
		if (ch === 0x60) {
			pos = skipBacktickSpan(src, pos, limit);
			continue;
		}
		if (ch === 0x7c && pos + 1 < limit && src.charCodeAt(pos + 1) === 0x7c) {
			closePos = pos;
			break;
		}
		pos++;
	}
	if (closePos === -1 || closePos === contentStart) return false;
	const spaceBeforeOpen = start > 0 && src.charCodeAt(start - 1) === 0x20;
	const spaceAfterOpen = src.charCodeAt(contentStart) === 0x20;
	const spaceBeforeClose = src.charCodeAt(closePos - 1) === 0x20;
	const spaceAfterClose =
		closePos + 2 < max && src.charCodeAt(closePos + 2) === 0x20;
	if (spaceBeforeOpen && spaceAfterOpen && spaceBeforeClose && spaceAfterClose)
		return false;

	if (!silent) {
		if (env) env.customExpansions++;
		const prevMax = state.posMax;
		const open = state.push("tea_spoiler_open", "span", 1);
		open.markup = "||";
		open.attrSet("data-mx-spoiler", "");
		state.pos = contentStart;
		state.posMax = closePos;
		state.md.inline.tokenize(state);
		const close = state.push("tea_spoiler_close", "span", -1);
		close.markup = "||";
		state.posMax = prevMax;
	}
	state.pos = closePos + 2;
	return true;
}

function teaMarkRule(state: StateInline, silent: boolean): boolean {
	const env = state.env as ParseEnv;
	if (
		env?.budgetExceeded ||
		(env && env.customExpansions >= MAX_CUSTOM_INLINE_EXPANSIONS)
	)
		return false;
	const start = state.pos;
	const max = state.posMax;
	const src = state.src;
	if (
		start + 4 > max ||
		src.charCodeAt(start) !== 0x3d ||
		src.charCodeAt(start + 1) !== 0x3d
	)
		return false;
	if (start + 2 < max && src.charCodeAt(start + 2) === 0x3d) return false;
	if (
		start > 0 &&
		(src.charCodeAt(start - 1) === 0x3d ||
			isAsciiWordChar(src.charCodeAt(start - 1)))
	)
		return false;
	const contentStart = start + 2;
	if (/\s/.test(src[contentStart] ?? "")) return false;

	const limit = Math.min(max, contentStart + 500);
	let pos = contentStart;
	let closePos = -1;
	while (pos < limit) {
		const ch = src.charCodeAt(pos);
		if (ch === 0x0a) break;
		if (ch === 0x5c && pos + 1 < limit) {
			pos += 2;
			continue;
		}
		if (ch === 0x60) {
			pos = skipBacktickSpan(src, pos, limit);
			continue;
		}
		if (
			ch === 0x3d &&
			pos + 1 < limit &&
			src.charCodeAt(pos + 1) === 0x3d &&
			src.charCodeAt(pos + 2) !== 0x3d
		) {
			const followedByWord =
				pos + 2 < max && isAsciiWordChar(src.charCodeAt(pos + 2));
			if (!followedByWord && !/\s/.test(src[pos - 1] ?? "")) {
				closePos = pos;
				break;
			}
		}
		pos++;
	}
	if (closePos === -1 || closePos === contentStart) return false;

	if (!silent) {
		if (env) env.customExpansions++;
		const prevMax = state.posMax;
		const open = state.push("tea_mark_open", "mark", 1);
		open.markup = "==";
		state.pos = contentStart;
		state.posMax = closePos;
		state.md.inline.tokenize(state);
		const close = state.push("tea_mark_close", "mark", -1);
		close.markup = "==";
		state.posMax = prevMax;
	}
	state.pos = closePos + 2;
	return true;
}

function teaSupRule(state: StateInline, silent: boolean): boolean {
	const env = state.env as ParseEnv;
	if (
		env?.budgetExceeded ||
		(env && env.customExpansions >= MAX_CUSTOM_INLINE_EXPANSIONS)
	)
		return false;
	const start = state.pos;
	const max = state.posMax;
	const src = state.src;
	if (start + 2 >= max || src.charCodeAt(start) !== 0x5e) return false;
	if (start > 0 && src.charCodeAt(start - 1) === 0x2f) return false;
	const contentStart = start + 1;
	const limit = Math.min(max, contentStart + 100);
	let pos = contentStart;
	let closePos = -1;
	while (pos < limit) {
		const ch = src.charCodeAt(pos);
		if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d || ch === 0x2f)
			return false;
		if (ch === 0x5c && pos + 1 < limit) {
			pos += 2;
			continue;
		}
		if (ch === 0x5e) {
			closePos = pos;
			break;
		}
		pos++;
	}
	if (closePos === -1 || closePos === contentStart) return false;

	if (!silent) {
		if (env) env.customExpansions++;
		const prevMax = state.posMax;
		const open = state.push("tea_sup_open", "sup", 1);
		open.markup = "^";
		state.pos = contentStart;
		state.posMax = closePos;
		state.md.inline.tokenize(state);
		const close = state.push("tea_sup_close", "sup", -1);
		close.markup = "^";
		state.posMax = prevMax;
	}
	state.pos = closePos + 1;
	return true;
}

function teaSubRule(state: StateInline, silent: boolean): boolean {
	const env = state.env as ParseEnv;
	if (
		env?.budgetExceeded ||
		(env && env.customExpansions >= MAX_CUSTOM_INLINE_EXPANSIONS)
	)
		return false;
	const start = state.pos;
	const max = state.posMax;
	const src = state.src;
	if (start + 2 >= max || src.charCodeAt(start) !== 0x7e) return false;
	if (src.charCodeAt(start + 1) === 0x7e) return false;
	if (
		start > 0 &&
		(src.charCodeAt(start - 1) === 0x7e || src.charCodeAt(start - 1) === 0x2f)
	)
		return false;

	const contentStart = start + 1;
	const limit = Math.min(max, contentStart + 100);
	let pos = contentStart;
	let closePos = -1;
	while (pos < limit) {
		const ch = src.charCodeAt(pos);
		if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d || ch === 0x2f)
			return false;
		if (ch === 0x5c && pos + 1 < limit) {
			pos += 2;
			continue;
		}
		if (ch === 0x7e) {
			if (pos + 1 < limit && src.charCodeAt(pos + 1) === 0x7e) return false;
			closePos = pos;
			break;
		}
		pos++;
	}
	if (closePos === -1 || closePos === contentStart) return false;

	if (!silent) {
		if (env) env.customExpansions++;
		const prevMax = state.posMax;
		const open = state.push("tea_sub_open", "sub", 1);
		open.markup = "~";
		state.pos = contentStart;
		state.posMax = closePos;
		state.md.inline.tokenize(state);
		const close = state.push("tea_sub_close", "sub", -1);
		close.markup = "~";
		state.posMax = prevMax;
	}
	state.pos = closePos + 1;
	return true;
}

function gfmTaskListRule(state: StateCore): void {
	const tokens = state.tokens;
	for (let i = 2; i < tokens.length; i++) {
		if (
			tokens[i].type === "inline" &&
			tokens[i - 1].type === "paragraph_open" &&
			tokens[i - 2].type === "list_item_open"
		) {
			const children = tokens[i].children;
			if (!children?.length) continue;
			const first = children[0];
			if (first.type !== "text") continue;
			const match = first.content.match(/^\[([ xX])\](?:\s+|$)/);
			if (!match) continue;
			const checked = match[1].toLowerCase() === "x";
			first.content = first.content.slice(match[0].length);
			tokens[i - 2].meta = {
				...(tokens[i - 2].meta ?? {}),
				task: true,
				checked,
			};
		}
	}
}

function normalizeTableAlignRule(state: StateCore): void {
	for (const tok of state.tokens) {
		if (tok.type === "th_open" || tok.type === "td_open") {
			const style = String(tok.attrGet("style") ?? "");
			if (style) {
				const m = style.match(/text-align\s*:\s*(left|center|right)/i);
				tok.attrs = (tok.attrs ?? []).filter(([k]) => k !== "style");
				if (m) tok.attrSet("align", m[1].toLowerCase());
			}
		}
	}
}

const WWW_DOMAIN_RE =
	/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?:\/[^\s<>)"'`]*)?/i;

function createMarkdownEngine(): MarkdownItInstance {
	const md = new MarkdownIt("default", {
		html: false,
		breaks: true,
		linkify: true,
		typographer: false,
		maxNesting: MAX_MD_NESTING,
	});

	md.linkify.set({ fuzzyLink: false, fuzzyIP: false, fuzzyEmail: false });
	md.linkify.add("ftp:", null);
	md.linkify.add("www.", {
		validate: (text: string, pos: number) => {
			const tail = text.slice(pos);
			const m = tail.match(WWW_DOMAIN_RE);
			if (!m) return 0;
			const host = m[0].split("/")[0];
			if (!/\.[a-z]{2,}$/i.test(host)) return 0;
			return m[0].length;
		},
		normalize: (match) => {
			match.url = `https://${match.url}`;
		},
	});
	md.validateLink = (url: string) => Boolean(safeMessageHref(url, true));

	md.block.ruler.before("table", "tea_budget_guard", teaBlockBudgetGuard);
	md.inline.ruler.before("text", "tea_budget_guard", teaInlineBudgetGuard);
	md.inline.ruler.at("text", teaTextRule);
	md.inline.ruler.before("linkify", "tea_spoiler", teaSpoilerRule);
	md.inline.ruler.before("linkify", "tea_mark", teaMarkRule);
	md.inline.ruler.before("linkify", "tea_sup", teaSupRule);
	md.inline.ruler.after("autolink", "tea_safe_html", teaSafeHtmlRule);
	md.inline.ruler.after("strikethrough", "tea_sub", teaSubRule);
	md.core.ruler.before("inline", "tea_init_budget", (state: StateCore) => {
		const env = state.env as ParseEnv;
		if (env) env.tokenCount = state.tokens.length;
	});
	const origInlineParse = md.inline.parse.bind(md.inline);
	md.inline.parse = (src, mdInst, env, outTokens) => {
		const pEnv = env as ParseEnv;
		if (pEnv?.budgetExceeded) return;
		origInlineParse(src, mdInst, env, outTokens);
		if (pEnv) {
			pEnv.tokenCount = (pEnv.tokenCount ?? 0) + outTokens.length;
			if (pEnv.tokenCount >= MAX_MD_TOKENS) pEnv.budgetExceeded = true;
		}
	};
	md.core.ruler.after("inline", "gfm_task_list", gfmTaskListRule);
	md.core.ruler.after(
		"gfm_task_list",
		"normalize_table_align",
		normalizeTableAlignRule,
	);

	return md;
}

const mdEngine = createMarkdownEngine();

function countTokens(tokens: Token[]): number {
	let n = 0;
	for (const tok of tokens) {
		n++;
		if (tok.children) n += tok.children.length;
	}
	return n;
}

function inlineTextFromTokens(tokens: Token[] | null | undefined): string {
	if (!tokens) return "";
	let out = "";
	for (const tok of tokens) {
		if (tok.type === "text" || tok.type === "code_inline") out += tok.content;
		else if (tok.type === "softbreak" || tok.type === "hardbreak") out += " ";
		else if (tok.children) out += inlineTextFromTokens(tok.children);
	}
	return out;
}

function tokensToInlines(
	tokens: Token[] | null | undefined,
	inLink = false,
): MdInline[] {
	if (!tokens?.length) return [];
	const root: MdInline[] = [];
	const stack: {
		kind:
			| "strong"
			| "em"
			| "del"
			| "u"
			| "mark"
			| "sup"
			| "sub"
			| "link"
			| "spoiler";
		href?: string;
		title?: string;
		reason?: string;
		children: MdInline[];
	}[] = [];

	const current = (): MdInline[] =>
		stack.length ? stack[stack.length - 1].children : root;

	const pushOpen = (
		kind:
			| "strong"
			| "em"
			| "del"
			| "u"
			| "mark"
			| "sup"
			| "sub"
			| "link"
			| "spoiler",
		extra?: { href?: string; title?: string; reason?: string },
	) => {
		if (stack.length >= MAX_AST_DEPTH) return;
		stack.push({ kind, ...extra, children: [] });
	};

	const popClose = (kind: string) => {
		if (!stack.length) return;
		const top = stack[stack.length - 1];
		if (top.kind !== kind) return;
		stack.pop();
		const target = current();
		if (top.kind === "link") {
			if (top.href) {
				target.push({
					kind: "link",
					href: top.href,
					...(top.title ? { title: top.title } : {}),
					children: top.children.length
						? top.children
						: [{ kind: "text", text: top.href }],
				});
			} else {
				target.push(...top.children);
			}
		} else if (top.kind === "spoiler") {
			target.push({
				kind: "spoiler",
				reason: top.reason ?? "",
				children: top.children,
			});
		} else {
			target.push({ kind: top.kind, children: top.children });
		}
	};

	for (const tok of tokens) {
		switch (tok.type) {
			case "text":
				current().push(...parsePlainWithStickers(tok.content));
				break;
			case "code_inline":
				current().push({ kind: "code", text: tok.content });
				break;
			case "softbreak":
			case "hardbreak":
				current().push({ kind: "br" });
				break;
			case "strong_open":
				pushOpen("strong");
				break;
			case "strong_close":
				popClose("strong");
				break;
			case "em_open":
				pushOpen("em");
				break;
			case "em_close":
				popClose("em");
				break;
			case "s_open":
				pushOpen("del");
				break;
			case "s_close":
				popClose("del");
				break;
			case "tea_u_open":
				pushOpen("u");
				break;
			case "tea_u_close":
				popClose("u");
				break;
			case "tea_mark_open":
				pushOpen("mark");
				break;
			case "tea_mark_close":
				popClose("mark");
				break;
			case "tea_sup_open":
				pushOpen("sup");
				break;
			case "tea_sup_close":
				popClose("sup");
				break;
			case "tea_sub_open":
				pushOpen("sub");
				break;
			case "tea_sub_close":
				popClose("sub");
				break;
			case "tea_spoiler_open":
				pushOpen("spoiler", {
					reason: String(tok.attrGet("data-mx-spoiler") ?? "").slice(0, 64),
				});
				break;
			case "tea_spoiler_close":
				popClose("spoiler");
				break;
			case "link_open": {
				const href = safeMessageHref(String(tok.attrGet("href") ?? ""), true);
				const title = String(tok.attrGet("title") ?? "").slice(0, 200);
				pushOpen("link", { href, title: title || undefined });
				break;
			}
			case "link_close":
				popClose("link");
				break;
			case "image": {
				const alt = inlineTextFromTokens(tok.children);
				const src = String(tok.attrGet("src") ?? "");
				const title = String(tok.attrGet("title") ?? "").slice(0, 200);
				const insideLink = inLink || stack.some((s) => s.kind === "link");
				const href = insideLink ? "" : safeMessageHref(src, false);
				current().push({
					kind: "image",
					alt,
					...(href ? { href } : {}),
					...(title ? { title } : {}),
				});
				break;
			}
		}
	}

	while (stack.length) {
		const top = stack.pop();
		if (top) current().push(...top.children);
	}
	return root;
}

function tokensToBlocks(
	tokens: Token[],
	startIdx = 0,
	endType?: string,
	depth = 0,
): { blocks: MdBlock[]; nextIdx: number } {
	const blocks: MdBlock[] = [];
	let i = startIdx;

	while (i < tokens.length) {
		const tok = tokens[i];
		if (endType && tok.type === endType) {
			return { blocks, nextIdx: i + 1 };
		}

		if (tok.type === "fence" || tok.type === "code_block") {
			const rawLang =
				tok.type === "fence"
					? ((tok.info ?? "").trim().split(/\s+/)[0] ?? "")
					: "";
			const lang = /^[a-zA-Z0-9_+-]{1,24}$/.test(rawLang) ? rawLang : "";
			blocks.push({
				kind: "codeBlock",
				lang,
				code: tok.content.replace(/\n$/, ""),
			});
			i++;
			continue;
		}

		if (tok.type === "hr") {
			blocks.push({ kind: "hr" });
			i++;
			continue;
		}

		if (tok.type === "heading_open") {
			const lvl = Number(tok.tag.slice(1));
			const level = (lvl >= 1 && lvl <= 6 ? lvl : 1) as 1 | 2 | 3 | 4 | 5 | 6;
			let inlines: MdInline[] = [];
			i++;
			while (i < tokens.length && tokens[i].type !== "heading_close") {
				if (tokens[i].type === "inline") {
					inlines = tokensToInlines(tokens[i].children);
				}
				i++;
			}
			blocks.push({ kind: "heading", level, inlines });
			if (i < tokens.length) i++;
			continue;
		}

		if (tok.type === "paragraph_open") {
			let inlines: MdInline[] = [];
			i++;
			while (i < tokens.length && tokens[i].type !== "paragraph_close") {
				if (tokens[i].type === "inline") {
					inlines = tokensToInlines(tokens[i].children);
				}
				i++;
			}
			blocks.push({ kind: "paragraph", inlines });
			if (i < tokens.length) i++;
			continue;
		}

		if (tok.type === "blockquote_open") {
			if (depth >= MAX_AST_DEPTH) {
				i++;
				continue;
			}
			const inner = tokensToBlocks(
				tokens,
				i + 1,
				"blockquote_close",
				depth + 1,
			);
			if (inner.blocks.length) {
				blocks.push({ kind: "blockquote", blocks: inner.blocks });
			}
			i = inner.nextIdx;
			continue;
		}

		if (tok.type === "bullet_list_open" || tok.type === "ordered_list_open") {
			const ordered = tok.type === "ordered_list_open";
			const closeType = ordered ? "ordered_list_close" : "bullet_list_close";
			const rawStart = Number(tok.attrGet("start"));
			const start =
				ordered && Number.isSafeInteger(rawStart) && rawStart > 1
					? rawStart
					: undefined;
			const items: MdListItem[] = [];
			let hasTask = false;
			i++;
			while (i < tokens.length && tokens[i].type !== closeType) {
				if (tokens[i].type === "list_item_open") {
					const meta = tokens[i].meta as
						| { task?: boolean; checked?: boolean }
						| undefined;
					const isTask = Boolean(meta?.task);
					if (isTask) hasTask = true;
					const inner = tokensToBlocks(
						tokens,
						i + 1,
						"list_item_close",
						depth + 1,
					);
					items.push({
						...(isTask ? { checked: Boolean(meta?.checked) } : {}),
						blocks: inner.blocks,
					});
					i = inner.nextIdx;
				} else {
					i++;
				}
			}
			if (items.length) {
				blocks.push({
					kind: "list",
					ordered,
					...(start ? { start } : {}),
					...(hasTask ? { taskList: true } : {}),
					items,
				});
			}
			if (i < tokens.length) i++;
			continue;
		}

		if (tok.type === "table_open") {
			const headers: MdTableCell[] = [];
			const rows: MdTableCell[][] = [];
			let inHead = false;
			let currentRow: MdTableCell[] | null = null;
			i++;
			while (i < tokens.length && tokens[i].type !== "table_close") {
				const t = tokens[i];
				if (t.type === "thead_open") inHead = true;
				else if (t.type === "thead_close") inHead = false;
				else if (t.type === "tr_open") currentRow = [];
				else if (t.type === "tr_close") {
					if (currentRow) {
						if (inHead && !headers.length) headers.push(...currentRow);
						else rows.push(currentRow);
					}
					currentRow = null;
				} else if (t.type === "th_open" || t.type === "td_open") {
					const rawAlign = String(t.attrGet("align") ?? "").toLowerCase();
					const align =
						rawAlign === "left" || rawAlign === "center" || rawAlign === "right"
							? rawAlign
							: undefined;
					const closeCell = t.type === "th_open" ? "th_close" : "td_close";
					let cellInlines: MdInline[] = [];
					i++;
					while (i < tokens.length && tokens[i].type !== closeCell) {
						if (tokens[i].type === "inline") {
							cellInlines = tokensToInlines(tokens[i].children);
						}
						i++;
					}
					currentRow?.push({
						...(align ? { align } : {}),
						inlines: cellInlines,
					});
				}
				i++;
			}
			if (headers.length || rows.length) {
				blocks.push({ kind: "table", headers, rows });
			}
			if (i < tokens.length) i++;
			continue;
		}

		if (tok.type === "inline") {
			const inlines = tokensToInlines(tok.children);
			if (inlines.length) blocks.push({ kind: "paragraph", inlines });
		}
		i++;
	}
	return { blocks, nextIdx: i };
}

function plainFallbackBlocks(text: string): MdBlock[] {
	const lines = text.replace(/\r\n?/g, "\n").split("\n");
	const inlines: MdInline[] = [];
	for (let i = 0; i < lines.length; i++) {
		if (i > 0) inlines.push({ kind: "br" });
		inlines.push(...parsePlainWithStickers(lines[i]));
	}
	return inlines.length ? [{ kind: "paragraph", inlines }] : [];
}

export function parseMarkdownBlocks(text: string): MdBlock[] {
	if (!text) return [];
	const normalized = text.replace(/\r\n?/g, "\n");
	if (
		normalized.length > MAX_MD_INPUT_CHARS ||
		normalized.split("\n").length > MAX_MD_LINES
	) {
		return plainFallbackBlocks(normalized);
	}
	try {
		const env = createParseEnv();
		const tokens = mdEngine.parse(normalized, env);
		if (env.budgetExceeded || countTokens(tokens) > MAX_MD_TOKENS) {
			return plainFallbackBlocks(normalized);
		}
		const { blocks } = tokensToBlocks(tokens);
		return blocks.length ? blocks : plainFallbackBlocks(normalized);
	} catch {
		return plainFallbackBlocks(normalized);
	}
}

const DROP_HTML_TAGS = new Set([
	"mx-reply",
	"script",
	"style",
	"iframe",
	"object",
	"embed",
	"svg",
	"math",
	"template",
	"noscript",
	"textarea",
	"form",
	"video",
	"audio",
	"canvas",
	"title",
	"head",
]);

/**
 * Parse sanitized Matrix HTML into the exact same safe typed AST as Markdown (using DOMParser in browser).
 * Never injects raw HTML into the DOM; falls back cleanly to parseMarkdownBlocks(plainText) if absent/unparseable.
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

		const walkInlines = (node: Node, depth = 0): MdInline[] => {
			if (depth > MAX_AST_DEPTH) {
				const t = node.textContent ?? "";
				return t ? [{ kind: "text", text: t }] : [];
			}
			if (node.nodeType === Node.TEXT_NODE) {
				return parsePlainWithStickers(node.textContent ?? "");
			}
			if (node.nodeType !== Node.ELEMENT_NODE) return [];
			const el = node as HTMLElement;
			const tag = el.tagName.toLowerCase();
			if (DROP_HTML_TAGS.has(tag)) return [];
			if (tag === "br") return [{ kind: "br" }];
			if (tag === "input") return [];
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
			const children = Array.from(el.childNodes).flatMap((c) =>
				walkInlines(c, depth + 1),
			);
			if (tag === "strong" || tag === "b")
				return [{ kind: "strong", children }];
			if (tag === "em" || tag === "i") return [{ kind: "em", children }];
			if (tag === "del" || tag === "s") return [{ kind: "del", children }];
			if (tag === "u") return [{ kind: "u", children }];
			if (tag === "mark") return [{ kind: "mark", children }];
			if (tag === "sup") return [{ kind: "sup", children }];
			if (tag === "sub") return [{ kind: "sub", children }];
			if (tag === "a") {
				const href = safeMessageHref(el.getAttribute("href"), true);
				const title =
					(el.getAttribute("title") ?? "").slice(0, 200) || undefined;
				if (el.getAttribute("data-tea-img") === "1") {
					const rawLabel = (el.textContent ?? "").trim();
					const alt = rawLabel
						.replace(/^\[图片:\s*/, "")
						.replace(/^\[图片\]$/, "")
						.replace(/\]$/, "");
					return [
						{
							kind: "image",
							alt,
							...(href ? { href } : {}),
							...(title ? { title } : {}),
						},
					];
				}
				if (!href) return children.length ? children : [];
				return [
					{
						kind: "link",
						href,
						...(title ? { title } : {}),
						children: children.length
							? children
							: [{ kind: "text", text: href }],
					},
				];
			}
			if (tag === "span" && el.hasAttribute("data-mx-spoiler")) {
				return [
					{
						kind: "spoiler",
						reason: (el.getAttribute("data-mx-spoiler") ?? "").slice(0, 64),
						children,
					},
				];
			}
			return children;
		};

		const walkBlocks = (parent: ParentNode, depth = 0): MdBlock[] => {
			const out: MdBlock[] = [];
			let pending: MdInline[] = [];
			const flush = () => {
				// Trim leading/trailing pure whitespace text when mixed with block elements
				if (pending.length) {
					const hasMeaningful = pending.some(
						(n) => n.kind !== "text" || n.text.trim().length > 0,
					);
					if (hasMeaningful) {
						out.push({ kind: "paragraph", inlines: pending });
					}
					pending = [];
				}
			};

			if (depth > MAX_AST_DEPTH) {
				const t = (parent as Node).textContent ?? "";
				return t.trim()
					? [{ kind: "paragraph", inlines: parsePlainWithStickers(t) }]
					: [];
			}

			for (const child of Array.from(parent.childNodes)) {
				if (child.nodeType === Node.ELEMENT_NODE) {
					const el = child as HTMLElement;
					const tag = el.tagName.toLowerCase();
					if (DROP_HTML_TAGS.has(tag)) continue;

					if (tag === "hr") {
						flush();
						out.push({ kind: "hr" });
						continue;
					}
					if (/^h[1-6]$/.test(tag)) {
						flush();
						const level = Number(tag.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6;
						out.push({
							kind: "heading",
							level,
							inlines: Array.from(el.childNodes).flatMap((c) =>
								walkInlines(c, depth + 1),
							),
						});
						continue;
					}
					if (tag === "pre") {
						flush();
						const codeEl = el.querySelector("code");
						const cls = codeEl?.getAttribute("class") ?? "";
						const lang =
							cls.match(/language-([a-zA-Z0-9_+-]{1,24})/)?.[1] ?? "";
						out.push({
							kind: "codeBlock",
							lang,
							code: ((codeEl ?? el).textContent ?? "").replace(/\n$/, ""),
						});
						continue;
					}
					if (tag === "blockquote") {
						flush();
						const inner = walkBlocks(el, depth + 1);
						if (inner.length) out.push({ kind: "blockquote", blocks: inner });
						continue;
					}
					if (tag === "ul" || tag === "ol") {
						flush();
						const ordered = tag === "ol";
						const rawStart = Number(el.getAttribute("start"));
						const start =
							ordered && Number.isSafeInteger(rawStart) && rawStart > 1
								? rawStart
								: undefined;
						let hasTask = false;
						const items: MdListItem[] = [];
						for (const li of Array.from(el.children)) {
							if (li.tagName.toLowerCase() !== "li") continue;
							const cb = li.querySelector(
								":scope > input[type='checkbox'], :scope > p > input[type='checkbox']",
							) as HTMLInputElement | null;
							const isTask =
								Boolean(cb) || li.classList.contains("task-list-item");
							if (isTask) hasTask = true;
							const checked = cb ? cb.hasAttribute("checked") : false;
							const liBlocks = walkBlocks(li, depth + 1);
							// Strip leading space after stripped <input> checkbox
							if (isTask && liBlocks[0]?.kind === "paragraph") {
								const firstInline = liBlocks[0].inlines[0];
								if (firstInline?.kind === "text") {
									firstInline.text = firstInline.text.replace(/^\s+/, "");
								}
							}
							items.push({
								...(isTask ? { checked } : {}),
								blocks: liBlocks,
							});
						}
						if (items.length) {
							out.push({
								kind: "list",
								ordered,
								...(start ? { start } : {}),
								...(hasTask ? { taskList: true } : {}),
								items,
							});
						}
						continue;
					}
					if (tag === "table") {
						flush();
						const headers: MdTableCell[] = [];
						const rows: MdTableCell[][] = [];
						const parseRow = (tr: Element): MdTableCell[] =>
							Array.from(tr.children)
								.filter((c) => {
									const ct = c.tagName.toLowerCase();
									return ct === "th" || ct === "td";
								})
								.map((cell) => {
									const a = (cell.getAttribute("align") ?? "").toLowerCase();
									const align =
										a === "left" || a === "center" || a === "right"
											? a
											: undefined;
									return {
										...(align ? { align } : {}),
										inlines: Array.from(cell.childNodes).flatMap((c) =>
											walkInlines(c, depth + 1),
										),
									};
								});
						const theadRows = el.querySelectorAll(":scope > thead > tr");
						if (theadRows.length) {
							headers.push(...parseRow(theadRows[0]));
						}
						const bodyRows = el.querySelectorAll(
							":scope > tbody > tr, :scope > tr",
						);
						for (const tr of Array.from(bodyRows)) {
							const parsed = parseRow(tr);
							if (!headers.length && tr.querySelector(":scope > th")) {
								headers.push(...parsed);
							} else if (parsed.length) {
								rows.push(parsed);
							}
						}
						if (headers.length || rows.length) {
							out.push({ kind: "table", headers, rows });
						}
						continue;
					}
					if (tag === "p") {
						flush();
						const inlines = Array.from(el.childNodes).flatMap((c) =>
							walkInlines(c, depth + 1),
						);
						out.push({ kind: "paragraph", inlines });
						continue;
					}
				}
				pending.push(...walkInlines(child, depth + 1));
			}
			flush();
			return out;
		};

		const blocks = walkBlocks(doc.body, 0);
		return blocks.length ? blocks : parseMarkdownBlocks(text);
	} catch {
		return parseMarkdownBlocks(text);
	}
}

export function redactSpoilers(text: string): string {
	if (!text) return "";
	const normalized = text.replace(/\r\n?/g, "\n");
	const lines = normalized.split("\n");
	const outLines: string[] = [];
	let inFenceChar = "";
	let inFenceLen = 0;

	for (const line of lines) {
		if (inFenceChar) {
			outLines.push(line);
			const trimmed = line.trim();
			if (
				trimmed.length >= inFenceLen &&
				trimmed[0] === inFenceChar &&
				/^[`~]+$/.test(trimmed)
			) {
				inFenceChar = "";
				inFenceLen = 0;
			}
			continue;
		}
		const fenceOpen = line.match(/^\s{0,3}(`{3,}|~{3,})/);
		if (fenceOpen) {
			inFenceChar = fenceOpen[1][0];
			inFenceLen = fenceOpen[1].length;
			outLines.push(line);
			continue;
		}
		let out = "";
		let pos = 0;
		const len = line.length;
		while (pos < len) {
			const ch = line.charCodeAt(pos);
			if (ch === 0x60) {
				const end = skipBacktickSpan(line, pos, len);
				out += line.slice(pos, end);
				pos = end;
				continue;
			}
			if (
				ch === 0x7c &&
				pos + 1 < len &&
				line.charCodeAt(pos + 1) === 0x7c &&
				(pos === 0 || line.charCodeAt(pos - 1) !== 0x5c)
			) {
				const limit = Math.min(len, pos + 2 + 500);
				let scan = pos + 2;
				let close = -1;
				while (scan < limit) {
					if (line.charCodeAt(scan) === 0x5c && scan + 1 < limit) {
						scan += 2;
						continue;
					}
					if (line.charCodeAt(scan) === 0x60) {
						scan = skipBacktickSpan(line, scan, limit);
						continue;
					}
					if (
						line.charCodeAt(scan) === 0x7c &&
						scan + 1 < limit &&
						line.charCodeAt(scan + 1) === 0x7c
					) {
						close = scan;
						break;
					}
					scan++;
				}
				if (close > pos + 2) {
					out += "[剧透内容]";
					pos = close + 2;
					continue;
				}
			}
			out += line[pos];
			pos++;
		}
		outLines.push(out);
	}
	return outLines.join("\n");
}

function collectPlainFromTokens(tokens: Token[]): string {
	const parts: string[] = [];
	let spoilerDepth = 0;
	for (const tok of tokens) {
		if (tok.type === "fence" || tok.type === "code_block") {
			const compact = tok.content.replace(/\s+/g, " ").trim();
			parts.push(compact ? `[代码] ${compact.slice(0, 60)}` : "[代码块]");
			parts.push(" ");
			continue;
		}
		if (tok.type === "list_item_open" && tok.meta?.task) {
			parts.push(tok.meta.checked ? "[x] " : "[ ] ");
		}
		if (tok.type === "hr") {
			parts.push(" ");
			continue;
		}
		if (tok.type === "inline" && tok.children) {
			for (const child of tok.children) {
				if (child.type === "tea_spoiler_open") {
					if (spoilerDepth === 0) parts.push("[剧透内容]");
					spoilerDepth++;
					continue;
				}
				if (child.type === "tea_spoiler_close") {
					spoilerDepth = Math.max(0, spoilerDepth - 1);
					continue;
				}
				if (spoilerDepth > 0) continue;
				if (child.type === "image") {
					const alt = inlineTextFromTokens(child.children);
					parts.push(alt ? `[图片: ${alt}]` : "[图片]");
				} else if (child.type === "code_inline" || child.type === "text") {
					parts.push(child.content);
				} else if (child.type === "softbreak" || child.type === "hardbreak") {
					parts.push(" ");
				}
			}
			parts.push(" ");
		}
	}
	return parts.join("");
}

/**
 * Safe single-line plain text for pins, quotes, search snippets, thread summaries,
 * and channel sidebar previews — strips Markdown formatting while keeping spoiler masking.
 */
export function safePlainText(text: string, maxLen = 140): string {
	if (!text) return "";
	const normalized = text.replace(/\r\n?/g, "\n");
	if (
		normalized.length > MAX_MD_INPUT_CHARS ||
		normalized.split("\n").length > MAX_MD_LINES
	) {
		return redactSpoilers(normalized.slice(0, MAX_MD_INPUT_CHARS))
			.replace(/\s+/g, " ")
			.trim()
			.slice(0, maxLen);
	}
	try {
		const env = createParseEnv();
		const tokens = mdEngine.parse(normalized, env);
		const plain = collectPlainFromTokens(tokens);
		return plain.replace(/\s+/g, " ").trim().slice(0, maxLen);
	} catch {
		return redactSpoilers(normalized)
			.replace(/\s+/g, " ")
			.trim()
			.slice(0, maxLen);
	}
}

export interface FormatToolbarResult {
	value: string;
	selectionStart: number;
	selectionEnd: number;
	replaceStart: number;
	replaceEnd: number;
	insertText: string;
}

export function applyFormatToolbar(
	value: string,
	start: number,
	end: number,
	action: FormatAction,
): FormatToolbarResult {
	const safeStart = Math.max(0, Math.min(start, value.length));
	const safeEnd = Math.max(safeStart, Math.min(end, value.length));
	const selected = value.slice(safeStart, safeEnd);
	const before = value.slice(0, safeStart);
	const after = value.slice(safeEnd);
	const make = (
		insertText: string,
		selOffsetStart: number,
		selOffsetEnd: number,
	): FormatToolbarResult => ({
		value: before + insertText + after,
		selectionStart: safeStart + selOffsetStart,
		selectionEnd: safeStart + selOffsetEnd,
		replaceStart: safeStart,
		replaceEnd: safeEnd,
		insertText,
	});
	const wrap = (left: string, right: string, placeholder: string) => {
		const inner = selected || placeholder;
		return make(left + inner + right, left.length, left.length + inner.length);
	};
	switch (action) {
		case "bold":
			return wrap("**", "**", "粗体文字");
		case "italic":
			return wrap("*", "*", "斜体文字");
		case "strike":
			return wrap("~~", "~~", "删除线");
		case "highlight":
			return wrap("==", "==", "高亮文字");
		case "underline":
			return wrap("<u>", "</u>", "下划线文字");
		case "sup":
			return wrap("^", "^", "上标");
		case "sub":
			return wrap("~", "~", "下标");
		case "code":
			return wrap("`", "`", "code");
		case "spoiler":
			return wrap("||", "||", "剧透内容");
		case "link": {
			const label = selected || "链接说明";
			const left = `[${label}](`;
			const url = "https://";
			return make(`${left}${url})`, left.length, left.length + url.length);
		}
		case "codeBlock": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = selected || "// 代码内容";
			const left = `${prefix}\`\`\`\n`;
			const right = `\n\`\`\`${after && !after.startsWith("\n") ? "\n" : ""}`;
			return make(
				left + inner + right,
				left.length,
				left.length + inner.length,
			);
		}
		case "heading": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = selected || "标题内容";
			const left = `${prefix}## `;
			return make(left + inner, left.length, left.length + inner.length);
		}
		case "quote": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = (selected || "引用内容")
				.split("\n")
				.map((l) => `> ${l}`)
				.join("\n");
			return make(
				prefix + inner,
				prefix.length + 2,
				prefix.length + inner.length,
			);
		}
		case "list": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = (selected || "列表项")
				.split("\n")
				.map((l) => `- ${l}`)
				.join("\n");
			return make(
				prefix + inner,
				prefix.length + 2,
				prefix.length + inner.length,
			);
		}
		case "taskList": {
			const prefix = before && !before.endsWith("\n") ? "\n" : "";
			const inner = (selected || "待办事项")
				.split("\n")
				.map((l) => `- [ ] ${l}`)
				.join("\n");
			return make(
				prefix + inner,
				prefix.length + 6,
				prefix.length + inner.length,
			);
		}
		case "table": {
			const prefix = before
				? before.endsWith("\n\n")
					? ""
					: before.endsWith("\n")
						? "\n"
						: "\n\n"
				: "";
			const suffix = after && !after.startsWith("\n") ? "\n" : "";
			const header = selected || "列1";
			const body = `| ${header} | 列2 |\n| --- | --- |\n| 内容 | 内容 |`;
			return make(
				prefix + body + suffix,
				prefix.length + 2,
				prefix.length + 2 + header.length,
			);
		}
		case "hr": {
			const prefix = before
				? before.endsWith("\n\n")
					? ""
					: before.endsWith("\n")
						? "\n"
						: "\n\n"
				: "";
			const suffix = after ? (after.startsWith("\n") ? "\n" : "\n\n") : "\n";
			const insertText = `${prefix}---${suffix}`;
			return make(insertText, insertText.length, insertText.length);
		}
	}
}

/**
 * Apply a Markdown formatting action directly to a textarea while preserving
 * native browser Undo/Redo history (via execCommand('insertText') when available)
 * and skipping mutations during active IME composition.
 */
export function applyFormatToTextarea(
	el: HTMLTextAreaElement | undefined,
	currentValue: string,
	action: FormatAction,
	isComposing = false,
): FormatToolbarResult | null {
	if (isComposing) return null;
	const start = el?.selectionStart ?? currentValue.length;
	const end = el?.selectionEnd ?? currentValue.length;
	const next = applyFormatToolbar(currentValue, start, end, action);
	if (el && typeof document !== "undefined") {
		el.focus();
		el.setSelectionRange(next.replaceStart, next.replaceEnd);
		let appliedViaExec = false;
		try {
			if (typeof document.execCommand === "function") {
				appliedViaExec = document.execCommand(
					"insertText",
					false,
					next.insertText,
				);
			}
		} catch {
			appliedViaExec = false;
		}
		if (appliedViaExec && el.value === next.value) {
			el.setSelectionRange(next.selectionStart, next.selectionEnd);
			return next;
		}
	}
	return next;
}
