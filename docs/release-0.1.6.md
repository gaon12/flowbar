## What's new in Flowbar 0.1.6

- Use the [Flowbar CLI](https://github.com/gaon12/flowbar/blob/v0.1.6/docs/cli.md) to track bytes in a shell pipeline without changing the data.
- Track Web Streams with `webStream()` or follow a single operation with `promise()`.
- Use `mapIterable()` to read results as you go, or `mapSettled()` to collect both successes and failures.
- Set retry delays and limit how often concurrent work starts. Retries are off by default.
- Give group members different weights and limit how many bars appear at once.
- Listen for progress events and customize colors, tracks and completion times.

## Fixes and developer tools

- Cancellation now interrupts pending reads and signals active workers. Closing a bar preserves the original work error.
- Elapsed time stays accurate across steps. A failed child bar no longer takes a display slot.
- Editors can suggest `item` and `byte` while still accepting custom unit names.

Install with `npm install flowbar@0.1.6`. Flowbar requires Node.js 20 or later and uses ES modules.
