import type { FlowbarGroup, FlowbarOptions, FlowbarTaskApi, GroupOptions } from "./types.js";
export declare function createGroup(options?: GroupOptions): FlowbarGroup;
export declare function task<T>(label: string, handler: (task: FlowbarTaskApi) => T | Promise<T>, options?: FlowbarOptions): Promise<T>;
