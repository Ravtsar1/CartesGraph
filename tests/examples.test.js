const {test} = require("node:test");
const assert = require("node:assert/strict");
const groups = require("../Editor/Examples");
const {compile, catalog} = require("../Simulator/equation/Equation");

test("examples cover each function family and declare their renderer requirements", () => {
    const functions = new Map(catalog.map(entry => [entry.name, entry.category]));
    const covered = new Set(), singles = new Set();
    for (const group of groups) {
        for (const item of group.items) {
            if (item.layers) assert.ok(item.layers.length >= 2 && !group.gpuOnly);
            else {
                assert.ok(!singles.has(item.source), item.name);
                singles.add(item.source);
            }
            for (const {name, source} of item.layers ?? [item]) {
                assert.ok(name && source, group.topic);
                assert.equal(compile(source).gpuOnly, !!group.gpuOnly, source);
                for (const [,fn] of source.matchAll(/(\w+)\s*\(/g)) covered.add(functions.get(fn));
            }
        }
    }
    assert.deepEqual(covered, new Set(functions.values()));
});

test("piecewise examples select the intended branches at and around each boundary", () => {
    const items = groups.find(group => group.topic === "Piecewise").items;
    const cases = [
        ["y = x < 0 ? -1 : 1", [[-1,-1],[0,1],[1,1]]],
        ["y = x < 0 ? sin(x) : sqrt(x)", [[-Math.PI/2,-1],[0,0],[4,2]]],
        ["y = x < -1 ? -2 : (x <= 1 ? x^2 : 3)", [[-2,-2],[-1,1],[0,0],[1,1],[2,3]]],
        ["y = (x >= -1 && x <= 1) ? 2 : 0", [[-2,0],[-1,2],[0,2],[1,2],[2,0]]],
        ["(x < 0 ? x^2 + y^2 : x^2/4 + y^2) = 4", [[-2,0],[0,-2],[0,2],[4,0],[2,Math.sqrt(3)]]]
    ];
    for (const [source, points] of cases) {
        assert.ok(items.some(item => item.source === source), source);
        const equation = compile(source);
        for (const [x,y] of points) assert.ok(Math.abs(equation.residual(x,y)) < 1e-8, source);
        assert.ok(!equation.branch.matches(-2,0,0,0), source);
    }
});
