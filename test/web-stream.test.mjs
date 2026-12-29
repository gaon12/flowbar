import assert from "node:assert/strict";
import test from "node:test";
import f from "flowbar";

test("track a web byte stream through the destination", { timeout: 3000 }, async () => {
  const progress = f.webStream({ renderer: "silent" });
  const bytes = [];
  const source = new Response("hello").body;
  await progress.track(
    source.pipeThrough(progress).pipeTo(
      new WritableStream({
        write(chunk) {
          bytes.push(...chunk);
        },
      }),
    ),
  );
  assert.equal(Buffer.from(bytes).toString(), "hello");
  assert.equal(progress.flowbar.current, 5);
  assert.ok(progress.flowbar.closed);
});
