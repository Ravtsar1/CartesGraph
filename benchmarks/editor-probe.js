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
        const input = id("equation");
        const host = id("surface"), surface = host.querySelector("canvas");
        const d = report.density;
        function edit(value, enter = true) {
            input.value = value;
            input.dispatchEvent(new Event("input", {bubbles:true}));
            if (enter) input.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter"}));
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
                    if (rgba[i] < 145 || rgba[i+1] - rgba[i+2] < 75) continue;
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
        check(input.getAttribute("aria-invalid") === "true" && id("feedback").textContent.includes("Column 7"), "missing error");
        check(id("highlight").querySelector("mark")?.textContent === "=", "error location");
        check(JSON.stringify(bounds()) === JSON.stringify(larger), "invalid edit changed the last valid plot");
        id("revert").click();
        check(input.value === "x^2+y^2=9", "restore");
        edit("x=1");
        edit("x=");
        edit("x^2+y^2=4");
        await settle();
        check(input.getAttribute("aria-invalid") === "false" && Math.abs(circle("rapid")[0] - start[0]) < 3, "stale edit");
        id("visible").click();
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
        report.grid=gridPixels();
        check(report.grid.dark>1000 && report.grid.major>100 && report.grid.minor>100,"original grid palette missing");
        id("grid").click();
        await settle();
        check(gridPixels().major===0,"grid toggle did not affect render surface");
        id("visible").click();
        check(id("grid").getAttribute("aria-pressed") === "false", "grid");
        id("grid").click();
        id("split").dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowRight"}));
        await settle();
        const resized = circle("sidebar");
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
        for (const example of document.querySelectorAll("[data-expression]")) {
            example.click();
            await settle();
            check(id("status").textContent === "Live" && bounds(), "example " + example.dataset.expression);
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
        // Intercept only the test page's export link and decode the generated PNG.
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
            report.png = [png.width, png.height];
            png.close();
        } finally {
            HTMLAnchorElement.prototype.click = click;
        }
        frameElement.width = "390";
        frameElement.height = "780";
        await settle();
        document.querySelector("[data-expression]").click();
        await settle();
        circle("phone");
        check(id("split").getAttribute("aria-orientation") === "horizontal", "narrow layout");
        check(document.documentElement.scrollWidth <= innerWidth && id("sidebar").scrollWidth <= id("sidebar").clientWidth, "horizontal overflow");
        id("plot").style.display = "none";
        await settle();
        id("plot").style.display = "";
        await settle();
        circle("reopen");
        if (report.engine === "WebGL 2") {
            const gl = surface.getContext("webgl2") || surface.getContext("webgl");
            check(gl && gl.getError() === gl.NO_ERROR, "WebGL error");
            if (d === 1) {
                const failures = [];
                report.compiled = 0;
                for (const {name,example} of CartesEquation.catalog) {
                    const env={createShader:(vert,frag)=>({vert,frag})};
                    const drawer=new EquationDrawer(env,CartesEquation.compile(example).glsl);
                    drawer.compileShader();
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
        report.complete = true;
    }

    addEventListener("load", async () => {
        try { await run(); }
        catch (error) { report.errors.push(String(error)); }
        await fetch(endpoint, {method:"POST", body:JSON.stringify(report)});
    });
})();
