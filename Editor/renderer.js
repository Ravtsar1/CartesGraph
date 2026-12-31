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
                        function prepare(equation) {
                            const field = equation.contour ?? equation;
                            const drawer = new EquationDrawer(p, field.glsl);
                            drawer.compileShader(field.branch);
                            const dispose = link(drawer.shader);
                            const samplesGrid = gl.getUniformLocation(drawer.shader._glProgram, "tex0") !== null;
                            return {drawer, dispose, samplesGrid, profile:equation.profile};
                        }
                        resolve({
                            name: "WebGL 2", camera, element: canvas.elt, prepare,
                            resize(w, h, density) {
                                if (p.pixelDensity() !== density) p.pixelDensity(density);
                                p.resizeCanvas(w, h, true);
                            },
                            paint(layers, grid, markers = true) {
                                drawFrame = () => {
                                    p.clear();
                                    p.background(0.18 * 255);
                                    if (grid) {
                                        camera.updateGridUniforms();
                                        camera.drawGrid();
                                    }
                                    bloom.beginFrame(layers.some(({prepared}) => prepared.samplesGrid));
                                    for (const {prepared, style} of layers) {
                                        const ends = markers ? CartesEndpoints.find(prepared.profile,camera.getMinMaxVal(),
                                            p.width,p.height,style.width) : [];
                                        prepared.drawer.drawOn(camera, bloom, style, ends);
                                    }
                                };
                                p.redraw();
                            },
                            dispose() { bloom.dispose(); disposeBlur(); p.remove(); }
                        });
                    } catch (error) { p.remove(); reject(error); }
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
        // Keep the software fallback on a consistent raster path. Switching
        // between direct strokes and image draws can round antialiased edges
        // differently when a translucent neighbor is toggled.
        const ctx = element.getContext("2d", {alpha:false, willReadFrequently:true});
        const scratch = document.createElement("canvas").getContext("2d", {willReadFrequently:true});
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
                scratch.canvas.width = element.width;
                scratch.canvas.height = element.height;
                scratch.setTransform(density, 0, 0, density, 0, 0);
                ctx.setTransform(density, 0, 0, density, 0, 0);
            },
            prepare(equation) {
                if (equation.gpuOnly) throw Error("This function requires WebGL 2.");
                return {...(equation.contour ?? equation), profile:equation.profile, dispose() {}};
            },
            paint(layers, grid, markers = true) {
                const {width, height} = size;
                ctx.fillStyle = "#2e2e2e";
                ctx.fillRect(0, 0, width, height);
                if (grid) softwareGrid(ctx, camera, width, height);
                // Flatten the stroke and its shadow together, then apply the
                // row opacity once. Reuse the same transparent bitmap for every row.
                ctx.save();
                for (const {prepared, style} of layers) {
                    scratch.clearRect(0, 0, width, height);
                    strokeCurve(scratch, camera, prepared, style, width, height, markers);
                    ctx.globalAlpha = style.opacity;
                    ctx.drawImage(scratch.canvas, 0, 0, width, height);
                }
                ctx.restore();
            },
            dispose() { element.remove(); }
        };
    }

    function strokeCurve(ctx, camera, prepared, style, width, height, markers) {
        const [xMin, xMax, yMin, yMax] = camera.getMinMaxVal();
        const step = Math.max(2, Math.ceil(Math.sqrt(width * height / 110000)));
        const worldX = x => xMin + x / width * (xMax - xMin);
        const worldY = y => yMax - y / height * (yMax - yMin);
        const sample = (x, y) => prepared.residual(worldX(x),worldY(y));
        const same = (x,y,u,v) => !prepared.branch ||
            prepared.branch.matches(worldX(x),worldY(y),worldX(u),worldY(v));
        const previous = new Float64Array(Math.ceil(width / step) + 1);
        for (let i = 0; i < previous.length; i++) previous[i] = sample(i * step, 0);
        // Keep edge pairing intact when an apparent zero is really a jump.
        function edge(points, u, v, x, y, dx, dy) {
            if ((u < 0) === (v < 0)) return;
            // A change of branch alone does not establish a root. Test the
            // endpoints and every refinement on the same piece of the graph.
            const matches = t => same(x,y,x+dx*t,y+dy*t);
            if (!matches(1)) { points.push(null); return; }
            let fraction = u / (u - v);
            const at = t => matches(t) ? sample(x + dx*t, y + dy*t) : NaN;
            const tolerance = 0.25 * Math.min(Math.abs(u), Math.abs(v));
            if (!(Math.abs(at(fraction)) <= tolerance)) {
                let lo = 0, hi = 1, a = u, b = v;
                for (let i = 0; i < 6; ++i) {
                    const mid = (lo + hi) / 2, value = at(mid);
                    if (!Number.isFinite(value)) { points.push(null); return; }
                    if ((value < 0) === (u < 0)) { lo = mid; a = value; }
                    else { hi = mid; b = value; }
                }
                fraction = lo + (hi - lo) * (a / (a - b));
                // A root on a grid vertex can round back to the endpoint even
                // after refinement. Allow a few ulps of pixel position only
                // when the residual range also shrank, unlike a jump or pole.
                const range = Math.abs(b - a);
                const slope = range / ((hi - lo) * (dx+dy));
                const roundoff = range < Math.abs(v - u) / 8 && Number.isFinite(slope)
                    ? 8 * Number.EPSILON * Math.max(width,height) * slope : 0;
                if (!(Math.abs(at(fraction)) <= Math.max(tolerance,roundoff))) {
                    points.push(null);
                    return;
                }
            }
            points.push([x + dx * fraction, y + dy * fraction]);
        }
        function cell(x,y,size,a,b,c,d,depth) {
            if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d))) return;
            if (Math.min(a,b,c,d)>=0 || Math.max(a,b,c,d)<0) return;
            // Two legitimate roots on opposite edges can belong to different
            // pieces. Refine only mixed cells, then leave the seam unconnected.
            // Subpixel pieces on either side still meet at continuous corners.
            if (prepared.branch && (!same(x,y,x+size,y) || !same(x,y,x,y+size) ||
                !same(x,y,x+size,y+size))) {
                if (!depth || size<=0.125) return;
                const r=size/2;
                const top=sample(x+r,y), bottom=sample(x+r,y+size);
                const left=sample(x,y+r), right=sample(x+size,y+r), center=sample(x+r,y+r);
                cell(x,y,r,a,top,center,left,depth-1);
                cell(x+r,y,r,top,b,right,center,depth-1);
                cell(x,y+r,r,left,center,bottom,d,depth-1);
                cell(x+r,y+r,r,center,right,c,bottom,depth-1);
                return;
            }
            const points=[];
            edge(points,a,b,x,y,size,0);
            edge(points,b,c,x+size,y,0,size);
            edge(points,d,c,x,y+size,size,0);
            edge(points,a,d,x,y,0,size);
            for (let j=0; j<points.length; j+=2) {
                const u=points[j],v=points[j+1];
                if (u && v && same(u[0],u[1],v[0],v[1])) {
                    ctx.moveTo(...u);
                    ctx.lineTo(...v);
                }
            }
        }
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = "rgb(" + style.rgb.join(",") + ")";
        ctx.shadowColor = style.gain ? "rgba(" + style.rgb.join(",") + "," + style.gain + ")" : "transparent";
        ctx.shadowBlur = style.gain ? style.radius * (ctx.canvas.width / width) * 2 / 3 : 0;
        ctx.lineWidth = style.width;
        ctx.lineCap = "round";
        for (let y = 0; y < height; y += step) {
            let a = previous[0], d = sample(0, y + step);
            previous[0] = d;
            for (let i = 1; i < previous.length; i++) {
                const x = (i - 1) * step;
                const b = previous[i], c = sample(x + step, y + step);
                previous[i] = c;
                cell(x,y,step,a,b,c,d,4);
                a = b;
                d = c;
            }
        }
        ctx.stroke();
        // Only punch through this equation's scratch layer. The grid and
        // lower curves remain visible through an open point, even with glow.
        if (markers && prepared.profile) {
            ctx.shadowColor = "transparent";
            ctx.fillStyle = ctx.strokeStyle;
            for (const {x,y,open,radius} of CartesEndpoints.find(prepared.profile,
                [xMin,xMax,yMin,yMax],width,height,style.width)) {
                ctx.beginPath();
                ctx.arc(x,y,radius,0,2*Math.PI);
                if (open) {
                    ctx.stroke();
                    ctx.globalCompositeOperation="destination-out";
                    ctx.beginPath();
                    ctx.arc(x,y,radius-style.width/2,0,2*Math.PI);
                    ctx.fill();
                    ctx.globalCompositeOperation="source-over";
                } else ctx.fill();
            }
        }
        ctx.restore();
    }

    async function mount(host) {
        if (typeof p5 !== "undefined") {
            try { return await webgl(host); }
            catch (error) { console.warn("WebGL unavailable. Using Canvas 2D.", error); }
        }
        return software(host);
    }

    // Used only if WebGL 2 cannot start. Tile one major cell on the CPU.
    function softwareGrid(ctx, camera, w, h) {
        const spacing = camera.convertUnit2PixY(camera.unitLenght);
        const scale = Math.min(2, 1024 / spacing);
        const tile = document.createElement("canvas");
        tile.width = tile.height = Math.max(1, Math.round(spacing * scale));
        const cell = tile.getContext("2d");
        for (let i = 0; i < 5; i++) {
            cell.fillStyle = i ? "#595961" : "#b3b3cc";
            const at = Math.round(tile.width * i / 5);
            const stroke = Math.max(1,Math.round((i ? 1 : 2) * scale));
            cell.fillRect(0,at,tile.width,stroke);
            cell.fillRect(at,0,stroke,tile.width);
        }
        const [cx,cy] = camera.convertUnitPos2PixPos(0,0);
        const pattern = ctx.createPattern(tile,"repeat");
        pattern.setTransform(new DOMMatrix().translate(cx % spacing,cy % spacing).scale(spacing/tile.width));
        ctx.fillStyle = pattern;
        ctx.fillRect(0,0,w,h);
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
