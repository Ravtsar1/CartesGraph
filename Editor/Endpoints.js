// Project symbolic endpoint coordinates into CSS pixels. Never use a
// viewport sample to decide whether a point belongs to the domain.
const CartesEndpoints = (() => {
    const limit=24;
    function find(profile, [xmin,xmax,ymin,ymax], width, height, stroke) {
        if (!profile || !width || !height) return [];
        const dx=(xmax-xmin)/width, dy=(ymax-ymin)/height;
        const {horizontal,periodic}=profile;
        const points=[];
        const candidates=[...profile.points];
        if (periodic) {
            const start=Math.ceil(horizontal?xmin:ymin),end=Math.floor(horizontal?xmax:ymax);
            if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end-start>=limit*2) return [];
            for(let i=start;i<=end;i++) candidates.push(...periodic(i));
        }
        for (const {t,v,open} of candidates) {
            const x=((horizontal?t:v)-xmin)/dx, y=(ymax-(horizontal?v:t))/dy;
            if (!Number.isFinite(x) || !Number.isFinite(y) ||
                x < -8 || x > width+8 || y < -8 || y > height+8) continue;
            const radius=open ? 4.5 : 2.5+stroke/2;
            points.push({x,y,open,radius});
        }
        // Keep the ordinary trace where separate symbols would overlap.
        if (points.length>limit) return [];
        return points.filter(p=>!points.some(q=>p!==q &&
            Math.hypot(p.x-q.x,p.y-q.y)<p.radius+q.radius+stroke));
    }
    return {find,limit};
})();
if (typeof module!=="undefined") module.exports=CartesEndpoints;
