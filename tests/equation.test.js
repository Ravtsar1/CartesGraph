const {test} = require("node:test");
const assert = require("node:assert/strict");
const {compile, EquationError, Layer} = require("../Simulator/equation/Equation");

test("the residual has both circle branches and preserves sign", () => {
    const circle = compile("x^2 + y^2 = 4");
    for (const point of [[0, 2], [0, -2], [2, 0], [-2, 0]]) assert.equal(circle.residual(...point), 0);
    assert.equal(circle.residual(0, 0), -4);
    assert.equal(circle.residual(2, 3), 9);
    assert.equal(compile("x^2+y^2=9").residual(0, 3), 0);
    assert.match(circle.glsl, /float cg0 = x \* x;/);
    assert.doesNotMatch(circle.glsl, /pow|\^/);
});

test("parentheses, decimals, signs and arithmetic precedence", () => {
    for (const [expr, x, y] of [
        ["-x^2 = y", 2, -4], ["(-x)^2 = y", 2, 4], ["1/x = y", 2, 0.5],
        ["8 / 2 / 2 = y", 0, 2], ["1 - 2 - 3 = y", 0, -4],
        ["+.25*x + 1. = y", 4, 2], ["--x * -2 + 4 = y", 3, -2],
        ["(x^2+y^2)^2=4*(x^2-y^2)", -2, 0]
    ]) assert.equal(compile(expr).residual(x, y), 0, expr);
    assert.equal(compile("1/x=0").residual(0, 0), Infinity);
});

test("locates invalid input and rejects shader text and implicit multiplication", () => {
    for (const [expr, at] of [
        ["x^2 + = 4", 6], ["2x = y", 1], ["x = y = 1", 6], ["x^2^2=y", 3],
        ["x^3=y", 2], ["x=r", 2], ["x=sin(y)", 2], ["x=1;", 3], ["x=0/0", 4],
        ["x=1/(2-2)", 4], ["x=2/-0", 4],
        ["x=y\nreturn 0.", 4], ["x=2/*z*/", 3], ["x=1.2.3", 5], ["x=.", 2],
        ["", 0], ["x=", 2], ["x=(y", 4], ["x=2**2", 4], ["x="+ "9".repeat(45), 2]
    ]) assert.throws(() => compile(expr), e => e instanceof EquationError && e.at === at, expr);
});

test("bounds source, tokens, nesting and generated code length", () => {
    compile("x=y".padEnd(512));
    assert.throws(() => compile("x=y".padEnd(513)), /512/);
    compile("+".repeat(125) + "x=y");
    assert.throws(() => compile("+".repeat(126) + "x=y"), /128/);
    const nested = n => "(".repeat(n) + "x" + ")^2".repeat(n) + "=y";
    assert.ok(compile(nested(16)).glsl.length < 600);
    assert.throws(() => compile(nested(17)), /16/);
});

test("failed, stale and disposed edits cannot overwrite a displayed layer", async () => {
    const layer = new Layer();
    const released = [];
    const resource = id => ({dispose: () => released.push(id)});
    const edit = (src, prepare) => layer.replace(layer.invalidate(), src, prepare);
    await edit("x=1", () => resource(1));
    let finish;
    const pending = edit("x=2", () => new Promise(resolve => { finish = resolve; }));
    await assert.rejects(edit("x=", () => assert.fail()), EquationError);
    await assert.rejects(edit("x=3", () => { throw Error("link failed"); }), /link failed/);
    assert.equal(layer.current.source, "x=1");
    await edit("x=4", () => resource(4));
    finish(resource(2));
    assert.equal(await pending, false);
    assert.equal(layer.current.source, "x=4");
    const last = edit("x=5", () => resource(5));
    layer.dispose();
    assert.equal(await last, false);
    layer.dispose();
    assert.deepEqual(released, [1, 2, 4, 5]);
    assert.equal(layer.current, null);
    assert.equal(await edit("x=6", () => assert.fail()), false);
});
