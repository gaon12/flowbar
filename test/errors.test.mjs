import assert from "node:assert/strict";
import test from "node:test";
import f from "flowbar";

test("stop after the first failed read", async () => {
  let reads = 0;
  const source = {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      reads++;
      throw Error("read");
    },
  };
  await assert.rejects(
    f.each(source, () => {}, { renderer: "silent", concurrency: 4 }),
    /read/,
  );
  assert.equal(reads, 1);
});
test("report secondary errors separately", async () => {
  let secondary;
  await assert.rejects(
    f.map(
      [1],
      (_x, _i, b) => {
        b.onClose(() => {
          throw Error("listener");
        });
        throw Error("work");
      },
      {
        renderer: "silent",
        onRenderError: (e) => {
          secondary = e;
        },
      },
    ),
    /work/,
  );
  assert.equal(secondary.message, "listener");
});
test("reject overflow and identify log records", () => {
  const lines = [];
  const b = f.create({
    renderer: "json",
    output: { write: (s) => lines.push(JSON.parse(s)) },
    label: "A",
  });
  b.increment(Number.MAX_VALUE);
  assert.throws(() => b.increment(Number.MAX_VALUE), /finite/);
  b.log("retry");
  assert.equal(lines.at(-1).barId, b.id);
  b.close();
});
