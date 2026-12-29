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
