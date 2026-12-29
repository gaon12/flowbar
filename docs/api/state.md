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
