#!/usr/bin/env node
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { streamWithProgress } from "./streams.js";
async function main() {
    const { values } = parseArgs({
        options: {
            total: { type: "string", short: "t" },
            label: { type: "string", short: "l" },
            quiet: { type: "boolean", short: "q" },
            help: { type: "boolean", short: "h" },
        },
    });
    if (values.help) {
        process.stdout.write("Usage: producer | flowbar [--total bytes] [--label text] [--quiet] | consumer\n");
        return;
    }
    const total = values.total === undefined ? undefined : Number(values.total);
    if (total !== undefined && (!Number.isSafeInteger(total) || total < 0 || !values.total?.trim()))
        throw new Error("--total must be a non-negative integer in bytes.");
    const meter = streamWithProgress({
        total,
        label: values.label,
        enabled: !values.quiet,
        output: process.stderr,
    });
    await meter.track(pipeline(process.stdin, meter, process.stdout));
}
main().catch((error) => {
    process.stderr.write(`flowbar: ${error.message}\n`);
    process.exitCode = 1;
});
