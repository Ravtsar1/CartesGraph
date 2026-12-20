// Keep local npm test offline. Request a full Chrome run with
// CARTESGRAPH_BENCHMARK=1 or a [benchmark] marker on a development push.
const { test } = require("node:test");
const { readFileSync } = require("node:fs");

function requested() {
    if (process.env.CARTESGRAPH_BENCHMARK === "1") return true;
    if (process.env.GITHUB_EVENT_NAME !== "push" || process.env.GITHUB_REF !== "refs/heads/development") return false;
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
    return event.head_commit?.message?.includes("[benchmark]");
}

test("WebGL demo benchmarks", {
    timeout: 480000,
    skip: requested() ? false : "Opt in with CARTESGRAPH_BENCHMARK=1"
}, require("../benchmarks/run"));
