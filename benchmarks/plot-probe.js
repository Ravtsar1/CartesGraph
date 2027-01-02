// The benchmark server injects this probe into its own local editor fixture.
// Every pixel comes from the actual canvas. Read metrics before encoding images.
(() => {
    const endpoint = document.currentScript.dataset.result;
    const id = name => document.getElementById(name);
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const settle = async () => { for (let i=0; i<4; i++) await frame(); };
    const report = {errors:[], density:devicePixelRatio, samples:[]};
    addEventListener("error",event => report.errors.push(event.message || "Resource failed"));
    addEventListener("unhandledrejection",event => report.errors.push(String(event.reason)));

    function edit(row, source) {
        const input = row.querySelector(".equation");
        input.value = source;
        input.dispatchEvent(new Event("input",{bubbles:true}));
        input.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter"}));
    }
    function set(row, name, value) {
        const input = row.querySelector("."+name);
        input.value = value;
        input.dispatchEvent(new Event("input",{bubbles:true}));
    }
    function canvas(width,height) {
        const element = document.createElement("canvas");
        element.width = width;
        element.height = height;
        return element.getContext("2d",{willReadFrequently:true});
    }

    // Distance from the requested graph coordinate to the nearest bright
    // stroke pixel center, in CSS pixels. A null result means farther than 12.
    function nearest(data, w, h, unit, [x,y], shift=0) {
        const d = devicePixelRatio;
        const cx = w/2+shift*d+x*unit, cy = h/2-y*unit;
        const limit = 12*d;
        let best = Infinity;
        for (let j=Math.max(0,Math.floor(cy-limit)); j<Math.min(h,cy+limit); j++) {
            for (let i=Math.max(0,Math.floor(cx-limit)); i<Math.min(w,cx+limit); i++) {
                const k = (j*w+i)*4;
                if (data[k]<145 || data[k+1]-data[k+2]<75) continue;
                best = Math.min(best,Math.hypot(i+0.5-cx,j+0.5-cy));
            }
        }
        return best>limit ? null : Number((best/d).toFixed(2));
    }

    // The trace alone can make a missing dot look filled. Compare the
    // area around each target with the overlay disabled, then check shape.
    function inspectMark(on,off,w,h,unit,shift,[x,y,type]) {
        const d=devicePixelRatio, cx=w/2+shift*d+x*unit, cy=h/2-y*unit;
        let added=0, removed=0;
        const ink=(data,i)=>data[i]>=145 && data[i+1]-data[i+2]>=75;
        for (let j=Math.floor(cy-6*d); j<cy+6*d; j++) {
            for (let i=Math.floor(cx-6*d); i<cx+6*d; i++) {
                const k=(j*w+i)*4;
                if (ink(on,k) && !ink(off,k)) added++;
                if (ink(off,k) && !ink(on,k)) removed++;
            }
        }
        const distance=(u,v)=>nearest(on,w,h,unit,[u,v],shift) ?? Infinity;
        const center=distance(x,y);
        const r=4.5*d/unit;
        const present=added>=10*d*d;
        const ok=type==="none" ? added+removed===0 : type==="dot" ? present && center<=1.5 :
            present && center>=2.5 && center<=5 &&
            [[r,0],[-r,0],[0,r],[0,-r]].every(([a,b])=>distance(x+a,y+b)<=1.5);
        return {x,y,type,ok,unchanged:added+removed===0};
    }

    // Integrate the yellow stroke across each row. This counts antialiased
    // edges fractionally and ignores the gray background. Compare its centroid
    // with the exact x at that row, including tails much closer than 1 px to zero.
    function profile(rgba,w,h,unit,sign,inverse) {
        const d = devicePixelRatio;
        let min=Infinity, max=0, error=0, gaps=0;
        for (let k=Math.ceil(0.30*h); k<Math.floor(0.48*h); k++) {
            const j = sign>0 ? h/2-k-1 : h/2+k;
            const y = (h/2-j-0.5)/unit;
            const cx = w/2 + unit*inverse(y);
            let area=0, moment=0;
            for (let i=Math.floor(cx)-6*d; i<=Math.floor(cx)+6*d; i++) {
                const n=4*(j*w+i);
                const weight = Math.max(0,rgba[n]-rgba[n+2])/204;
                area+=weight;
                moment+=(i+0.5-cx)*weight;
            }
            if (area<0.25*d) gaps++;
            else error=Math.max(error,Math.abs(moment/area)/d);
            min=Math.min(min,area/d);
            max=Math.max(max,area/d);
        }
        const round = x => Math.round(x*100)/100;
        return {min:round(min),max:round(max),error:round(error),gaps};
    }

    async function tails(row,surface,d) {
        report.tails=[];
        for (const [steps,width] of [[0,2],[6,2],[12,2],[24,2],[36,2],[42,2],[12,1],[12,4]]) {
            frameElement.width = String(steps===6 || steps>=24 ? 961 : 960);
            await settle();
            id("home").click();
            for (let i=0; i<steps; i++) id("minus").click();
            set(row,"lineWidth",width);
            await settle();
            const w=surface.width,h=surface.height,unit=Math.min(w,h)/(8*1.25**steps);
            const read=canvas(w,h);
            const pixels=async source=>{
                edit(row,source);
                await settle();
                if (id("status").textContent!=="Live") throw Error("Rejected "+source);
                read.drawImage(surface,0,0);
                return read.getImageData(0,0,w,h).data;
            };
            const reciprocal=await pixels("y=1/x");
            const log=await pixels("y=ln(x)");
            report.tails.push({steps,width,
                upper:profile(reciprocal,w,h,unit,1,y=>1/y),
                lower:profile(reciprocal,w,h,unit,-1,y=>1/y),
                log:profile(log,w,h,unit,-1,Math.exp)});
        }
    }

    // Inspect the editor's actual saved image. Leave the grid off so a label
    // or grid line cannot hide a curve that crosses an excluded point.
    async function checkPNG(source, surface, read, expected) {
        const click=HTMLAnchorElement.prototype.click;
        try {
            const saved=new Promise((resolve,reject)=>{
                HTMLAnchorElement.prototype.click=function() {
                    fetch(this.href).then(r=>r.blob()).then(b=>createImageBitmap(b)).then(resolve,reject);
                };
                setTimeout(()=>reject(Error("PNG export timeout")),5000);
            });
            id("download").click();
            const image=await saved;
            if (image.width!==surface.width || image.height!==surface.height) throw Error("PNG dimensions");
            read.drawImage(image,0,0);
            image.close();
            const rgba=read.getImageData(0,0,surface.width,surface.height).data;
            if (rgba.some((v,i)=>v!==expected[i])) throw Error("PNG differs from preview for "+source);
            report.exports.push(source);
        } finally { HTMLAnchorElement.prototype.click=click; }
    }

    async function run() {
        report.exports=[];
        for (let i=0; i<150 && id("status").textContent==="Starting"; i++) await frame();
        await document.fonts.ready;
        await settle();
        const first = id("layers").firstElementChild;
        const surface = id("surface").querySelector("canvas");
        const d = devicePixelRatio;
        report.engine = id("engine").textContent;
        const width = surface.width/d, height = surface.height/d;
        const sheet = d===1 ? canvas(width,height+Math.ceil(plotCases.length/5)*158) : null;
        if (sheet) {
            // Capture a layered scene with the original grid, glow and axis labels.
            set(first,"color","#33d8ab");
            id("addEquation").click();
            const top = id("layers").lastElementChild;
            edit(top,"y=x");
            set(top,"color","#ff6283");
            set(top,"opacity",70);
            await settle();
            if (id("status").textContent !== "Live") throw Error("Rejected overlay example");
            sheet.fillStyle = "#191919";
            sheet.fillRect(0,0,width,sheet.canvas.height);
            sheet.drawImage(surface,0,0);
            sheet.drawImage(id("axes"),0,0);
            top.querySelector(".remove").click();
            first.querySelector(".resetStroke").click();
        }
        id("grid").click();
        set(first,"glow",0);
        // Place the singularity on and between sample columns. Recompute the
        // actual scale from the plot size, since the panel and footer use CSS.
        for (const [view,w,h,steps] of [
            ["home",960,540,0], ["odd",960,536,0], ["even",961,536,0], ["wide",960,540,3],
            ["pan",960,540,-3]
        ]) {
            frameElement.width = String(w);
            frameElement.height = String(h);
            await settle();
            id("home").click();
            // A 40px pan, three zoom-ins, then a 40px pan back shifts the
            // origin by 38.125 CSS px, fractional at both tested densities.
            const key=key=>id("plot").dispatchEvent(new KeyboardEvent("keydown",{key}));
            if (view==="pan") key("ArrowLeft");
            for (let i=0; i<Math.abs(steps); i++) id(steps<0?"plus":"minus").click();
            if (view==="pan") key("ArrowRight");
            const shift=view==="pan" ? 40/1.25**steps-40 : 0;
            await settle();
            const W=surface.width, H=surface.height, unit=Math.min(W,H)/(8*1.25**steps);
            const read = canvas(W,H);
            const sample = {view,w:W/d,h:H/d,unit:unit/d,shift,plots:{}};
            report.samples.push(sample);
            for (const [index,scene] of plotCases.entries()) {
                if (view==="pan" && !scene.pan) continue;
                edit(first,scene.source);
                await settle();
                if (id("status").textContent !== "Live") throw Error("Rejected "+scene.source);
                read.drawImage(surface,0,0);
                const rgba=read.getImageData(0,0,W,H).data;
                const distance = point => nearest(rgba,W,H,unit,point,shift);
                const missing = scene.ink.filter(point => (distance(point) ?? Infinity)>2);
                const unexpected = scene.clear.filter(point => (distance(point) ?? Infinity)<=1.5);
                const entry = sample.plots[scene.key] = {nearest:distance(scene.focus)};
                if (missing.length) entry.missing = missing;
                if (unexpected.length) entry.unexpected = unexpected;
                if (view==="home" && ["reciprocal","conditional","quotient","solid line","sqrt"].includes(scene.key)) {
                    await checkPNG(scene.source,surface,read,rgba);
                }
                if (scene.key==="quotient") {
                    // A blank patch is not an open circle. Check the two edges
                    // perpendicular to the line as well as the empty center.
                    if (!(entry.nearest>=2.5 && entry.nearest<=5)) throw Error("hole radius "+entry.nearest);
                    for (const s of [-1,1]) {
                        const shift=s*4.5*d/Math.SQRT2/unit;
                        if ((distance([1+shift,2-shift]) ?? Infinity)>1.5) throw Error("incomplete ring");
                    }
                }
                if (sheet && view==="home") {
                    const x=(index%5)*124+2, y=height+Math.floor(index/5)*158;
                    const [u,v] = scene.focus;
                    sheet.fillStyle = "#eee";
                    sheet.font = "15px Inconsolata,monospace";
                    sheet.fillText(scene.key,x+4,y+21);
                    sheet.drawImage(read.canvas,Math.round(W/2+u*unit)-60,Math.round(H/2-v*unit)-60,
                        120,120,x,y+30,120,120);
                }
                if (scene.marks && (view==="home" || view==="pan")) {
                    const toggle=id("markers");
                    toggle.click();
                    await settle();
                    read.drawImage(surface,0,0);
                    const off=read.getImageData(0,0,W,H).data;
                    entry.marks=scene.marks.map(mark=>inspectMark(rgba,off,W,H,unit,shift,mark));
                    toggle.click();
                    await settle();
                }
            }
        }
        // Test both kinds of marker on the same jump. Measure local ink
        // instead of relying on the exact antialiasing of a single pixel.
        {
            id("home").click();
            edit(first,"y=x<0?-1:1");
            await settle();
            const w=surface.width, h=surface.height, unit=Math.min(w,h)/8;
            const read=canvas(w,h);
            const snapshot=()=>{
                read.drawImage(surface,0,0);
                return read.getImageData(0,0,w,h).data;
            };
            function ink(data,y) {
                let total=0;
                for (let j=Math.round(h/2-y*unit)-7*d;j<Math.round(h/2-y*unit)+7*d;j++)
                    for (let i=Math.floor(w/2)-7*d;i<Math.floor(w/2)+7*d;i++) {
                        const index=4*(j*w+i);
                        if (data[index]>145 && data[index+1]-data[index+2]>75) total++;
                    }
                return total/(d*d);
            }
            const on=snapshot(), toggle=id("markers");
            id("markerTools").dispatchEvent(new PointerEvent("pointerenter"));
            const tip=id("markerTip");
            if (!tip.getClientRects().length || !tip.textContent.includes("unreliable")) throw Error("missing marker warning");
            tip.querySelector("a").click();
            if (!id("domainGuide").open || toggle.getAttribute("aria-pressed")!=="true") throw Error("marker guide");
            id("domainGuide").close();
            toggle.focus();
            toggle.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
            if (!tip.hidden) throw Error("Escape did not dismiss marker hint");
            toggle.click();
            await settle();
            const off=snapshot();
            if (toggle.getAttribute("aria-pressed")!=="false" || id("grid").getAttribute("aria-pressed")!=="false")
                throw Error("marker switch state");
            for (const y of [-1,1]) {
                if (ink(on,y)-ink(off,y)<10 || (nearest(off,w,h,unit,[y,y])??Infinity)>2)
                    throw Error("marker toggle failed at "+y+" ("+ink(on,y)+", "+ink(off,y)+")");
            }
            await checkPNG("markers hidden",surface,read,off);
            toggle.click();
            await settle();
            if (snapshot().some((v,i)=>v!==on[i])) throw Error("toggle did not restore preview");
            edit(first,"y=sin(2*pi*x)/sin(pi*x)");
            await settle();
            const periodic=snapshot();
            if (first.querySelector(".domainInfo").hidden || first.querySelector(".domainText").textContent!=="x ∉ ℤ")
                throw Error("domain result");
            for (let k=-5;k<=5;k++) {
                const distance=nearest(periodic,w,h,unit,[k,k%2?-2:2]);
                if (!(distance>=2.5 && distance<=5)) throw Error("missing sine hole at "+k);
            }
            edit(first,"y=sin(1/x)");
            await settle();
            if (!first.querySelector(".domainText").textContent.includes("Limit unresolved")) throw Error("missing limit warning");
            edit(first,"y=");
            await settle();
            if (!first.querySelector(".domainInfo").hidden) throw Error("stale domain result");
        }
        // Check that the hollow center follows a pan and reveals the layer
        // behind it, even with maximum width and glow on the foreground.
        id("home").click();
        id("plot").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}));
        edit(first,"y=2");
        set(first,"lineWidth",4);
        await settle();
        const w=surface.width,h=surface.height,unit=Math.min(w,h)/8;
        const x=Math.floor(w/2+unit-40*d), y=Math.floor(h/2-2*unit);
        const read=canvas(w,h);
        function centerPixel() {
            read.drawImage(surface,0,0);
            return read.getImageData(x,y,1,1).data;
        }
        const below=centerPixel();
        if (below[0]<200) throw Error("missing lower layer");
        id("addEquation").click();
        const upper=id("layers").lastElementChild;
        edit(upper,"y=(x^2-1)/(x-1)");
        set(upper,"color","#33aaff");
        set(upper,"lineWidth",4);
        set(upper,"glow",100);
        await settle();
        const through=centerPixel();
        if (below.some((v,i)=>v!==through[i])) throw Error("hole covered earlier layer after pan");
        const composed=read.getImageData(0,0,w,h).data;
        await checkPNG("panned layers",surface,read,composed);
        upper.querySelector(".remove").click();
        await tails(first,surface,d);
        if (report.engine==="WebGL 2" && surface.getContext("webgl2").getError()) throw Error("WebGL error");
        if (sheet) report.preview = sheet.canvas.toDataURL("image/webp",0.92).split(",")[1];
        report.complete = true;
    }
    addEventListener("load",async () => {
        try { await run(); } catch (error) { report.errors.push(String(error)); }
        await fetch(endpoint,{method:"POST",body:JSON.stringify(report)});
    });
})();
