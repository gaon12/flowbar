import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("the CLI keeps binary output clean", () => {
  const input = Buffer.from([0, 10, 13, 255, 128]);
  const r = spawnSync(process.execPath, ["dist/cli.js", "--total", "5", "--label", "Copy"], {
    input,
    timeout: 4000,
  });
  assert.equal(r.status, 0);
  assert.deepEqual(r.stdout, input);
  assert.match(r.stderr.toString(), /Copy/);
});
test("the CLI rejects invalid totals", () => {
  const r = spawnSync(process.execPath, ["dist/cli.js", "--total", "-1"], { input: "" });
  assert.equal(r.status, 1);
  assert.match(r.stderr.toString(), /total/);
});
