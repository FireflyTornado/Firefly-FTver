// Run from Firefly with the path to a local tea-room-server checkout.
// TypeScript reads the declarations without executing gateway code.
import { resolve } from "node:path";
import ts from "typescript";

if (!process.argv[2]) throw Error("请提供 tea-room-server 仓库路径");
const paths = [
	resolve(process.argv[2], "src/contracts.ts"),
	resolve("src/desktop/apps/chat/contracts.ts"),
];
const program = ts.createProgram(paths, {
	target: ts.ScriptTarget.ESNext,
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	strict: true,
	skipLibCheck: true,
	allowImportingTsExtensions: true,
	noEmit: true,
});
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
