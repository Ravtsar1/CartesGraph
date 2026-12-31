// Locate finite endpoints of explicit scalar graphs in CSS pixels. Both renderers
// use the same positions. The original evaluator, not a rearranged contour,
// determines which points belong to the graph.
const CartesEndpoints = (() => {
    const limit = 24;
    const finite = Number.isFinite;

    // A sign change may be a jump of the boundary operand itself. Accept a
    // root only if evaluating that operand actually approaches the level.
    function refine(sample, level, a, b, u, v) {
        let best = Math.min(Math.abs(u),Math.abs(v));
        let root = Math.abs(u)<Math.abs(v) ? a : b;
        const tolerance = best*1e-9;
        for (let i=0; i<48; i++) {
            const t = i%2 ? (a+b)/2 : a + (b-a)*(u/(u-v));
            if (!(a<t && t<b)) break;
            const f = sample(t)-level;
            if (!finite(f)) return;
            if (!f) return t;
            if (Math.abs(f)<best) { best=Math.abs(f); root=t; }
            if ((u<0)===(f<0)) { a=t; u=f; }
            else { b=t; v=f; }
        }
        if (best<=tolerance) return root;
    }

    function candidates(profile, lo, hi, pixels) {
        const roots = new Set();
        const steps = Math.min(1024,Math.ceil(pixels/2));
        for (const {sample,integers} of profile.boundaries) {
            let a=lo, u=sample(a);
            for (let i=1; i<=steps; i++) {
                const b=lo+(hi-lo)*i/steps, v=sample(b);
                if (finite(u) && finite(v) && u!==v) {
                    const level = integers ? Math.ceil(Math.min(u,v)) : 0;
                    if (level>=Math.min(u,v) && level<=Math.max(u,v)) {
                        let root;
                        if (u===level) root=a;
                        else if (v===level) root=b;
                        else if (a<0 && b>0 && sample(0)===level) root=0;
                        else root=refine(sample,level,a,b,u-level,v-level);
                        if (finite(root)) roots.add(root);
                        // Do not label an arbitrary subset of a dense staircase.
                        if (roots.size>limit*2) return [];
                    }
                }
                a=b; u=v;
            }
        }
        return roots;
    }

    // Probe successively closer to a boundary. Logs keep changing by the
    // same amount, and poles diverge. Neither has a finite endpoint.
    function approach(value,t,h,unit) {
        let a=value(t+h), b=value(t+h/4);
        if (!finite(a) || !finite(b)) return;
        for (let i=0; i<8; i++) {
            h/=4;
            const c=value(t+h/4);
            if (!finite(c)) return;
            const delta=Math.abs(c-b);
            const noise=32*Number.EPSILON*Math.max(1,Math.abs(c));
            if (delta>Math.max(noise,0.8*Math.abs(b-a))) return;
            if (delta<=unit/50) return c;
            a=b; b=c;
        }
    }

    function find(profile, [xmin,xmax,ymin,ymax], width, height, stroke) {
        if (!profile || !width || !height) return [];
        const dx=(xmax-xmin)/width, dy=(ymax-ymin)/height;
        const {horizontal,value}=profile;
        const unit=horizontal ? dy : dx;
        const same=(a,b)=>Math.abs(a-b)<unit/4;
        const points=[];
        function add(t,v,open) {
            const x=((horizontal?t:v)-xmin)/dx, y=(ymax-(horizontal?v:t))/dy;
            if (x < -8 || x > width+8 || y < -8 || y > height+8) return;
            const radius=open ? 4.5 : 2.5+stroke/2;
            if (points.some(p=>p.open===open && Math.hypot(p.x-x,p.y-y)<0.25)) return;
            points.push({x,y,open,radius});
        }
        const roots=horizontal ? candidates(profile,xmin,xmax,width) : candidates(profile,ymin,ymax,height);
        for (const t of roots) {
            const h=Math.min((horizontal?dx:dy)/4,1e-4*Math.max(1,Math.abs(t)));
            const center=value(t);
            const left=approach(value,t,-h,unit), right=approach(value,t,h,unit);
            if (finite(center)) {
                // A change of formula at a continuous corner needs no marker.
                if (same(center,left) && same(center,right)) continue;
                if (!finite(left) && !finite(right) && (finite(value(t-h)) || finite(value(t+h)))) continue;
                add(t,center,false);
            }
            for (const v of [left,right]) {
                if (finite(v) && !same(v,center)) add(t,v,true);
            }
        }
        // Keep the ordinary trace where separate symbols would overlap.
        if (points.length>limit) return [];
        return points.filter(p=>!points.some(q=>p!==q &&
            Math.hypot(p.x-q.x,p.y-q.y)<p.radius+q.radius+stroke));
    }
    return {find,limit};
})();
if (typeof module!=="undefined") module.exports=CartesEndpoints;
