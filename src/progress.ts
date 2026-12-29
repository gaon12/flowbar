import { normalizeMode, normalizeOptions } from "./options.js";
import { createRenderer } from "./renderers.js";
import type {
  FlowbarCloseCallback,
  FlowbarEvent,
  FlowbarMode,
  FlowbarOptions,
  FlowbarSnapshot,
  FlowbarUpdate,
  Renderer,
  RendererFinishState,
  RequiredNormalizedFlowbarOptions,
} from "./types.js";
import {
  assertFiniteNumber,
  isAbortErrorLike,
  normalizeNonNegativeNumber,
  normalizeOptionalNonNegativeNumber,
  now,
  safeMessage,
} from "./utils.js";

export let nextProgressBarId = 1;

export class ProgressBar {
  readonly id: number;
  private readonly normalizedOptions: RequiredNormalizedFlowbarOptions;
  private currentValue: number;
  private totalValue: number | undefined;
  private statusValue: string;
  private postfixValue: Record<string, unknown>;
  private readonly createdAt: number;
  private previousPauses = 0;
  private startedAtValue: number;
  private updatedAtValue: number;
  private pausedAt?: number;
  private pausedMs = 0;
  private sampleValue = 0;
  private lastChange = now();
  private lastRateAt: number;
  private ratePerSecond: number | null;
  private frameIndexValue: number;
  private closedValue: boolean;
  private finishState: RendererFinishState = "closed";
  private finishMessage = "";
  private readonly renderer: Renderer;
  private readonly closeListeners: Set<FlowbarCloseCallback>;
  private abortHandler: (() => void) | undefined;
  private delayTimer?: ReturnType<typeof setTimeout>;
  private animationTimer: ReturnType<typeof setInterval> | undefined;

  constructor(options: FlowbarOptions = {}) {
    this.id = nextProgressBarId;
    nextProgressBarId += 1;
    this.normalizedOptions = normalizeOptions(options);
    this.currentValue =
      normalizeOptionalNonNegativeNumber(this.normalizedOptions.current, "current") ?? 0;
    this.totalValue = normalizeOptionalNonNegativeNumber(this.normalizedOptions.total, "total");
    this.statusValue = this.normalizedOptions.status;
    this.postfixValue = { ...(this.normalizedOptions.postfix || {}) };
    this.createdAt = this.startedAtValue = now();
    this.updatedAtValue = this.startedAtValue;
    this.sampleValue = this.currentValue;
    this.lastRateAt = this.startedAtValue;
    this.ratePerSecond = null;
    this.frameIndexValue = 0;
    this.closedValue = false;
    this.renderer = createRenderer(this.normalizedOptions);
    this.closeListeners = new Set();
    this.abortHandler = undefined;
    this.animationTimer = undefined;

    this.emit("start");
    if (this.normalizedOptions.signal) {
      this.abortHandler = () => {
        try {
          this.cancel("aborted");
        } catch (error) {
          this.reportRenderError(error);
        }
      };
      if (this.normalizedOptions.signal.aborted) {
        this.cancel("aborted");
        return;
      }
      this.normalizedOptions.signal.addEventListener("abort", this.abortHandler, { once: true });
    }

    try {
      const show = () => {
        this.delayTimer = undefined;
        if (!this.normalizedOptions.hidden) this.renderer.register(this);
        this.syncAnimationTimer();
      };
      const delay = options.delay ?? 0;
      if (delay > 0) {
        this.delayTimer = setTimeout(() => {
          try {
            show();
          } catch (error) {
            this.reportRenderError(error);
          }
        }, delay);
        this.delayTimer.unref();
      } else show();
    } catch (error) {
      this.closedValue = true;
      if (this.abortHandler)
        this.normalizedOptions.signal?.removeEventListener("abort", this.abortHandler);
      try {
        this.renderer.finalize(this, "closed", "", false);
      } finally {
        this.renderer.dispose();
      }
      throw error;
    }
  }

  get interval(): number {
    return this.normalizedOptions.interval;
  }

  get options(): Readonly<RequiredNormalizedFlowbarOptions> {
    const spinnerFrames = this.normalizedOptions.spinnerFrames
      ? this.normalizedOptions.spinnerFrames.slice()
      : undefined;
    return { ...this.normalizedOptions, spinnerFrames };
  }

