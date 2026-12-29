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
