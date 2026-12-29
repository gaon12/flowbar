import { closeIterator, toAsyncIterator } from "./iterables.js";
import { normalizeConcurrency } from "./options.js";
import { eachWithProgress } from "./runners.js";
import type { FlowbarMapOptions, FlowbarMapper } from "./types.js";
import { ensureNotAborted, inferTotal } from "./utils.js";

export type IterableMapOptions = FlowbarMapOptions & { ordered?: boolean; bufferSize?: number };

export async function* streamResults<T, R>(
  input: Iterable<T> | AsyncIterable<T>,
  mapper: FlowbarMapper<T, R>,
  options: IterableMapOptions = {},
): AsyncGenerator<R> {
  const limit = normalizeConcurrency(options.concurrency);
  const capacity = options.bufferSize ?? limit;
  if (!Number.isSafeInteger(capacity) || capacity < 1)
    throw new RangeError("bufferSize must be a positive integer.");
  if (typeof mapper !== "function") throw new TypeError("Expected a mapper function.");
  ensureNotAborted(options.signal);
  const source = toAsyncIterator(input);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const ready = new Map<number, R>();
  let wakeReader: (() => void) | undefined;
  let wakeProducer: (() => void) | undefined;
  let outstanding = 0;
  let nextIndex = 0;
  let done = false;
  let failure: { error: unknown } | undefined;

  // The runner serializes reads. Reserve a slot before pulling from the source.
  const bounded: AsyncIterableIterator<T> = {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      if (outstanding >= capacity)
        await new Promise<void>((resolve) => {
          wakeProducer = resolve;
        });
      ensureNotAborted(controller.signal);
      outstanding++;
      return source.next();
    },
    async return() {
      await closeIterator(source);
      return { done: true, value: undefined };
    },
  };
  options.signal?.addEventListener("abort", cancel, { once: true });
  const work = eachWithProgress(
    bounded,
    async (item, index, bar, signal) => {
      const value = await mapper(item, index, bar, signal);
      ready.set(index, value);
      wakeReader?.();
    },
    { ...options, total: options.total ?? inferTotal(input), signal: controller.signal },
  )
    .catch((error) => {
      failure = { error };
    })
    .finally(() => {
      done = true;
      wakeReader?.();
    });
  try {
    for (;;) {
      if (failure) throw failure.error;
      ensureNotAborted(options.signal);
      const key = options.ordered === false ? ready.keys().next().value : nextIndex;
      if (key !== undefined && ready.has(key)) {
        const value = ready.get(key) as R;
        ready.delete(key);
        nextIndex++;
        yield value;
        outstanding--;
        wakeProducer?.();
        wakeProducer = undefined;
      } else if (done) return;
      else
        await new Promise<void>((resolve) => {
          wakeReader = resolve;
        });
    }
  } finally {
    options.signal?.removeEventListener("abort", cancel);
    if (!done) cancel();
    wakeProducer?.();
    await work;
  }
}
