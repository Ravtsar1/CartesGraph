const {test} = require("node:test");
const assert = require("node:assert/strict");
const {compile} = require("../Simulator/equation/Equation");
const {cases, review, check} = require("../benchmarks/periodic-review");

for (const fixture of cases) {
    test("periodic review: " + (fixture.name || fixture.source), () => {
        check(fixture, review(fixture));
    });
}

test("fract(1/x) approaches different values on both sides of zero", () => {
    const {residual} = compile("y = fract(1/x)");
    for (const n of [-1024, -64, -4, 4, 64, 1024]) {
        for (const fraction of [0.25, 0.75]) {
            const x = 1/(n+fraction);
            assert.ok(Math.abs(residual(x, fraction)) < 1e-10);
        }
    }
});
