const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { editor } = require("../benchmarks/run");

const developmentPush = process.env.GITHUB_EVENT_NAME === "push" &&
    process.env.GITHUB_REF === "refs/heads/development";
const enabled = process.env.CARTESGRAPH_EDITOR === "1" || (developmentPush &&
    JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")).head_commit?.message?.includes("[editor]"));

test("edit, resize and navigate the editor in Chrome", {
    skip: enabled ? false : "Opt in with CARTESGRAPH_EDITOR=1", timeout: 280000
}, editor);
