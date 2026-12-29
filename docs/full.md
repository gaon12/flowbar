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
| Keep your loop | [flowbar(items)](../docs/api/flowbar.md) |
| Run work without storing results | [each](../docs/api/map.md) |
| Collect results or individual errors | [map and mapSettled](../docs/api/map.md) |
| Stream results with bounded memory | [mapIterable](../docs/api/map.md) |
| Track one operation | [promise and wait](../docs/api/wait.md) |
| Count bytes | [stream and webStream](../docs/api/stream.md) |
| Update a counter yourself | [create](../docs/api/create.md) |
| Change timing, output or events | [State and formatting](../docs/api/state.md) |
| Follow several steps or bars | [task](../docs/api/task.md) and [group](../docs/api/group.md) |
| Measure a shell pipe | [CLI](../docs/cli.md) |

## Keep output predictable

Use `delay: 200` to hide fast operations or `renderer: "silent"` to disable output.
Call `bar.log()` while a terminal bar is active. To cancel concurrent work,
pass an AbortSignal in the options and use the callback's fourth argument for I/O.
Retries are off by default.

See the [guide](../docs/index.md), [TypeScript reference](../docs/api/types.md)
and [validation notes](../docs/validation.md).

# Try Flowbar

Install with npm install flowbar. Save this as demo.mjs and run node demo.mjs.

```js
import flowbar from "flowbar";
import { setTimeout as sleep } from "node:timers/promises";

for (const ms of flowbar([100, 200, 300], { label: "Wait" })) {
  await sleep(ms);
}
```

Use for await with asynchronous sources. If each item can run independently,
use flowbar.each(items, work, { concurrency: 4 }). Use map when you need results.

# Manual counters

```js
import { create } from "flowbar";

const bar = create({ label: "Copy", total: 3 });
try {
  bar.increment();
  bar.update({ current: 2, postfix: { file: "last.txt" } });
  bar.increment();
  bar.succeed();
} catch (error) {
  bar.finishWithError(error);
  throw error;
}
```

Use increment for a nonnegative delta and update for an absolute value.
setTotal, setLabel, setStatus, setPostfix and setMode return the bar.
Set total to undefined to return to automatic counting. Use snapshot() for
current, total, mode, timing and display options. The snapshot is a shallow
copy and may include callbacks and streams. Use the JSON renderer for logs.

Call succeed, fail, cancel or close once. A plain close makes no success claim.
Pass leave: false when creating the bar to suppress the final line.
onClose receives the bar, final state and message, even when registered late.

See [state and display controls](../docs/api/state.md).

## Reuse settings

Call `flowbar.configure({ renderer: "silent", total: 5 })` to create a client.
Calling `client.create({ total: 2 })` changes the total for that bar only.
The next `client.create()` still uses 5. Call `client.configure({ total: 2 })`
to give a new client its own default while keeping the original client unchanged.

# API: flowbar(input, options)

`flowbar(input, options)`는 `Iterable` 또는 `AsyncIterable`을 progress-aware iterable로 감쌉니다.

## When to Use

- 기존 `for ... of` 또는 `for await ... of` 구조를 유지하고 싶을 때
- 각 항목의 작업이 반복문 본문 안에 있을 때
- 결과 배열, concurrency helper, stream transform이 필요 없을 때

## 동기 iterable

```js
import flowbar from "flowbar";

for (const item of flowbar([1, 2, 3], { label: "items" })) {
  await processItem(item);
}
```

반복문 본문이 끝난 뒤 다음 항목으로 넘어갈 때 progress가 증가합니다. 따라서 실제 작업이 끝난 시점을 기준으로 진행률이 반영됩니다.

## 비동기 iterable

```js
import flowbar from "flowbar";

async function* jobs() {
  yield "a";
  yield "b";
  yield "c";
}

for await (const job of flowbar(jobs(), { label: "jobs", total: 3 })) {
  await runJob(job);
}
```

## total 자동 추론

배열, typed array, `Set`, `Map`처럼 `length` 또는 `size`가 있는 입력은 `total`을 자동 추론합니다.

```js
flowbar(new Set(["a", "b", "c"]));
```

generator처럼 전체 개수를 알 수 없는 입력은 counting mode로 동작합니다.

## 주요 옵션

