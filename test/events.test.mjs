import assert from "node:assert/strict";
import test from "node:test";
import f from "flowbar";

test("silent observers receive state changes without render frames", () => {
  const events = [];
  f.create({ renderer: "silent", onEvent: (e) => events.push(e.type) })
    .increment()
    .pause()
    .resume()
    .reset()
    .log("hi")
    .succeed()
    .close();
  assert.deepEqual(events, ["start", "progress", "pause", "resume", "reset", "log", "success"]);
});
test("custom lines fit and cannot add rows", () => {
  const lines = [];
  const b = f.create({
    renderer: "memory",
    width: 6,
    format: (s) => `${s.current}\nlong line`,
    onRender: (s) => lines.push(s),
  });
  assert.doesNotMatch(lines[0], /\n/);
  assert.ok(lines[0].length <= 6);
  b.close();
});
test("format counts without replacing the bar", () => {
  const lines = [];
  const b = f.create({
    renderer: "memory",
    total: 2,
    formatters: { value: (v) => `${v}x` },
    onRender: (s) => lines.push(s),
  });
  assert.match(lines[0], /0x\/2x/);
  b.close();
});

test("a theme keeps the same width in ASCII output", () => {
  const lines = [];
  const bar = f.create({
    renderer: "memory",
    width: 70,
    charset: "ascii",
    total: 5,
    current: 2,
    theme: { track: "shaded", accent: "cyan" },
    color: true,
    onRender: (line) => lines.push(line),
  });
  assert.match(lines[0], /\x1b\[36m#/);
  assert.match(lines[0], /\.{3}/);
  bar.close();
});

test("silent wrappers count when observed and still handle cancellation", () => {
  const seen = [];
  assert.deepEqual(
    [...f([1, 2], { renderer: "silent", onEvent: (e) => seen.push(e.snapshot.current) })],
    [1, 2],
  );
  assert.deepEqual(seen, [0, 1, 2, 2]);
  const c = new AbortController();
  assert.throws(
    () => {
      for (const _item of f([1, 2], { renderer: "silent", signal: c.signal })) c.abort();
    },
    { name: "AbortError" },
  );
});
