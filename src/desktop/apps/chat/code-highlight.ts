export type CodeTokenKind =
	| ""
	| "kw"
	| "str"
	| "num"
	| "cmt"
	| "fn"
	| "op"
	| "tag"
	| "attr"
	| "type"
	| "add"
	| "del";

export interface CodeToken {
	cls: CodeTokenKind;
	text: string;
}

const MAX_HIGHLIGHT_CHARS = 8_000;

const C_LIKE_KW = new Set([
	"abstract",
	"as",
	"async",
	"await",
	"break",
	"case",
	"catch",
	"class",
	"const",
	"continue",
	"debugger",
	"default",
	"defer",
	"delete",
	"do",
	"else",
	"enum",
	"export",
	"extends",
	"false",
	"final",
	"finally",
	"fn",
	"for",
	"from",
	"func",
	"function",
	"go",
	"if",
	"impl",
	"implements",
	"import",
	"in",
	"instanceof",
	"interface",
	"let",
	"loop",
	"match",
	"mod",
	"mut",
	"namespace",
	"new",
	"nil",
	"null",
	"of",
	"package",
	"private",
	"protected",
	"pub",
	"public",
	"readonly",
	"return",
	"self",
	"static",
	"struct",
	"super",
	"switch",
	"this",
	"throw",
	"trait",
	"true",
	"try",
	"type",
	"typeof",
	"undefined",
	"unsafe",
	"use",
	"var",
	"void",
	"where",
	"while",
	"yield",
]);

const PY_KW = new Set([
	"and",
	"as",
	"assert",
	"async",
	"await",
	"break",
	"class",
	"continue",
	"def",
	"del",
	"elif",
	"else",
	"except",
	"False",
	"finally",
	"for",
	"from",
	"global",
	"if",
	"import",
	"in",
	"is",
	"lambda",
	"None",
	"nonlocal",
	"not",
	"or",
	"pass",
	"raise",
	"return",
	"True",
	"try",
	"while",
	"with",
	"yield",
]);

const SH_KW = new Set([
	"case",
	"do",
	"done",
	"echo",
	"elif",
	"else",
	"esac",
	"export",
	"fi",
	"for",
	"function",
	"if",
	"in",
	"local",
	"return",
	"set",
	"then",
	"unset",
	"until",
	"while",
]);

const SQL_KW = new Set([
	"ADD",
	"ALL",
	"ALTER",
	"AND",
	"AS",
	"ASC",
	"BETWEEN",
	"BY",
	"CASE",
	"CREATE",
	"DELETE",
	"DESC",
	"DISTINCT",
	"DROP",
	"ELSE",
	"END",
	"EXISTS",
	"FALSE",
	"FROM",
	"GROUP",
	"HAVING",
	"IN",
	"INDEX",
	"INNER",
	"INSERT",
	"INTO",
	"IS",
	"JOIN",
	"LEFT",
	"LIKE",
	"LIMIT",
	"NOT",
	"NULL",
	"OFFSET",
	"ON",
	"OR",
	"ORDER",
	"OUTER",
	"PRIMARY",
	"RIGHT",
	"SELECT",
	"SET",
	"TABLE",
	"THEN",
	"TRUE",
	"UNION",
	"UNIQUE",
	"UPDATE",
	"VALUES",
	"WHEN",
	"WHERE",
]);

type LangFamily =
	| "plain"
	| "clike"
	| "python"
	| "shell"
	| "sql"
	| "json"
	| "markup"
	| "css"
	| "yaml"
	| "diff";

function resolveFamily(rawLang: string): LangFamily {
	const l = rawLang.trim().toLowerCase();
	if (!l) return "plain";
	if (
		[
			"js",
			"javascript",
			"mjs",
			"cjs",
			"ts",
			"typescript",
			"mts",
			"cts",
			"jsx",
			"tsx",
			"java",
			"c",
			"h",
			"cpp",
			"cxx",
			"cc",
			"hpp",
			"cs",
			"csharp",
			"go",
			"golang",
			"rs",
			"rust",
			"kt",
			"kotlin",
			"swift",
			"php",
			"dart",
			"zig",
		].includes(l)
	)
		return "clike";
	if (["py", "python", "rb", "ruby"].includes(l)) return "python";
	if (
		[
			"sh",
			"bash",
			"zsh",
			"shell",
			"fish",
			"ps1",
			"powershell",
			"pwsh",
		].includes(l)
	)
		return "shell";
	if (["sql", "sqlite", "postgres", "postgresql", "mysql"].includes(l))
		return "sql";
	if (["json", "jsonc", "json5"].includes(l)) return "json";
	if (["html", "htm", "xml", "svg", "vue", "svelte", "astro"].includes(l))
		return "markup";
	if (["css", "scss", "sass", "less", "styl", "stylus"].includes(l))
		return "css";
	if (["yml", "yaml", "toml", "ini"].includes(l)) return "yaml";
	if (["diff", "patch"].includes(l)) return "diff";
	return "plain";
}

