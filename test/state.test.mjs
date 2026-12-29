import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import f from "flowbar";

test("batch changes, throttle and flush", () => {
  let writes = 0;
  const b = f.create({
    renderer: "plain",
    interval: 10000,
    output: {
      write() {
        writes++;
      },
    },
  });
  for (let i = 0; i < 1000; i++) b.setPostfix({ i }).increment();
  assert.equal(writes, 1);
  assert.throws(() => b.update({ current: 42, total: NaN }));
  assert.equal(b.current, 1000);
  b.update({ current: 2, label: "two" }).flush().succeed();
  assert.equal(writes, 3);
});
test("pause freezes the clock and reset clears samples", async () => {
  const b = f.create({ renderer: "silent", stallAfter: 1 }).increment().pause();
  const elapsed = b.snapshot().timing.elapsedMs;
  await sleep(10);
  assert.equal(b.snapshot().timing.elapsedMs, elapsed);
  b.resume();
  await sleep(10);
  assert.ok(b.snapshot().stalled);
  b.reset();
  assert.equal(b.snapshot().timing.ratePerSecond, null);
  b.close();
});
test("each task step starts fresh", () =>
  f.task(
    "job",
    async (t) => {
      await t.progress("one", [1], () => {});
      await t.indeterminate("two", (b) => {
        assert.equal(b.label, "two");
        assert.equal(b.total, undefined);
        assert.equal(b.current, 0);
        assert.equal(b.snapshot().timing.ratePerSecond, null);
      });
    },
    { renderer: "silent" },
  ));

test("total time survives step resets while the step clock starts over", async () => {
  const b = f.create({ renderer: "silent" });
  await sleep(15);
  b.reset();
  const { elapsedMs, totalElapsedMs } = b.snapshot().timing;
  assert.ok(totalElapsedMs - elapsedMs >= 10);
  b.close();
  assert.throws(() => f.create({ delay: Infinity }), /delay/);
  assert.throws(() => f.create({ stallAfter: -1 }), /stallAfter/);
});