- `label`: progress 앞 이름
- `total`: 전체 작업량
- `unit`: `"item"`, `"byte"`, 사용자 정의 문자열
- `preset`: `"tqdm"`, `"compact"`, `"verbose"`, `"minimal"`
- `renderer`: `"auto"`, `"terminal"`, `"plain"`, `"silent"`, `"json"`, `"memory"`
- `signal`: `AbortSignal`
- `interval`: TTY live rendering 최소 갱신 간격

## 취소

```js
const controller = new AbortController();

for await (const item of flowbar(items, { signal: controller.signal })) {
  await processItem(item);
}
```

`signal`이 abort되면 `AbortError`를 던지고 progress bar는 cancelled 상태로 종료됩니다.

## Helper exports and defaults

Use helpers on the default function or import them by name.

```js
import flowbar, { configure, create } from "flowbar";

const quiet = configure({ renderer: "silent" });
const bar = quiet.create({ total: 10 });
bar.succeed();
for (const item of quiet(items)) processItem(item);
```

Both create and flowbar.create use the package defaults. Each call to configure
returns a callable function with its own defaults. Per-call options take priority.

## Early exit

Breaking out of a loop closes the wrapper. An exception in the loop body also
closes it. The iterator cannot see the error thrown by the consumer.

## Silent iteration

Silent wrappers skip per-item timing when no event listener is present. Input
validation, cancellation and iterator cleanup still run. Attach onEvent to observe
each increment. Manual bars always track their counters, including in silent mode.

# API: group(options)

`group(options)` named export는 여러 progress bar를 같은 terminal live region에서 표시하기 위한 간단한 그룹 API입니다.

## When to Use

- 동시에 여러 하위 작업을 보여 주고 싶을 때
- 같은 output stream을 공유하는 여러 bar를 만들 때
- group-level default options를 자식 bar에 넘기고 싶을 때

```js
import { group } from "flowbar";

const bars = group({ label: "build" });

const compile = bars.create({ label: "compile", total: 100 });
const test = bars.create({ label: "test", total: 50 });
const publish = bars.wait({ label: "publish", animation: "marquee" });

compile.increment(20);
test.increment(10);
publish.setStatus("waiting");

compile.succeed();
test.succeed();
publish.succeed();
```

group API는 child bar의 기본 옵션을 공유하고, `group.close()`로 아직 열린 child bar를 한 번에 닫을 수 있게 해 줍니다.
실제 live region 관리는 terminal renderer가 수행합니다.

## Notes

- `group.create(childOptions)`는 determinate/counting/manual bar를 만듭니다.
- `group.wait(childOptions)`는 indeterminate bar를 만듭니다.
- child option이 group option보다 우선합니다.
- `group.close()`는 아직 닫히지 않은 child bar를 `close("group closed")`로 종료하고 내부 tracking set을 비웁니다.
- 각 child bar가 `succeed`, `fail`, `cancel`, `close`로 개별 종료되면 즉시 tracking set에서 제거됩니다.
- Read group.summary().active for the number of open child bars.

## Track a group

Use flowbar.group({ label: "Build", aggregate: true, maxVisible: 3 }).
Each child accepts a positive weight (default 1). group.overall shows completed
weight over total weight. While any active total is unknown it counts successful
tasks instead. Register children before starting work to keep the denominator stable.
Call group.close() after all children finish. It closes any unfinished bars.
group.summary() returns active, success, failure, cancelled and closed counts.

maxVisible limits displayed children, not concurrent work. Waiting children become
visible as slots open. Use bar.hide() and bar.show() for manual display control.

A child that fails to initialize contributes no weight. Children created with hidden: true do not take a display slot. Close the group after the last child.

# API: flowbar.map(input, mapper, options)

`flowbar.map`은 iterable 또는 async iterable을 concurrency 제한과 함께 처리하고, 각 항목이 완료될 때 progress를 증가시킵니다.

## When to Use

- 동시에 여러 항목을 처리해야 할 때
- mapper의 결과 배열이 필요할 때
- 입력 순서와 결과 순서를 맞춰야 할 때

```js
import flowbar from "flowbar";

const results = await flowbar.map(
  files,
  async (file, index, bar) => {
    bar.setPostfix({ file });
    return upload(file);
  },
  {
    label: "upload",
    concurrency: 8,
  },
);
```