  get current(): number {
    return this.currentValue;
  }

  get total(): number | undefined {
    return this.totalValue;
  }

  get status(): string {
    return this.statusValue;
  }

  get label(): string | undefined {
    return this.normalizedOptions.label;
  }

  get postfix(): Record<string, unknown> {
    return { ...this.postfixValue };
  }

  get startedAt(): number {
    return this.startedAtValue;
  }

  get updatedAt(): number {
    return this.updatedAtValue;
  }

  get frameIndex(): number {
    return this.frameIndexValue;
  }

  get closed(): boolean {
    return this.closedValue;
  }

  getMode(): Exclude<FlowbarMode, "auto"> {
    if (this.normalizedOptions.mode && this.normalizedOptions.mode !== "auto") {
      return this.normalizedOptions.mode;
    }
    if (this.totalValue != null) {
      return "determinate";
    }
    if (this.currentValue > 0) {
      return "counting";
    }
    return "indeterminate";
  }

  snapshot(): FlowbarSnapshot {
    const currentTime = this.closedValue ? this.updatedAtValue : now();
    const activeTime = this.pausedAt ?? currentTime;
    const elapsedMs = Math.max(0, activeTime - this.startedAtValue - this.pausedMs);
    const stalled =
      !!this.normalizedOptions.stallAfter &&
      !this.closed &&
      this.pausedAt == null &&
      currentTime - this.lastChange >= this.normalizedOptions.stallAfter;
    const rate = stalled ? 0 : this.ratePerSecond;
    const estimate =
      this.totalValue != null &&
      rate != null &&
      rate > 0 &&
      elapsedMs >= this.normalizedOptions.minElapsedMsForEta
        ? Math.max(0, (this.totalValue - this.currentValue) / rate) * 1000
        : null;
    const remainingMs =
      estimate != null && Number.isFinite(estimate) && this.pausedAt == null ? estimate : null;
    return {
      id: this.id,
      paused: this.pausedAt != null,
      stalled,
      current: this.currentValue,
      total: this.totalValue,
      mode: this.getMode(),
      status: this.statusValue,
      postfix: { ...this.postfixValue },
      frameIndex: this.frameIndexValue,
      options: this.options,
      timing: {
        startedAt: this.startedAtValue,
        updatedAt: this.updatedAtValue,
        elapsedMs,
        totalElapsedMs: Math.max(
          0,
          activeTime - this.createdAt - this.previousPauses - this.pausedMs,
        ),
        remainingMs,
        etaAt: remainingMs == null ? null : Date.now() + remainingMs,
        ratePerSecond: rate,
      },
    };
  }

  private updateRate(previousValue: number, nextValue: number): void {
    const currentTime = now();
    this.updatedAtValue = currentTime;
    if (previousValue === nextValue) return;
    this.lastChange = currentTime;
    if (nextValue < previousValue || this.pausedAt != null) {
      this.restartRate(currentTime);
      return;
    }
    const ms = currentTime - this.lastRateAt;
    if (ms <= 0) return;
    const rate = ((nextValue - this.sampleValue) * 1000) / ms;
    if (!Number.isFinite(rate)) return;
    if (this.ratePerSecond == null || this.sampleValue === 0) this.ratePerSecond = rate;
    if (ms < 200) return;
    const smoothing = this.normalizedOptions.rateSmoothing;
    this.ratePerSecond = this.ratePerSecond * smoothing + rate * (1 - smoothing);
    this.sampleValue = nextValue;
    this.lastRateAt = currentTime;
  }

  private restartRate(time: number) {
    this.ratePerSecond = null;
    this.lastRateAt = this.lastChange = time;
    this.sampleValue = this.currentValue;
  }

  private emit(type: FlowbarEvent["type"], message?: string, level?: FlowbarEvent["level"]) {
    const listener = this.normalizedOptions.onEvent;
    if (!listener) return;
    try {
      listener({ type, message, level, timestamp: Date.now(), snapshot: this.snapshot() });
    } catch (error) {
      this.reportRenderError(error);
    }
  }

  private reportRenderError(error: unknown) {
    try {
      this.normalizedOptions.onRenderError?.(error);
    } catch {
      /* Observer errors must not replace work errors. */
    }
  }

