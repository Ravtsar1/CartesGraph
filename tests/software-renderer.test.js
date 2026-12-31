const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const vm = require("node:vm");
const {compile} = require("../Simulator/equation/Equation");

// Record the paths handed to Canvas 2D before antialiasing and glow can hide gaps.
async function plot(source, width=624, height=464, steps=0) {
    const segments = [];
    let start;
    const context = vm.createContext({document: {
        createElement() {
            return {style:{}, getContext() {
                return {
                    canvas:this, setTransform(){}, clearRect(){}, fillRect(){},
                    save(){}, restore(){}, drawImage(){}, beginPath(){}, stroke(){}, arc(){}, fill(){},
                    moveTo(x,y) { start = [x,y]; },
                    lineTo(x,y) { segments.push([...start,x,y]); }
                };
            }};
        }
    }});
    for (const file of ["../Simulator/Coordinate-Handler/CoordinateHandler","../Simulator/renderer/Endpoints","../Simulator/renderer/renderer"]) {
        vm.runInContext(readFileSync(require.resolve(file),"utf8"),context);
    }
    const renderer = await vm.runInContext("CartesRenderer.mount({replaceChildren(){}})",context);
    renderer.resize(width,height,1);
    renderer.camera.sideLength = 8*1.25**steps;
    renderer.camera.constrainUnit125();
    const prepared = renderer.prepare(compile(source));
    const style = {rgb:[255,230,51],width:2,gain:0,radius:9,opacity:1};
    renderer.paint([{prepared,style}],false);
    return segments;
}

test("a diagonal through sample vertices has no missing segments", async () => {
    const segments = await plot("y=x+1");
    // At 58 px per unit the visible line runs from (22,464) to (486,0).
    const covered = new Set();
    for (const [x0,y0,x1,y1] of segments) {
        assert.ok(Math.abs(x0+y0-486)<1e-8 && Math.abs(x1+y1-486)<1e-8);
        for (let x=Math.round(Math.min(x0,x1)); x<Math.round(Math.max(x0,x1)); x++) covered.add(x);
    }
    assert.equal(covered.size,464);
});

test("jumps and poles still leave the intervening region empty", async () => {
    for (const source of ["x < 0 ? -1 : 1","y=1/(x-0.01)"]) {
        const segments = await plot(source);
        assert.ok(segments.length>0,source);
        for (const [x0,y0,x1,y1] of segments) {
            assert.ok(Math.abs((x0+x1)/2-312)>10 || Math.abs((y0+y1)/2-232)>40,source);
        }
    }
});

test("reciprocal and log tails span every row even on a sample column", async () => {
    for (const [width,steps] of [[623,12],[624,36]]) {
        const unit=58.5/1.25**steps;
        for (const source of ["y=1/x","y=ln(x)"]) {
            const segments=await plot(source,width,468,steps);
            const reciprocal=source==="y=1/x";
            for (const sign of reciprocal ? [-1,1] : [-1]) {
                for (let k=141.5; k<225; k++) {
                    const y=sign*k/unit;
                    const x=width/2+unit*(reciprocal ? 1/y : Math.exp(y));
                    const row=234-sign*k;
                    const reaches=segments.some(([a,b,c,d])=>
                        (row-b)*(row-d)<0 && Math.abs(a+(c-a)*(row-b)/(d-b)-x)<0.1);
                    assert.ok(reaches,source+" missed row "+row+" at step "+steps);
                }
            }
        }
    }
});

test("two pieces in the same sampling cell never get joined by a diagonal", async () => {
    for (const width of [623,624]) {
        const segments=await plot("x<0 ? 0.005 : 0.024",width,468);
        assert.ok(segments.length>0);
        for (const [x0,y0,x1,y1] of segments) {
            assert.ok(Math.abs(y0-y1)<1e-8,"a stroke crossed the jump");
            assert.equal(x0<width/2,x1<width/2);
        }
        const corner=await plot("x<0 ? -x : x",width,468);
        for (const side of [-1,1]) {
            const reaches=corner.some(([x,y,u,v])=>x!==u && Math.sign(x+u-width)===side &&
                Math.min(Math.hypot(x-width/2,y-234),Math.hypot(u-width/2,v-234))<0.5);
            assert.ok(reaches,"corner lost a branch");
        }
    }
});
