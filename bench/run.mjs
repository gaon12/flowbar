import { performance } from "node:perf_hooks";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import flowbar from "flowbar";

const quiet = flowbar.configure({ renderer: "silent" });
const items = Array.from({ length: 100000 }, (_, i) => i);
async function measure(name, operation) {
  global.gc?.();
  const before = process.memoryUsage().heapUsed;
  const start = performance.now();
  const result = await operation();
  const elapsed = performance.now() - start;
  global.gc?.();
  console.log(name, {
    ms: +elapsed.toFixed(2),
    heapDelta: process.memoryUsage().heapUsed - before,
    result,
  });
}
function sum(values) {
  let total = 0;
  for (const n of values) total += n;
  return total;
}
console.log(process.version, process.platform, process.arch);
await measure("baseline", () => sum(items));
await measure("wrapped", () => sum(quiet(items)));
await measure("one million increments", () => {
  const bar = quiet.create();
  for (let i = 0; i < 1000000; i++) bar.increment();
  bar.close();
  return bar.current;
});
await measure("100k postfix updates", () => {
  let writes = 0;
  const bar = flowbar.create({
    renderer: "plain",
    output: {
      write() {
        writes++;
      },
    },
  });
  for (const i of items) bar.setPostfix({ i }).increment();
  bar.close();
  return { writes };
});
for (const concurrency of [1, 4, 16]) {
  await measure(
    `map x${concurrency}`,
    async () => (await quiet.map(items, (x) => x, { concurrency })).length,
  );
}
await measure("64 MiB pipeline", async () => {
  const meter = quiet.stream();
  const chunk = Buffer.alloc(65536);
  await meter.track(
    pipeline(
      Readable.from(Array(1024).fill(chunk)),
      meter,
      new Writable({
        write(_chunk, _encoding, cb) {
          cb();
        },
      }),
    ),
  );
  return meter.flowbar.current;
});
await measure("10k groups", () => {
  for (let i = 0; i < 10000; i++) {
    const group = quiet.group();
    group.create().succeed();
    group.close();
  }
});
