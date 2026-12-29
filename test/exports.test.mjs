import assert from "node:assert/strict";
import test from "node:test";
import flowbar, * as api from "flowbar";

test("the package exports the same helpers as the default function", () => {
  for (const name of [
    "promise",
    "mapSettled",
    "mapIterable",
    "webStream",
    "create",
    "wait",
    "spinner",
    "indeterminate",
    "map",
    "each",
    "stream",
    "group",
    "task",
    "ProgressBar",
  ]) {
    assert.equal(typeof api[name], "function");
    assert.equal(api[name], flowbar[name]);
  }
  const quiet = api.configure({ renderer: "silent" });
  assert.deepEqual([...quiet([1, 2])], [1, 2]);
  const bar = quiet.create();
  assert.equal(bar.options.renderer, "silent");
  bar.close();
});
