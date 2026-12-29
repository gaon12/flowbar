import { closeIterator, toAsyncIterator } from "./iterables.js";
import { normalizeConcurrency } from "./options.js";
import { withPolicy } from "./policy.js";
import { createProgressBar } from "./progress.js";
import { ensureNotAborted, inferTotal, isAbortErrorLike, makeAbortError } from "./utils.js";
export async function runWithProgress(input, handler, options, collectResults, progressBar, finishBar = true) {
    const execute = withPolicy(handler, options);
    const size = inferTotal(input);
    const total = options.total ?? size;
    const limit = normalizeConcurrency(options.concurrency);
    const concurrency = size != null && Number.isSafeInteger(size) ? Math.min(limit, Math.max(1, size)) : limit;
    ensureNotAborted(options.signal);
    const iterator = toAsyncIterator(input);
    const bar = progressBar || createProgressBar({ ...options, total });
    const results = [];
    let nextIndex = 0;
    let iteratorLock = Promise.resolve();
    let stopped = false;
    let failed = false;
    let firstError;
    const controller = new AbortController();
    let interruptRead;
    let abandonedRead = false;
    function stop(error) {
        if (failed)
            return;
        stopped = failed = true;
        firstError = error;
        interruptRead?.();
        controller.abort(error);
    }
    const onAbort = () => stop(makeAbortError());
    // Only one read can be active because nextItem serializes access.
    async function read() {
        const interrupted = new Promise((resolve) => {
            interruptRead = () => {
                abandonedRead = true;
                resolve({ done: true, value: undefined });
            };
        });
        try {
            return await Promise.race([iterator.next(), interrupted]);
        }
        finally {
            interruptRead = undefined;
        }
    }
    async function nextItem() {
        const run = iteratorLock.then(async () => {
            if (stopped) {
                return { done: true, value: undefined, index: -1 };
            }
            ensureNotAborted(options.signal);
            const index = nextIndex;
            const result = await read();
            ensureNotAborted(options.signal);
            if (result.done || stopped) {
                stopped = true;
                return { done: true, value: undefined, index: -1 };
            }
            nextIndex += 1;
            return { done: false, value: result.value, index };
        });
        iteratorLock = run.catch(stop);
        return run;
    }
    async function worker() {
        for (;;) {
            const item = await nextItem();
            if (item.done || stopped) {
                return;
            }
            ensureNotAborted(options.signal);
            const mapped = await execute(item.value, item.index, bar, controller.signal);
            ensureNotAborted(options.signal);
            if (collectResults) {
                results[item.index] = mapped;
            }
            bar.increment(1);
        }
    }
    try {
        options.signal?.addEventListener("abort", onAbort, { once: true });
        await Promise.all(Array.from({ length: concurrency }, () => worker().catch(stop)));
        if (failed)
            throw firstError;
        ensureNotAborted(options.signal);
        if (finishBar) {
            bar.succeed();
        }
        return collectResults ? results : undefined;
    }
    catch (error) {
        stopped = true;
        try {
            const cleanup = closeIterator(iterator);
            // Async generators can queue return() behind a read that never settles.
            if (abandonedRead)
                void cleanup.catch(() => undefined);
            else
                await cleanup;
        }
        catch {
            /* Preserve the original work error. */
        }
        if (finishBar)
            bar.finishWithError(error);
        throw error;
    }
    finally {
        options.signal?.removeEventListener("abort", onAbort);
    }
}
export async function mapWithProgress(input, mapper, options = {}) {
    if (typeof mapper !== "function") {
        throw new TypeError("flowbar.map(input, mapper) expects mapper to be a function.");
    }
    return runWithProgress(input, mapper, options, true);
}
export async function eachWithProgress(input, handler, options = {}) {
    if (typeof handler !== "function") {
        throw new TypeError("flowbar.each(input, handler) expects handler to be a function.");
    }
    await runWithProgress(input, handler, options, false);
}
export async function mapSettled(input, mapper, options = {}) {
    if (typeof mapper !== "function")
        throw new TypeError("Expected a mapper function.");
    const execute = withPolicy(mapper, options);
    let succeeded = 0, failed = 0;
    return mapWithProgress(input, async (item, index, bar, signal) => {
        let result;
        try {
            const value = await execute(item, index, bar, signal);
            succeeded++;
            result = { status: "fulfilled", value };
        }
        catch (reason) {
            ensureNotAborted(signal);
            failed++;
            result = { status: "rejected", reason };
        }
        bar.setPostfix({ ...options.postfix, succeeded, failed });
        return result;
    }, { ...options, retries: 0, rateLimit: undefined });
}
export async function trackPromise(work, options = {}) {
    const signal = options.signal ?? new AbortController().signal;
    ensureNotAborted(signal);
    const bar = createProgressBar({ ...options, mode: "indeterminate" });
    try {
        ensureNotAborted(signal);
        const result = await work(signal);
        ensureNotAborted(signal);
        bar.succeed(options.success);
        return result;
    }
    catch (error) {
        bar.finishWithError(options.failure && !isAbortErrorLike(error) ? options.failure : error);
        throw error;
    }
}