## 반환값

`mapper`의 결과를 입력 순서대로 담은 배열을 반환합니다.
작업 완료 순서가 달라도 결과 배열은 입력 순서를 유지합니다.

## concurrency

기본값은 `1`입니다.
Use an integer from 1 to 1024 for concurrency. A known input size limits the worker count. A custom progress total does not change that limit.

```js
await flowbar.map(items, worker, { concurrency: 4 });
```

## flowbar.each

결과 배열이 필요 없으면 `flowbar.each`를 사용합니다.
`each`는 `undefined`를 반환하며 대량 작업에서 결과 배열을 만들지 않습니다.

```js
await flowbar.each(
  files,
  async (file) => {
    await upload(file);
  },
  { concurrency: 8 },
);
```

## Cancellation and cleanup

The fourth argument of each callback is an AbortSignal shared by the workers.
Pass it to operations that support cancellation.

```js
await flowbar.each(urls, async (url, index, bar, signal) => {
  const response = await fetch(url, { signal });
  await response.text();
}, { concurrency: 4, signal: controller.signal });
```

When a callback fails or the caller cancels, Flowbar stops reading new items,
signals active callbacks, and waits for them to finish. A callback that ignores
the signal can still delay rejection. The first error takes priority.

Flowbar calls iterator.return() when available. If next() is still pending,
cleanup runs in the background because some generators queue return() behind
next(). Pass the caller's signal to the data source too if it needs to stop I/O.

A failed read stops queued reads. If closing the bar also fails, onRenderError receives the secondary error. The caller still receives the work error. JSON log records include barId, timestamp in milliseconds, and the label when present. Counters reject overflow before changing state.

## Finish independent items after a failure

Use await flowbar.mapSettled(files, upload, { concurrency: 4 }) for an ordered
array of PromiseSettledResult values. The bar counts fulfilled and rejected items.
Success means that iteration finished. Inspect each result for individual errors.
Input errors and caller cancellation still reject the entire operation.

## Stream results

```js
for await (const row of flowbar.mapIterable(records, transform, {
  concurrency: 4, bufferSize: 8
})) {
  await save(row);
}
```

Results follow input order unless ordered is false. The buffer includes active work
and results waiting for the consumer. Its default size is the concurrency limit.
A slow consumer stops new reads when the buffer fills. Breaking the loop requests
cancellation and waits for active callbacks. Pass their signal to long operations.
The bar measures mapped items, not downstream writes.

## Limit starts and retry safe operations

Use { concurrency: 4, rateLimit: 10, retries: 2, retryDelay: 500 } to allow
four active workers and space attempts about 100 ms apart. Each item can run up
to three times with a 500 ms wait before each retry. Defaults are no rate limit,
no retries and no extra delay. Only enable retries for operations that are safe
to repeat. Cancellation and AbortError skip retries. Progress counts items once.
mapSettled records the last error after retries. Limits apply to one call.

# Update an open bar

Use bar.update({ current: 42, total: 100, label: "Upload", postfix: { file: "a" } })
to validate and apply changes together. Regular changes respect the output interval.
Call bar.flush() to draw immediately. Memory rendering still records each change.

bar.pause() freezes elapsed time and animation. It does not suspend your code.
bar.resume() starts a fresh rate sample. bar.reset({ label: "Next", total: 10 })
clears progress, timing, status and postfix. Omit total to keep it or pass null to clear it.
Task steps reset the same bar. Timings describe the current step.

Rates use 200 ms samples after the initial estimate. Set stallAfter in milliseconds
to flag inactivity in snapshots and show a stalled marker on live displays.

## Events and formatting

onEvent receives a timestamp and a snapshot even with renderer: "silent".
Events are start, progress, pause, resume, reset, log and one terminal state
(success, failure, cancelled or closed). A log includes its level and message.
Keep synchronous listeners short. Use onRenderError to observe listener failures.

To replace a live line, pass format: s => s.current + " files".
To keep the default bar, use formatters with value, rate and eta functions.
The determinate layout passes numbers, items per second and milliseconds respectively.
Output is still limited to one terminal line. Final summaries use the standard layout.

## Appearance and saved progress

