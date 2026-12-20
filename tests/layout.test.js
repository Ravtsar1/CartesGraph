const assert = require("node:assert/strict");
const { test } = require("node:test");
const { environment, loadClass } = require("./p5-fixture");

const Handler = loadClass("Simulator/Coordinate-Handler/CoordinateHandler.js", "CoordinateHandler");
const Formula = loadClass("Simulator/formula-drawer/FormulaDrawer.js", "FormulaDrawer");
const Scalar = loadClass("Simulator/scalar-field-drawer/ScalarFieldDrawer.js", "ScalarFieldDrawer");

function canvas(aspect = 0) {
    const env = environment(960, 540);
    const view = new Handler(env);
    view.load();
    view.setup(env.createCanvas(480, 270), 1, -1, 4, aspect);
    return { env, view };
}

for (const aspect of [0, 1.5]) {
    const mode = aspect ? "explicit" : "automatic";
    test(`portrait resize preserves center and span with ${mode} aspect`, () => {
        const { env, view } = canvas(aspect);
        assert.equal(view.sideLengthRatio, aspect || 480 / 270);
        env.width = 270;
        env.height = 480;
        view.update();
        const after = Array.from(view.getMinMaxVal());
        const [left, right, bottom, top] = after;
        assert.equal((left + right) / 2, 1);
        assert.deepEqual([bottom, top], [-3, 1]);
        assert.equal(right - left, 4 * (aspect || 270 / 480));
        assert.equal(view.convertUnit2PixY(1), 120);
        assert.equal(view.convertUnit2PixX(1), aspect ? 45 : 120);
        assert.deepEqual(Array.from(view.convertUnitPos2P5Pos(2, 0)), [aspect ? 45 : 120, -120]);
        const grid = view.gridShader.uniforms;
        assert.deepEqual([grid.minx, grid.maxx, grid.miny, grid.maxy], after);
        assert.deepEqual([grid.canvasWidth, grid.canvasHeight], [270, 480]);
    });
}

test("automatic aspect follows one canvas between resize and the next draw", () => {
    const { env, view } = canvas();
    const other = canvas().view;
    env.width = 270;
    env.height = 480;
    assert.equal(view.sideLengthRatio, 270 / 480);
    assert.equal(other.sideLengthRatio, 480 / 270);
    view.sideLengthRatio = 1.5;
    env.width = 720;
    env.height = 360;
    assert.equal(view.sideLengthRatio, 1.5);
    view.sideLengthRatio = 0;
    assert.equal(view.sideLengthRatio, 2);
});

for (const Drawer of [Formula, Scalar]) {
    test(`${Drawer.name} tracks the sampled pixels across resize and density changes`, () => {
        const { env, view } = canvas();
        const drawer = new Drawer(env, "return x + y;");
        drawer.compileShader();
        function check(width, height) {
            drawer.drawOn(view);
            const u = drawer.shader.uniforms;
            assert.deepEqual([u.minx, u.maxx, u.miny, u.maxy], Array.from(view.getMinMaxVal()));
            assert.deepEqual([u.windowWidth, u.windowHeight], [width, height]);
        }
        check(480, 270);
        env.width = 270;
        env.height = 480;
        check(270, 480);
        env.pixelDensity(2);
        check(540, 960);
        // A constrained WebGL buffer can be smaller than the requested size.
        env.drawingContext = { drawingBufferWidth: 512, drawingBufferHeight: 900 };
        check(512, 900);
        const target = { width: 120, height: 90, pixelDensity: () => 2 };
        env._renderer = { activeFramebuffer: () => target };
        check(240, 180);
        env._renderer.activeFramebuffer = () => null;
        check(512, 900);
        assert.equal(env.shaders.length, 2);
    });

    test(`${Drawer.name} skips zero-sized draws and resumes on the same camera`, () => {
        const { env, view } = canvas();
        const drawer = new Drawer(env, "return x + y;");
        drawer.compileShader();
        const draw = () => {
            view.update();
            view.drawGrid();
            drawer.drawOn(view);
            view.drawUnitNumbers();
        };
        for (const [width, height] of [[0, 270], [480, 0], [0, 0]]) {
            Object.assign(env, { width, height });
            draw();
            assert.ok(view.getMinMaxVal().every(Number.isFinite));
            assert.equal(env.calls.length, 0);
        }
        Object.assign(env, { width: 270, height: 480 });
        draw();
        assert.equal(env.calls.filter(call => call.name === "filter").length, 2);
        assert.deepEqual(Array.from(view.getMinMaxVal()), [-0.125, 2.125, -3, 1]);
    });

    test(`${Drawer.name} reuses one program for 300 variable updates`, () => {
        const env = environment(800, 600);
        const drawer = new Drawer(env, "return x - r;", { addVar: ["r"] });
        drawer.compileShader();
        const program = drawer.shader;
        for (let i = 1; i <= 300; i++) {
            drawer.update([i]);
            assert.equal(program.uniforms.r, i);
        }
        assert.equal(drawer.shader, program);
        assert.equal(env.shaders.length, 1);
        for (const values of [[], [1, 2], [1, 2, 3]]) {
            assert.throws(() => drawer.update(values), /length/);
        }
        assert.equal(program.uniforms.r, 300);
    });
}
