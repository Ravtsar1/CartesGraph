// Adapter for p5 1.9.3. The editor supplies the camera and schedules frames.
// Only validated, generated shader bodies reach FormulaDrawer.
const CartesRenderer = (() => {
    async function mount(host) {
        if (typeof p5 !== "function") throw new Error("The p5.js runtime is missing.");
        return new Promise((resolve, reject) => {
            new p5(p => {
                let drawFrame = () => {};
                p.setup = () => {
                    try {
                        p.pixelDensity(1);
                        p.setAttributes("antialias", false);
                        const canvas = p.createCanvas(1, 1, p.WEBGL);
                        p.noLoop();
                        const gl = p.drawingContext;
                        const camera = new CoordinateHandler(p);
                        if (typeof WebGL2RenderingContext === "undefined" || !(gl instanceof WebGL2RenderingContext)) {
                            throw new Error("The expression renderer requires WebGL 2.");
                        }
                        camera.setup(canvas);
                        camera.gridShader = p.createShader(CartesGrid.vertex, CartesGrid.fragment);
                        if (!camera.gridShader.init() || !gl.getProgramParameter(camera.gridShader._glProgram, gl.LINK_STATUS)) {
                            throw new Error("Grid shader failed to link.");
                        }
                        function link(shader) {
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
                            return dispose;
                        }
                        const blurShader = p.createShader(EquationDrawer.vertex, CartesBloom.filter);
                        const disposeBlur = link(blurShader);
                        const bloom = CartesBloom.create(gl, blurShader._glProgram);
                        const grouped = CartesLayerPass.create(gl,bloom,fragment=>{
                            const shader = p.createShader(EquationDrawer.vertex,fragment);
                            const dispose = link(shader);
                            return {program:shader._glProgram,dispose};
                        });
                        function prepare(equation) {
                            const field = equation.contour ?? equation;
                            const drawer = new EquationDrawer(p, field.glsl);
                            drawer.compileShader(field.branch);
                            const dispose = link(drawer.shader);
                            const samplesGrid = gl.getUniformLocation(drawer.shader._glProgram, "tex0") !== null;
                            return {field, drawer, dispose, samplesGrid, profile:equation.profile};
                        }
                        resolve({
                            name: "WebGL 2", camera, element: canvas.elt, prepare, clearGroups:grouped.clear,
                            resize(w, h, density) {
                                if (p.pixelDensity() !== density) p.pixelDensity(density);
                                p.resizeCanvas(w, h, true);
                            },
                            paint(layers, grid, markers = true, mode = "individual", probe) {
                                const stats={requested:mode,mode,links:0,compileMs:0,groups:layers.length,
                                    copies:0,draws:0,coverage:0,blur:0,composite:0,combined:0};
                                function background() {
                                    p.clear();
                                    p.background(0.18 * 255);
                                    if (grid) {
                                        camera.updateGridUniforms();
                                        camera.drawGrid();
                                    }
                                    bloom.beginFrame(layers.some(({prepared})=>prepared.samplesGrid));
                                }
                                drawFrame = () => {
                                    background();
                                    const bounds=camera.getMinMaxVal();
                                    const rows=layers.map(({prepared,style})=>({prepared,style,
                                        ends:markers ? CartesEndpoints.find(prepared.profile,bounds,
                                            p.width,p.height,style.width) : []}));
                                    bloom.observe((stage,before)=>{
                                        if (before) { stats.draws++; stats[stage]++; }
                                        probe?.(stage,before);
                                    });
                                    try {
                                        if (mode!=="individual" && rows.length) {
                                            try {
                                                grouped.draw(mode,rows,bounds,p.pixelDensity(),stats);
                                                return;
                                            } catch (error) {
                                                stats.fallback=error.message;
                                                stats.mode="individual";
                                                stats.groups=rows.length;
                                                background();
                                            }
                                        } else grouped.clear();
                                        for (const {prepared,style,ends} of rows)
                                            prepared.drawer.drawOn(camera,bloom,style,ends);
                                    } finally { bloom.observe(null); }
                                };
                                p.redraw();
                                return stats;
                            },
                            dispose() { grouped.clear(); bloom.dispose(); disposeBlur(); p.remove(); }
                        });
                    } catch (error) {
                        reject(error);
                        p.remove();
                    }
                };
                p.draw = () => drawFrame();
            }, host);
        });
    }

    // Only the edge numerals use the transparent overlay. The WebGL grid
    // is already in the main p5 canvas before the sharp stroke and halo are composited.
    function decorate(canvas,camera,density,grid) {
        const w = canvas.width / density, h = canvas.height / density;
        const ctx = canvas.getContext("2d");
        ctx.setTransform(density,0,0,density,0,0);
        ctx.clearRect(0,0,w,h);
        if (!grid) return;
        const [x0,x1,y0,y1] = camera.getMinMaxVal(), unit = camera.unitLenght;
        ctx.font = '18px Inconsolata, Consolas, monospace';
        ctx.fillStyle = "#fff";
        ctx.shadowColor = "#121212";
        ctx.shadowBlur = 3;
        ctx.textBaseline = "bottom";
        function ticks(lo,hi,write) {
            const start = Math.ceil(lo/unit);
            const length = Math.min(500,Math.floor(hi/unit)-start+1);
            for (let i=0; i<length; i++) {
                const value=(start+i)*unit;
                const label=Math.abs(value)>=1e5 || (value && Math.abs(value)<.001)
                    ? value.toExponential(1) : String(+value.toPrecision(7));
                write(value,label);
            }
        }
        ticks(x0,x1,(x,text)=>ctx.fillText(text,(x-x0)*w/(x1-x0)+4,h-4));
        ticks(y0,y1,(y,text)=>ctx.fillText(text,5,(y1-y)*h/(y1-y0)-3));
    }
    return {mount, decorate};
})();
