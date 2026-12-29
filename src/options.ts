import {
  DEFAULT_INTERVAL_MS,
  DEFAULT_MIN_ETA_ELAPSED_MS,
  DEFAULT_RATE_SMOOTHING,
  DEFAULT_TERMINAL_WIDTH,
} from "./constants.js";
import type {
  FlowbarAnimation,
  FlowbarCharset,
  FlowbarMode,
  FlowbarOptions,
  FlowbarPreset,
  RequiredNormalizedFlowbarOptions,
  WritableLike,
} from "./types.js";
import { assertFiniteNumber, clampNumber, isFiniteNumber } from "./utils.js";

export function chooseCharset(
  options: FlowbarOptions,
  output: WritableLike,
): Exclude<FlowbarCharset, "auto"> {
  if (options.charset === "ascii") {
    return "ascii";
  }
  if (options.charset === "unicode") {
    return "unicode";
  }
  if (process.env.FLOWBAR_ASCII === "1" || process.env.FLOWBAR_ASCII === "true") {
    return "ascii";
  }
  if (process.env.LC_ALL === "C" || process.env.LANG === "C") {
    return "ascii";
  }
  if (!output.isTTY && process.env.FLOWBAR_UNICODE !== "1") {
    return "ascii";
  }
  return "unicode";
}

export function normalizeMode(mode: unknown): FlowbarMode {
  if (mode == null || mode === "") {
    return "auto";
  }
  if (
    mode === "auto" ||
    mode === "determinate" ||
    mode === "counting" ||
    mode === "indeterminate"
  ) {
    return mode;
  }
  throw new TypeError(`mode must be one of "auto", "determinate", "counting", or "indeterminate".`);
}

export function normalizeAnimation(animation: unknown): FlowbarAnimation {
  if (animation == null || animation === "") {
    return "spinner";
  }
  if (
    animation === "spinner" ||
    animation === "marquee" ||
    animation === "bounce" ||
    animation === "pulse"
  ) {
    return animation;
  }
  throw new TypeError(`animation must be one of "spinner", "marquee", "bounce", or "pulse".`);
}

export function normalizePreset(preset: unknown): FlowbarPreset {
  if (preset == null || preset === "") {
    return "tqdm";
  }
  if (preset === "tqdm" || preset === "compact" || preset === "verbose" || preset === "minimal") {
    return preset;
  }
  throw new TypeError(`preset must be one of "tqdm", "compact", "verbose", or "minimal".`);
}

export function normalizeConcurrency(value: unknown): number {
  if (value == null) {
    return 1;
  }
  const concurrency = assertFiniteNumber(value, "concurrency");
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 1024) {
    throw new RangeError("concurrency must be an integer from 1 to 1024.");
  }
  return concurrency;
}

export function normalizeOptions(options: FlowbarOptions = {}): RequiredNormalizedFlowbarOptions {
  for (const name of ["delay", "stallAfter"] as const) {
    const value = options[name];
    if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 2147483647))
      throw new RangeError(`${name} must be between 0 and 2147483647 milliseconds.`);
  }
  const output = options.output || process.stderr;
  const renderer = options.renderer || "auto";
  const unit = options.unit || "item";
  const interval = isFiniteNumber(options.interval)
    ? Math.max(16, options.interval)
    : DEFAULT_INTERVAL_MS;
  return {
    ...options,
    output,
    renderer,
    unit,
    interval,
    indeterminateInterval: isFiniteNumber(options.indeterminateInterval)
      ? Math.max(16, options.indeterminateInterval)
      : undefined,
    mode: normalizeMode(options.mode),
    preset: normalizePreset(options.preset),
    animation: normalizeAnimation(options.animation || options.indeterminateStyle),
    status: options.status || "running",
    enabled: options.enabled !== false,
    leave: options.leave !== false,
    color: options.color === true,
    dynamicWidth: options.dynamicWidth !== false,
    adaptiveLayout: options.adaptiveLayout !== false,
    wrapGuardColumns: isFiniteNumber(options.wrapGuardColumns)
      ? Math.max(0, options.wrapGuardColumns)
      : 1,
    rateSmoothing: isFiniteNumber(options.rateSmoothing)
      ? clampNumber(options.rateSmoothing, 0, 0.99)
      : DEFAULT_RATE_SMOOTHING,
    minElapsedMsForEta: isFiniteNumber(options.minElapsedMsForEta)
      ? Math.max(0, options.minElapsedMsForEta)
      : DEFAULT_MIN_ETA_ELAPSED_MS,
    charset: chooseCharset(options, output),
    spinnerFrames:
      Array.isArray(options.spinnerFrames) && options.spinnerFrames.length > 0
        ? options.spinnerFrames.map(String)
        : undefined,
  };
}

export function getTerminalWidth(
  output: WritableLike,
  options: RequiredNormalizedFlowbarOptions,
): number {
  if (isFiniteNumber(options.width) && options.width > 0) {
    const wanted = Math.max(1, Math.floor(options.width));
    return output.isTTY && isFiniteNumber(output.columns)
      ? Math.min(wanted, Math.max(1, Math.floor(output.columns - options.wrapGuardColumns)))
      : wanted;
  }
  if (options.dynamicWidth !== false && isFiniteNumber(output?.columns)) {
    return Math.max(1, Math.floor(output.columns - options.wrapGuardColumns));
  }
  return Math.max(1, DEFAULT_TERMINAL_WIDTH - options.wrapGuardColumns);
}
