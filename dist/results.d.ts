import type { FlowbarMapOptions, FlowbarMapper } from "./types.js";
export type IterableMapOptions = FlowbarMapOptions & {
    ordered?: boolean;
    bufferSize?: number;
};
export declare function streamResults<T, R>(input: Iterable<T> | AsyncIterable<T>, mapper: FlowbarMapper<T, R>, options?: IterableMapOptions): AsyncGenerator<R>;
