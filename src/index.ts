import { streamResults } from "./results.js";

export type { IterableMapOptions } from "./results.js";

import { flowbar } from "./iterables.js";
import { createProgressBar, ProgressBar } from "./progress.js";
import {
  eachWithProgress,
  mapWithProgress,
  mapSettled as settle,
  trackPromise,
} from "./runners.js";
import { streamWithProgress, webStreamWithProgress } from "./streams.js";
import { createGroup, task as runTask } from "./tasks.js";
import type { FlowbarFunction, FlowbarOptions } from "./types.js";

export function configure(defaultOptions: FlowbarOptions = {}): FlowbarFunction {
  const configured = function configuredFlowbar<T>(
    input: Iterable<T> | AsyncIterable<T>,
    options: FlowbarOptions = {},
  ) {
    return flowbar(input, { ...defaultOptions, ...options });
  } as FlowbarFunction;
  configured.create = (options = {}) => createProgressBar({ ...defaultOptions, ...options });
  configured.wait = (options = {}) =>
    createProgressBar({ ...defaultOptions, ...options, mode: "indeterminate" });
  configured.indeterminate = configured.wait;
  configured.spinner = configured.wait;
  configured.promise = (work, options = {}) =>
    trackPromise(work, { ...defaultOptions, ...options });
  configured.mapIterable = (input, mapper, options = {}) =>
    streamResults(input, mapper, { ...defaultOptions, ...options });
  configured.mapSettled = (input, mapper, options = {}) =>
    settle(input, mapper, { ...defaultOptions, ...options });
  configured.map = (input, mapper, options = {}) =>
    mapWithProgress(input, mapper, { ...defaultOptions, ...options });
  configured.each = (input, handler, options = {}) =>
    eachWithProgress(input, handler, { ...defaultOptions, ...options });
  configured.webStream = (options = {}) => webStreamWithProgress({ ...defaultOptions, ...options });
  configured.stream = (options = {}) => streamWithProgress({ ...defaultOptions, ...options });
  configured.group = (options = {}) => createGroup({ ...defaultOptions, ...options });
  configured.task = (label, handler, options = {}) =>
    runTask(label, handler, { ...defaultOptions, ...options });
  configured.configure = (options = {}) => configure({ ...defaultOptions, ...options });
  configured.ProgressBar = ProgressBar;
  return configured;
}

const flowbarApi = configure();

export const {
  mapIterable,
  promise,
  mapSettled,
  create,
  wait,
  spinner,
  indeterminate,
  map,
  each,
  webStream,
  stream,
  group,
  task,
} = flowbarApi;

export default flowbarApi;

export type {
  FlowbarAnimation,
  FlowbarCharset,
  FlowbarCloseCallback,
  FlowbarEvent,
  FlowbarFinishState,
  FlowbarFunction,
  FlowbarGroup,
  FlowbarHandler,
  FlowbarMapOptions,
  FlowbarMapper,
  FlowbarMode,
  FlowbarOptions,
  FlowbarPreset,
  FlowbarPromiseOptions,
  FlowbarRenderCallback,
  FlowbarRendererName,
  FlowbarSnapshot,
  FlowbarStream,
  FlowbarStreamOptions,
  FlowbarTaskApi,
  FlowbarTiming,
  FlowbarUnit,
  FlowbarUpdate,
  GroupChildOptions,
  GroupOptions,
  RequiredNormalizedFlowbarOptions,
  WritableLike,
} from "./types.js";
export { ProgressBar };
