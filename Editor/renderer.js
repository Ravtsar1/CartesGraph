// Adapter for p5 1.9.3. The editor supplies the camera and schedules frames.
// Only validated, generated shader bodies reach FormulaDrawer.
const CartesRenderer = (() => {
    function webgl(host) {
        return new Promise((resolve, reject) => {
            new p5(p => {
                let drawFrame = () => {};
                p.setup = () => {
                    try {
                        p.pixelDensity(1);
                        const canvas = p.createCanvas(1, 1, p.WEBGL);
                        p.noLoop();
                        const gl = p.drawingContext;
                        const camera = new CoordinateHandler(p);
                        camera.setup(canvas);
                        function prepare(equation) {
                            const drawer = new FormulaDrawer(p, equation.glsl, {
                                funcMode: 2,
                                colorIntersect: [0.012, 0.506, 0.44, 1.0],
                                colorPlus: [0, 0, 0, 0],
                                colorMinus: [0.024, 0.557, 0.463, 0.073]
                            });
                            drawer.compileShader();
                            const shader = drawer.shader;
                            // p5 compiles lazily. Check the actual program before swapping.
                            const dispose = () => {
                                if (shader._glProgram) gl.deleteProgram(shader._glProgram);
                                if (shader._vertShader && shader._vertShader !== -1) gl.deleteShader(shader._vertShader);
                                if (shader._fragShader && shader._fragShader !== -1) gl.deleteShader(shader._fragShader);
                            };
                            try {
                                if (!shader.init() || !gl.getProgramParameter(shader._glProgram, gl.LINK_STATUS)) {
                                    throw new Error("Shader did not link.");
                                }
                            } catch (error) {
                                dispose();
                                throw error;
                            }
                            return {drawer, dispose};
                        }
                        resolve({
                            name: "WebGL", camera, element: canvas.elt, prepare,
                            resize(w, h, density) {
                                if (p.pixelDensity() !== density) p.pixelDensity(density);
                                p.resizeCanvas(w, h, true);
                            },
                            paint(prepared) {
                                drawFrame = () => {
                                    p.background(255);
                                    prepared?.drawer.drawOn(camera);
                                };
                                p.redraw();
                            },
                            dispose() { p.remove(); }
                        });
                    } catch (error) { reject(error); }
                };
                p.draw = () => drawFrame();
            }, host);
        });
    }

    // Keep the HTML usable on machines without WebGL. Sample a bounded grid
    // only on edits and viewport changes, never in a continuous animation loop.
    function software(host) {
        const element = document.createElement("canvas");
        host.replaceChildren(element);
        const ctx = element.getContext("2d");
        const size = {width: 1, height: 1};
        const camera = new CoordinateHandler(size);
        camera.setup(element);
        return {
            name: "Canvas 2D", camera, element,
            resize(w, h, density) {
                Object.assign(size, {width: w, height: h});
                element.width = w * density;
                element.height = h * density;
                element.style.width = w + "px";
                element.style.height = h + "px";
                ctx.setTransform(density, 0, 0, density, 0, 0);
            },
            prepare: equation => ({...equation, dispose() {}}),
            paint(prepared) {
                const {width, height} = size;
                ctx.fillStyle = "white";
                ctx.fillRect(0, 0, width, height);
                if (!prepared) return;
                const [xMin, xMax, yMin, yMax] = camera.getMinMaxVal();
                const step = Math.max(2, Math.ceil(Math.sqrt(width * height / 110000)));
                const sample = (x, y) => prepared.residual(xMin + x / width * (xMax - xMin),
                    yMax - y / height * (yMax - yMin));
                const previous = new Float64Array(Math.ceil(width / step) + 1);
                for (let i = 0; i < previous.length; i++) previous[i] = sample(i * step, 0);
                ctx.beginPath();
                ctx.strokeStyle = "#038170";
                ctx.fillStyle = "#ecf7f5";
                ctx.lineWidth = 2.9;
                ctx.lineCap = "round";
                for (let y = 0; y < height; y += step) {
                    let a = previous[0], d = sample(0, y + step);
                    previous[0] = d;
                    for (let i = 1; i < previous.length; i++) {
                        const x = (i - 1) * step;
                        const b = previous[i], c = sample(x + step, y + step);
                        previous[i] = c;
                        if (a < 0) ctx.fillRect(x, y, step, step);
                        const points = [];
                        if ((a < 0) !== (b < 0)) points.push([x + step * a/(a-b), y]);
                        if ((b < 0) !== (c < 0)) points.push([x + step, y + step * b/(b-c)]);
                        if ((c < 0) !== (d < 0)) points.push([x + step * d/(d-c), y + step]);
                        if ((d < 0) !== (a < 0)) points.push([x, y + step * a/(a-d)]);
                        for (let j = 0; j < points.length; j += 2) {
                            if (points[j].every(Number.isFinite) && points[j+1].every(Number.isFinite)) {
                                ctx.moveTo(...points[j]);
                                ctx.lineTo(...points[j+1]);
                            }
                        }
                        a = b;
                        d = c;
                    }
                }
                ctx.stroke();
            },
            dispose() { element.remove(); }
        };
    }

    async function mount(host) {
        if (typeof p5 !== "undefined") {
            try { return await webgl(host); }
            catch (error) { console.warn("WebGL unavailable. Using Canvas 2D.", error); }
        }
        return software(host);
    }

    // Draw text and grid lines in logical pixels, independently of the p5 filter.
    function decorate(canvas, camera, density, grid) {
        const w = canvas.width / density, h = canvas.height / density;
        const ctx = canvas.getContext("2d");
        ctx.setTransform(density, 0, 0, density, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const [x0, x1, y0, y1] = camera.getMinMaxVal();
        const sx = w / (x1 - x0), sy = h / (y1 - y0);
        const originX = -x0 * sx, originY = y1 * sy;
        const step = 78 / Math.min(sx, sy);
        const decade = 10 ** Math.floor(Math.log10(step));
        const major = decade * [1, 2, 5, 10].find(k => k * decade >= step);
        const divisions = major / decade === 2 ? 4 : 5;
        const minor = major / divisions;
        const snap = v => (Math.round(v * density) + 0.5) / density;
        const ticks = (from, to, fn) => {
            const first = Math.ceil(from / minor);
            const count = Math.floor(to / minor) - first + 1;
            for (let i = 0; i < count; i++) fn(first + i);
        };
        const vline = x => { ctx.moveTo(snap(x), 0); ctx.lineTo(snap(x), h); };
        const hline = y => { ctx.moveTo(0, snap(y)); ctx.lineTo(w, snap(y)); };
        if (grid) {
            for (const bold of [false, true]) {
                ctx.beginPath();
                ctx.strokeStyle = bold ? "rgba(62,99,103,.20)" : "rgba(62,99,103,.077)";
                ctx.lineWidth = 1;
                const show = i => i !== 0 && (i % divisions === 0) === bold;
                ticks(x0, x1, i => { if (show(i)) vline(originX + i * minor * sx); });
                ticks(y0, y1, i => { if (show(i)) hline(originY - i * minor * sy); });
                ctx.stroke();
            }
        }
        ctx.beginPath();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "rgba(28,58,58,.74)";
        vline(originX);
        hline(originY);
        ctx.stroke();

        const fmt = n => String(Number(n.toPrecision(7))).replace("-", "−");
        const yLabel = Math.max(15, Math.min(h - 12, originY + 17));
        const xLabel = Math.max(44, Math.min(w - 10, originX - 10));
        ctx.font = "12px Segoe UI, sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#4c6363";
        ctx.textAlign = "center";
        ticks(x0, x1, i => {
            if (i && i % divisions === 0) ctx.fillText(fmt(i * minor), originX + i * minor * sx, yLabel);
        });
        ctx.textAlign = "right";
        ticks(y0, y1, i => {
            if (i && i % divisions === 0) ctx.fillText(fmt(i * minor), xLabel, originY - i * minor * sy);
        });
        if (originX >= 0 && originX <= w && originY >= 0 && originY <= h) {
            ctx.fillText("0", originX - 9, originY + 16);
            ctx.beginPath();
            ctx.arc(originX, originY, 2.7, 0, Math.PI * 2);
            ctx.fillStyle = "#304c4b";
            ctx.fill();
        }
        ctx.font = "italic 17px Georgia, serif";
        ctx.fillText("x", w - 10, originY - 13);
        ctx.fillText("y", originX + 20, 14);
    }
    return {mount, decorate};
})();