  hide(): this {
    if (!this.closed && !this.normalizedOptions.hidden) {
      this.normalizedOptions.hidden = true;
      this.stopAnimationTimer();
      if (!this.delayTimer) this.renderer.finalize(this, "closed", "", false);
    }
    return this;
  }
  show(): this {
    if (!this.closed && this.normalizedOptions.hidden) {
      this.normalizedOptions.hidden = false;
      if (!this.delayTimer) {
        this.renderer.register(this);
        this.syncAnimationTimer();
      }
    }
    return this;
  }
  flush(): this {
    this.render(true);
    return this;
  }
  pause(): this {
    if (!this.closed && this.pausedAt == null) {
      this.pausedAt = now();
      this.stopAnimationTimer();
      this.emit("pause");
      this.flush();
    }
    return this;
  }
  resume(): this {
    if (!this.closed && this.pausedAt != null) {
      const time = now();
      this.pausedMs += time - this.pausedAt;
      this.pausedAt = undefined;
      this.restartRate(time);
      this.syncAnimationTimer();
      this.emit("resume");
      this.flush();
    }
    return this;
  }
  reset(values: FlowbarUpdate = {}): this {
    if (this.closed) return this;
    return this.applyUpdate(
      { current: 0, status: "running", postfix: {}, mode: "auto", ...values },
      true,
    );
  }

  private render(force = false): void {
    if (this.closedValue) {
      return;
    }
    if (!this.delayTimer && !this.normalizedOptions.hidden) this.renderer.update(this, force);
  }

  private shouldRunAnimation(): boolean {
    return (
      !this.normalizedOptions.hidden &&
      !this.delayTimer &&
      !this.closedValue &&
      this.pausedAt == null &&
      this.normalizedOptions.enabled &&
      this.renderer.animated &&
      (this.getMode() === "indeterminate" || !!this.normalizedOptions.stallAfter)
    );
  }

  private stopAnimationTimer(): void {
    if (this.animationTimer) {
      clearInterval(this.animationTimer);
      this.animationTimer = undefined;
    }
  }

  private syncAnimationTimer(): void {
    if (!this.shouldRunAnimation()) {
      this.stopAnimationTimer();
      return;
    }
    if (this.animationTimer) {
      return;
    }
    const interval =
      this.normalizedOptions.indeterminateInterval || this.normalizedOptions.interval;
    this.animationTimer = setInterval(() => {
      if (!this.shouldRunAnimation()) {
        this.stopAnimationTimer();
        return;
      }
      if (this.getMode() !== "indeterminate" && !this.snapshot().stalled) return;
      this.frameIndexValue += 1;
      this.updatedAtValue = now();
      try {
        this.renderer.update(this, true);
      } catch (error) {
        this.stopAnimationTimer();
        this.reportRenderError(error);
      }
    }, interval);
    if (typeof this.animationTimer.unref === "function") {
      this.animationTimer.unref();
    }
  }

  increment(delta = 1): this {
    if (this.closedValue) {
      return this;
    }
    const numericDelta = assertFiniteNumber(delta, "delta");
    normalizeNonNegativeNumber(numericDelta, "delta");
    const previous = this.currentValue;
    this.currentValue = assertFiniteNumber(this.currentValue + numericDelta, "current");
    this.updateRate(previous, this.currentValue);
    this.syncAnimationTimer();
    this.emit("progress");
    this.render(false);
    return this;
  }

  update(value: number | FlowbarUpdate): this {
    if (this.closed) return this;
    return this.applyUpdate(typeof value === "number" ? { current: value } : value, false);
  }

