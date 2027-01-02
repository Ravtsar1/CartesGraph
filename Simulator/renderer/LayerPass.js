// WebGL 2 comparison paths. A group's lanes always follow visible row order.
const CartesLayerPass = (() => {
    const modes = ["individual","single","rgba"];
    function groups(mode, layers) {
        if (!modes.includes(mode)) throw Error("Unknown rendering mode");
        const size = mode==="single" ? Math.max(1,layers.length) : mode==="rgba" ? 4 : 1;
        const result=[];
        for (let i=0; i<layers.length; i+=size) result.push(layers.slice(i,i+size));
        return result;
    }

    // Adjacent channels can share a blur only when their nonzero radii agree.
    // Preserve order when another radius interrupts a run.
    function spans(rows) {
        const runs=[];
        for (const {style} of rows) {
            const radius = style.gain>0 ? style.radius : 0;
            let run=runs.at(-1);
            if (!run || (radius && run.radius && run.radius!==radius)) {
                const first=run?.last ?? 0;
                run={first,last:first,radius};
                runs.push(run);
            }
            run.radius ||= radius;
            run.last++;
        }
        return runs;
    }

    // Zero outputs means direct color: no intermediate texture for a single
    // shader with glow off and no endpoint overlay. Otherwise use one RGBA8
    // target per four masks, paging the same program at the draw-buffer limit.
    function fragment(fields, outputs) {
        const declarations=Array.from({length:outputs},(_,i)=>
            "layout(location="+i+") out vec4 outMask"+i+";").join("\n");
        const stores=Array.from({length:outputs},(_,i)=>"outMask"+i+"=masks["+i+"];").join("\n");
        return EquationDrawer.kernel(fields,true) + `
            uniform float widths[${fields.length}];
            uniform int firstRow, rowCount;
            ${outputs ? declarations : "uniform vec4 inks["+fields.length+"]; out vec4 pixel;"}
            void main() {
                vec2 p=origin + gl_FragCoord.xy * unitsPerPixel;
                ${outputs ? "vec4 masks["+outputs+"]; for(int i=0;i<"+outputs+";i++) masks[i]=vec4(0.0);" : "pixel=vec4(0.0);"}
                for (int lane=0; lane<rowCount; lane++) {
                    cgIndex=firstRow+lane;
                    halfWidth=widths[cgIndex];
                    float m=coverage(p);
                    ${outputs ? "masks[lane/4][lane%4]=m;" : `
                        vec4 ink=inks[cgIndex];
                        float a=ink.a*round(clamp(m,0.0,1.0)*255.0)/255.0;
                        pixel=vec4(ink.rgb,1.0)*a+(1.0-a)*pixel;
                    `}
                }
                ${stores}
            }`;
    }

    const filter=`#version 300 es
        precision highp float;
        precision highp int;
        uniform highp sampler2D sharp, source, previous;
        uniform bool usePrevious;
        uniform vec2 taps[18];
        uniform int count, lo, hi;
        uniform float center;
        uniform bool horizontal;
        uniform vec4 inks[4], gains, widths;
        uniform int endCount[4];
        uniform vec3 ends[96];
        out vec4 pixel;

        vec4 blur(vec2 uv, vec2 axis) {
            vec4 sum=center*texture(source,uv);
            for(int i=0; i<count; i++) {
                vec2 stepUV=taps[i].x*axis;
                sum+=taps[i].y*(texture(source,uv+stepUV)+texture(source,uv-stepUV));
            }
            return sum;
        }
        void main() {
            vec2 delta=1.0/vec2(textureSize(sharp,0));
            vec2 uv=gl_FragCoord.xy*delta;
            if (horizontal) {
                pixel=blur(uv,vec2(delta.x,0.0));
                return;
            }
            vec4 masks=texture(sharp,uv);
            vec4 halos=count>0 ? gains*blur(uv,vec2(0.0,delta.y)) : vec4(0.0);
            pixel=usePrevious ? texelFetch(previous,ivec2(gl_FragCoord.xy),0) : vec4(0.0);
            for (int lane=lo; lane<hi; lane++) {
                float mask=masks[lane], halo=halos[lane], halfStroke=widths[lane];
                for(int i=0; i<endCount[lane]; i++) {
                    vec3 point=ends[24*lane+i];
                    float d=distance(gl_FragCoord.xy,point.xy)-abs(point.z);
                    if (point.z>0.0) {
                        mask=max(mask,1.0-smoothstep(-0.5,0.5,d));
                    } else {
                        mask=max(mask,1.0-smoothstep(halfStroke-0.5,halfStroke+0.5,d));
                        float outside=smoothstep(-halfStroke-0.5,-halfStroke+0.5,d);
                        mask*=outside;
                        halo*=outside;
                    }
                }
                vec4 ink=inks[lane];
                vec4 src=ink.a*vec4(ink.rgb*(mask+(1.0-mask)*halo),mask);
                pixel=src+(1.0-src.a)*pixel;
                // RGBA8 blending clamps between strokes, including bright halos.
                if (usePrevious) pixel=round(clamp(pixel,0.0,1.0)*255.0)/255.0;
            }
        }`;

    function create(gl, bloom, compile) {
        const maxTargets=Math.min(8,gl.getParameter(gl.MAX_DRAW_BUFFERS),gl.getParameter(gl.MAX_COLOR_ATTACHMENTS));
        const {uniform,pass}=bloom;
        const cache=[];
        let filterProgram, masks, scratch, previous, failed;
        function release(target) {
            if (!target) return;
            for (const tex of target.textures) gl.deleteTexture(tex);
            gl.deleteFramebuffer(target.fbo);
        }
        function allocate(old,w,h,n) {
            if (old && old.w===w && old.h===h && old.textures.length===n) return old;
            const fbo=gl.createFramebuffer(), textures=[], attachments=[];
            if (!fbo) throw Error("Cannot allocate a batch framebuffer");
            const next={w,h,fbo,textures};
            try {
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo);
                gl.activeTexture(gl.TEXTURE0);
                for (let i=0;i<n;i++) {
                    const tex=gl.createTexture();
                    if (!tex) throw Error("Cannot allocate a batch texture");
                    textures.push(tex);
                    gl.bindTexture(gl.TEXTURE_2D,tex);
                    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
                    for (const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
                        gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
                    for (const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
                        gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
                    attachments.push(gl.COLOR_ATTACHMENT0+i);
                    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,attachments[i],gl.TEXTURE_2D,tex,0);
                }
                gl.drawBuffers(attachments);
                if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
                    throw Error("Incomplete batch framebuffer");
            } catch (error) { release(next); throw error; }
            release(old);
            return next;
        }
        function ink({style}) { return [...style.rgb.map(x=>x/255),style.opacity]; }
        function composite(display) {
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,display);
            gl.enable(gl.BLEND);
            gl.blendEquation(gl.FUNC_ADD);
            gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        }

        function finish(rows,texture,display,h,d,stats) {
            const p=filterProgram.program, loc=name=>uniform(p,name);
            gl.useProgram(p);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D,texture);
            gl.uniform1i(loc("sharp"),0);
            gl.uniform4fv(loc("inks[0]"),rows.flatMap(ink));
            const four=fn=>Array.from({length:4},(_,i)=>rows[i]?fn(rows[i]):0);
            gl.uniform4fv(loc("gains"),four(r=>r.style.gain));
            gl.uniform4fv(loc("widths"),four(r=>r.style.width*d*0.5));
            gl.uniform1iv(loc("endCount[0]"),four(r=>r.ends.length));
            rows.forEach(({ends},i)=>{
                if (ends.length) gl.uniform3fv(loc("ends["+(i*24)+"]"),
                    ends.flatMap(e=>[e.x*d,h-e.y*d,(e.open?-e.radius:e.radius)*d]));
            });
            for (const {first,last,radius} of spans(rows)) {
                gl.uniform1i(loc("lo"),first);
                gl.uniform1i(loc("hi"),last);
                gl.uniform1i(loc("source"),0);
                if (radius) {
                    const k=CartesBloom.kernel(radius*d);
                    gl.uniform1f(loc("center"),k.center);
                    gl.uniform1i(loc("count"),k.pairs.length/2);
                    gl.uniform2fv(loc("taps[0]"),k.pairs);
                    gl.uniform1i(loc("horizontal"),1);
                    gl.disable(gl.BLEND);
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,scratch.fbo);
                    pass("blur");
                    gl.activeTexture(gl.TEXTURE1);
                    gl.bindTexture(gl.TEXTURE_2D,scratch.textures[0]);
                    gl.uniform1i(loc("source"),1);
                } else gl.uniform1i(loc("count"),0);
                gl.uniform1i(loc("horizontal"),0);
                const clip=radius && last-first>1;
                gl.uniform1i(loc("usePrevious"),clip?1:0);
                gl.uniform1i(loc("previous"),clip?2:0);
                if (clip) {
                    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,display);
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,display);
                    gl.activeTexture(gl.TEXTURE2);
                    gl.bindTexture(gl.TEXTURE_2D,previous.textures[0]);
                    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,previous.w,previous.h);
                    stats.copies++;
                    gl.disable(gl.BLEND);
                } else composite(display);
                pass("composite");
            }
        }
        function clear() {
            for (const item of cache) item.dispose();
            cache.length=0;
            filterProgram?.dispose();
            filterProgram=undefined;
            release(masks);
            release(scratch);
            release(previous);
            masks=scratch=previous=null;
            failed=null;
        }
        function draw(mode,rows,[xmin,xmax,ymin,ymax],d,stats) {
            const glow=rows.some(r=>r.style.gain>0);
            const direct=mode==="single" && !glow && !rows.some(r=>r.ends.length);
            const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
            // Bound intermediate storage on high-density monitors.
            const capacity=Math.max(1,Math.min(maxTargets,Math.floor(16777216/(w*h))));
            const outputs=direct ? 0 : mode==="rgba" ? 1 : Math.min(capacity,Math.ceil(rows.length/4));
            const batches=groups(mode,rows);
            const same=(a,b)=>a.length===b.length && b.every((row,i)=>row.prepared===a[i]);
            if (failed && failed.mode===mode && failed.outputs===outputs && same(failed.inputs,rows))
                throw failed.error;
            failed=null;
            try {
                // Finish linking all groups before touching the display.
                const start=performance.now();
                if (outputs && !filterProgram) filterProgram=compile(filter);
                while (cache.length>batches.length) cache.pop().dispose();
                batches.forEach((group,i)=>{
                    const old=cache[i];
                    if (old && old.outputs===outputs && same(old.inputs,group)) return;
                    const inputs=group.map(r=>r.prepared);
                    const next=compile(fragment(inputs.map(p=>p.field),outputs));
                    old?.dispose();
                    cache[i]={...next,inputs,outputs};
                    stats.links++;
                });
                if (stats.links) stats.compileMs=performance.now()-start;
                stats.groups=batches.length;
                stats.direct=direct;
                bloom.scoped(display=>{
                    if (outputs) masks=allocate(masks,w,h,outputs);
                    else { release(masks); masks=null; }
                    if (glow) scratch=allocate(scratch,w,h,1);
                    else { release(scratch); scratch=null; }
                    if (glow && rows.length>1) previous=allocate(previous,w,h,1);
                    else { release(previous); previous=null; }
                    gl.activeTexture(gl.TEXTURE2);
                    const saved=gl.getParameter(gl.TEXTURE_BINDING_2D);
                    try {
                        batches.forEach((group,index)=>{
                            const p=cache[index].program, loc=name=>uniform(p,name);
                            const size=direct ? group.length : outputs*4;
                            for (let first=0;first<group.length;first+=size) {
                                const page=group.slice(first,first+size);
                                bloom.bindField(p,display);
                                gl.uniform2f(loc("origin"),xmin,ymin);
                                gl.uniform2f(loc("unitsPerPixel"),(xmax-xmin)/w,(ymax-ymin)/h);
                                gl.uniform1i(loc("firstRow"),first);
                                gl.uniform1i(loc("rowCount"),page.length);
                                gl.uniform1fv(loc("widths[0]"),group.map(r=>r.style.width*d*0.5));
                                if (direct) {
                                    gl.uniform4fv(loc("inks[0]"),group.flatMap(ink));
                                    composite(display);
                                    pass("combined");
                                } else {
                                    gl.disable(gl.BLEND);
                                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,masks.fbo);
                                    pass("coverage");
                                    for (let j=0;j<page.length;j+=4)
                                        finish(page.slice(j,j+4),masks.textures[j/4],display,h,d,stats);
                                }
                            }
                        });
                    } finally {
                        gl.activeTexture(gl.TEXTURE2);
                        gl.bindTexture(gl.TEXTURE_2D,saved);
                    }
                });
            } catch (error) {
                clear();
                failed={mode,outputs,inputs:rows.map(r=>r.prepared),error};
                throw error;
            }
        }
        return {draw,clear};
    }
    return {create,fragment,filter,groups,spans,modes};
})();
if (typeof module!=="undefined") module.exports=CartesLayerPass;
