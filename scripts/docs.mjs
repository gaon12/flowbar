import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import * as api from "flowbar";
import ts from "typescript";

const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const pages = readdirSync("docs/api")
  .filter((name) => name.endsWith(".md"))
  .sort()
  .map((name) => `docs/api/${name}`);
const sources = [
  "README.md",
  "docs/quickstart.md",
  ...pages,
  "docs/cli.md",
  "docs/terminal-behavior.md",
];
const full = sources
  .map((path) =>
    read(path)
      .trim()
      .replace(/\]\(([^)]+)\)/g, (_all, target) => {
        if (target.startsWith("https://")) return _all;
        const file = new URL(target, `https://local/${path}`).pathname.slice(1);
        return `](../${file})`;
      }),
  )
  .join("\n\n");
const outputs = {
  "docs/full.md": full,
  "llms.txt": read("docs/index.md").trim(),
  "llms-full.txt": full.replaceAll("](../", "]("),
};
for (const [path, body] of Object.entries(outputs)) {
  if (process.argv.includes("--write")) writeFileSync(path, `${body}\n`);
  else assert.ok(read(path) === `${body}\n`, `Run npm run docs:build to update ${path}`);
}
for (const path of [
  ...sources,
  "docs/index.md",
  "docs/llm-guide.md",
  "docs/full.md",
  "docs/validation.md",
  "llms.txt",
  "llms-full.txt",
]) {
  const text = read(path);
  for (const [, target] of text.matchAll(/\]\(([^)#]+)\)/g)) {
    if (!target.includes("://")) assert.ok(existsSync(resolve(dirname(path), target)), target);
  }
  for (const [target] of text.matchAll(/docs\/[a-z/-]+\.md/g))
    assert.ok(existsSync(target), target);
  for (const [, code] of text.matchAll(/```(?:js|ts)\n([\s\S]*?)```/g)) {
    if (path === "docs/api/types.md") {
      const fileName = resolve("docs/example.mts").replaceAll("\\", "/");
      const options = {
        module: ts.ModuleKind.NodeNext,
        target: ts.ScriptTarget.ES2022,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
      };
      const host = ts.createCompilerHost(options);
      const load = host.readFile.bind(host);
      host.readFile = (name) => (name === fileName ? code : load(name));
      const program = ts.createProgram([fileName], options, host);
      const issues = ts.getPreEmitDiagnostics(program);
      assert.equal(
        issues.length,
        0,
        issues.map((issue) => ts.flattenDiagnosticMessageText(issue.messageText, " ")).join("\n"),
      );
    }
    const source = ts.createSourceFile("example.ts", code, ts.ScriptTarget.Latest);
    assert.equal(source.parseDiagnostics.length, 0, path);
    for (const node of source.statements) {
      if (!ts.isImportDeclaration(node) || node.moduleSpecifier.text !== "flowbar") continue;
      const bindings = node.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings))
        for (const element of bindings.elements) {
          if (!element.isTypeOnly && !node.importClause.isTypeOnly)
            assert.ok((element.propertyName ?? element.name).text in api, path);
        }
    }
    if (path === "README.md" || path === "docs/quickstart.md") {
      const result = spawnSync(process.execPath, ["--input-type=module"], {
        input: code,
        encoding: "utf8",
        timeout: 5000,
      });
      assert.equal(result.status, 0, result.stderr);
    }
  }
}
console.log("Verified generated guides, links, example imports and runnable introductions.");
