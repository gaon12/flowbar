import { createProgressBar } from "./progress.js";
import { ensureNotAborted, inferTotal, isAsyncIterable, isIterable } from "./utils.js";
export function wrapSyncIterable(input, options = {}) {
    const total = options.total ?? inferTotal(input);
    function* generator() {
        ensureNotAborted(options.signal);
        const bar = createProgressBar({ ...options, total });
        // No consumer can observe per-item counters on a silent wrapper without events.
        const trackItems = options.onEvent || (options.enabled !== false && options.renderer !== "silent");
        let completedNormally = false;
        try {
            for (const item of input) {
                ensureNotAborted(options.signal);
                yield item;
                ensureNotAborted(options.signal);
                if (trackItems)
                    bar.increment(1);
            }
            completedNormally = true;
            bar.succeed();
        }
        catch (error) {
            bar.finishWithError(error);
            throw error;
        }
        finally {
            if (!completedNormally && !bar.closed) {
                bar.close();
            }
        }
    }
    return generator();
}
export function wrapAsyncIterable(input, options = {}) {
    const total = options.total ?? inferTotal(input);
    async function* generator() {
        ensureNotAborted(options.signal);
        const bar = createProgressBar({ ...options, total });
        // No consumer can observe per-item counters on a silent wrapper without events.
        const trackItems = options.onEvent || (options.enabled !== false && options.renderer !== "silent");
        let completedNormally = false;
        try {
            for await (const item of input) {
                ensureNotAborted(options.signal);
                yield item;
                ensureNotAborted(options.signal);
                if (trackItems)
                    bar.increment(1);
            }
            completedNormally = true;
            bar.succeed();
        }
        catch (error) {
            bar.finishWithError(error);
            throw error;
        }
        finally {
            if (!completedNormally && !bar.closed) {
                bar.close();
            }
        }
    }
    return generator();
}
export function flowbar(input, options = {}) {
    if (isAsyncIterable(input)) {
        return wrapAsyncIterable(input, options);
    }
    if (isIterable(input)) {
        return wrapSyncIterable(input, options);
    }
    throw new TypeError("flowbar(input) expects an Iterable or AsyncIterable input.");
}
export function toAsyncIterator(input) {
    if (isAsyncIterable(input)) {
        return input[Symbol.asyncIterator]();
    }
    if (isIterable(input)) {
        const iterator = input[Symbol.iterator]();
        return {
            async next() {
                return iterator.next();
            },
            async return(value) {
                if (typeof iterator.return === "function") {
                    return iterator.return(value);
                }
                return { done: true, value: value };
            },
        };
    }
    throw new TypeError("Expected an Iterable or AsyncIterable input.");
}
export async function closeIterator(iterator) {
    if (typeof iterator.return === "function") {
        await iterator.return();
    }
}
