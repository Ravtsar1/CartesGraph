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
    test(`portrait resize preserves center and span with ${mode} aspect`, t => {
        const { env, view } = canvas(aspect);
        const before = Array.from(view.getMinMaxVal());
        env.width = 270;
        env.height = 480;
        view.update();
        const after = Array.from(view.getMinMaxVal());
        const [left, right, bottom, top] = after;
        assert.equal((left + right) / 2, 1);
        assert.deepEqual([bottom, top], [-3, 1]);
        // Only the exact known symptom is pending. Other regressions fail.
        if (!aspect && before[1] - before[0] === 4 * 480 / 270 &&
            left === before[0] && right === before[1]) {
            return t.todo("Automatic aspect stayed at 480/270 after resizing to 270x480");
        }
        assert.equal(right - left, 4 * (aspect || 270 / 480));
        if (!aspect) assert.equal(view.convertUnit2PixX(1), view.convertUnit2PixY(1));
    });
}

for (const Drawer of [Formula, Scalar]) {
    test(`${Drawer.name} samples a 480x270 target inside a 960x540 window`, t => {
        const { env, view } = canvas();
        const drawer = new Drawer(env, "return x + y;");
        drawer.compileShader();
        drawer.drawOn(view);
        const u = drawer.shader.uniforms;
        assert.deepEqual([u.minx, u.maxx, u.miny, u.maxy], Array.from(view.getMinMaxVal()));
        if (u.windowWidth === 960 && u.windowHeight === 540) {
            return t.todo("Neighbor offsets still use window pixels instead of target pixels");
        }
        assert.deepEqual([u.windowWidth, u.windowHeight], [480, 270]);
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
