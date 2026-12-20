// Keep local npm test offline. Request a full Chrome run with
// CARTESGRAPH_BENCHMARK=1 or a [benchmark] marker on a development push.
const { test } = require("node:test");
const { readFileSync } = require("node:fs");

const { run, compare } = require("../benchmarks/run");

function requested() {
    if (process.env.CARTESGRAPH_BENCHMARK === "1") return run;
    if (process.env.GITHUB_EVENT_NAME !== "push" || process.env.GITHUB_REF !== "refs/heads/development") return false;
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
    const message = event.head_commit?.message || "";
    if (message.includes("[benchmark]")) return run;
    if (message.includes("[compare-renderers]")) return compare;
}

const task = requested();
test("WebGL demo benchmarks", {
    timeout: 480000,
    skip: task ? false : "Opt in with CARTESGRAPH_BENCHMARK=1"
}, task || run);
