const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {compile} = require("../Simulator/equation/Equation");
const cases = require("../benchmarks/plot-cases");

test("plot review reference coordinates agree with the one-line evaluator", () => {
    for (const scene of cases) {
        const {residual,gpuOnly} = compile(scene.source);
        assert.equal(gpuOnly,false,scene.key);
        for (const [x,y] of scene.ink) assert.ok(Math.abs(residual(x,y)) < 1e-8,scene.key);
        for (const [x,y] of scene.clear) {
            const z = residual(x,y);
            assert.ok(!Number.isFinite(z) || Math.abs(z) > 1e-5,scene.key);
        }
    }
});

test("a removable hole stays excluded even when the neighboring line agrees", () => {
    const quotient = compile("y=(x^2-1)/(x-1)").residual;
    const line = compile("y=x+1").residual;
    assert.ok(!Number.isFinite(quotient(1,2)));
    assert.equal(line(1,2),0);
    for (const x of [0.999,1.001]) assert.ok(Math.abs(quotient(x,x+1)-line(x,x+1))<1e-9);
});

const enabled = process.env.CARTESGRAPH_REVIEW === "1" ||
    (process.env.GITHUB_EVENT_NAME === "push" && process.env.GITHUB_REF === "refs/heads/development" &&
        JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8")).head_commit?.message?.includes("[plot-review]"));
if (enabled) test("compare domain and discontinuity samples in Chrome", {timeout:280000},
    require("../benchmarks/run").review);
