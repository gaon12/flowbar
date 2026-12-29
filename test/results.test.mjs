import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import f from "flowbar";

const options = { renderer: "silent", concurrency: 3 };
test("stream in either order", { timeout: 2000 }, async () => {
  for (const ordered of [true, false]) {
    const values = [];
    for await (const x of f.mapIterable(
      [1, 2],
      async (n) => {
        if (n === 1) await sleep(20);
        return n;
      },
      { ...options, ordered },
    ))
      values.push(x);
    assert.deepEqual(values, ordered ? [1, 2] : [2, 1]);
  }
});
test("bound input reads and close on break", { timeout: 2000 }, async () => {
  let reads = 0,
    closed = false;
  function* source() {
    try {
      while (true) yield ++reads;
    } finally {
      closed = true;
    }
  }
  for await (const n of f.mapIterable(source(), (x) => x, { ...options, bufferSize: 2 })) {
    assert.equal(n, 1);
    await sleep(5);
    assert.equal(reads, 2);
    break;
  }
  assert.ok(closed);
});
test("stream failures reach the consumer", async () => {
  await assert.rejects(
    f
      .mapIterable(
        [1],
        () => {
          throw Error("work");
        },
        options,
      )
      .next(),
    /work/,
  );
});
