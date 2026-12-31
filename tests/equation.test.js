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
        ["x^2 + = 4", 6], ["2x = y", 1], ["x = y = 1", 6], ["x^^2=y", 2],
        ["x^=y", 2], ["x=r", 2], ["x=sin(y,y)", 2], ["x=1;", 3], ["x=0/0", 4],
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

test("editing or removing one row never releases its neighbor's program", async () => {
    const circle = new Layer(), line = new Layer(), released = [];
    const resource = name => ({dispose() { released.push(name); }});
    const replace = (layer,source,name) => layer.replace(layer.invalidate(),source,() => resource(name));
    await Promise.all([replace(circle,"x^2+y^2=4","circle"),replace(line,"y=x","line")]);
    const original = circle.current;
    let finish;
    const late = line.replace(line.invalidate(),"y=2*x",() => new Promise(resolve => { finish = resolve; }));
    await assert.rejects(replace(line,"y=","invalid"), EquationError);
    assert.equal(line.current.source,"y=x");
    assert.equal(circle.current,original);
    assert.deepEqual(released,[]);
    await replace(circle,"x^2+y^2=9","larger");
    const live = circle.current;
    line.dispose();
    finish(resource("stale"));
    assert.equal(await late,false);
    assert.equal(circle.current,live);
    assert.deepEqual(released,["circle","line","stale"]);
    circle.dispose();
    assert.deepEqual(released,["circle","line","stale","larger"]);
});

test("powers associate right, work on negative bases and retain precedence", () => {
    for (const [expr,x,y] of [
        ["x^3",-2,-8], ["x³ − 2×x",-2,-4], ["sin(π÷2)",0,1], ["x²+y²=4",0,-2], ["x^-3",-2,-.125], ["pow(x,5)",-2,-32],
        ["-x^4",2,-16], ["(-x)^4",2,16], ["x^0",0,1], ["x^0.5",9,3],
        ["2^3^2",0,512], ["x^(1+2)",-3,-27], ["2^x",-2,.25],
        ["x < 0 ? -x : sqrt(x)",-1,1], ["1.5e-2*x",200,3],
        ["length(vec2(x,4))",3,5], ["dot(vec2(2,3),vec2(5,x))",2,16],
        ["mod(-3,2)",0,1], ["mix(0,4,0.25)",0,1], ["sin(pi/2)+cos(0)",0,2],
        ["asin(1)+atan(1,0)",0,Math.PI], ["atan2(1,0)",0,Math.PI/2],
        ["normalize(vec2(3,4)).y",0,.8], ["roundEven(2.5)",0,2], ["vec3(1,2,3).zyx[1]",0,2]
    ]) assert.ok(Math.abs(compile(expr).residual(x,y))<1e-9,expr);
    assert.ok(Number.isNaN(compile("x^0.5").residual(-1,1)));
});

test("function catalog, accessors and injected identifiers are bounded", () => {
    const {catalog} = require("../Simulator/equation/Equation");
    assert.ok(catalog.length>=126);
    assert.match(compile("texture2D(tex0,vec2(x,y)).r").glsl,/texture\(tex0,/);
    for (const {example} of catalog) {
        const result=compile(example);
        assert.match(result.glsl,/return cg\d+;/);
        if (!result.gpuOnly) assert.equal(typeof result.residual(.75,.25),"number",example);
    }
    for (const input of ["a(x)","constructor(x)","__proto__(x)","x=sin()","clamp(x,1)",
        "y=vec2(x,y)", "vec2(x,y).zz","vec3(x)[4]","y=tex0","x=sin(x);discard",
        "x=#define X", "texelFetch(gl_FragCoord,ivec2(0),int(0))","x.y","x^","x=y?0:1"
    ]) assert.throws(()=>compile(input),EquationError,input);
});

test("the file-compatible grid matches the two original shader files byte for byte", () => {
    const {read} = require("./p5-fixture");
    const grid = require("node:vm").runInNewContext(read("Simulator/renderer/grid.js")+"\nCartesGrid");
    assert.equal(grid.vertex,read("Simulator/Coordinate-Handler/default.vert").replaceAll("\r",""));
    assert.equal(grid.fragment,read("Simulator/Coordinate-Handler/default.frag").replaceAll("\r",""));
});