function pushToken(out: CodeToken[], cls: CodeTokenKind, text: string): void {
	if (!text) return;
	const prev = out[out.length - 1];
	if (prev && prev.cls === cls) prev.text += text;
	else out.push({ cls, text });
}

function isIdentStart(ch: number): boolean {
	return (
		(ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch === 95 || ch === 36
	);
}

function isIdentPart(ch: number): boolean {
	return isIdentStart(ch) || (ch >= 48 && ch <= 57);
}

function isDigit(ch: number): boolean {
	return ch >= 48 && ch <= 57;
}

function scanQuoted(src: string, start: number, quote: number): number {
	const len = src.length;
	let i = start + 1;
	while (i < len) {
		const ch = src.charCodeAt(i);
		if (ch === 92 /* \ */ && i + 1 < len) {
			i += 2;
			continue;
		}
		if (ch === quote) return i + 1;
		if (ch === 10 && quote !== 96 /* ` */) return i;
		i++;
	}
	return len;
}

function highlightDiff(code: string): CodeToken[] {
	const out: CodeToken[] = [];
	const lines = code.split("\n");
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const suffix = i < lines.length - 1 ? "\n" : "";
		if (line.startsWith("+") && !line.startsWith("+++")) {
			pushToken(out, "add", line + suffix);
		} else if (line.startsWith("-") && !line.startsWith("---")) {
			pushToken(out, "del", line + suffix);
		} else if (line.startsWith("@@")) {
			pushToken(out, "kw", line + suffix);
		} else {
			pushToken(out, "", line + suffix);
		}
	}
	return out;
}

function highlightMarkup(code: string): CodeToken[] {
	const out: CodeToken[] = [];
	const len = code.length;
	let i = 0;
	while (i < len) {
		if (code.startsWith("<!--", i)) {
			const end = code.indexOf("-->", i + 4);
			const next = end === -1 ? len : end + 3;
			pushToken(out, "cmt", code.slice(i, next));
			i = next;
			continue;
		}
		if (code.charCodeAt(i) === 60 /* < */) {
			const gt = code.indexOf(">", i + 1);
			if (gt === -1) {
				pushToken(out, "", code.slice(i));
				break;
			}
			const inside = code.slice(i + 1, gt);
			const nameMatch = inside.match(/^(\/?[a-zA-Z!][a-zA-Z0-9:_-]*)/);
			if (!nameMatch) {
				pushToken(out, "", "<");
				i++;
				continue;
			}
			pushToken(out, "op", "<");
			pushToken(out, "tag", nameMatch[1]);
			let j = i + 1 + nameMatch[1].length;
			while (j < gt) {
				const ch = code.charCodeAt(j);
				if (ch === 34 || ch === 39) {
					const endQ = scanQuoted(code, j, ch);
					const clamped = Math.min(endQ, gt);
					pushToken(out, "str", code.slice(j, clamped));
					j = clamped;
				} else if (isIdentStart(ch)) {
					let k = j + 1;
					while (
						k < gt &&
						(isIdentPart(code.charCodeAt(k)) ||
							code.charCodeAt(k) === 45 ||
							code.charCodeAt(k) === 58)
					)
						k++;
					pushToken(out, "attr", code.slice(j, k));
					j = k;
				} else {
					pushToken(out, "", code[j]);
					j++;
				}
			}
			pushToken(out, "op", ">");
			i = gt + 1;
			continue;
		}
		let j = i + 1;
		while (j < len && code.charCodeAt(j) !== 60) j++;
		pushToken(out, "", code.slice(i, j));
		i = j;
	}
	return out;
}

/**
 * Guaranteed O(n) single-pass syntax highlighter returning typed token spans.
 * Zero `{@html}` injection risk and zero regex backtracking.
 */
