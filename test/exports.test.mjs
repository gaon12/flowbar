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

test("nested defaults and call overrides stay local to each client", () => {
  const parent = flowbar.configure({ renderer: "silent", label: "All", total: 5 });
  const child = parent.configure({ label: "Files" });
  const bars = [child.create({ total: 2 }), child.create(), parent.create()];
  try {
    assert.deepEqual(
      bars.map(({ options }) => [options.label, options.total, options.renderer]),
      [
        ["Files", 2, "silent"],
        ["Files", 5, "silent"],
        ["All", 5, "silent"],
      ],
    );
  } finally {
    for (const bar of bars) bar.close();
  }
});
