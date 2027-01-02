// The reference triples are analytic. Evaluator samples never generate markers.
const assert = require("node:assert/strict");
const {compile} = require("../Simulator/equation/Equation");
const {find} = require("../Simulator/renderer/Endpoints");
const examples = require("../Editor/Examples").flatMap(group => group.items);

const all = "All real x";
const integers = [-2, -1, 0, 1, 2];
const at = (x, left, value, right) => ({x, left, value, right});
const saw = x => at(x, 1, -1, -1);
const mod = k => at(2*k, 2, 0, 0);

// null in the middle excludes x. On either side it means no finite limit.
const cases = [
    {name: "Staircase", source: "y = floor(x)", control: true,
        points: integers.map(k => at(k, k-1, k, k))},
    {name: "Sawtooth", source: "y = 2*fract(x) - 1",
        points: integers.map(saw)},
    {name: "Alternating steps", source: "y = 2*step(0, sin(pi*x)) - 1",
        points: integers.map(k => {
            const s = k%2 ? -1 : 1;
            return at(k, -s, 1, s);
        })},
    {name: "Repeating triangles", source: "y = abs(mod(x, 4) - 2) - 1",
        points: integers.flatMap(k => [at(4*k, 1, 1, 1), at(4*k+2, -1, -1, -1)])},
    {source: "y = fract(x)", control: true,
        points: integers.map(k => at(k, 1, 0, 0))},
    {source: "y = floor(x-0.5)",
        points: integers.map(k => at(k+0.5, k-1, k, k))},
    {source: "y = fract(-x)",
        points: integers.map(k => at(k, 0, 0, 1))},
    {source: "y = 2*fract(3*x-1)-1",
        points: integers.map(k => saw(k/3))},
    {source: "y = step(0.5,fract(x))",
        points: integers.flatMap(k => [at(k, 1, 0, 0), at(k+0.5, 0, 1, 1)])},
    {source: "y = floor(x)+fract(x)",
        points: integers.map(k => at(k, k, k, k))},
    {source: "y = mod(x,2)", points: integers.map(mod)},
    {source: "y = x%2", points: integers.map(mod)},
    {source: "y = mod(-x,2)", points: integers.map(k => at(2*k, 0, 0, 2))},
    {source: "y = mod(x,-2)", points: integers.map(k => at(2*k, 0, 0, -2))},
    {source: "y = (x^2-1)/(x-1)", domain: "x \u2260 1", control: true,
        points: [at(1, 2, null, 2)]},
    {source: "y = mod(x,x-1)", domain: "x \u2260 1",
        points: [at(1, 0, null, 0)]},
    {source: "y = fract(1/x)", domain: "x \u2260 0",
        points: integers.map(k => k ? at(1/k, 0, 0, 1) : at(0, null, null, null))}
];

function symbols({left, value, right}) {
    const rings = [...new Set([left, right])].filter(y => y !== null && y !== value);
    const result = rings.map(y => ({y, open: true}));
    if (rings.length && value !== null) result.push({y: value, open: false});
    return result;
}

function review({name, source, domain = all, points}) {
    if (name) assert.equal(examples.find(item => item.name === name)?.source, source, name);
    const equation = compile(source);
    const read = x => -equation.residual(x, 0); // All fixtures use y = f(x).
    const sides = [], values = [], missing = [], unexpected = [];
    const h = 3 * 2**-20;
    for (const point of points) {
        const {x, left, value, right} = point;
        for (const [input, limit] of [[x-h, left], [x+h, right]]) {
            if (limit === null) continue;
            const actual = read(input);
            // At the selected inputs the largest slope is 6. The shrinking
            // remainder at x=1 is bounded by h even across nearby resets.
            if (!(Math.abs(actual-limit) <= 7*h)) sides.push({input, limit, actual});
        }
        const actual = read(x);
        if (value === null ? Number.isFinite(actual) : actual !== value) {
            values.push({x, expected: value, actual});
        }

        // Keep each target well separated from unrelated viewport edges.
        // 100 CSS px/unit vertically, with the boundary at column 90.
        const projected = find(equation.profile, [x-0.09, x+0.09, -6, 6], 180, 1200, 2);
        const expected = symbols(point);
        for (const marker of projected) {
            if (Math.abs(marker.x-90) > 1e-6) continue;
            const y = 6-marker.y/100;
            const index = expected.findIndex(m => m.open === marker.open && Math.abs(m.y-y) < 1e-8);
            if (index < 0) unexpected.push({x, y, open: marker.open});
            else expected.splice(index, 1);
        }
        for (const marker of expected) missing.push({x, ...marker});
    }
    const {status, text, markers} = equation.domain;
    return {status, text, markers, domain, sides, values, missing, unexpected};
}

// Only the two observed sin(pi*k) errors are tolerated in the baseline.
// A fix may remove either mismatch without changing the reference values.
function check(fixture, report, strict = false) {
    const {status, text, markers, domain, sides, values, missing, unexpected} = report;
    const complete = strict || fixture.control;
    assert.deepEqual(sides, [], "one-sided samples");
    assert.deepEqual(unexpected, [], "spurious markers");
    for (const {x, expected, actual} of values) {
        const known = fixture.name === "Alternating steps" && (x === -1 || x === 2) && actual === -1;
        assert.ok(!strict && known, "at x=" + x + " expected " + expected + ", got " + actual);
    }
    if (complete || status !== "unresolved") {
        assert.equal(status, "solved", "expected domain " + domain + ", got " + text);
        assert.equal(text, domain);
    }
    if (complete) assert.equal(markers, "solved");
    if (markers === "solved") assert.deepEqual(missing, [], "missing markers");
}

module.exports = {cases, review, check};

if (require.main === module) {
    let count = 0, symbolCount = 0, missingCount = 0, valueCount = 0, unresolved = 0;
    const strict = process.argv.includes("--strict");
    for (const fixture of cases) {
        const report = review(fixture);
        const {status, text, markers, sides, values, missing, unexpected} = report;
        const label = fixture.name || fixture.source;
        console.log(label + " | " + text + " | markers " + markers + " | " + missing.length + " missing");
        for (const problem of [...sides, ...values, ...unexpected]) console.log("  ", problem);
        if (process.argv.includes("--details")) {
            for (const {x,y,open} of missing) console.log("  missing", open ? "ring" : "dot", x, y);
        }
        count += fixture.points.length;
        for (const point of fixture.points) symbolCount += symbols(point).length;
        valueCount += values.length;
        missingCount += missing.length;
        if (status !== "solved") unresolved++;
        try {
            check(fixture, report, strict);
        } catch (error) {
            console.error(label, error.message);
            process.exitCode = 1;
        }
    }
    console.log(cases.length, "equations,", count, "boundaries,", unresolved, "unresolved domains,",
        valueCount, "value mismatches,", missingCount, "of", symbolCount, "symbols missing");
}
