import { setTimeout as sleep } from "node:timers/promises";
import { ensureNotAborted, isAbortErrorLike, now } from "./utils.js";
export function withPolicy(mapper, options) {
    const { retries = 0, retryDelay = 0, rateLimit } = options;
    if (!Number.isSafeInteger(retries) || retries < 0)
        throw new RangeError("retries must be a non-negative integer.");
    if (!Number.isSafeInteger(retryDelay) || retryDelay < 0 || retryDelay > 2147483647)
        throw new RangeError("retryDelay must be between 0 and 2147483647 milliseconds.");
    if (rateLimit !== undefined && (!Number.isSafeInteger(rateLimit) || rateLimit < 1))
        throw new RangeError("rateLimit must be a positive integer.");
    if (!retries && !rateLimit)
        return mapper;
    let nextStart = 0;
    let queue = Promise.resolve();
    async function reserve(signal) {
        const remaining = nextStart - now();
        if (remaining > 0)
            await sleep(Math.ceil(remaining), undefined, { signal });
        ensureNotAborted(signal);
        nextStart = now() + 1000 / (rateLimit ?? 1);
    }
    return async (item, index, bar, signal) => {
        for (let attempt = 0;; attempt++) {
            ensureNotAborted(signal);
            if (rateLimit) {
                queue = queue.then(() => reserve(signal));
                await queue;
                ensureNotAborted(signal);
            }
            try {
                return await mapper(item, index, bar, signal);
            }
            catch (error) {
                if (attempt >= retries || isAbortErrorLike(error) || signal.aborted)
                    throw error;
                if (retryDelay)
                    await sleep(retryDelay, undefined, { signal });
            }
        }
    };
}
