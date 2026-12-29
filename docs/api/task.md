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
