# flowbar Docs Index

This file is the short entry point for humans and LLMs. Prefer the smallest API file that matches the task instead of reading all docs.

## Routing

- Use `docs/api/state.md` for events, timing, themes and formatting.
- Use `docs/cli.md` for shell pipelines.

- Use `docs/quickstart.md` for the smallest working examples.
- Use `docs/llm-guide.md` when generating code.
- Use `docs/api/flowbar.md` for wrapping `Iterable` or `AsyncIterable`.
- Use `docs/api/create.md` for manual `ProgressBar` control.
- Use `docs/api/map.md` for map, each, mapSettled and mapIterable.
- Use `docs/api/stream.md` for Node.js streams and Web Streams.
- Use `docs/api/wait.md` for promise and wait.
- Use `docs/api/group.md` for multiple bars in one terminal live region.
- Use `docs/api/task.md` for multi-step task workflows.
- Use `docs/api/types.md` for TypeScript names and option shapes.
- Use `docs/terminal-behavior.md` for renderer, throttling, TTY, CI, width, and logging behavior.
- Use `docs/full.md` only when a single combined document is needed.

## Core Contract

- Default import: `import flowbar from "flowbar";`
- Helper API: use named imports such as `import { create, each, stream } from "flowbar";`.
- Default output: `stderr`.
- Default renderer: `auto`.
- This package uses ESM. In a CommonJS async function, use const { default: flowbar } = await import("flowbar").
- TTY renderer updates a live region and throttles fast update loops by `interval`.
- CI, pipe, and non-TTY output use plain line rendering.
- `map` returns ordered results; `each` returns `undefined` and does not allocate a result array.
- Concurrency is an integer from 1 through 1024 and is capped to a known input size.
- Mapper or handler failure aborts its fourth-argument signal, awaits in-flight work, and calls async iterator `return()` when available.
- Numeric runtime inputs must be finite. Negative totals and current values are rejected where they define stored progress state.
