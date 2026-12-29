import { createProgressBar, type ProgressBar } from "./progress.js";
import { runWithProgress } from "./runners.js";
import type {
  FlowbarGroup,
  FlowbarHandler,
  FlowbarMapOptions,
  FlowbarOptions,
  FlowbarTaskApi,
} from "./types.js";
import { ensureNotAborted, inferTotal, isAbortErrorLike } from "./utils.js";

export function createGroup(options: FlowbarOptions = {}): FlowbarGroup {
  const groupOptions = { ...options };
  const bars = new Set<ProgressBar>();
  function track(bar: ProgressBar): ProgressBar {
    bars.add(bar);
    bar.onClose(() => {
      bars.delete(bar);
    });
    return bar;
  }
  return {
    create(childOptions: FlowbarOptions = {}) {
      const label = childOptions.label || groupOptions.label;
      return track(createProgressBar({ ...groupOptions, ...childOptions, label }));
    },
    wait(childOptions: FlowbarOptions = {}) {
      return track(createProgressBar({ ...groupOptions, ...childOptions, mode: "indeterminate" }));
    },
    close() {
      for (const bar of bars) {
        if (!bar.closed) {
          bar.close("group closed");
        }
      }
      bars.clear();
    },
  };
}

export async function task<T>(
  label: string,
  handler: (task: FlowbarTaskApi) => T | Promise<T>,
  options: FlowbarOptions = {},
): Promise<T> {
  ensureNotAborted(options.signal);
  const root = createProgressBar({
    ...options,
    label,
    mode: "indeterminate",
    status: options.status || "running",
  });
  async function runStep<U>(label: string, callback: (bar: ProgressBar) => U | Promise<U>) {
    ensureNotAborted(options.signal);
    root.setStatus(label);
    ensureNotAborted(options.signal);
    const result = await callback(root);
    ensureNotAborted(options.signal);
    return result;
  }
  const taskApi: FlowbarTaskApi = {
    bar: root,
    async step<U>(
      stepLabel: string,
      stepHandler: (bar: ProgressBar) => U | Promise<U>,
    ): Promise<U> {
      return runStep(stepLabel, stepHandler);
    },
    async indeterminate<U>(
      stepLabel: string,
      stepHandler: (bar: ProgressBar) => U | Promise<U>,
    ): Promise<U> {
      root.setMode("indeterminate");
      return runStep(stepLabel, stepHandler);
    },
    async progress<U>(
      stepLabel: string,
      items: Iterable<U> | AsyncIterable<U>,
      itemHandler: FlowbarHandler<U>,
      progressOptions: FlowbarMapOptions = {},
    ): Promise<void> {
      ensureNotAborted(options.signal);
      const total = progressOptions.total ?? inferTotal(items);
      root.setLabel(stepLabel).setStatus("running").update(0).setTotal(total);
      const parent = options.signal;
      const child = progressOptions.signal;
      const signal = parent && child ? AbortSignal.any([parent, child]) : (parent ?? child);
      await runWithProgress(
        items,
        itemHandler,
        { ...options, ...progressOptions, signal, label: stepLabel, total },
        false,
        root,
        false,
      );
    },
  };
  try {
    ensureNotAborted(options.signal);
    const result = await handler(taskApi);
    ensureNotAborted(options.signal);
    if (!root.closed) {
      root.succeed();
    }
    return result;
  } catch (error) {
    if (!root.closed) {
      if (isAbortErrorLike(error)) {
        root.cancel("aborted");
      } else {
        root.fail(error);
      }
    }
    throw error;
  }
}
