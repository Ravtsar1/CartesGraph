const {test} = require("node:test");
const assert = require("node:assert/strict");
const {compile,EquationError,Layer} = require("../Simulator/equation/Equation");

test("undefined operands cannot be made finite by an outer operation", () => {
    for (const [source,bad,good,y] of [
        ["1/x",0,-1,-1], ["sqrt(x)",-1,0,0], ["ln(x)",0,1,0],
        ["exp(log(x))",0,1,1], ["1/(1/x)",0,2,2], ["(1/x)^0",0,1,1],
        ["float(sqrt(x)>1)",-2,1,0], ["float(asin(x)<2)",2,0,1],
        ["1/inversesqrt(x)",0,4,2], ["1/atanh(x)",1,0.5,1/Math.atanh(0.5)],
        ["exp(log2(x))",-1,1,1], ["1/atan2(x,0)",0,1,2/Math.PI],
        ["tan(x)",Math.PI/2,0,0], ["(x^0.5)^0",-1,4,1]
    ]) {
        const result=compile(source);
        assert.ok(!Number.isFinite(result.residual(bad,0)),source);
        assert.ok(Math.abs(result.residual(good,y))<1e-8,source);
        assert.match(result.glsl,/Valid/,source);
    }
    // Rendering the equivalent product must retain the denominator's own domain.
    assert.ok(!Number.isFinite(compile("1/(1/x)").contour.residual(0,1)));
});

test("only the selected arm contributes its domain and branch keys", () => {
    const e=compile("x<0 ? log(-x) : sqrt(x)");
    for (const [x,y] of [[-Math.E,1],[-1,0],[0,0],[4,2]]) assert.ok(Math.abs(e.residual(x,y))<1e-8);
    assert.equal(e.branch.matches(-1,0,1,1),false);
    const nested=compile("x<0 ? (x < -1 ? -2 : -1) : 1/(x-1)");
    assert.equal(nested.residual(-2,-2),0);
    assert.equal(nested.branch.matches(-2,-2,-0.5,-1),false);
    assert.ok(!Number.isFinite(nested.residual(1,0)));
    const inactive=compile("x<0 ? sign(x-1) : 2");
    assert.equal(inactive.branch.matches(0,2,2,2),true);
    assert.ok(!Number.isFinite(compile("log(x)>0 ? 1 : 2").residual(-1,2)));
    assert.equal(compile("x>0 && log(x)>0 ? 1 : 0").residual(-1,0),0);
    assert.equal(compile("x<=0 || log(x)>0 ? 1 : 0").residual(-1,1),0);
});

test("each pole and step keeps its own region even if the signs cancel", () => {
    for (const [source,x] of [
        ["1/x+sin(x)",0], ["tan(x)",Math.PI/2], ["floor(x)",1],
        ["ceil(x)",-1], ["step(0,x)",0], ["sign(x)",0],
        ["x<0 ? -1 : 1",0], ["1/(x-1)+1/(1-x)",1]
    ]) {
        const field=compile(source);
        assert.ok(!field.branch.matches(x-0.01,0,x+0.01,0),source);
        assert.ok(field.branch.matches(x+0.01,0,x+0.02,0),source);
    }
    assert.equal(compile("y=1/x").contour.branch,undefined);
    assert.equal(compile("y=100*x").branch,undefined);
    assert.equal(compile("x*y-1").residual(2,1),0);
});

test("bad overloads fail at the function and preserve the last valid layer", async () => {
    const layer=new Layer();
    const prepare=()=>({dispose(){}});
    await layer.replace(layer.invalidate(),"x^2+y^2=4",prepare);
    const before=layer.current;
    for (const call of ["atan(vec2(x),y).x","ln(true)","sqrt(int(x))","log(vec2(x),y)",
        "min(x,vec2(y))","mix(vec2(x),y,1).x","step(vec2(x),y)","clamp(x,0,vec2(1))"]) {
        await assert.rejects(layer.replace(layer.invalidate(),"y="+call,prepare),
            err=>err instanceof EquationError && err.at===2 && err.message.includes("Try"),call);
        assert.equal(layer.current,before);
    }
    layer.dispose();
});
