// Inserted only into the local test server's editor response.
(() => {
    const endpoint = document.currentScript.dataset.result;
    const report = {errors: [], density: devicePixelRatio, sizes: []};
    const id = name => document.getElementById(name);
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const settle = async () => { for (let i = 0; i < 4; i++) await frame(); };
    const check = (ok, message) => { if (!ok) throw Error(message); };
    addEventListener("error", e => report.errors.push(e.message || "Resource failed"));
    addEventListener("unhandledrejection", e => report.errors.push(String(e.reason)));

    async function run() {
        for (let i = 0; i < 120 && id("status").textContent === "Starting"; i++) await frame();
        await settle();
        report.engine = id("engine").textContent;
        id("help").click();
        const licenses = id("guide").querySelector("#licenses");
        licenses.querySelector("summary").click();
        check(id("guide").open && licenses.open && licenses.offsetHeight > 0, "Licenses not visible");
        check(licenses.textContent.includes("PolyForm Perimeter License 1.0.1"), "Missing editor license");
        check(licenses.textContent.includes("MIT License"), "Missing library license");
        check(licenses.textContent.includes("LGPL 2.1"), "Missing p5.js notice");
        licenses.open = false;
        id("guide").close();
        const first = id("layers").firstElementChild;
        const field = (name, row = first) => row.querySelector("." + name);
        const input = field("equation");
        const host = id("surface"), surface = host.querySelector("canvas");
        const d = report.density;

        // Only instrument this test canvas. Keep handles so a missing deletion
        // can't be hidden by garbage collection or by a visually correct frame.
        const gpu = surface.getContext("webgl2");
        check(gpu && report.engine === "WebGL 2", "Expected a WebGL 2 surface");
        const programs = [], masks = new Map();
        const live = () => programs.filter(program => gpu.isProgram(program));
        {
            const link = gpu.linkProgram, draw = gpu.drawArrays;
            gpu.linkProgram = function (program) {
                link.call(this,program);
                if (this.getProgramParameter(program,this.LINK_STATUS) &&
                    this.getUniformLocation(program,"unitsPerPixel") !== null) programs.push(program);
            };
            gpu.drawArrays = function (mode, firstVertex, count) {
                if (mode === this.TRIANGLES && count === 3 &&
                    programs.includes(this.getParameter(this.CURRENT_PROGRAM))) {
                    const target = this.getParameter(this.DRAW_FRAMEBUFFER_BINDING);
                    if (target && !masks.has(target)) {
                        masks.set(target,this.getFramebufferAttachmentParameter(
                            this.DRAW_FRAMEBUFFER,this.COLOR_ATTACHMENT0,this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME));
                    }
                }
                draw.call(this,mode,firstVertex,count);
            };
        }
        function labelPixels() {
            const axes = id("axes");
            const rgba = axes.getContext("2d").getImageData(0,0,axes.width,axes.height).data;
            let nonzero = 0;
            for (let i=3; i<rgba.length; i+=4) if (rgba[i]) nonzero++;
            return nonzero;
        }
        function edit(value, enter = true, target = input) {
            target.value = value;
            target.dispatchEvent(new Event("input", {bubbles:true}));
            if (enter) target.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter"}));
        }
        function bounds() {
            check(surface.width === host.clientWidth * d && surface.height === host.clientHeight * d, "resolution mismatch");
            check(id("axes").width === surface.width && id("axes").height === surface.height, "overlay mismatch");
            const copy = document.createElement("canvas");
            const w = copy.width = surface.width, h = copy.height = surface.height;
            const ctx = copy.getContext("2d");
            ctx.drawImage(surface, 0, 0);
            const rgba = ctx.getImageData(0, 0, w, h).data;
            let left = w, right = -1, bottom = -1, top = h;
            for (let y = 0, i = 0; y < h; ++y) {
                for (let x = 0; x < w; ++x, i += 4) {
                    // The grid is nearly gray. A curve can use any bright palette color.
                    const high = Math.max(rgba[i],rgba[i+1],rgba[i+2]);
                    if (high < 145 || high - Math.min(rgba[i],rgba[i+1],rgba[i+2]) < 75) continue;
                    left = Math.min(left, x);
                    right = Math.max(right, x);
                    top = Math.min(top, y);
                    bottom = Math.max(bottom, y);
                }
            }
            if (right < 0) return null;
            return [(right-left+1)/d, (bottom-top+1)/d, (left+right+1)/(2*d), (top+bottom+1)/(2*d)];
        }
        function circle(label) {
            const box = bounds();
            report.sizes.push([label, host.clientWidth, host.clientHeight, box]);
            check(box && box[0] > 30, label + " curve missing");
            check(Math.abs(box[0]-box[1]) < 5, label + " distorted circle");
            return box;
        }
        const start = circle("initial");
        check(Math.abs(start[0] - Math.min(host.clientWidth, host.clientHeight)/2) < 6, "unexpected initial radius");
        edit("x^2+y^2=9", false);
        await new Promise(resolve => setTimeout(resolve, 240));
        await settle();
        const larger = circle("edited");
        check(Math.abs(larger[0]/start[0] - 1.5) < .06, "edit did not increase the radius");
        edit("x^2 + = 4");
        await settle();
        check(input.getAttribute("aria-invalid") === "true" && field("feedback").textContent.includes("Column 7"), "missing error");
        check(field("highlight").querySelector("mark")?.textContent === "=", "error location");
        check(JSON.stringify(bounds()) === JSON.stringify(larger), "invalid edit changed the last valid plot");
        edit("y=atan(vec2(x),y).x");
        await settle();
        check(input.getAttribute("aria-invalid")==="true" && field("feedback").textContent.includes("Column 3"),
            "invalid overload must point to the function");
        check(JSON.stringify(bounds())===JSON.stringify(larger),"overload replaced the last valid graph");
        field("revert").click();
        check(input.value === "x^2+y^2=9", "restore");
        edit("x=1");
        edit("x=");
        edit("x^2+y^2=4");
        await settle();
        check(input.getAttribute("aria-invalid") === "false" && Math.abs(circle("rapid")[0] - start[0]) < 3, "stale edit");
        field("visible").click();
        await settle();
        check(!bounds(), "hide");
        // Inspect the main surface before drawing the equation or edge labels.
        function gridPixels() {
            const copy=document.createElement("canvas");
            copy.width=surface.width;
            copy.height=surface.height;
            const ctx=copy.getContext("2d");
            ctx.drawImage(surface,0,0);
            const data=ctx.getImageData(0,0,copy.width,copy.height).data;
            let dark=0, major=0, minor=0;
            for (let i=0; i<data.length; i+=4) {
                if (Math.abs(data[i]-46)<2) dark++;
                else if (data[i]>160 && data[i+2]>data[i]) major++;
                else if (data[i]>68 && data[i]<125) minor++;
            }
            return {dark,major,minor};
        }
        report.labels = labelPixels();
        check(report.labels > 100,"missing axis label overlay");
        report.grid=gridPixels();
        check(report.grid.dark>1000 && report.grid.major>100 && report.grid.minor>100,"original grid palette missing");
        id("grid").click();
        await settle();
        check(labelPixels()===0,"grid off left stale labels");
        check(gridPixels().major===0,"grid toggle did not affect render surface");
        field("visible").click();
        check(id("grid").getAttribute("aria-pressed") === "false", "grid");
        id("grid").click();
        id("split").dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowRight"}));
        await settle();
        const resized = circle("sidebar");
        check(labelPixels()>100,"missing labels after resize");
        {
            check(masks.size>=2,"resize did not recreate mask");
            const [oldTarget,oldTexture] = masks.entries().next().value;
            check(!gpu.isFramebuffer(oldTarget) && !gpu.isTexture(oldTexture),"old mask survived resize");
        }
        check(resized[2] < start[2] - 5 && Math.abs(start[0]-resized[0]) < 3, "resize changed scale");
        id("toggle").click();
        await settle();
        check(circle("collapsed")[2] > start[2] + 20, "collapse");
        id("toggle").click();
        await settle();
        id("plot").dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowRight"}));
        await settle();
        const moved = circle("pan");
        check(Math.abs(moved[2] - resized[2] + 40) < 3, "pan failed");
        const rect = host.getBoundingClientRect();
        host.dispatchEvent(new WheelEvent("wheel", {deltaY:-100, clientX:rect.x + moved[2], clientY:rect.y + moved[3]}));
        await settle();
        const zoomed = circle("zoom");
        check(zoomed[0] > moved[0] && Math.abs(zoomed[2]-moved[2]) < 3, "cursor anchor");
        id("home").click();
        await settle();
        check(Math.abs(circle("reset")[2] - resized[2]) < 3, "reset");
        // Sample the actual display, including compositing. Check both the ink and
        // faint light below the color threshold used by bounds().
        function pixels(source = surface, labels = false) {
            const c = document.createElement("canvas");
            c.width = surface.width;
            c.height = surface.height;
            const ctx = c.getContext("2d");
            ctx.drawImage(source,0,0);
            if (labels) ctx.drawImage(id("axes"),0,0);
            return ctx.getImageData(0,0,c.width,c.height).data;
        }
        const W = surface.width, H = surface.height, unit = Math.min(W,H)/8;
        function peak(data, x, y, r = d) {
            let high = 0;
            for (let j = Math.floor(y-r); j <= Math.floor(y+r); j++)
                for (let i = Math.floor(x-r); i <= Math.floor(x+r); i++) {
                    const k = 4*(j*W+i);
                    high = Math.max(high,data[k],data[k+1],data[k+2]);
                }
            return high;
        }
        function setControl(name,value,row = first) {
            field(name,row).value = value;
            field(name,row).dispatchEvent(new Event("input"));
        }
        field("visible").click();
        await settle();
        const gridOnly = pixels();
        field("visible").click();
        edit("y=1");
        await settle();
        const gridLine = pixels();
        for (let i = 0; i < 4*W*Math.floor(H/5); i++)
            check(gridLine[i] === gridOnly[i], "halo changed distant grid pixels");
        id("grid").click();
        await settle();
        const y1 = H/2-unit;
        const lit = pixels();
        const halo = peak(lit,W/2,y1+4*d,0);
        check(peak(lit,W/2,y1)>180 && halo>48 && halo<145,"stroke or halo missing: "+halo);
        setControl("glow",0);
        await settle();
        const sharp = pixels();
        check(peak(sharp,W/2,y1)>180 && peak(sharp,W/2,y1+4*d,0)<=47,"glow off");
        check(field("radius").disabled,"inactive radius");
        setControl("lineWidth",4);
        await settle();
        check(bounds()[1] > 3,"line width control");
        setControl("glow",100);
        setControl("radius",18);
        await settle();
        check(peak(pixels(),W/2,y1+7*d,0)>48,"radius control");
        field("resetStroke").click();
        edit("y=3^x");
        report.halo = halo;
        report.exponential = [];
        let zoomSteps = 0;
        for (const steps of [0,5,10,18]) {
            while (zoomSteps < steps) { id("minus").click(); zoomSteps++; }
            await settle();
            const data = pixels();
            let maxError = 0;
            for (let y=0; y<H; y++) {
                for (let x=Math.floor(W*.75); x<W; x++) {
                    const i = 4*(y*W+x);
                    for (let k=0; k<3; k++) maxError = Math.max(maxError,Math.abs(data[i+k]-46));
                }
            }
            // Compare the steep branch against the inverse relation on every
            // sampled row. A blank canvas would also have zero background error.
            const scale = unit / 1.25**steps;
            let missingRows = 0;
            for (let row = 1; row < H*0.42; row++) {
                const ordinate = (H/2 - row - 0.5) / scale;
                const column = W/2 + scale * Math.log(ordinate) / Math.log(3);
                const center = Math.floor(column);
                let red = 0;
                for (let x = center-d; x <= center+d; x++)
                    red = Math.max(red,data[4*(row*W+x)]);
                if (red < 145) missingRows++;
            }
            report.exponential.push([steps,maxError,missingRows]);
            check(!missingRows,"exponential gaps at zoom step "+steps+" ("+missingRows+" rows)");
            check(maxError<=1,"exponential haze at zoom step "+steps+" (error "+maxError+")");
            check(peak(data,W/2,H/2-unit/1.25**steps,2*d)>145,"exponential lost its intercept");
        }
        id("home").click();
        edit("1/x=0");
        await settle();
        check(!bounds(),"false root on reciprocal pole");
        edit("y=1/x");
        await settle();
        const reciprocal = pixels();
        check(peak(reciprocal,W/2,H/2,2*d) <= 47 && peak(reciprocal,W/2+unit,H/2-unit) > 145,
            "reciprocal pole or missing branch");
        edit("y=floor(x)");
        await settle();
        const stairs = pixels();
        check(peak(stairs,W/2,H/2+unit/2)<50 && peak(stairs,W/2+unit/2,H/2)>145,"step bridge or missing tread");
        edit("y=100*x");
        await settle();
        check(bounds()?.[1] >= host.clientHeight - 4,"steep line clipped");
        {
            edit("(y-1)^2=0");
            await settle();
            check(peak(pixels(),W/2,y1)>145,"double root missing");
            edit("y=texture(tex0,vec2(0.5,0.5)).r");
            await settle();
            check(id("status").textContent==="Live" && peak(pixels(),W/2,H/2-unit*46/255,2*d)>145,"background sampler");
        }
        id("grid").click();
        const gallery = id("exampleList");
        const visibleExamples = () => [...gallery.querySelectorAll("button")].filter(b => b.getClientRects().length);
        const filterExamples = (topic, query) => {
            id("exampleTopic").value = topic;
            id("exampleTopic").dispatchEvent(new Event("change"));
            id("exampleSearch").value = query;
            id("exampleSearch").dispatchEvent(new Event("input"));
        };
        filterExamples("Piecewise", "");
        const pieces = visibleExamples();
        check(pieces.length === 5 && pieces.every(b => b.dataset.expression.includes("?")), "piecewise topic");
        filterExamples("Piecewise", "SQRT");
        check(visibleExamples().length===1 && visibleExamples()[0].dataset.expression.includes("sqrt"), "formula search");
        filterExamples("Piecewise", "missing");
        check(!visibleExamples().length && !id("noExamples").hidden,"empty examples result");
        filterExamples("", "wave superposition");
        check(visibleExamples().length === 1 && visibleExamples()[0].querySelector("span").textContent === "Sine and cosine",
            "older search term should find the renamed layers");
        filterExamples("", "piecewise");
        check(visibleExamples().length===5 && id("noExamples").hidden,"search by topic");
        filterExamples("", "");
        report.examples = {drawn:0, disabled:0, layered:0};
        const singles = [...gallery.querySelectorAll("[data-expression]")];
        check(singles.length===CartesExamples.flatMap(g=>g.items).filter(item=>item.source).length,"missing examples");
        for (const example of singles) {
            const source = example.dataset.expression;
            check(!example.disabled, "unavailable example " + source);
            // Cover the full gallery at 1x, plus each topic and all five pieces at 2x.
            if (d > 1 && !pieces.includes(example) && example !== example.parentElement.querySelector("button")) continue;
            example.click();
            await settle();
            check(input.value===source && example.getAttribute("aria-pressed")==="true", "load " + source);
            check(id("status").textContent === "Live" && bounds(), "example " + source);
            report.examples.drawn++;
        }
        id("functionsTab").click();
        id("search").value="atan2";
        id("search").dispatchEvent(new Event("input"));
        check(id("catalog").querySelectorAll(".row").length===1,"search");
        id("search").value="sin";
        id("search").dispatchEvent(new Event("input"));
        id("catalog").querySelector(".row button:last-child").click();
        await settle();
        check(input.value==="sin(x)" && bounds(),"function picker");
        id("samplesTab").click();
        edit("y=x^3");
        await settle();
        check(bounds() && id("status").textContent==="Live","cubic");
        // Compare actual pixels with an isolated circle and line. Disable the
        // grid so labels, axes and curves cannot mask a missing stroke.
        id("grid").click();
        id("home").click();
        edit("x^2+y^2=4");
        await settle();
        const rows = id("layers");
        const at = (image,x,y) => peak(image,W/2+x*unit,H/2-y*unit);
        const same = (a,b) => a.every((v,i) => v===b[i]);
        const circleAlone = pixels();
        id("addEquation").click();
        const second = rows.lastElementChild, line = field("equation",second);
        check(rows.children.length===2 && document.activeElement===line && !line.value,"add and focus a blank row");
        const secondColor = field("color",second).value;
        check(field("color").value==="#ffe633" && secondColor==="#59d9ff","initial palette colors");
        const ids = [...document.querySelectorAll("[id]")].map(el=>el.id);
        check(new Set(ids).size===ids.length,"duplicate control IDs");
        edit("y=x",true,line);
        await settle();
        const both = pixels();
        check(at(both,0,2)>145 && at(both,3,3)>145,"circle and line together");
        check(rows.firstElementChild === first && field("moveUp").disabled &&
            field("moveDown",second).disabled,"new equations must append in front");
        function rename(row, name, key="Enter") {
            field("rename",row).click();
            const editor = field("layerName",row);
            check(document.activeElement===editor,"name editor focus");
            editor.value = name;
            if (key) editor.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true}));
            else editor.blur();
        }
        rename(first,"  Orbit  ");
        rename(first,"discard","Escape");
        rename(second,"   ");
        check(field("layerTitle",second).textContent==="Equation 2","restore default name");
        rename(second,"Ray <b>α</b>",null);
        check(field("layerTitle").textContent==="Orbit" && field("layerTitle",second).textContent==="Ray <b>α</b>" &&
            !field("layerTitle",second).children.length && line.getAttribute("aria-label").includes("Ray"),"rename or cancel");
        rename(second,"Ray");
        await settle();
        check(same(pixels(),both) && line.value==="y=x" && input.value==="x^2+y^2=4","rename changed a curve");
        field("visible",second).click();
        await settle();
        check(same(pixels(),circleAlone),"hiding second row changed the circle");
        field("visible",second).click();
        field("visible").click();
        await settle();
        const lineAlone = pixels();
        check(at(lineAlone,0,2)<=47 && at(lineAlone,3,3)>145,"hide first layer");
        field("visible").click();
        edit("y=",true,line);
        edit("x^2+y^2=9");
        await settle();
        const updated = pixels();
        check(at(updated,0,3)>145 && at(updated,0,2)<=47 && at(updated,3,3)>145,"valid and invalid neighboring edits");
        check(line.getAttribute("aria-invalid")==="true" && input.getAttribute("aria-invalid")==="false","errors leaked");
        field("revert",second).click();
        check(line.value==="y=x" && input.value==="x^2+y^2=9","revert changed neighbor");
        edit("y=1",true,line);
        edit("y=-1",true,line);
        edit("x^2+y^2=4");
        await settle();
        const raced = pixels();
        check(at(raced,0,-1)>145 && at(raced,0,1)<=47 && at(raced,0,2)>145,"independent revisions");
        setControl("glow",0,second);
        await settle();
        const styles = pixels();
        check(peak(styles,W/2,H/2+unit+4*d,0)<=47 && peak(styles,W/2,H/2-2*unit+4*d,0)>48,"glow leaked");
        field("resetStroke",second).click();
        {
            edit("y=0");
            edit("y=texture(tex0,vec2(0.5,0.5)).r",true,line);
            await settle();
            const sampled = pixels();
            check(at(sampled,0,46/255)>145 && at(sampled,0,1)<=47,"tex0 sampled an earlier layer");
            edit("x^2+y^2=4");
        }
        line.focus();
        document.querySelector('[data-expression="y = 3^x"]').click();
        await settle();
        check(input.value==="x^2+y^2=4" && line.value==="y = 3^x","preset targeted wrong row");
        id("functionsTab").click();
        id("catalog").querySelector(".row button:last-child").click();
        await settle();
        check(input.value==="x^2+y^2=4" && line.value==="sin(x)","function targeted wrong row");
        id("samplesTab").click();
        edit("y=x",true,line);
        await settle();
        check(same(pixels(),both),"editing one row changed another");
        // Intercept the export link only in this probe. Include the axis overlay
        // when comparing a PNG of a styled scene to its live preview.
        async function checkExport(expected) {
            const click = HTMLAnchorElement.prototype.click;
            try {
                const exported = new Promise((resolve, reject) => {
                    HTMLAnchorElement.prototype.click = function () {
                        fetch(this.href).then(r => r.blob()).then(blob => createImageBitmap(blob)).then(resolve, reject);
                    };
                    setTimeout(() => reject(Error("PNG export timeout")), 5000);
                });
                id("download").click();
                const png = await exported;
                check(png.width === surface.width && png.height === surface.height, "export dimensions");
                check(same(pixels(png),expected),"export did not match the styled preview");
                report.png = [png.width, png.height];
                png.close();
            } finally {
                HTMLAnchorElement.prototype.click = click;
            }
        }
        await checkExport(both);
        function rgb(image,x,y) {
            const offset = 4*(Math.floor(H/2-y*unit)*W+Math.floor(W/2+x*unit));
            return Array.from(image.subarray(offset,offset+3));
        }
        function closeColor(actual,expected,message) {
            check(actual.every((v,i)=>Math.abs(v-expected[i])<=2),message+" ("+actual+")");
        }
        check(field("color").value==="#ffe633" && field("opacity",second).value==="100","style defaults");
        setControl("color","#14dca0");
        setControl("lineWidth",4);
        setControl("color","#f03c64",second);
        setControl("lineWidth",4,second);
        await settle();
        const beforeReorder = live();
        check(beforeReorder.length===2,"stale program after edit");
        const opaque = pixels();
        const circleColor = [20,220,160], lineColor = [240,60,100];
        closeColor(rgb(opaque,0,2),circleColor,"circle color");
        closeColor(rgb(opaque,3,3),lineColor,"line color");
        const haloRGB = rgb(opaque,0,7*d/unit);
        check(haloRGB[0]>haloRGB[1]+4,"glow did not follow line color");
        setControl("opacity",50,second);
        await settle();
        const half = pixels();
        closeColor(rgb(half,0,2),circleColor,"neighbor changed");
        closeColor(rgb(half,3,3),lineColor.map(v=>(v+46)/2),"line opacity");
        const overlap = rgb(half,Math.SQRT2,Math.SQRT2);
        closeColor(overlap,lineColor.map((v,i)=>(v+circleColor[i])/2),"overlap order");
        closeColor(rgb(half,0,7*d/unit),haloRGB.map(v=>(v+46)/2),"halo opacity");
        check(field("opacity",second).getAttribute("aria-valuetext")==="50%","opacity readout");
        // The very same line goes behind an opaque circle when moved UP.
        // Moving DOWN restores the translucent blend, including in PNGs.
        field("moveUp",second).click();
        await settle();
        const behind = pixels();
        const backRGB = rgb(behind,Math.SQRT2,Math.SQRT2);
        closeColor(backRGB,circleColor,"bottom circle must cover the line");
        check(rows.firstElementChild===second && field("moveUp",second).disabled &&
            field("moveDown").disabled && field("layerTitle",second).textContent==="Ray","move up");
        await checkExport(behind);
        line.focus();
        line.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",altKey:true,bubbles:true}));
        await settle();
        check(rows.lastElementChild===second && document.activeElement===line && same(pixels(),half),"Alt+Down did not bring the line forward");
        await checkExport(half);
        report.order={bottomCircle:backRGB,bottomLine:overlap};
        check(live().length===2 && beforeReorder.every(p=>gpu.isProgram(p)),
            "styling or moving a row replaced a program");
        id("grid").click();
        setControl("opacity",0,second);
        await settle();
        const withoutLine = pixels();
        field("visible",second).click();
        await settle();
        check(same(pixels(),withoutLine),"zero opacity still contributed light");
        field("visible",second).click();
        setControl("opacity",50,second);
        await settle();
        const gridStyled = pixels();
        let changedChannels = 0, largest = 0, sample;
        for (let y=0;y<H;y++) {
            // Outside the diagonal and its glow every grid and circle pixel
            // must remain identical, even after a second layer was composited.
            for (let x=0;x<W;x++) {
                if (Math.abs(x+y+1-(W+H)/2)<36*d) continue;
                const k=4*(y*W+x);
                for (let c=0;c<3;c++) {
                    const diff = Math.abs(gridStyled[k+c]-withoutLine[k+c]);
                    if (diff) changedChannels++;
                    if (diff > largest) {
                        largest = diff;
                        sample = [x,y,c,withoutLine[k+c],gridStyled[k+c]];
                    }
                }
            }
        }
        check(!changedChannels,"unrelated pixels changed "+JSON.stringify({changedChannels,largest,sample}));
        await checkExport(pixels(surface,true));
        edit("y=",true,line);
        await settle();
        check(same(pixels(),gridStyled),"invalid edit lost styles");
        function dragRow(row,target,after,cancel=false) {
            const grip=field("grip",row);
            const box=target.getBoundingClientRect();
            const options={pointerId:7,pointerType:"touch",isPrimary:true,bubbles:true,
                clientX:box.left+14,clientY:after ? box.bottom-2 : box.top+2};
            grip.dispatchEvent(new PointerEvent("pointerdown",options));
            window.dispatchEvent(new PointerEvent("pointermove",options));
            check(target.dataset.drop === (after ? "after" : "before"),"drag position");
            window.dispatchEvent(new PointerEvent(cancel?"pointercancel":"pointerup",options));
            check(!target.dataset.drop,"stale drag indicator");
        }
        dragRow(second,first,false,true);
        check(rows.lastElementChild===second,"canceling drag reordered layers");
        dragRow(second,first,false);
        await settle();
        check(rows.firstElementChild===second && line.value==="y=" && line.getAttribute("aria-invalid")==="true" &&
            field("color",second).value==="#f03c64" && field("opacity",second).value==="50","drag lost the draft or style");
        closeColor(rgb(pixels(),Math.SQRT2,Math.SQRT2),circleColor,"dragging up must send backward");
        field("visible",second).click();
        dragRow(second,first,true);
        await settle();
        check(rows.lastElementChild===second && same(pixels(),withoutLine),"drag changed hidden state");
        field("visible",second).click();
        await settle();
        check(same(pixels(),gridStyled),"dragging down did not restore the original stack");
        field("revert",second).click();
        field("resetStroke",second).click();
        check(field("color").value==="#14dca0" && field("color",second).value===secondColor &&
            field("opacity",second).value==="100","row-local style reset");
        field("resetStroke").click();
        id("grid").click();
        await settle();
        check(same(pixels(),both),"reset did not restore original rendering");
        report.styles = {overlap,haloRGB,png:true};
        // Exercise the actual Add button, including wraparound and a reset after moving.
        for (let i=0; i<10; i++) id("addEquation").click();
        const batch = [...rows.children];
        const colors = batch.map(row => field("color",row).value);
        check(new Set(colors.slice(0,10)).size===10 && colors[10]==="#ffe633" && colors[11]===secondColor,
            "ten distinct colors must repeat in creation order");
        report.palette = colors;
        const eleventh = batch[10];
        field("moveUp",eleventh).click();
        setControl("color","#123456",eleventh);
        field("resetStroke",eleventh).click();
        check(field("color",eleventh).value===colors[0] && field("color",batch[9]).value===colors[9],
            "moving or resetting a row changed its palette assignment");
        for (const row of batch.slice(2)) field("remove",row).click();
        edit("y=-x",false,line);
        field("moveDown").click();
        await new Promise(resolve => setTimeout(resolve,220));
        await settle();
        check(rows.firstElementChild===second && line.value==="y=-x" && at(pixels(),3,-3)>145 &&
            field("layerTitle").textContent==="Orbit","pending edit was lost during move");
        edit("y=5",false,line);
        field("remove",second).click();
        await new Promise(resolve => setTimeout(resolve,200));
        await settle();
        check(rows.children.length===1 && same(pixels(),circleAlone),"pending edit survived removal");
        id("addEquation").click();
        const next = rows.lastElementChild;
        check(field("color",next).value===colors[2],"removing rows interrupted the color cycle");
        // Match the reference line's style for the pixel comparison below.
        setControl("color",secondColor,next);
        edit("y=x",true,field("equation",next));
        field("remove").click();
        await settle();
        check(rows.children.length===1 && same(pixels(),lineAlone),"removing circle changed line");
        field("remove",next).click();
        await settle();
        check(rows.children.length===1 && !bounds() && id("download").disabled,"empty graph or stale export");
        check(live().length===0,"program survived removal of final row");
        report.layers = "independent";
        id("grid").click();
        frameElement.width = "390";
        frameElement.height = "780";
        await settle();
        document.querySelector("[data-expression]").click();
        await settle();
        circle("phone");
        check(gallery.clientHeight > 0 && gallery.scrollWidth<=gallery.clientWidth,"phone gallery overflow");
        const original = rows.firstElementChild;
        const scenes = CartesExamples.flatMap(g=>g.items).filter(item=>item.layers);
        filterExamples("Layered graphs", "");
        check(visibleExamples().length===scenes.length, "missing layered examples");
        for (const [index, button] of visibleExamples().entries()) {
            button.click();
            await settle();
            const layers = scenes[index].layers;
            check(rows.children.length===layers.length+1 && rows.firstElementChild===original &&
                field("equation",original).value==="x^2 + y^2 = 4" && id("status").textContent==="Live","preserve existing scene");
            const added = [...rows.children].slice(1);
            for (const [i,row] of added.entries()) {
                const layer = layers[i];
                check(field("layerTitle",row).textContent===layer.name && field("equation",row).value===layer.source,
                    "layer name or order");
                for (const control of ["color","opacity","lineWidth","glow","radius"]) {
                    const input = field(control,row);
                    check(input.value===String(layer[control] ?? input.defaultValue),"layer " + control);
                }
            }
            check(added.at(-1).classList.contains("active"),"front row selection");
            for (const row of added) field("remove",row).click();
            await settle();
            circle("after layered example");
            report.examples.layered++;
        }
        filterExamples("", "");
        id("addEquation").click();
        const phoneRow = rows.lastElementChild;
        edit("y=x",true,field("equation",phoneRow));
        field("stroke",phoneRow).open = true;
        await settle();
        check(bounds()[0] > host.clientWidth-5 && rows.children.length===2,"phone overlay");
        rename(phoneRow,"A very long curve name ".repeat(12));
        dragRow(phoneRow,rows.firstElementChild,false);
        check(rows.firstElementChild===phoneRow && id("sidebar").scrollWidth<=id("sidebar").clientWidth,"phone row overflow");
        field("remove",phoneRow).click();
        await settle();
        check(id("split").getAttribute("aria-orientation") === "horizontal", "narrow layout");
        check(document.documentElement.scrollWidth <= innerWidth && id("sidebar").scrollWidth <= id("sidebar").clientWidth, "horizontal overflow");
        id("plot").style.display = "none";
        await settle();
        id("plot").style.display = "";
        await settle();
        circle("reopen");
        {
            delete gpu.linkProgram;
            delete gpu.drawArrays;
            const gl = gpu;
            check(gl && gl.getError() === gl.NO_ERROR, "WebGL error");
            if (d === 1) {
                const failures = [];
                report.compiled = 0;
                const contours = ["y=2*ln(x-1)-3","1-2/(x+3)=y","y=-ln(x)/2","y-3=5/(x+1)",
                    "ln(x)+1=0","y=x^-1","pow(x,-1)","y=1/(1/x)","y=exp(log(x))",
                    "x>0 && log(x)>0 ? log(x) : 0","x<0 ? -sqrt(-x) : sqrt(x)",
                    "1/(x-1)+1/(1-x)","x<0 ? (x < -1 ? -2 : -1) : 1/(x-1)"]
                    .map(example=>({name:example,example}));
                for (const {name,example} of [...CartesEquation.catalog,...contours]) {
                    const env={createShader:(vert,frag)=>({vert,frag})};
                    const equation=CartesEquation.compile(example);
                    const field=equation.contour ?? equation;
                    const drawer=new EquationDrawer(env,field.glsl);
                    drawer.compileShader(field.branch);
                    const program=gl.createProgram();
                    for (const [stage,src] of [[gl.VERTEX_SHADER,drawer.shader.vert],[gl.FRAGMENT_SHADER,drawer.shader.frag]]) {
                        const part=gl.createShader(stage);
                        gl.shaderSource(part,src);
                        gl.compileShader(part);
                        gl.attachShader(program,part);
                        gl.deleteShader(part);
                    }
                    gl.linkProgram(program);
                    if (gl.getProgramParameter(program,gl.LINK_STATUS)) report.compiled++;
                    else failures.push(name+": "+gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join(" "));
                    gl.deleteProgram(program);
                }
                check(!failures.length,failures.join(" / "));
            }
        }
        // A cached page must keep its state. A real teardown must release it.
        window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
        check(rows.children.length===1 && surface.isConnected,"cached page lost editor");
        check(live().length===1,"expected one remaining live program");
        // Exercise project controls in the narrow layout.
        // Capture the browser's actual download Blob without touching the runner's disk.
        const starter = file => id("starters").querySelector('[data-project="' + file + '"]');
        const openExample = async button => {
            id("projects").click();
            check(button.scrollWidth <= button.clientWidth + 1, "Project button overflow");
            button.click();
            await settle();
            if (id("replaceProject").open) id("replaceNow").click();
            await settle();
        };
        await openExample(starter("SumOfTwoSines.cartes"));
        check(rows.children.length === 3 && id("currentTitle").textContent === "Sum of two sines" && bounds(),
            "Sum of two sines did not render");
        edit("y = sin(7*x) + sin(8*x)", true, field("equation", rows.lastElementChild));
        field("visible", rows.children[1]).click();
        id("grid").click();
        id("plus").click();
        await settle();
        const editedPixels = pixels();
        const save = async (confirmed, title = "Sines-7-8") => {
            id("saveProject").click();
            check(id("projectSave").open, "could not start a project export");
            id("projectName").value = title;
            const click = HTMLAnchorElement.prototype.click;
            let url;
            try {
                HTMLAnchorElement.prototype.click = function () { url = this.href; };
                id("saveForm").requestSubmit();
            } finally { HTMLAnchorElement.prototype.click = click; }
            check(url && id("verifySave").open, "missing download confirmation");
            if (confirmed) id("confirmSave").click();
            else id("verifySave").close();
            await settle();
            return (await fetch(url)).text();
        };
        const raw = await save(false);
        id("projects").click();
        starter("CircleAndLines.cartes").click();
        await settle();
        check(id("replaceProject").open && !id("dirtyDot").hidden, "download click lost unsaved edits");
        id("replaceProject").close();
        check(await save(true) === raw && id("dirtyDot").hidden, "confirmed export changed project");
        await openExample(starter("CircleAndLines.cartes"));
        check(rows.children.length === 3 && field("visible", rows.lastElementChild).getAttribute("aria-pressed") === "false",
            "hidden tangent missing");
        const drop = async text => {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(new File([text], "Sines-7-8.cartes"));
            document.dispatchEvent(new DragEvent("drop", {dataTransfer, cancelable:true}));
            await settle();
        };
        await drop("{");
        check(id("projectError").open && id("currentTitle").textContent === "Circle and lines", "bad file changed project");
        id("projectError").close();
        await drop(raw);
        check(id("currentTitle").textContent === "Sines-7-8" && rows.children.length === 3 &&
            id("grid").getAttribute("aria-pressed") === "false" && same(editedPixels, pixels()), "project pixels changed");
        check(await save(true) === raw, "project data changed after import");
        report.project = "saved, reopened, compared pixels and data";
        report.starters = [];
        for (const button of id("starters").children) {
            const original = JSON.parse(CartesProjectExamples[button.dataset.project]);
            await openExample(button);
            check(id("currentTitle").textContent === original.title &&
                button.querySelector("b").textContent === original.title, "Starter label mismatch");
            check(bounds() && rows.children.length === original.layers.length, original.title + " did not render");
            const copy = JSON.parse(await save(true, original.title));
            check(JSON.stringify(copy.view) === JSON.stringify(original.view) &&
                copy.layers.every((layer, j) => Object.keys(layer).every(k => layer[k] === original.layers[j][k])),
                original.title + " changed on open");
            if (button.dataset.project === "StepsAndRamps.cartes") {
                const before = pixels();
                await openExample(starter("UnitCircle.cartes"));
                const files = new DataTransfer();
                files.items.add(new File([JSON.stringify(copy)], button.dataset.project));
                id("projectInput").files = files.files;
                id("projectInput").dispatchEvent(new Event("change"));
                await settle();
                check(id("currentTitle").textContent === original.title && same(before,pixels()),
                    "Steps and ramps changed after file input");
                const again = JSON.parse(await save(true, original.title));
                check(JSON.stringify(again) === JSON.stringify(copy), "Lost layer style or camera");
                report.stepsReopened = true;
            }
            report.starters.push(original.title);
        }
        await openExample(starter("UnitCircle.cartes"));
        const switchMode=async value=>{
            id("renderMode").value=value;
            id("renderMode").dispatchEvent(new Event("change"));
            await settle();
            check(!id("renderTools").hasAttribute("data-fallback"),id("drawCount").title);
            check(bounds(),"Empty "+value+" image");
        };
        await switchMode("single");
        await switchMode("rgba");
        if (d===1) {
            const before=pixels();
            id("compareLayers").click();
            for (let i=0;i<500 && id("comparisonResults").hidden;i++) await frame();
            check(id("timings").rows.length===3,id("comparisonStatus").textContent);
            const reportFile=await (await fetch(id("saveReport").href)).json();
            check(reportFile.results.length===3 && reportFile.frames===20,"Missing profile");
            check([...id("timings").querySelectorAll("a")].every(a=>a.href.startsWith("data:image/png;")),"PNG capture");
            id("otherGlow").click();
            for (let i=0;i<500 && id("comparisonResults").hidden;i++) await frame();
            check(!id("comparisonResults").hidden,id("comparisonStatus").textContent);
            const off=await (await fetch(id("saveReport").href)).json();
            check(off.glow==="disabled" && off.results[1].draws===1,"Did not switch off glow");
            id("comparison").close();
            await settle();
            check(id("renderMode").value==="rgba" && same(before,pixels()),"Comparison changed graph");
            report.compared=true;
        }
        id("compareLayers").click();
        id("comparison").close();
        await settle();
        await switchMode("individual");
        window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:false}));
        check(!rows.children.length && !surface.isConnected,"page teardown left editor nodes");
        {
            check(live().length===0,"page teardown left equation programs");
            for (const [fbo,texture] of masks) {
                check(!gpu.isFramebuffer(fbo) && !gpu.isTexture(texture),"page teardown left mask");
            }
            report.released = {programs:programs.length,masks:masks.size};
        }
        report.complete = true;
    }

    addEventListener("load", async () => {
        try { await run(); }
        catch (error) { report.errors.push(String(error)); }
        await fetch(endpoint, {method:"POST", body:JSON.stringify(report)});
    });
})();
