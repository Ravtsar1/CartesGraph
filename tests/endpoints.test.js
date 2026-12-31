const {test} = require("node:test");
const assert = require("node:assert/strict");
const {compile} = require("../Simulator/equation/Equation");
const {find} = require("../Simulator/renderer/Endpoints");

function ends(source, width=623, scale=58.5, cx=0, cy=0) {
    const height=468;
    const bounds=[cx-width/2/scale,cx+width/2/scale,cy-height/2/scale,cy+height/2/scale];
    return find(compile(source).profile,bounds,width,height,2);
}

test("finite holes survive fractional pans, zoom and sampling alignment", () => {
    for (const [source,x,y] of [
        ["(x^2-1)/(x-1)",1,2], ["(x^2-4)/(x+2)",-2,-4],
        ["(x-1)^2/(x-1)^2",1,1], ["sin(x)/x",0,1],
        ["1/(1/x)",0,0], ["exp(ln(x))",0,0], ["x=(y^2-1)/(y-1)",2,1]
    ]) {
        for (const width of [623,624]) for (const scale of [29.952,58.5,640]) {
            const p=ends(source,width,scale,x+0.013,y-0.07);
            assert.equal(p.length,1,source);
            assert.ok(p[0].open,source);
            assert.ok(Math.abs(p[0].x-width/2+0.013*scale)<0.1,source);
            assert.ok(Math.abs(p[0].y-234+0.07*scale)<0.1,source);
        }
    }
});

test("square roots include the endpoint and retain only the valid branch", () => {
    for (const [source,x,y] of [["sqrt(x)",0,0],["y=3-2*sqrt(x+1)",-1,3],["x=sqrt(y-1)",0,1]]) {
        const p=ends(source,624,80,x,y);
        assert.equal(p.length,1,source);
        assert.ok(!p[0].open && Math.hypot(p[0].x-312,p[0].y-234)<1e-5,source);
        const {residual,contour}=compile(source);
        assert.equal(residual(x,y),0);
        assert.equal(contour.residual(x,y),0);
    }
    const f=compile("sqrt(x)");
    assert.ok(Number.isNaN(f.residual(-1,0)));
    assert.ok(Number.isNaN(f.contour.residual(1,-1)));
    assert.equal(f.contour.residual(1,1),0);
    assert.equal(ends("sqrt(4-x^2)").length,2);
});

test("poles, continuous corners, inactive restrictions and implicit curves get no symbols", () => {
    for (const source of ["log(x)","ln(x+1)","1/x","1/(x-0.25)+x","x+1",
        "x^2+y^2=4","x<0?-x:x","x<0?sin(x):sqrt(x)","x<0?sqrt(1-x):x+1",
        "x<0?0.005:0.024","x*y-1","x*y=1"]) {
        assert.deepEqual(ends(source),[],source);
    }
    for (const source of ["log(x)","1/x"]) assert.deepEqual(ends(source,624,0.005),[]);
    assert.deepEqual(ends("floor(x)",624,0.1),[]);
});

test("changing < to <= swaps open and closed branch markers", () => {
    for (const op of ["<","<="]) {
        const p=ends("x"+op+"0 ? -1 : 1").sort((a,b)=>a.y-b.y);
        assert.equal(p.length,2);
        assert.deepEqual(p.map(v=>v.open),[op==="<=",op==="<"]);
    }
});
