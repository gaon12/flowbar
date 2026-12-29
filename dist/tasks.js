import { createProgressBar } from "./progress.js";
import { runWithProgress } from "./runners.js";
import { ensureNotAborted, inferTotal, isAbortErrorLike } from "./utils.js";
export function createGroup(options = {}) {
    const groupOptions = { ...options };
    const bars = new Set();
    function track(bar) {
        bars.add(bar);
        bar.onClose(() => {
            bars.delete(bar);
        });
        return bar;
    }
    return {
        create(childOptions = {}) {
            const label = childOptions.label || groupOptions.label;
            return track(createProgressBar({ ...groupOptions, ...childOptions, label }));
        },
        wait(childOptions = {}) {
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
export async function task(label, handler, options = {}) {
    ensureNotAborted(options.signal);
    const root = createProgressBar({
        ...options,
        label,
        mode: "indeterminate",
        status: options.status || "running",
    });
    async function runStep(label, callback) {
        ensureNotAborted(options.signal);
        root.setStatus(label);
        ensureNotAborted(options.signal);
        const result = await callback(root);
        ensureNotAborted(options.signal);
        return result;
    }
    const taskApi = {
        bar: root,
        async step(stepLabel, stepHandler) {
            return runStep(stepLabel, stepHandler);
        },
        async indeterminate(stepLabel, stepHandler) {
            root.setMode("indeterminate");
            return runStep(stepLabel, stepHandler);
        },
        async progress(stepLabel, items, itemHandler, progressOptions = {}) {
            ensureNotAborted(options.signal);
            const total = progressOptions.total ?? inferTotal(items);
            root.setLabel(stepLabel).setStatus("running").update(0).setTotal(total);
            const parent = options.signal;
            const child = progressOptions.signal;
            // Early Node 20 releases do not provide AbortSignal.any().
            const combined = parent && child && parent !== child ? new AbortController() : undefined;
            const cancel = () => combined?.abort();
            if (combined) {
                ensureNotAborted(child);
                parent?.addEventListener("abort", cancel, { once: true });
                child?.addEventListener("abort", cancel, { once: true });
            }
            const signal = combined?.signal ?? parent ?? child;
            try {
                ensureNotAborted(parent);
                await runWithProgress(items, itemHandler, { ...options, ...progressOptions, signal, label: stepLabel, total }, false, root, false);
            }
            finally {
                if (combined) {
                    parent?.removeEventListener("abort", cancel);
                    child?.removeEventListener("abort", cancel);
                }
            }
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
    }
    catch (error) {
        if (!root.closed) {
            if (isAbortErrorLike(error)) {
                root.cancel("aborted");
            }
            else {
                root.fail(error);
            }
        }
        throw error;
    }
}
