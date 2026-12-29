import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "flowbar-consumer-"));
const node = process.execPath;
const npm = process.env.npm_execpath;
assert.ok(npm, "Run this check with npm run package:check");
try {
  const packed = execFileSync(
    node,
    [npm, "pack", "--ignore-scripts", "--json", "--pack-destination", cwd],
    { encoding: "utf8" },
  );
  const result = JSON.parse(packed);
  const { filename } = Object.values(result)[0];
  assert.ok(filename, packed.slice(0, 300));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ private: true, type: "module" }));
  execFileSync(
    node,
    [
      npm,
      "install",
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      join(cwd, filename),
    ],
    { cwd, env: { ...process.env, npm_config_allow_scripts: undefined } },
  );
  const require = createRequire(join(cwd, "package.json"));
  const pkg = require("flowbar/package.json");
  assert.deepEqual(pkg.dependencies ?? {}, {});
  const cli = join(cwd, "node_modules", "flowbar", pkg.bin.flowbar);
  const input = Buffer.from([0, 255, 13, 10]);
  assert.deepEqual(execFileSync(node, [cli, "--quiet"], { cwd, input }), input);
  execFileSync(
    node,
    [
      "--input-type=module",
      "-e",
      `
import assert from "node:assert/strict";
import flowbar, {mapSettled,mapIterable,promise,webStream} from "flowbar";
assert.equal(flowbar.mapSettled,mapSettled);
assert.equal(flowbar.mapIterable,mapIterable);
assert.equal(flowbar.webStream,webStream);
assert.equal(await promise(()=>42,{renderer:"silent"}),42);
assert.deepEqual([...flowbar([1,2],{renderer:"silent"})],[1,2]);
`,
    ],
    { cwd },
  );
  console.log(
    "Installed the local tarball offline and checked imports, dependencies and binary output.",
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
