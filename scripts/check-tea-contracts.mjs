// Run from Firefly with the path to a local tea-room-server checkout.
// TypeScript reads the declarations without executing gateway code.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { clientFrame, serverFrame } from "../src/desktop/apps/chat/frames.ts";

if (!process.argv[2]) throw Error("请提供 tea-room-server 仓库路径");
const paths = [
	resolve(process.argv[2], "src/contracts.ts"),
	resolve("src/desktop/apps/chat/contracts.ts"),
];
const examples = JSON.parse(
	readFileSync(
		resolve(process.argv[2], "docs/v0.1.0.dev4/examples.json"),
		"utf8",
	),
);
examples.push(
	...JSON.parse(
		readFileSync(
			resolve(process.argv[2], "docs/v0.1.0.dev5/examples.json"),
			"utf8",
		),
	),
	...JSON.parse(
		readFileSync(
			resolve(process.argv[2], "docs/v0.1.0.dev8/examples.json"),
			"utf8",
		),
	),
	...JSON.parse(
		readFileSync(
			resolve(process.argv[2], "docs/v0.1.0.dev9/examples.json"),
			"utf8",
		),
	),
	...JSON.parse(
		readFileSync(
			resolve(process.argv[2], "docs/v0.1.0.dev10/examples.json"),
			"utf8",
		),
	),
	...JSON.parse(
		readFileSync(
			resolve(process.argv[2], "docs/v0.1.0.dev11/examples.json"),
			"utf8",
		),
	),
	...JSON.parse(
		readFileSync(
			resolve(process.argv[2], "docs/v0.1.0.dev12/examples.json"),
			"utf8",
		),
	),
);
const fixture = resolve("src/desktop/apps/chat/examples.check.ts");
const options = {
	target: ts.ScriptTarget.ESNext,
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	strict: true,
	skipLibCheck: true,
	allowImportingTsExtensions: true,
	noEmit: true,
};
const host = ts.createCompilerHost(options);
const read = host.readFile;
host.readFile = (name) =>
	resolve(name) === fixture
		? 'import type {ClientV1, ServerV1} from "./contracts"; const examples: (ClientV1|ServerV1)[]=' +
			JSON.stringify(examples)
		: read(name);
const program = ts.createProgram([...paths, fixture], options, host);
const problems = ts.getPreEmitDiagnostics(program);
if (problems.length)
	throw Error(
		ts.formatDiagnostics(problems, {
			getCanonicalFileName: (f) => f,
			getCurrentDirectory: process.cwd,
			getNewLine: () => "\n",
		}),
	);
const checker = program.getTypeChecker();
function exportsOf(path) {
	const file = program.getSourceFile(path);
	const symbol = file && checker.getSymbolAtLocation(file);
	if (!symbol) throw Error(`无法读取 ${path}`);
	return new Map(
		checker
			.getExportsOfModule(symbol)
			.map((s) => [s.name, checker.getDeclaredTypeOfSymbol(s)]),
	);
}
const [server, client] = paths.map(exportsOf);
for (const name of new Set([...server.keys(), ...client.keys()])) {
	const a = server.get(name);
	const b = client.get(name);
	if (
		!a ||
		!b ||
		!checker.isTypeAssignableTo(a, b) ||
		!checker.isTypeAssignableTo(b, a)
	)
		throw Error(`合同类型不兼容 · ${name}`);
}
console.log(`茶室合同双向类型检查通过，共 ${server.size} 项`);

const expected = [
	"subscribe",
	"unsubscribe",
	"activity",
	"typing",
	"read",
	"presence",
];
const seen = new Set();
for (const f of examples) {
	const up = expected.includes(f.type) && !("private" in f);
	assert.equal(clientFrame(f), up);
	assert.equal(serverFrame(f), !up);
	seen.add((up ? "up" : "down") + f.type);
	for (const key of Object.keys(f)) {
		if (key === "cursor" && up) continue;
		const bad = { ...f, [key]: {} };
		assert.equal((up ? clientFrame : serverFrame)(bad), false, key);
	}
}
assert.equal(seen.size, 19);
assert(!serverFrame({ type: "hello", mode: "online", version: 2 }));
const m = examples.find((f) => f.type === "message");
assert(!serverFrame({ ...m, item: { ...m.item, channelId: "another" } }));
assert(!serverFrame(null) && !clientFrame(null));
for (const invalid of [
	{ mentions: ["@room"] },
	{ mentions: [false] },
	{ mentions: Array(9).fill("@x:matrix.test") },
	{ canRedact: "yes" },
	{ replyTo: 1 },
])
	assert(!serverFrame({ ...m, item: { ...m.item, ...invalid } }));
console.log("实时样例通过", examples.length, "条，双向分支", seen.size, "组");
