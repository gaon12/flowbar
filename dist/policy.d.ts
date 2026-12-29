import type { FlowbarMapOptions, FlowbarMapper } from "./types.js";
export declare function withPolicy<T, R>(mapper: FlowbarMapper<T, R>, options: FlowbarMapOptions): FlowbarMapper<T, R>;
