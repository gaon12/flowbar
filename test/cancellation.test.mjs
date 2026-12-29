import assert from "node:assert/strict";
import test from "node:test";
import flowbar from "flowbar";

const options = { renderer: "silent", concurrency: 2 };
test("failure interrupts a blocked read and starts cleanup", { timeout: 2000 }, async () => {
  let release;
  const reading = new Promise((resolve) => {
    release = resolve;
  });
  let calls = 0,
    closed = false;
  const source = {
    [Symbol.asyncIterator]() {
      return this;
    },
    next() {
      if (!calls++) return { value: 1, done: false };
      release();
      return new Promise(() => {});
    },
    return() {
      closed = true;
      return new Promise(() => {});
    },
  };
  const error = Error("failed");
  await assert.rejects(
    flowbar.map(
      source,
      async () => {
        await reading;
        throw error;
      },
      options,
    ),
    (e) => e === error,
  );
  assert.ok(closed);
});
test("workers can use the shared signal to finish cleanup", { timeout: 2000 }, async () => {
  let cleaned = false;
  await assert.rejects(
    flowbar.each(
      [0, 1],
      async (item, index, bar, signal) => {
        if (item) throw Error("stop");
        await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
        cleaned = true;
      },
      options,
    ),
    /stop/,
  );
  assert.ok(cleaned);
});
