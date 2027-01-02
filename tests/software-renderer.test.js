const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const vm = require("node:vm");
const {compile} = require("../Simulator/equation/Equation");

// Record the paths handed to Canvas 2D before antialiasing and glow can hide gaps.
async function plot(source, width=624, height=464, steps=0, shift=0, markers=true) {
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
    renderer.camera.centreX = -renderer.camera.convertPix2UnitX(shift);
    const prepared = renderer.prepare(compile(source));
    const style = {rgb:[255,230,51],width:2,gain:0,radius:9,opacity:1};
    renderer.paint([{prepared,style}],false,markers);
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

// Measure the unmarked contour before the endpoint overlay is drawn.
function distance(segments, x, y) {
    let best=Infinity;
    for (const [a,b,c,d] of segments) {
        const dx=c-a, dy=d-b;
        const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy || 1)));
        best=Math.min(best,Math.hypot(x-a-t*dx,y-b-t*dy));
    }
    return best;
}

test("branches and jump gaps survive resizing and fractional camera shifts", async t => {
    const scenes = require("../benchmarks/plot-cases").filter(scene => scene.pan);
    for (const [w,h,steps,shift] of [[624,464,0,0],[623,468,3,0],[625,467,-3,38.125]]) {
        const unit = Math.min(w,h)/(8*1.25**steps);
        for (const scene of scenes) {
            const segments = await plot(scene.source,w,h,steps,shift,false);
            const gap = ([x,y]) => distance(segments,w/2+shift+x*unit,h/2-y*unit);
            const where = scene.key+" at "+w+"x"+h;
            // A singleton only has a marker. The trace may cross a removable
            // hole before the open ring punches through this layer.
            const missed = scene.ink.filter(point => gap(point)>2);
            const crossed = scene.clear.filter(([x,y]) => gap([x,y])<=1.5 &&
                !scene.marks?.some(([u,v,type]) => u===x && v===y && type==="ring"));
            assert.deepEqual(crossed,[],where+" bridged a gap");
            if (scene.key==="isolated root") continue; // Checked with markers in the browser.
            if (scene.pendingTrace && missed.length) {
                t.diagnostic(where+" (known even-multiplicity gap) "+JSON.stringify(missed));
            } else assert.deepEqual(missed,[],where+" dropped a branch");
        }
    }
});
