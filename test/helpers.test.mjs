import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import f from "flowbar";

test("settled results preserve order and errors", async () => {
  const err = Error("bad");
  const results = await f.mapSettled(
    [1, 2, 3],
    async (x) => {
      if (x === 2) throw err;
      await sleep(3);
      return x;
    },
    { renderer: "silent", concurrency: 2 },
  );
  assert.deepEqual(results, [
    { status: "fulfilled", value: 1 },
    { status: "rejected", reason: err },
    { status: "fulfilled", value: 3 },
  ]);
});
test("external cancellation still rejects", async () => {
  const c = new AbortController();
  await assert.rejects(
    f.mapSettled([1], () => c.abort(), { renderer: "silent", signal: c.signal }),
    { name: "AbortError" },
  );
});
test("delay hides fast operations and preserves results and errors", async () => {
  const lines = [];
  const client = f.configure({ renderer: "memory", onRender: (s) => lines.push(s), delay: 1000 });
  assert.equal(await client.promise(() => 42), 42);
  assert.equal(lines.length, 0);
  await assert.rejects(
    client.promise(
      async () => {
        await sleep(15);
        throw Error("original");
      },
      { delay: 1, failure: "offline" },
    ),
    /original/,
  );
  assert.match(lines.at(-1), /offline/);
});
