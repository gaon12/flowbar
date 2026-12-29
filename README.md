# flowbar

Wrap a Node.js loop in `flowbar()` to see progress, speed and time remaining.
Works with synchronous and asynchronous iterables. No runtime dependencies.
Node.js 20 or later, ESM, TypeScript declarations included.

```sh
npm install flowbar
```

```js
import flowbar from "flowbar";
import { setTimeout as sleep } from "node:timers/promises";

for (const ms of flowbar([150, 250, 300, 200])) {
  await sleep(ms);
}
```

Already have a loop? Keep its body and change just the input.

```diff
- for await (const row of rows) {
+ for await (const row of flowbar(rows)) {
    await save(row);
  }
```

Arrays, sets and maps provide their own totals. For an unknown total, Flowbar
counts completed items. Pass `{ total: 500 }` when you know the size.
Output goes to stderr. A terminal gets a live display. Pipes and CI get plain lines.

## Run several items at once

```js
import flowbar from "flowbar";

const lengths = await flowbar.map(
  ["alpha", "beta", "gamma"],
  (word) => word.length,
  { label: "Measure", concurrency: 2 },
);
console.log(lengths); // [5, 4, 5]
```

## Choose the smallest helper

| What you need | Start here |
| --- | --- |
| Keep your loop | [flowbar(items)](docs/api/flowbar.md) |
| Run work without storing results | [each](docs/api/map.md) |
| Collect results or individual errors | [map and mapSettled](docs/api/map.md) |
| Stream results with bounded memory | [mapIterable](docs/api/map.md) |
| Track one operation | [promise and wait](docs/api/wait.md) |
| Count bytes | [stream and webStream](docs/api/stream.md) |
| Update a counter yourself | [create](docs/api/create.md) |
| Change timing, output or events | [State and formatting](docs/api/state.md) |
| Follow several steps or bars | [task](docs/api/task.md) and [group](docs/api/group.md) |
| Measure a shell pipe | [CLI](docs/cli.md) |

## Keep output predictable

Use `delay: 200` to hide fast operations or `renderer: "silent"` to disable output.
Call `bar.log()` while a terminal bar is active. To cancel concurrent work,
pass an AbortSignal in the options and use the callback's fourth argument for I/O.
Retries are off by default.

See the [guide](docs/index.md), [TypeScript reference](docs/api/types.md)
and [validation notes](docs/validation.md).
