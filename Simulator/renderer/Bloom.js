// Bounded Gaussian. Pair adjacent taps with linear filtering so each fetch
// represents two discrete weights. Radius is in backing-store pixels.
const CartesBloom = (() => {
    const endpoints = typeof CartesEndpoints !== "undefined" ? CartesEndpoints : require("./Endpoints");
    const maxRadius = 36; // 18 CSS pixels at the editor's maximum density of 2
    function kernel(radius) {
        if (!Number.isInteger(radius) || radius < 1 || radius > maxRadius) throw RangeError("Invalid glow radius");
        const weight = i => i > radius ? 0 : Math.exp(-4.5 * (i / radius) ** 2);
        let sum = 1;
        const pairs = [];
        for (let i = 1; i <= radius; i += 2) {
            const a = weight(i), b = weight(i + 1);
            pairs.push(i + b / (a + b), a + b);
            sum += 2 * (a + b);
        }
        for (let i = 1; i < pairs.length; i += 2) pairs[i] /= sum;
        return {center: 1 / sum, pairs: new Float32Array(pairs)};
    }

    const filter = `#version 300 es
        precision highp float;
        uniform highp sampler2D source, sharp;
        uniform bool composite;
        uniform float center, gain;
        uniform vec4 ink;
        uniform vec2 taps[${maxRadius / 2}];
        uniform int count;
        uniform int endCount;
        uniform vec3 ends[${endpoints.limit}]; // center and signed radius in framebuffer pixels
        uniform float halfStroke;
        out vec4 pixel;

        float blur(vec2 uv, vec2 axis) {
            float sum = center * texture(source,uv).r;
            for (int i = 0; i < count; ++i) {
                vec2 stepUV = taps[i].x * axis;
                sum += taps[i].y * (texture(source,uv + stepUV).r + texture(source,uv - stepUV).r);
            }
            return sum;
        }

        void main() {
            vec2 delta = 1.0 / vec2(textureSize(sharp, 0));
            vec2 uv = gl_FragCoord.xy * delta;
            if (!composite) {
                pixel = vec4(blur(uv,vec2(delta.x,0.0)),0.0,0.0,1.0);
                return;
            }
            float mask = texture(sharp,uv).r;
            float halo = gain > 0.0 ? gain * blur(uv,vec2(0.0,delta.y)) : 0.0;
            // Apply the endpoint to this layer after blur. A hollow center
            // passes the original background and earlier equations through.
            for (int i=0; i<endCount; ++i) {
                vec3 point = ends[i];
                float d = distance(gl_FragCoord.xy, point.xy) - abs(point.z);
                if (point.z > 0.0) {
                    mask = max(mask, 1.0-smoothstep(-0.5,0.5,d));
                } else {
                    mask = max(mask, 1.0-smoothstep(halfStroke-0.5,halfStroke+0.5,d));
                    float outside = smoothstep(-halfStroke-0.5,-halfStroke+0.5,d);
                    mask *= outside;
                    halo *= outside;
                }
            }
            // Premultiplied stroke plus additive light outside the stroke.
            // Scale the entire premultiplied contribution once, including glow.
            pixel = ink.a * vec4(ink.rgb * (mask + (1.0-mask) * halo), mask);
        }`;

    function create(gl, program) {
        const vao = gl.createVertexArray();
        const bindings = new WeakMap();
        const uniform = (p, name) => {
            if (!bindings.has(p)) bindings.set(p, new Map());
            const cache = bindings.get(p);
            if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
            return cache.get(name);
        };
        const loc = name => uniform(program, name);
        let width, height, mask, horizontal, background, lastRadius;
        let captureGrid = false;
        function beginFrame(needsGrid) {
            captureGrid = needsGrid;
        }

        function target(grid = false) {
            const texture = gl.createTexture();
            const fbo = gl.createFramebuffer();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texStorage2D(gl.TEXTURE_2D, 1, grid ? gl.RGBA8 : gl.R8, width, height);
            for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
                gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR);
            for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
                gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
                gl.deleteTexture(texture);
                gl.deleteFramebuffer(fbo);
                throw Error("Could not allocate a curve framebuffer.");
            }
            return {texture, fbo};
        }
        function release() {
            for (const item of [mask, horizontal, background]) {
                if (!item) continue;
                gl.deleteFramebuffer(item.fbo);
                gl.deleteTexture(item.texture);
            }
            mask = horizontal = background = null;
        }

        function scoped(action) {
            const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
            if (!w || !h) return;
            // p5 owns the context. Leave its program, VAO, bindings and raster state intact.
            const get = key => gl.getParameter(key);
            const display = get(gl.DRAW_FRAMEBUFFER_BINDING), read = get(gl.READ_FRAMEBUFFER_BINDING);
            const previous = get(gl.CURRENT_PROGRAM), array = get(gl.VERTEX_ARRAY_BINDING);
            const viewport = get(gl.VIEWPORT), active = get(gl.ACTIVE_TEXTURE);
            const flags = [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.DITHER];
            const enabled = flags.map(flag => gl.isEnabled(flag));
            const factors = [gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(get);
            const rgb = get(gl.BLEND_EQUATION_RGB), alpha = get(gl.BLEND_EQUATION_ALPHA);
            gl.activeTexture(gl.TEXTURE1);
            const tex1 = get(gl.TEXTURE_BINDING_2D);
            gl.activeTexture(gl.TEXTURE0);
            const tex0 = get(gl.TEXTURE_BINDING_2D);
            try {
                for (const flag of flags) gl.disable(flag);
                gl.viewport(0, 0, w, h);
                gl.bindVertexArray(vao);
                if (w !== width || h !== height) {
                    release();
                    width = w;
                    height = h;
                }
                action(display,w,h);
            } finally {
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,display);
                gl.viewport(...viewport);
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D,tex1);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D,tex0);
                gl.activeTexture(active);
                gl.bindVertexArray(array);
                gl.useProgram(previous);
                gl.blendEquationSeparate(rgb,alpha);
                gl.blendFuncSeparate(...factors);
                flags.forEach((flag,i) => enabled[i] ? gl.enable(flag) : gl.disable(flag));
            }
        }
        function bindField(equation,display) {
            gl.activeTexture(gl.TEXTURE0);
            // Snapshot once before the first stroke, even if only a later
            // layer reads tex0. No equation should sample another curve.
            gl.useProgram(equation);
            const sampler = uniform(equation,"tex0");
            if (captureGrid) {
                background ??= target(true);
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER, display);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, background.fbo);
                gl.blitFramebuffer(0,0,width,height, 0,height,width,0, gl.COLOR_BUFFER_BIT, gl.NEAREST);
                captureGrid = false;
            }
            if (sampler !== null) {
                gl.bindTexture(gl.TEXTURE_2D, background.texture);
                gl.uniform1i(sampler,0);
            } else gl.bindTexture(gl.TEXTURE_2D, null);
        }

        let observer;
        function pass(stage) {
            if (observer) observer(stage, true);
            gl.drawArrays(gl.TRIANGLES,0,3);
            if (observer) observer(stage, false);
        }
        function draw(equation, [xmin,xmax,ymin,ymax], density, style, ends = []) {
            scoped((display,w,h) => {
                mask ??= target();
                if (style.gain > 0) horizontal ??= target();

                bindField(equation,display);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mask.fbo);
                gl.uniform2f(uniform(equation,"origin"), xmin,ymin);
                gl.uniform2f(uniform(equation,"unitsPerPixel"), (xmax-xmin)/w, (ymax-ymin)/h);
                gl.uniform1f(uniform(equation,"halfWidth"), style.width * density * 0.5);
                pass("coverage");

                gl.useProgram(program);
                gl.bindTexture(gl.TEXTURE_2D, mask.texture);
                gl.uniform1i(loc("sharp"),0);
                gl.uniform1i(loc("source"),0);
                gl.uniform1f(loc("gain"),style.gain);
                gl.uniform1i(loc("endCount"),ends.length);
                if (ends.length) {
                    gl.uniform1f(loc("halfStroke"),style.width*density*0.5);
                    gl.uniform3fv(loc("ends[0]"),ends.flatMap(({x,y,radius,open})=>
                        [x*density,h-y*density,(open?-radius:radius)*density]));
                }
                const [r,g,b] = style.rgb;
                gl.uniform4f(loc("ink"),r/255,g/255,b/255,style.opacity);
                if (style.gain > 0) {
                    const radius = style.radius * density;
                    if (radius !== lastRadius) {
                        const {center,pairs} = kernel(radius);
                        gl.uniform1f(loc("center"),center);
                        gl.uniform1i(loc("count"),pairs.length / 2);
                        gl.uniform2fv(loc("taps[0]"),pairs);
                        lastRadius = radius;
                    }
                    gl.uniform1i(loc("composite"),0);
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,horizontal.fbo);
                    pass("blur");
                    gl.activeTexture(gl.TEXTURE1);
                    gl.bindTexture(gl.TEXTURE_2D,horizontal.texture);
                    gl.uniform1i(loc("source"),1);
                }
                // Combine the vertical pass and compositing, keeping the grid out of both blurs.
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,display);
                gl.uniform1i(loc("composite"),1);
                gl.enable(gl.BLEND);
                gl.blendEquation(gl.FUNC_ADD);
                gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
                pass("composite");
            });
        }

        return {beginFrame, draw, scoped, bindField, uniform, pass,
            observe(fn) { observer=fn; }, dispose() { release(); gl.deleteVertexArray(vao); }};
    }
    return {create, filter, kernel};
})();
if (typeof module !== "undefined") module.exports = CartesBloom;
