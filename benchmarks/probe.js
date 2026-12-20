// Injected only into the five test pages, just before each sketch starts.
// Collect timings before readbacks, input or resize checks disturb the scene.
(() => {
    const endpoint = document.currentScript.dataset.result;
    const paired = document.currentScript.hasAttribute("data-paired");
    const views = [];
    const layers = new Map();
    const multi = location.pathname.endsWith("multCanvasEx.html");
    const report = { browser: navigator.userAgent, errors: [], samples: [], shaderMs: 0, programs: 0 };
    const round = n => Math.round(n * 10) / 10;
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    let sent = false;
    function finish(error) {
        if (sent) return;
        sent = true;
        if (error) report.errors.push(String(error));
        fetch(endpoint, { method: "POST", body: JSON.stringify(report) });
    }
    window.addEventListener("error", e => finish(e.message || "Resource loading error"));
    window.addEventListener("unhandledrejection", e => finish(e.reason));
    const logError = console.error;
    console.error = (...args) => {
        if (report.errors.length < 5) report.errors.push(args.join(" ").slice(0, 300));
        logError(...args);
    };
    setTimeout(() => finish("Sketch timeout"), 75000);

    const setup = CoordinateHandler.prototype.setup;
    CoordinateHandler.prototype.setup = function (...args) {
        if (!views.includes(this)) views.push(this);
        return setup.apply(this, args);
    };
    // p5 initializes programs lazily. Include all first-time shader init calls,
    // including p5's own programs, up to the first completed frame.
    const init = p5.Shader.prototype.init;
    p5.Shader.prototype.init = function (...args) {
        if (this._glProgram) return init.apply(this, args);
        const start = performance.now();
        const result = init.apply(this, args);
        report.shaderMs += performance.now() - start;
        report.programs++;
        if (!result) finish("Shader initialization failed");
        return result;
    };
    for (const Drawer of [typeof FormulaDrawer === "function" && FormulaDrawer,
        typeof ScalarFieldDrawer === "function" && ScalarFieldDrawer].filter(Boolean)) {
        const draw = Drawer.prototype.drawOn;
        Drawer.prototype.drawOn = function (view) {
            layers.set(this, view);
            return draw.call(this, view);
        };
    }

    function stats(values) {
        const sorted = values.slice().sort((a, b) => a - b);
        const n = sorted.length;
        const median = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2;
        return [n, round(median), round(sorted[Math.ceil(0.95 * n) - 1])];
    }

    const camera = view => [view.centreX, view.centreY, view.sideLength];
    function checkGestures(view) {
        const p = view.env;
        const others = () => JSON.stringify(views.filter(v => v !== view).map(camera));
        const before = others();
        const [x, y, span] = camera(view);
        const box = p.canvas.getBoundingClientRect();
        const send = (type, delta = 0) => {
            const Event = type === "wheel" ? WheelEvent : MouseEvent;
            p.canvas.dispatchEvent(new Event(type, { bubbles: true, deltaY: -100,
                clientX: box.left + 100 + delta, clientY: box.top + 80 + delta }));
            for (const v of views) {
                v.env.redraw();
                // Manual redraw skips p5's end-of-frame pointer bookkeeping.
                v.env._updateMouseCoords();
            }
        };
        send("mousemove");
        send("mousedown");
        send("mousemove", 16);
        send("mouseup", 16);
        const pan = view.centreX !== x && view.centreY !== y;
        send("wheel", 16);
        const zoom = view.sideLength < span;
        if (!pan || !zoom || before !== others()) report.errors.push("Pan, zoom or isolation failed");
        return [pan, zoom, before === others()];
    }

    // Read back the actual WebGL uniform values after p5 applies the filter.
    function dimensions(layer) {
        const gl = layer.env.drawingContext;
        const program = layer.shader._glProgram;
        return ["windowWidth", "windowHeight"].map(key =>
            gl.getUniform(program, gl.getUniformLocation(program, key)));
    }

    // Sample the two visible branches on the horizontal axis at two known
    // animation phases. Run only after timing, since readPixels synchronizes GL.
    function checkArcs(view) {
        const p = view.env;
        const gl = p.drawingContext;
        return [1, 20].map(frameNumber => {
            p.frameCount = frameNumber - 1;
            p.redraw();
            const radius = 2 + Math.sin(p.frameCount / 50);
            return [-radius, radius].map(x => {
                const [cx, cy] = view.convertUnitPos2PixPos(x, 0);
                const patch = new Uint8Array(9 * 9 * 4);
                gl.readPixels(cx - 4, cy - 4, 9, 9, gl.RGBA, gl.UNSIGNED_BYTE, patch);
                for (let i = 0; i < patch.length; i += 4) {
                    if (patch[i] > 235 && patch[i + 1] > 200 && patch[i + 2] < 100) return cx;
                }
                report.errors.push("Missing circle arc at x=" + cx);
                return null;
            });
        });
    }

    function resize(view, layer) {
        const p = view.env;
        const results = [];
        for (const density of [1, 2]) {
            p.pixelDensity(density);
            p.resizeCanvas(480, 270, true);
            view.setup(view.p5Canvas, 1, -1, 4);
            p.redraw();
            const landscape = dimensions(layer);
            p.resizeCanvas(270, 480, true);
            p.redraw();
            const portrait = dimensions(layer);
            const scale = [view.convertUnit2PixX(1), view.convertUnit2PixY(1)].map(round);
            const target = p.createFramebuffer({ width: 120, height: 90, density });
            target.draw(() => layer.drawOn(view));
            const offscreen = dimensions(layer);
            target.remove();
            p.resizeCanvas(480, 270, true);
            view.setup(view.p5Canvas, 1, -1, 4, 1.5);
            p.resizeCanvas(270, 480, true);
            p.redraw();
            const [left, right] = view.getMinMaxVal();
            results.push({ density, landscape, portrait, scale, offscreen, fixedSpan: right - left });
        }
        return results;
    }

    async function measure() {
        while (views.length < (multi ? 4 : 1) || views.some(v => !v.env.frameCount)) await frame();
        report.firstFrame = round(performance.now());
        p5.Shader.prototype.init = init;
        report.shaderMs = round(report.shaderMs);
        const gl = views[0].env.drawingContext;
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        report.renderer = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        report.sizes = views.map(({ env: p }) => [p.width, p.height, p.pixelDensity()]);
        const warm = performance.now();
        while (performance.now() - warm < 5000) await frame();
        const all = [];
        let last = await frame();
        for (let i = 0; i < (paired ? 1 : 3); ++i) {
            const values = [];
            const start = last;
            while (last - start < 10000) {
                const now = await frame();
                values.push(now - last);
                last = now;
            }
            report.samples.push(stats(values));
            all.push(...values);
        }
        report.pooled = stats(all);
        for (const v of views) v.env.noLoop();
        report.frames = views.map(v => v.env.frameCount);
        if (paired) return finish();
        if (location.pathname.endsWith("formulaEx.html")) report.arcs = checkArcs(views[0]);
        report.gestures = views.map(checkGestures);
        if (layers.size) {
            report.demoUniforms = Array.from(layers.keys(), dimensions);
            const [layer, view] = Array.from(layers).at(-1);
            const others = () => views.filter(v => v !== view).map(v => v.getMinMaxVal());
            const before = JSON.stringify(others());
            report.resize = resize(view, layer);
            if (JSON.stringify(others()) !== before) report.errors.push("Resize moved another camera");
        }
        for (const v of views) {
            const code = v.env.drawingContext.getError();
            if (code) report.errors.push("WebGL " + code);
        }
        finish();
    }
    measure().catch(finish);
})();
