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

See [state and display controls](state.md).

## Reuse settings

Call `flowbar.configure({ renderer: "silent", total: 5 })` to create a client.
Calling `client.create({ total: 2 })` changes the total for that bar only.
The next `client.create()` still uses 5. Call `client.configure({ total: 2 })`
to give a new client its own default while keeping the original client unchanged.
