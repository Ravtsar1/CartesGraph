const {test} = require("node:test");
const assert = require("node:assert/strict");
const {compile} = require("../Simulator/equation/Equation");
const {find} = require("../Simulator/renderer/Endpoints");

function solved(source, text, markers="solved") {
    const d=compile(source).domain;
    assert.equal(d.status,"solved",source+" "+d.detail);
    assert.equal(d.text,text,source);
    assert.equal(d.markers,markers,source);
    return d.profile?.points || [];
}

test("input sets come from original operations, including nested and cancelled divisions",()=>{
    for (const [s,t,v] of [["(x^2-1)/(x-1)",1,2],["(x-1)^4/(x-1)^4",1,1],
        ["1/(1/x)",0,0],["(x-1)^2/(x-1)",1,0],["(1/x)^0",0,1],["exp(ln(x))",0,0],
        ["sin(abs(x-1))/abs(x-1)",1,1]]) {
        assert.deepEqual(solved(s,s==="exp(ln(x))"?"x > 0":"x ≠ "+t),[{t,v,open:true}],s);
        assert.ok(Number.isNaN(compile(s).residual(t,v)),s);
    }
    assert.deepEqual(solved("1/(x^2-2*x+1)","x ≠ 1"),[]);
    assert.deepEqual(solved("1/((x-1)*(x+1)*x)","x ≠ -1, 0, 1"),[]);
    solved("1/(x-0.1)","x ≠ 1/10");
    solved("1/(x^2+1)","All real x");
    solved("1/(x-x)","No real inputs");
    solved("3^x","All real x");
    solved("1/sqrt(x)","x > 0");
    solved("1/exp(x)","All real x");
});

test("sign charts give empty, singleton, bounded and disconnected domains",()=>{
    solved("ln(-x^2)","No real inputs");
    assert.deepEqual(solved("sqrt(-x^2)","x = 0"),[{t:0,v:0,open:false}]);
    assert.equal(solved("sqrt(4-x^2)","-2 ≤ x ≤ 2").length,2);
    solved("sqrt(x^2-4)","x ∈ (−∞, -2] ∪ [2, ∞)");
    solved("sqrt(1-2*x)","x ≤ 1/2");
    solved("sqrt(1e-3+x)","x ≥ -1/1000");
    solved("x=sqrt(y+1)","y ≥ -1");
    solved("sqrt(y+1)=x","y ≥ -1");
    for (const name of ["log","ln","log2","log10","inversesqrt"]) solved(name+"(x)","x > 0");
    for (const name of ["asin","acos"]) assert.equal(solved(name+"(x)","-1 ≤ x ≤ 1").length,2);
    solved("atanh(x)","-1 < x < 1");
    solved("acosh(x)","x ≥ 1");
    solved("pow(x,1.5)","x ≥ 0");
    solved("x^(-1/2)","x > 0");
    solved("cbrt(x)","All real x");
});

test("active branches decide membership and one-sided limits independently",()=>{
    assert.deepEqual(solved("x==0?1:sin(x)/x","All real x"),[]);
    assert.deepEqual(solved("x==0?7:sin(x)/x","All real x"),[
        {t:0,v:7,open:false},{t:0,v:1,open:true}]);
    assert.deepEqual(solved("x<0?-1:1","All real x"),[
        {t:0,v:1,open:false},{t:0,v:-1,open:true}]);
    assert.deepEqual(solved("x<=0?0:ln(x)","All real x"),[{t:0,v:0,open:false}]);
    solved("x<0||x>1?x:sqrt(x)","All real x");
    solved("x>=0&&x<1?sqrt(x):sqrt(-x)","x < 1");
    assert.equal(solved("0.2+x==0.3?1:0","All real x")[0].t,0.1);
    assert.equal(solved("sign(x)","All real x").length,3);
    assert.equal(solved("step(2,x)","All real x").length,2);
    for (const name of ["floor","ceil","trunc","fract"]) {
        const source=name+"(x)";
        solved(source,"All real x");
        const points=compile(source).profile.periodic(-2);
        assert.equal(points.length,2);
        assert.deepEqual(points.map(p=>p.open),[false,true]);
    }
});

test("symbolic pi distinguishes all integer holes from approximations and poles",()=>{
    const s="sin(2*pi*x)/sin(pi*x)";
    solved(s,"x ∉ ℤ");
    const profile=compile(s).profile;
    for (let k=-5;k<=5;k++)
        assert.deepEqual(profile.periodic(k),[{t:k,v:k%2?-2:2,open:true}]);
    assert.equal(find(profile,[-5.32,5.32,-4,4],623,468,2).length,11);
    assert.equal(find(profile,[-60,60,-4,4],623,468,2).length,0);
    solved("1/sin(pi*x)","x ∉ ℤ");
    solved("tan(x)","x ≠ π/2 + kπ, k ∈ ℤ");
    solved("sqrt(x-2)/sin(pi*x)","x ≥ 2 and x ∉ ℤ","partial");
});

test("unsupported boundaries and uncertain limits never turn into guessed symbols",()=>{
    for (const s of ["1/(x+sin(x))","sqrt(2-x^2)","1/(x^3-x)","x^x","sin(2*pi*x)/sin(3.141592653589793*x)",
        "x^2+y^2=1","dFdx(x)","round(x)","length(vec2(x,1))","1/(x^12*x-1)"]) {
        const e=compile(s);
        assert.equal(e.domain.status,"unresolved",s);
        assert.equal(e.profile,undefined,s);
        assert.ok(e.domain.detail,s);
    }
    assert.deepEqual(solved("sin(1/x)","x ≠ 0","partial"),[]);
    assert.deepEqual(solved("atan(1/x)","x ≠ 0","partial"),[]);
    assert.ok(Number.isFinite(compile("1/(x+sin(x))").residual(1,1)));
});

test("the domain reference accounts for every name in the function catalog",()=>{
    const docs=require("node:fs").readFileSync(require.resolve("../DOMAINS.md"),"utf8");
    const names=new Set(Array.from(docs.matchAll(/`([a-zA-Z0-9]+)(?:\(x\))?`/g),match=>match[1]));
    for (const {name} of require("../Simulator/equation/Equation").catalog)
        assert.ok(names.has(name),"Missing domain coverage entry for "+name);
});