  private applyUpdate(change: FlowbarUpdate, reset: boolean): this {
    const current =
      change.current === undefined
        ? this.currentValue
        : Math.max(0, assertFiniteNumber(change.current, "value"));
    const total =
      "total" in change
        ? normalizeOptionalNonNegativeNumber(change.total, "total")
        : this.totalValue;
    const options = this.normalizedOptions;
    let mode = options.mode;
    if (change.mode !== undefined) mode = normalizeMode(change.mode);
    else if ("total" in change) {
      if (total != null) mode = "determinate";
      else if (mode === "determinate") mode = "auto";
    }
    const status = change.status === undefined ? this.statusValue : String(change.status);
    const label = "label" in change ? String(change.label ?? "") || undefined : options.label;
    const postfix = change.postfix ? { ...change.postfix } : this.postfixValue;
    const previous = this.currentValue;
    this.currentValue = current;
    this.totalValue = total;
    options.mode = mode;
    options.label = label;
    this.statusValue = status;
    this.postfixValue = postfix;
    if (reset) {
      this.startedAtValue = this.updatedAtValue = now();
      this.previousPauses +=
        this.pausedMs + (this.pausedAt == null ? 0 : this.updatedAtValue - this.pausedAt);
      this.pausedAt = undefined;
      this.pausedMs = 0;
      this.frameIndexValue = 0;
      this.restartRate(this.startedAtValue);
    } else this.updateRate(previous, current);
    this.syncAnimationTimer();
    this.emit(reset ? "reset" : "progress");
    this.render(reset);
    return this;
  }

  setTotal(total: number | null | undefined): this {
    return this.update({ total });
  }
  setMode(mode: FlowbarMode): this {
    return this.update({ mode });
  }
  setStatus(status: string): this {
    return this.update({ status });
  }
  setLabel(label: string | undefined): this {
    return this.update({ label });
  }
  setPostfix(postfix: Record<string, unknown>): this {
    return this.update({ postfix });
  }

  onClose(listener: FlowbarCloseCallback): this {
    if (typeof listener !== "function") {
      throw new TypeError("onClose(listener) expects listener to be a function.");
    }
    if (this.closedValue) {
      listener(this, this.finishState, this.finishMessage);
      return this;
    }
    this.closeListeners.add(listener);
    return this;
  }

  log(message: unknown): this {
    const text = safeMessage(message);
    this.emit("log", text, "info");
    this.renderer.log(this, "info", text);
    return this;
  }

  warn(message: unknown): this {
    const text = safeMessage(message);
    this.emit("log", text, "warn");
    this.renderer.log(this, "warn", text);
    return this;
  }

  error(message: unknown): this {
    const text = safeMessage(message);
    this.emit("log", text, "error");
    this.renderer.log(this, "error", text);
    return this;
  }

  close(message?: unknown): this {
    return this.finish("closed", message);
  }

  succeed(message: unknown = "done"): this {
    return this.finish("success", message);
  }

  finishWithError(error: unknown): void {
    try {
      if (isAbortErrorLike(error)) this.cancel("aborted");
      else this.fail(error);
    } catch (secondary) {
      try {
        this.normalizedOptions.onRenderError?.(secondary);
      } catch {
        /* The caller must receive the original work error. */
      }
    }
  }

  fail(errorOrMessage?: unknown): this {
    return this.finish("failure", safeMessage(errorOrMessage));
  }

  cancel(message: unknown = "cancelled"): this {
    return this.finish("cancelled", message);
  }

  private finish(state: RendererFinishState, message?: unknown): this {
    if (this.closedValue) {
      return this;
    }
    this.closedValue = true;
    this.updatedAtValue = now();
    this.stopAnimationTimer();
    if (this.normalizedOptions.signal && this.abortHandler) {
      this.normalizedOptions.signal.removeEventListener("abort", this.abortHandler);
      this.abortHandler = undefined;
    }
    const finalMessage = safeMessage(message);
    this.finishState = state;
    this.finishMessage = finalMessage;
    this.emit(state, finalMessage);
    const errors: unknown[] = [];
    try {
      if (this.delayTimer) {
        clearTimeout(this.delayTimer);
        this.delayTimer = undefined;
      } else if (!this.normalizedOptions.hidden)
        this.renderer.finalize(this, state, finalMessage, this.normalizedOptions.leave);
    } catch (error) {
      errors.push(error);
    }
    try {
      this.renderer.dispose();
    } catch (error) {
      errors.push(error);
    }
    const listeners = [...this.closeListeners];
    this.closeListeners.clear();
    for (const listener of listeners) {
      try {
        listener(this, state, finalMessage);
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw errors[0];
    return this;
  }
}

export function createProgressBar(options: FlowbarOptions = {}): ProgressBar {
  return new ProgressBar(options);
}
