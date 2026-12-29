import { flowbar } from "./iterables.js";
import { createProgressBar, ProgressBar } from "./progress.js";
import { eachWithProgress, mapWithProgress } from "./runners.js";
import { streamWithProgress } from "./streams.js";
import { createGroup, task as runTask } from "./tasks.js";
export function configure(defaultOptions = {}) {
    const configured = function configuredFlowbar(input, options = {}) {
        return flowbar(input, { ...defaultOptions, ...options });
    };
    configured.create = (options = {}) => createProgressBar({ ...defaultOptions, ...options });
    configured.wait = (options = {}) => createProgressBar({ ...defaultOptions, ...options, mode: "indeterminate" });
    configured.indeterminate = configured.wait;
    configured.spinner = configured.wait;
    configured.map = (input, mapper, options = {}) => mapWithProgress(input, mapper, { ...defaultOptions, ...options });
    configured.each = (input, handler, options = {}) => eachWithProgress(input, handler, { ...defaultOptions, ...options });
    configured.stream = (options = {}) => streamWithProgress({ ...defaultOptions, ...options });
    configured.group = (options = {}) => createGroup({ ...defaultOptions, ...options });
    configured.task = (label, handler, options = {}) => runTask(label, handler, { ...defaultOptions, ...options });
    configured.configure = (options = {}) => configure({ ...defaultOptions, ...options });
    configured.ProgressBar = ProgressBar;
    return configured;
}
const flowbarApi = configure();
export const { create, wait, spinner, indeterminate, map, each, stream, group, task } = flowbarApi;
export default flowbarApi;
export { ProgressBar };
