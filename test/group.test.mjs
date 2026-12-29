import assert from "node:assert/strict";
import test from "node:test";
import f from "flowbar";

test("aggregate weighted children and handle missing totals", () => {
  const g = f.group({ aggregate: true, renderer: "silent" });
  const a = g.create({ weight: 2, total: 10 }),
    b = g.create({ weight: 8, total: 2 });
  a.succeed();
  b.increment();
  assert.equal(g.overall.current, 6);
  assert.equal(g.overall.total, 10);
  const w = g.wait();
  assert.equal(g.overall.getMode(), "counting");
  assert.equal(g.overall.current, 1);
  w.succeed();
  b.succeed();
  g.close();
  assert.equal(g.summary().success, 3);
  assert.equal(g.overall.current, 11);
});
test("display queued bars when a slot opens", () => {
  const g = f.group({ renderer: "memory", maxVisible: 1 });
  const first = g.create(),
    second = g.create();
  assert.ok(second.options.hidden);
  first.close();
  assert.equal(second.options.hidden, false);
  second.hide().show();
  g.close();
  assert.equal(g.summary().active, 0);
});

test("invalid and hidden children do not consume display slots", () => {
  const g = f.group({ renderer: "silent", aggregate: true, maxVisible: 1 });
  assert.throws(() => g.create({ total: NaN, weight: 4 }), /total/);
  const hidden = g.create({ hidden: true, total: 3 });
  const a = g.create({ total: 2 }),
    b = g.create({ total: 2 });
  assert.equal(g.overall.total, 3);
  assert.equal(a.options.hidden, false);
  hidden.close();
  assert.equal(b.options.hidden, true);
  a.succeed();
  assert.equal(b.options.hidden, false);
  g.close();
});
