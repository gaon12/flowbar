import type { FlowbarStream, FlowbarStreamOptions } from "./types.js";
export declare function streamWithProgress(options?: FlowbarStreamOptions): FlowbarStream;
export declare function webStreamWithProgress(options?: FlowbarStreamOptions): {
    flowbar: import("./progress.js").ProgressBar;
    track: <T>(operation: PromiseLike<T>) => Promise<T>;
    readable: import("stream/web").ReadableStream;
    writable: import("stream/web").WritableStream;
};
