import assert from "node:assert/strict";
import test from "node:test";
import flowbar from "flowbar";

const options = { renderer: "silent" };
test("reject invalid worker counts even for empty inputs", async () => {
  for (const concurrency of [0, 1.5, 1025, Infinity, NaN]) {
    await assert.rejects(
      flowbar.each([], () => {}, { ...options, concurrency }),
      /concurrency/,
    );
  }
});
test("a progress estimate does not truncate the input", async () => {
  assert.deepEqual(
    await flowbar.map([1, 2], (x) => x, { ...options, concurrency: 1024, total: 0 }),
    [1, 2],
  );
  assert.deepEqual(await flowbar.map([], (x) => x, { ...options, concurrency: 1024 }), []);
});
