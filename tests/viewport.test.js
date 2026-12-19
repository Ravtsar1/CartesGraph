// Run with node --test tests/viewport.test.js. No p5 or browser required.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadClass } = require("./p5-fixture");

// Load the same single classic script used by existing HTML pages.
const Handler = loadClass("Simulator/Coordinate-Handler/CoordinateHandler.js", "CoordinateHandler");

function camera(width, height, ...options) {
    const view = new Handler({ width, height });
    view.setup(null, ...options);
    return view;
}

function bounds(view) {
    // Copy the array out of the script's VM context for strict comparison.
    return Array.from(view.getMinMaxVal());
}

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} should equal ${expected}`);
}

test("calculateBounds works without a handler, canvas or p5 instance", () => {
    const { calculateBounds } = Handler;
    const first = calculateBounds(1, -1, 4, 1.5);
    assert.deepEqual(Array.from(first), [-2, 4, -3, 1]);
    assert.deepEqual(Array.from(calculateBounds(-2, 3, 8, 0.5)), [-4, 0, -1, 7]);
    assert.notEqual(first, calculateBounds(1, -1, 4, 1.5));
});

test("bounds use only the four camera values and return a fresh array", () => {
    const state = Object.freeze({ centreX: 1, centreY: -1, sideLength: 4, sideLengthRatio: 1.5 });
    const read = () => Handler.prototype.getMinMaxVal.call(state);
    const first = read();
    assert.ok(Array.isArray(first));
    assert.deepEqual(Array.from(first), [-2, 4, -3, 1]);
    assert.notEqual(first, read());
});

test("480 viewport combinations retain the original bounds and ordering", () => {
    // Preserve the arithmetic order in dd7e04c, including very small spans.
    for (const x of [0, -1, 7.1, 1e8]) {
        for (const y of [0, 1, -0.005, -1e8]) {
            for (const span of [1e-8, 0.07, 3.01, 4, 275, 1e6]) {
                for (const ratio of [1, 1.5, 401 / 601, 16 / 9, 1 / 3]) {
                    const view = camera(960, 540, x, y, span, ratio);
                    assert.deepEqual(bounds(view), [
                        x - (span / 2) * ratio, x + (span / 2) * ratio,
                        y - span / 2, y + span / 2
                    ], JSON.stringify({ x, y, span, ratio }));
                }
            }
        }
    }
});

test("setup resolves automatic aspect per canvas and respects an explicit ratio", () => {
    const landscape = camera(800, 400, 0, 0, 4);
    const portrait = camera(300, 600, 0, 0, 4, 0);
    const fixed = camera(800, 400, 1, -1, 4, 1.5);
    assert.deepEqual(bounds(landscape), [-4, 4, -2, 2]);
    assert.deepEqual(bounds(portrait), [-1, 1, -2, 2]);
    assert.deepEqual(bounds(fixed), [-2, 4, -3, 1]);
    landscape.centreX += 2;
    assert.deepEqual(bounds(landscape), [-2, 6, -2, 2]);
    assert.deepEqual(bounds(portrait), [-1, 1, -2, 2]);
});

test("drag and cursor zoom keep shader bounds and p5 overlay positions aligned", () => {
    for (const [width, height, aspect] of [[960, 540, 0], [401, 601, 0], [480, 270, 1.5]]) {
        const view = camera(width, height, 0, 0, 4, aspect);
        view.isActive = true;
        Object.assign(view.env, {
            mouseIsPressed: true, pmouseX: 100, pmouseY: 80, mouseX: 131, mouseY: 61
        });
        const point = view.convertPixPos2UnitPos(100, 80);
        view.handleDrag();
        assert.deepEqual(Array.from(view.convertUnitPos2PixPos(...point)), [131, 61]);

        for (const delta of [-1, 1]) {
            view.handleZoom({ delta });
            const [left, right, bottom, top] = bounds(view);
            near(top - bottom, delta < 0 ? 40 / 11 : 4);
            near(left + 131 / width * (right - left), point[0]);
            near(top - 61 / height * (top - bottom), point[1]);

            // p5 WEBGL uses a centered origin. Its Y axis points down.
            const [px, py] = view.convertUnitPos2P5Pos(0.75, -0.25);
            const x = ((0.75 - left) / (right - left) - 0.5) * width;
            const y = ((top + 0.25) / (top - bottom) - 0.5) * height;
            assert.ok(Math.abs(px - x) <= 0.5 + 1e-10);
            assert.ok(Math.abs(py - y) <= 0.5 + 1e-10);
        }
    }
});
