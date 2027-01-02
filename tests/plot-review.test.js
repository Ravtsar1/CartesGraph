const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {compile} = require("../Simulator/equation/Equation");
const cases = require("../benchmarks/plot-cases");
const {find} = require("../Simulator/renderer/Endpoints");
const examples = require("../Editor/Examples").flatMap(group => group.items);

test("plot review reference coordinates agree with the one-line evaluator", () => {
    for (const scene of cases) {
        const {residual,gpuOnly} = compile(scene.source);
        assert.equal(gpuOnly,false,scene.key);
        for (const [x,y] of scene.ink) assert.ok(Math.abs(residual(x,y)) < 1e-8,scene.key);
        for (const [x,y] of scene.clear) {
            const z = residual(x,y);
            assert.ok(!Number.isFinite(z) || Math.abs(z) > 1e-5,scene.key);
        }
    }
});

test("gallery inputs, boundary values and projected markers are independent checks", () => {
    assert.equal(new Set(cases.map(scene => scene.key)).size, cases.length);
    for (const {source,example,marks,pendingMarkers} of cases) {
        if (example) {
            const item=examples.find(item => item.name===example);
            assert.equal(item.source.replace(/\s/g,""),source.replace(/\s/g,""),example);
        }
        if (!marks) continue;
        const {residual,profile,domain}=compile(source);
        const projected=find(profile,[-5,5,-4,4],600,480,2);
        for (const [x,y,type] of marks) {
            const where=source+" at "+x+","+y;
            const z=residual(x,y);
            assert.equal(Number.isFinite(z) && Math.abs(z)<1e-8,type!=="ring",where);
            const here=projected.filter(p => Math.hypot(p.x-(300+60*x),p.y-(240-60*y))<1e-6);
            if (pendingMarkers && domain.markers==="unresolved" && !here.length) continue;
            assert.deepEqual(here.map(p=>p.open),type==="none"?[]:[type==="ring"],where);
        }
    }
});

test("repeated roots keep exclusions and isolated inputs distinct", () => {
    const get=key=>compile(cases.find(scene=>scene.key===key).source);
    const hole=get("repeated hole"), isolated=get("isolated root");
    assert.ok(!Number.isFinite(hole.residual(1,1)));
    assert.equal(isolated.residual(1,0),0);
    for (const x of [1-1/1024,1+1/1024]) {
        assert.equal(hole.residual(x,1),0);
        assert.ok(!Number.isFinite(isolated.residual(x,0)));
    }
});

test("known gaps never excuse a bridge, a malformed marker or a missing control", () => {
    const {checkPlots}=require("../benchmarks/run");
    const scenes=cases.filter(scene => ["sawtooth","circle","double line"].includes(scene.key));
    const report={engine:"WebGL 2",density:1,samples:["home","odd","even","wide","pan"].map(view=>({
        view,shift:view==="pan"?38.125:0,plots:{
            circle:{}, "double line":{missing:[[0,0]]},
            sawtooth:{marks:[{x:0,y:1,type:"ring",ok:false,unchanged:true},{x:0,y:-1,type:"dot",ok:true}]}
        }
    }))};
    const check=()=>checkPlots(report,scenes);
    assert.throws(check,/missing a required point/);
    for (const sample of report.samples) delete sample.plots["double line"].missing;
    assert.equal(check().length,2);
    const {sawtooth,circle}=report.samples[4].plots;
    sawtooth.unexpected=[[0,0]];
    assert.throws(check,/covered an excluded point/);
    delete sawtooth.unexpected;
    sawtooth.marks[0].unchanged=false;
    assert.throws(check,/expected ring/);
    sawtooth.marks[0].ok=true;
    circle.missing=[[0,2]];
    assert.throws(check,/missing a required point/);
});

test("a removable hole stays excluded even when the neighboring line agrees", () => {
    const quotient = compile("y=(x^2-1)/(x-1)").residual;
    const line = compile("y=x+1").residual;
    assert.ok(!Number.isFinite(quotient(1,2)));
    assert.equal(line(1,2),0);
    for (const x of [0.999,1.001]) assert.ok(Math.abs(quotient(x,x+1)-line(x,x+1))<1e-9);
});

test("reciprocal contours keep both tails without zeroing the denominator", () => {
    for (const source of ["1/x","1/x=y","y=x^-1","pow(x,-1)"]) {
        const {residual,contour} = compile(source);
        assert.ok(!Number.isFinite(residual(0,1)),source);
        assert.doesNotMatch(contour.glsl,/\/|cgPower/);
        for (const y of [-10000,-10,10,10000]) {
            assert.equal(contour.residual(0,y),-1);
            assert.equal(contour.residual(1/y,y),0);
            assert.ok(contour.residual(2/y,y)>0);
        }
    }
    for (const source of ["y=0/x","y=(x^2-1)/(x-1)","y=0*(1/x)","y=sin(1/x)"]) {
        assert.equal(compile(source).contour,undefined,source);
    }
});

test("logarithmic contours stay finite on the pixel footprint and preserve the original domain", () => {
    for (const [source,base] of [["ln(x)",Math.E],["log(x)=y",Math.E],["y=log2(x)",2],["log10(x)",10]]) {
        const {residual,contour} = compile(source);
        assert.ok(Number.isNaN(residual(-1,0)),source);
        assert.ok(!Number.isFinite(residual(0,1)),source);
        for (const y of [-10000,-20,-1,0,1,20,10000]) {
            for (const x of [-1,0]) {
                const f=contour.residual(x,y);
                assert.ok(Number.isFinite(f) && f<0,source);
            }
            if (Math.abs(y)<=20) {
                const x=base**y;
                assert.ok(Math.abs(contour.residual(x,y))<1e-10,source);
                assert.ok(contour.residual(x/2,y)<0 && contour.residual(2*x,y)>0,source);
            }
        }
    }
});

test("shifted and rescaled tails isolate only invertible outer operations", () => {
    for (const [expr,x,y] of [
        ["y=2*ln(x-1)-3",1+Math.E,-1], ["1 - 2/(x+3) = y", -4,3],
        ["y=-ln(x)/2", Math.exp(4),-2], ["y-3=5/(x+1)",0,8],
        ["ln(x)+1=0",Math.exp(-1),0]
    ]) {
        const {residual,contour}=compile(expr);
        assert.ok(Math.abs(residual(x,y))<1e-10,expr);
        assert.ok(Math.abs(contour.residual(x,y))<1e-10,expr);
        assert.ok(Math.abs(contour.residual(x+0.1,y))>1e-5,expr);
    }
    for (const expr of ["y=x*ln(x)","y=log(x)+log(y)","y=ln(x)*0"]) {
        assert.equal(compile(expr).contour,undefined,expr);
    }
});

const enabled = process.env.CARTESGRAPH_REVIEW === "1" ||
    (process.env.GITHUB_EVENT_NAME === "push" && process.env.GITHUB_REF === "refs/heads/development" &&
        JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8")).head_commit?.message?.includes("[plot-review]"));
if (enabled) test("compare domain and discontinuity samples in Chrome", {timeout:280000},
    require("../benchmarks/run").review);
