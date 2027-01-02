// The interactive comparison and the automated replay use the same path.
// readPixels is intentionally restricted to profiling. Submission alone would
// measure queueing instead of the time to a finished image.
const CartesProfile = (() => {
    const now=()=>performance.now();
    const rounded=t=>Math.round(t*1000)/1000;
    function distribution(values) {
        const sorted=[...values].sort((a,b)=>a-b), mid=sorted.length>>1;
        return {median:rounded((sorted[mid]+sorted[(sorted.length-1)>>1])/2),
            p95:rounded(sorted[Math.ceil(.95*sorted.length)-1])};
    }
    function difference(ref, pixels) {
        let sum=0, peak=0, over3=0;
        for (let i=0;i<pixels.length;i+=4) {
            let delta=0;
            for (let j=i;j<i+3;j++) {
                const v=Math.abs(ref[j]-pixels[j]);
                sum+=v;
                delta=Math.max(delta,v);
            }
            if (delta>3) over3++;
            peak=Math.max(peak,delta);
        }
        return {mean:rounded(sum/(pixels.length*0.75)),peak,over3};
    }
    async function compare(renderer,layers,grid,markers,options={}) {
        const {camera,element}=renderer, gl=element.getContext("webgl2");
        const {frames=20, pause, snapshot, edit, order=CartesLayerPass.modes}=options;
        const {width,height}=element;
        const {centreX,centreY,sideLength}=camera;
        const gpu=gl.getExtension("WEBGL_debug_renderer_info");
        const report={width,height,deviceScale:devicePixelRatio,browser:navigator.userAgent,
            gpu:gl.getParameter(gpu ? gpu.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
            layers:layers.length,frames,grid,markers,results:[]};
        const one=new Uint8Array(4);
        function read(out=one) {
            const full=out!==one;
            gl.readPixels(0,0,full?width:1,full?height:1,gl.RGBA,gl.UNSIGNED_BYTE,out);
        }
        function view(x,y,span) {
            camera.centreX=x;
            camera.centreY=y;
            camera.sideLength=span;
            camera.constrainUnit125();
        }
        function check() {
            if (gl.isContextLost() || element.width!==width || element.height!==height)
                throw Error("The graph changed size or lost its graphics context. Try again.");
        }
        // Restore the camera synchronously so a draft never sees a benchmark pose.
        function timed(mode,i) {
            const t=i*2*Math.PI/frames;
            view(centreX+sideLength*0.11*Math.sin(t),centreY+sideLength*0.045*Math.cos(t),
                sideLength*(1+0.17*Math.sin(2*t)));
            try {
                const start=now(), info=renderer.paint(layers,grid,markers,mode);
                const submitted=now();
                read();
                if (info.fallback) throw Error(info.fallback);
                return {elapsed:now()-start,submit:submitted-start,links:info.links};
            } finally { view(centreX,centreY,sideLength); }
        }
        // Extra synchronization perturbs timing. Keep it out of the warm run.
        function stages(mode) {
            const totals={coverage:0,blur:0,composite:0,combined:0};
            let begin;
            renderer.paint(layers,grid,markers,mode,(stage,before)=>{
                read();
                if (before) begin=now();
                else totals[stage]+=now()-begin;
            });
            return Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,rounded(v)]));
        }
        let reference;
        // Release grouped programs between trials. Leave validated row programs intact.
        renderer.paint(layers,grid,markers);
        read();
        for (const mode of order) {
            if (pause) await pause(mode,0,frames);
            check();
            renderer.clearGroups();
            const start=now(), stats=renderer.paint(layers,grid,markers,mode);
            read();
            const first=rounded(now()-start);
            if (stats.fallback) throw Error(mode+" fell back to Individual. "+stats.fallback);
            const image=new Uint8Array(width*height*4);
            read(image);
            if (!reference) reference=image;
            const diff=difference(reference,image);
            if (snapshot) snapshot(mode,element);
            for (let i=0;i<2;i++) timed(mode,i);
            const samples=[];
            for (let i=0;i<frames;i++) {
                if (pause) await pause(mode,i+1,frames);
                check();
                samples.push(timed(mode,i));
            }
            const stage=stages(mode);
            const item={mode,first,compile:rounded(stats.compileMs),groups:stats.groups,draws:stats.draws,copies:stats.copies,
                passes:[stats.coverage,stats.blur,stats.composite,stats.combined],
                ...distribution(samples.map(x=>x.elapsed)),submit:distribution(samples.map(x=>x.submit)).median,
                relinks:samples.reduce((n,x)=>n+x.links,0),stage,diff};
            if (edit) {
                const t0=now(),eq=edit(),t1=now(),replacement=renderer.prepare(eq),t2=now();
                try {
                    const trial=[{prepared:replacement,style:layers[0].style},...layers.slice(1)];
                    const info=renderer.paint(trial,grid,markers,mode);
                    read();
                    if (info.fallback) throw Error(info.fallback);
                    item.edit={total:rounded(now()-t0),parse:rounded(t1-t0),row:rounded(t2-t1),
                        groups:rounded(info.compileMs),links:info.links};
                } finally { replacement.dispose(); }
            }
            check();
            report.results.push(item);
        }
        return report;
    }
    return {compare,distribution,difference};
})();
if (typeof module!=="undefined") module.exports=CartesProfile;
