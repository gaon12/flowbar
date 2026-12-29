# TypeScript types

Flowbar includes declarations. Import types from the package root.

```ts
import flowbar, { type FlowbarFunction, type FlowbarMapOptions, type FlowbarMapper } from "flowbar";

const client: FlowbarFunction = flowbar.configure({ renderer: "silent" });
const options: FlowbarMapOptions = { concurrency: 4 };
const read: FlowbarMapper<string, string> = async (url, index, bar, signal) => {
  bar.setStatus(String(index));
  return (await fetch(url, { signal })).text();
};
const pages = await client.map(["https://example.org"], read, options);
```

See the [public exports](../../dist/index.d.ts) and [type definitions](../../dist/types.d.ts)
for the complete list of supported names and options. These files are generated
from the source during each build.

- Use FlowbarOptions for shared settings and FlowbarSnapshot for progress data.
- FlowbarMapper returns a result. FlowbarHandler runs work without returning a result.
- FlowbarTaskApi describes the steps available inside a task.
- FlowbarStream extends Transform and exposes the progress bar and track method.
