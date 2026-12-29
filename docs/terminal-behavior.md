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
