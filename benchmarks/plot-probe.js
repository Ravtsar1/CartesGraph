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
    function nearest(data, w, h, unit, [x,y]) {
        const d = devicePixelRatio;
        const cx = w/2+x*unit, cy = h/2-y*unit;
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

    async function run() {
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
            ["home",960,540,0], ["odd",960,536,0], ["even",961,536,0], ["wide",960,540,3]
        ]) {
            frameElement.width = String(w);
            frameElement.height = String(h);
            await settle();
            id("home").click();
            for (let i=0; i<steps; i++) id("minus").click();
            await settle();
            const W=surface.width, H=surface.height, unit=Math.min(W,H)/(8*1.25**steps);
            const read = canvas(W,H);
            const sample = {view,w:W/d,h:H/d,unit:unit/d,plots:{}};
            report.samples.push(sample);
            for (const [index,scene] of plotCases.entries()) {
                edit(first,scene.source);
                await settle();
                if (id("status").textContent !== "Live") throw Error("Rejected "+scene.source);
                read.drawImage(surface,0,0);
                const rgba=read.getImageData(0,0,W,H).data;
                const distance = point => nearest(rgba,W,H,unit,point);
                const missing = scene.ink.filter(point => (distance(point) ?? Infinity)>2);
                const unexpected = scene.clear.filter(point => (distance(point) ?? Infinity)<=1.5);
                const entry = sample.plots[scene.key] = {nearest:distance(scene.focus)};
                if (missing.length) entry.missing = missing;
                if (unexpected.length) entry.unexpected = unexpected;
                if (sheet && view==="home") {
                    const x=(index%5)*124+2, y=height+Math.floor(index/5)*158;
                    const [u,v] = scene.focus;
                    sheet.fillStyle = "#eee";
                    sheet.font = "15px Inconsolata,monospace";
                    sheet.fillText(scene.key,x+4,y+21);
                    sheet.drawImage(read.canvas,Math.round(W/2+u*unit)-60,Math.round(H/2-v*unit)-60,
                        120,120,x,y+30,120,120);
                }
            }
        }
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
