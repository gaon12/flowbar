import assert from "node:assert/strict";
import test from "node:test";
import f from "flowbar";

const options = { renderer: "silent", concurrency: 2 };
test("settled mapping retries each item only as configured", async () => {
  let attempts = 0;
  const result = await f.mapSettled(
    [1],
    () => {
      attempts++;
      throw Error("offline");
    },
    { ...options, retries: 2 },
  );
  assert.equal(attempts, 3);
  assert.equal(result[0].status, "rejected");
});
test("space starts across workers", async () => {
  const times = [];
  await f.each(
    [1, 2, 3],
    () => {
      times.push(performance.now());
    },
    { ...options, rateLimit: 40 },
  );
  assert.ok(times[2] - times[0] >= 40);
});
test("abort cancels a retry wait", { timeout: 2000 }, async () => {
  const controller = new AbortController();
  await assert.rejects(
    f.map(
      [1],
      () => {
        setTimeout(() => controller.abort(), 5);
        throw Error("temporary");
      },
      { ...options, signal: controller.signal, retries: 1, retryDelay: 10000 },
    ),
    { name: "AbortError" },
  );
});
