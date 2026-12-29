import { createProgressBar } from "./progress.js";
import { runWithProgress } from "./runners.js";
import { ensureNotAborted, inferTotal } from "./utils.js";
export function createGroup(options = {}) {
    const { aggregate, maxVisible = Infinity, ...defaults } = options;
    if (maxVisible !== Infinity && (!Number.isSafeInteger(maxVisible) || maxVisible < 1))
        throw new RangeError("maxVisible must be a positive integer.");
    const overall = aggregate
        ? createProgressBar({
            ...defaults,
            total: undefined,
            current: 0,
            mode: "counting",
            unit: "task",
        })
        : undefined;
    const active = new Set();
    const waiting = new Set();
    const counts = { success: 0, failure: 0, cancelled: 0, closed: 0 };
    let weightSum = 0, progress = 0, unknown = 0;
    let closing = false;
    function refresh() {
        if (!overall || overall.closed)
            return;
        if (unknown)
            overall.update({ mode: "counting", current: counts.success, total: null });
        else
            overall.update({ mode: "determinate", current: Math.max(0, progress), total: weightSum });
    }
    function create(child = {}) {
        const { weight = 1, ...settings } = child;
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(weightSum + weight))
            throw new RangeError("weight must be positive and finite.");
        const hidden = settings.hidden ?? defaults.hidden ?? false;
        let visible = 0;
        if (maxVisible !== Infinity)
            for (const child of active)
                if (!child.options.hidden)
                    visible++;
        const queued = visible >= maxVisible && !hidden;
        const listener = settings.onEvent ?? defaults.onEvent;
        let previous = 0, wasUnknown = false;
        weightSum += weight;
        let bar;
        try {
            bar = createProgressBar({
                ...defaults,
                ...settings,
                hidden: queued || hidden,
                onEvent: overall
                    ? (event) => {
                        const { current, total } = event.snapshot;
                        const next = event.type === "success"
                            ? weight
                            : total
                                ? Math.min(1, current / total) * weight
                                : 0;
                        progress += next - previous;
                        previous = next;
                        const missing = total == null &&
                            !["success", "closed", "failure", "cancelled"].includes(event.type);
                        unknown += Number(missing) - Number(wasUnknown);
                        wasUnknown = missing;
                        refresh();
                        listener?.(event);
                    }
                    : listener,
            });
        }
        catch (error) {
            weightSum -= weight;
            progress -= previous;
            if (wasUnknown)
                unknown--;
            refresh();
            throw error;
        }
        active.add(bar);
        if (queued)
            waiting.add(bar);
        bar.onClose((_, state) => {
            active.delete(bar);
            counts[state]++;
            if (!waiting.delete(bar) && !closing && !bar.options.hidden) {
                const next = waiting.values().next().value;
                if (next) {
                    waiting.delete(next);
                    next.show();
                }
            }
            refresh();
        });
        return bar;
    }
    return {
        overall,
        create,
        wait: (child) => create({ ...child, mode: "indeterminate" }),
        summary: () => ({ ...counts, active: active.size }),
        close() {
            closing = true;
            const errors = [];
            for (const bar of active) {
                try {
                    bar.close("group closed");
                }
                catch (error) {
                    errors.push(error);
                }
            }
            if (counts.failure)
                overall?.fail("child failed");
            else if (counts.cancelled)
                overall?.cancel();
            else if (counts.closed || !counts.success)
                overall?.close();
            else
                overall?.succeed();
            if (errors.length)
                throw errors[0];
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
        root.reset({ label, total: null, mode: "indeterminate" });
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
            return runStep(stepLabel, stepHandler);
        },
        async progress(stepLabel, items, itemHandler, progressOptions = {}) {
            ensureNotAborted(options.signal);
            const total = progressOptions.total ?? inferTotal(items);
            root.reset({ label: stepLabel, total, current: 0 });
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
            root.finishWithError(error);
        }
        throw error;
    }
}
