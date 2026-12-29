import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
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
      async (item, _index, _bar, signal) => {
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

test("a cancelled task never starts its handler", async () => {
  await assert.rejects(
    flowbar.task("skip", () => assert.fail("started"), { ...options, signal: AbortSignal.abort() }),
    { name: "AbortError" },
  );
});
test("parent cancellation stops progress even with a separate step signal", async () => {
  const controller = new AbortController();
  const visited = [];
  await assert.rejects(
    flowbar.task(
      "parent",
      async (task) => {
        await task.progress(
          "child",
          [1, 2],
          (item) => {
            visited.push(item);
            controller.abort();
          },
          { signal: new AbortController().signal },
        );
      },
      { renderer: "silent", signal: controller.signal },
    ),
    { name: "AbortError" },
  );
  assert.deepEqual(visited, [1]);
});
test("cancelling a step rejects the task and blocks later steps", async () => {
  const controller = new AbortController();
  await assert.rejects(
    flowbar.task(
      "parent",
      async (task) => {
        await assert.rejects(
          task.step("first", () => controller.abort()),
          { name: "AbortError" },
        );
        await assert.rejects(
          task.indeterminate("later", () => assert.fail("started")),
          { name: "AbortError" },
        );
      },
      { ...options, signal: controller.signal },
    ),
    { name: "AbortError" },
  );
});

test("a separate step signal cancels work and releases both listeners", async () => {
  const parent = new AbortController();
  const child = new AbortController();
  await assert.rejects(
    flowbar.task(
      "parent",
      (task) => task.progress("child", [1], () => child.abort(), { signal: child.signal }),
      { renderer: "silent", signal: parent.signal },
    ),
    { name: "AbortError" },
  );
  assert.equal(parent.signal.aborted, false);
  for (const controller of [parent, child])
    assert.equal(getEventListeners(controller.signal, "abort").length, 0);
});
test("caller cancellation interrupts a pending input read", { timeout: 2000 }, async () => {
  const controller = new AbortController();
  const source = {
    [Symbol.asyncIterator]() {
      return this;
    },
    next() {
      queueMicrotask(() => controller.abort());
      return new Promise(() => {});
    },
  };
  await assert.rejects(
    flowbar.each(source, () => assert.fail("unexpected item"), {
      ...options,
      signal: controller.signal,
    }),
    { name: "AbortError" },
  );
});