Use theme: { track: "shaded", accent: "cyan" } with color: true to color filled
cells. Available accents are red, green, yellow, blue, magenta and cyan. The default
track is blank. Set etaStyle to "clock" for a local completion time in the standard
layout. Use current and total from a saved snapshot when creating a new bar to
resume a counter with fresh timing. Resume the underlying work separately.

The timing object reports elapsedMs for the current step and totalElapsedMs since the bar was created. Both exclude pauses. The final line uses totalElapsedMs. Delay and stallAfter use milliseconds from 0 to 2147483647. Zero disables the option.

# API: flowbar.stream(options)

`flowbar.stream(options)`는 Node.js `Transform` stream을 반환합니다. byte progress에 적합합니다.

## When to Use

- `pipeline()` 중간에 progress transform을 넣고 싶을 때
- file copy, download, upload, archive 처리처럼 chunk length가 진행량일 때
- stream data 자체는 그대로 통과시키고 progress만 추적하고 싶을 때

```js
import { createReadStream, createWriteStream, statSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import flowbar from "flowbar";

const progress = flowbar.stream({
    label: "copy",
    total: statSync("input.bin").size,
    unit: "byte",
  });
await progress.track(pipeline(
  createReadStream("input.bin"),
  progress,
  createWriteStream("output.bin"),
));
```

## byte mode

`unit: "byte"`이면 chunk length를 기준으로 진행률을 증가시키고, KiB, MiB, GiB 단위로 표시합니다.
`unit`을 `"byte"`가 아닌 값으로 지정하면 chunk 하나당 1씩 증가합니다.

## flowbar 접근

반환된 transform에는 내부 progress bar가 `flowbar` 속성으로 붙어 있습니다.

```js
const progress = flowbar.stream({ total: 100, unit: "byte" });
progress.flowbar.setStatus("copying");
```

## Completion and Error

- `progress.track(pipeline(...))`을 즉시 호출하면 전체 pipeline의 완료/실패를 추적합니다. 목적지의 마지막 쓰기가 끝나야 success 상태가 됩니다.
- 추적하지 않은 stream은 close 시 closed 상태로 끝납니다. Transform만으로 목적지 저장 성공을 판단하지 않습니다.
- 직접 완료를 처리하려면 `completion: "manual"`을 지정하고 pipeline 이후 `progress.flowbar.succeed()` 또는 `fail(error)`를 호출합니다.
- `signal`은 실제 Transform도 취소합니다.
- stream error가 발생하면 bar는 failure 상태로 종료됩니다.
- stream이 success/failure 없이 닫히면 bar는 closed 상태로 종료됩니다.

## Fetch and Web Streams

```js
const progress = flowbar.webStream({ label: "Download" });
await progress.track(response.body.pipeThrough(progress).pipeTo(destination));
```

Use byte streams such as a Fetch response body. The Node adapter preserves
backpressure. Wrap the entire pipeTo promise to include destination failures.

# Multi-step tasks

Use one progress bar for several steps. The task returns the handler's result.

```js
import flowbar from "flowbar";

const controller = new AbortController();
const { signal } = controller;
await flowbar.task("Download", async (task) => {
  const urls = await task.step("List files", () => listFiles(signal));
  await task.progress("Download files", urls, (url, index, bar, workerSignal) =>
    download(url, workerSignal)
  );
  await task.indeterminate("Save", () => saveIndex(signal));
}, { signal });
```

Call controller.abort() to cancel. A cancelled task rejects with AbortError
and skips any steps that have not started. Pass the signal to active operations
so they can stop promptly. A separate progress signal can cancel that step
without replacing the parent signal.

A step removes its cancellation listeners when it finishes. Cancelling a step
does not abort the parent controller. An uncaught AbortError still ends the task.

# TypeScript types

Flowbar includes declarations. Import types from the package root.

```ts
import flowbar, { type FlowbarFunction, type FlowbarMapOptions, type FlowbarMapper } from "flowbar";

const client: FlowbarFunction = flowbar.configure({ renderer: "silent" });
const rows = client.create({ unit: "row", total: 10 });
rows.close();
const options: FlowbarMapOptions = { concurrency: 4 };
const read: FlowbarMapper<string, string> = async (url, index, bar, signal) => {
  bar.setStatus(String(index));
  return (await fetch(url, { signal })).text();
};
const pages = await client.map(["https://example.org"], read, options);
```

