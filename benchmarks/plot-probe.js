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

    async function run() {
        for (let i=0; i<150 && id("status").textContent==="Starting"; i++) await frame();
        await document.fonts.ready;
        await settle();
        const first = id("layers").firstElementChild;
        const surface = id("surface").querySelector("canvas");
        const d = devicePixelRatio;
        report.engine = id("engine").textContent;
        const width = surface.width/d, height = surface.height/d;
        const sheet = d===1 ? canvas(width,height+2*158) : null;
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
        if (report.engine==="WebGL 2" && surface.getContext("webgl2").getError()) throw Error("WebGL error");
        if (sheet) report.preview = sheet.canvas.toDataURL("image/webp",0.92).split(",")[1];
        report.complete = true;
    }
    addEventListener("load",async () => {
        try { await run(); } catch (error) { report.errors.push(String(error)); }
        await fetch(endpoint,{method:"POST",body:JSON.stringify(report)});
    });
})();
