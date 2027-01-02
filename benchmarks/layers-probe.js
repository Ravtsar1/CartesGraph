// Injected only by benchmarks/run.js in the isolated Chrome profile.
(() => {
    const endpoint=document.currentScript.dataset.result;
    const report={errors:[],cases:[],checks:[],preview:{}};
    const log=console.error;
    console.error=(...args)=>{ report.errors.push(args.join(" ").slice(0,500)); log(...args); };
    function scene(n) {
        if (n===8 || n===9)
            return JSON.parse(CartesProjectExamples[n===8?"WovenPetals.cartes":"SineRibbons.cartes"]);
        return {title:"Offset sines",view:{span:5},layers:Array.from({length:n},(_,i)=>({
            source:"y=sin(x+"+(i*0.29).toFixed(2)+") + "+(i/n).toFixed(4),
            color:["#ffe633","#59d9ff","#ff7777","#bd88ff"][i%4],lineWidth:1.5,
            opacity:87,glow:55,radius:8}))};
    }
    function prepare(renderer,layer) {
        const prepared=renderer.prepare(CartesEquation.compile(layer.source));
        return {prepared,style:{rgb:[1,3,5].map(j=>parseInt(layer.color.slice(j,j+2),16)),
            opacity:layer.opacity/100,width:layer.lineWidth,gain:layer.glow/100,radius:layer.radius}};
    }
    async function run() {
        const renderer=await CartesRenderer.mount(document.createElement("div"));
        const d=devicePixelRatio, {camera,element}=renderer, gl=element.getContext("webgl2");
        document.body.append(element);
        renderer.resize(160,96,d);
        for (const n of [1,4,8,9,16,32]) {
            const project=scene(n);
            camera.centreX=camera.centreY=0;
            camera.sideLength=project.view.span;
            camera.constrainUnit125();
            const layers=project.layers.map(l=>prepare(renderer,l));
            for (const glow of [false,true]) {
                layers.forEach((r,i)=>r.style.gain=glow ? project.layers[i].glow/100 : 0);
                const {results,...params}=await CartesProfile.compare(renderer,layers,false,false,{
                    frames:12,edit:()=>CartesEquation.compile(project.layers[0].source+" + 0.001"),
                    snapshot:(mode,canvas)=>{
                        const key=n+"-"+(glow?"glow":"sharp")+"-"+mode;
                        report.preview[key]=canvas.toDataURL("image/png").split(",")[1];
                    }
                });
                report.params={...params,layers:undefined};
                report.cases.push({n,title:project.title,glow,results});
                if (gl.getError()!==gl.NO_ERROR) throw Error("GL error after "+n+" layers");
            }
            layers.forEach(r=>r.prepared.dispose());
        }
        // Compare crossings, different blur kernels, later texture reads,
        // branch tuple sizes, hollow markers, subpixel moves and a partial group.
        renderer.resize(197,119,d);
        camera.centreX=.0125;
        camera.sideLength=6;
        camera.constrainUnit125();
        const sources=["y=(x^2-1)/(x-1)","y=1/x","y=ln(x)","y=texture(tex0,vec2(0.5,0.5)).r",
            "y=step(0,x)","y=x","y=-x","y=floor(x)","y=1/(x-1)+1/(x+1)"];
        const layers=scene(sources.length+1).layers.slice(0,sources.length).map((l,i)=>
            prepare(renderer,{...l,source:sources[i],radius:5+i%3,glow:i%3 ? 60 : 0}));
        for (const rows of [layers,[...layers].reverse(),layers.slice(1,6)]) {
            let ref;
            for (const mode of CartesLayerPass.modes) {
                const info=renderer.paint(rows,true,true,mode);
                if (info.fallback) throw Error(info.fallback);
                const buf=new Uint8Array(element.width*element.height*4);
                gl.readPixels(0,0,element.width,element.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);
                if (!ref) ref=buf;
                else report.checks.push(CartesProfile.difference(ref,buf));
            }
        }
        if (gl.getError()!==gl.NO_ERROR) throw Error("GL error during parity checks");
        layers.forEach(r=>r.prepared.dispose());
        renderer.dispose();
    }
    window.addEventListener("load",async()=>{
        try { await run(); } catch(e) { report.errors.push(String(e.stack||e)); }
        await fetch(endpoint,{method:"POST",body:JSON.stringify(report)});
    });
})();