Editors can suggest `"item"` and `"byte"` for `unit`. Use `"byte"` for byte
formatting or pass any string, such as `"row"`, to label your own units.

See the [public exports](../dist/index.d.ts) and [type definitions](../dist/types.d.ts)
for the complete list of supported names and options. These files are generated
from the source during each build.

- Use FlowbarOptions for shared settings and FlowbarSnapshot for progress data.
- FlowbarMapper returns a result. FlowbarHandler runs work without returning a result.
- FlowbarTaskApi describes the steps available inside a task.
- FlowbarStream extends Transform and exposes the progress bar and track method.

# API: wait(options)

`wait(options)` named export는 남은 예상 시간을 모르는 작업을 표시하는 indeterminate progress를 만듭니다.

## When to Use

- total을 아직 모르거나 아예 알 수 없을 때
- 서버 시작, 연결 대기, metadata discovery처럼 완료 전까지 count가 없는 작업일 때
- fake percent나 fake ETA를 보여 주면 오해가 생기는 작업일 때

```js
import { wait } from "flowbar";

const waiting = wait({
  label: "connect",
  status: "waiting",
  animation: "marquee",
});

await connectToServer();
waiting.succeed("connected");
```

The spinner and indeterminate helpers are aliases of wait.

## animation

지원하는 애니메이션은 다음과 같습니다.

- `spinner`: 작은 회전 표시
- `marquee`: 막대 일부가 오른쪽으로 이동하며 반복
- `bounce`: 막대 일부가 좌우로 왕복
- `pulse`: 막대가 커졌다 작아지는 형태

```js
wait({ animation: "spinner" });
wait({ animation: "marquee" });
wait({ animation: "bounce" });
wait({ animation: "pulse" });
```

## fake ETA 금지

indeterminate mode는 전체 작업량을 모르므로 percent, current/total, remaining을 표시하지 않습니다. elapsed와 status만 표시합니다.
나중에 total을 알게 되면 `setTotal()`로 determinate mode가 됩니다.

## determinate로 전환

나중에 전체 작업량을 알게 되면 `setTotal()`을 호출해 determinate mode로 전환할 수 있습니다.

```js
const bar = wait({ label: "scan", animation: "marquee" });

const files = await discoverFiles();
bar.setTotal(files.length);

for (const file of files) {
  await processFile(file);
  bar.increment();
}

bar.succeed("done");
```

## Notes

- indeterminate 작업의 단일 진입점은 `wait(options)`입니다.
- `status`는 `setStatus(status)`로 바꿀 수 있습니다.
- animation timer는 bar 종료 시 정리됩니다.

## Track one operation

Use await flowbar.promise(signal => fetch(url, { signal }), { label: "Fetch", delay: 200 }).
The callback receives the cancellation signal. Its value or original error goes back
to the caller. Set success and failure to customize the final messages.
The delay option on any bar hides progress and the final line for fast operations.
Explicit log calls still write immediately.

# Measure a pipe

Install flowbar locally and run the binary with npx.

```sh
cat archive.tar | npx flowbar --label Copy --total 1048576 > copy.tar
```

The command copies standard input to standard output unchanged. Progress goes to
standard error. Omit --total to count bytes without a percentage. Use --quiet to
disable progress. A failed pipeline exits with a nonzero status. Use a shell that
preserves raw bytes for binary data.

# Terminal behavior

The default output is stderr. Auto rendering uses a live region on a TTY.
CI, pipes and TERM=dumb select plain lines. Bars on the same terminal share
a region and a resize listener. Closing the last bar removes the listener.
Use bar.log, bar.warn or bar.error for messages between updates.

The interval option controls live redraws in milliseconds with a minimum of 16.
Plain updates wait at least one second and at least ten intervals.
Call flush() when the latest value must appear immediately. Set leave: false
on creation to suppress final lines. Memory rendering records each update.

The default track is blank. Use theme: { track: "shaded" } to fill empty cells.
Set color: true and theme: { accent: "cyan" } to color progress. Plain output
strips ANSI styling. Use charset: "ascii" for ASCII markers and cells.
Labels and messages are constrained to a single line.

JSON output uses newline-delimited progress, log and final records.
Use onEvent for state transitions independent of output frequency.