export function highlightCode(code: string, lang: string): CodeToken[] {
	if (!code) return [];
	if (code.length > MAX_HIGHLIGHT_CHARS) return [{ cls: "", text: code }];
	const family = resolveFamily(lang);
	if (family === "plain") return [{ cls: "", text: code }];
	if (family === "diff") return highlightDiff(code);
	if (family === "markup") return highlightMarkup(code);

	const out: CodeToken[] = [];
	const len = code.length;
	let i = 0;

	while (i < len) {
		const ch = code.charCodeAt(i);
		const next = i + 1 < len ? code.charCodeAt(i + 1) : 0;

		// Comments
		if (
			(family === "clike" || family === "json" || family === "css") &&
			ch === 47 &&
			next === 47
		) {
			const nl = code.indexOf("\n", i + 2);
			const end = nl === -1 ? len : nl;
			pushToken(out, "cmt", code.slice(i, end));
			i = end;
			continue;
		}
		if (
			(family === "clike" || family === "css" || family === "sql") &&
			ch === 47 &&
			next === 42
		) {
			const endIdx = code.indexOf("*/", i + 2);
			const end = endIdx === -1 ? len : endIdx + 2;
			pushToken(out, "cmt", code.slice(i, end));
			i = end;
			continue;
		}
		if (family === "sql" && ch === 45 && next === 45) {
			const nl = code.indexOf("\n", i + 2);
			const end = nl === -1 ? len : nl;
			pushToken(out, "cmt", code.slice(i, end));
			i = end;
			continue;
		}
		if (
			(family === "python" || family === "shell" || family === "yaml") &&
			ch === 35 /* # */
		) {
			const nl = code.indexOf("\n", i + 1);
			const end = nl === -1 ? len : nl;
			pushToken(out, "cmt", code.slice(i, end));
			i = end;
			continue;
		}

		// Strings
		if (
			ch === 34 /* " */ ||
			ch === 39 /* ' */ ||
			(ch === 96 && family !== "sql")
		) {
			const end = scanQuoted(code, i, ch);
			const tokenText = code.slice(i, end);
			if (family === "json") {
				let look = end;
				while (look < len && (code[look] === " " || code[look] === "\t"))
					look++;
				pushToken(
					out,
					code.charCodeAt(look) === 58 ? "attr" : "str",
					tokenText,
				);
			} else {
				pushToken(out, "str", tokenText);
			}
			i = end;
			continue;
		}

		// Numbers
		if (isDigit(ch) || (ch === 46 && isDigit(next))) {
			let j = i + 1;
			while (j < len && /[0-9a-fA-FxXoObB._]/.test(code[j])) j++;
			pushToken(out, "num", code.slice(i, j));
			i = j;
			continue;
		}

		// Identifiers & keywords
		if (
			isIdentStart(ch) ||
			(family === "css" && ch === 45 && isIdentStart(next))
		) {
			let j = i + 1;
			while (
				j < len &&
				(isIdentPart(code.charCodeAt(j)) ||
					((family === "css" || family === "yaml") &&
						code.charCodeAt(j) === 45))
			)
				j++;
			const word = code.slice(i, j);
			if (family === "clike") {
				if (C_LIKE_KW.has(word)) pushToken(out, "kw", word);
				else if (/^[A-Z][A-Za-z0-9_]*$/.test(word))
					pushToken(out, "type", word);
				else if (code.charCodeAt(j) === 40 /* ( */) pushToken(out, "fn", word);
				else pushToken(out, "", word);
			} else if (family === "python") {
				if (PY_KW.has(word)) pushToken(out, "kw", word);
				else if (code.charCodeAt(j) === 40) pushToken(out, "fn", word);
				else pushToken(out, "", word);
			} else if (family === "shell") {
				pushToken(out, SH_KW.has(word) ? "kw" : "", word);
			} else if (family === "sql") {
				pushToken(out, SQL_KW.has(word.toUpperCase()) ? "kw" : "", word);
			} else if (family === "json") {
				pushToken(
					out,
					word === "true" || word === "false" || word === "null" ? "kw" : "",
					word,
				);
			} else if (family === "yaml") {
				let look = j;
				while (look < len && code[look] === " ") look++;
				if (code.charCodeAt(look) === 58) pushToken(out, "attr", word);
				else if (word === "true" || word === "false" || word === "null")
					pushToken(out, "kw", word);
				else pushToken(out, "", word);
			} else if (family === "css") {
				let look = j;
				while (look < len && code[look] === " ") look++;
				pushToken(out, code.charCodeAt(look) === 58 ? "attr" : "", word);
			} else {
				pushToken(out, "", word);
			}
			i = j;
			continue;
		}

		// Plain / punctuation
		pushToken(out, "", code[i]);
		i++;
	}

	return out;
}
