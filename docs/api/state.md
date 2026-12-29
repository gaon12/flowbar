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
