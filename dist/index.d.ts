import { ProgressBar } from "./progress.js";
import type { FlowbarFunction, FlowbarOptions } from "./types.js";
export declare function configure(defaultOptions?: FlowbarOptions): FlowbarFunction;
declare const flowbarApi: FlowbarFunction;
export declare const create: (options?: FlowbarOptions) => ProgressBar, wait: (options?: FlowbarOptions) => ProgressBar, spinner: (options?: FlowbarOptions) => ProgressBar, indeterminate: (options?: FlowbarOptions) => ProgressBar, map: <T, R>(input: Iterable<T> | AsyncIterable<T>, mapper: import("./types.js").FlowbarMapper<T, R>, options?: import("./types.js").FlowbarMapOptions) => Promise<R[]>, each: <T>(input: Iterable<T> | AsyncIterable<T>, handler: import("./types.js").FlowbarHandler<T>, options?: import("./types.js").FlowbarMapOptions) => Promise<void>, stream: (options?: import("./types.js").FlowbarStreamOptions) => import("./types.js").FlowbarStream, group: (options?: FlowbarOptions) => import("./types.js").FlowbarGroup, task: <T>(label: string, handler: (task: import("./types.js").FlowbarTaskApi) => T | Promise<T>, options?: FlowbarOptions) => Promise<T>;
export default flowbarApi;
export type { FlowbarAnimation, FlowbarCharset, FlowbarCloseCallback, FlowbarFinishState, FlowbarFunction, FlowbarGroup, FlowbarHandler, FlowbarMapOptions, FlowbarMapper, FlowbarMode, FlowbarOptions, FlowbarPreset, FlowbarRenderCallback, FlowbarRendererName, FlowbarSnapshot, FlowbarStream, FlowbarStreamOptions, FlowbarTaskApi, FlowbarTiming, FlowbarUnit, RequiredNormalizedFlowbarOptions, WritableLike, } from "./types.js";
export { ProgressBar };
