// Run with node --test tests/viewport.test.js. No p5 or browser required.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

// Load the same single classic script used by existing HTML pages.
const file = join(__dirname, "../Simulator/Coordinate-Handler/CoordinateHandler.js");
const Handler = vm.runInNewContext(readFileSync(file, "utf8") + "\nCoordinateHandler", {}, { filename: file });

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

test("bounds use only the four camera values and return a fresh array", () => {
    const state = Object.freeze({ centreX: 1, centreY: -1, sideLength: 4, sideLengthRatio: 1.5 });
    const read = () => Handler.prototype.getMinMaxVal.call(state);
    const first = read();
    assert.ok(Array.isArray(first));
    assert.deepEqual(Array.from(first), [-2, 4, -3, 1]);
    assert.notEqual(first, read());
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
