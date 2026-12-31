// Conservative symbolic analysis for explicit real functions. The renderer still
// samples the original residual. No grid search or epsilon decides membership.
const CartesDomain = (() => {
    class Unresolved extends Error {}
    function stop(reason) { throw new Unresolved(reason); }
    const tooLarge = "The expression exceeds the exact arithmetic limits.";
    // Reduced fractions preserve decimal tokens and make comparisons exact.
    function q(n,d=1n) {
        if (!d) stop("A constant denominator vanishes.");
        if (d<0n) { n=-n; d=-d; }
        let a=n<0n?-n:n, b=d;
        while (b) [a,b]=[b,a%b];
        n/=a; d/=a;
        if (n.toString().length>120 || d.toString().length>120) stop(tooLarge);
        return {n,d};
    }
    const zero=q(0n), one=q(1n), two=q(2n);
    const add=(a,b)=>q(a.n*b.d+b.n*a.d,a.d*b.d);
    const neg=a=>q(-a.n,a.d);
    const sub=(a,b)=>add(a,neg(b));
    const mul=(a,b)=>q(a.n*b.n,a.d*b.d);
    const div=(a,b)=>q(a.n*b.d,a.d*b.n);
    const cmp=(a,b)=>Math.sign(Number(a.n*b.d-b.n*a.d));
    const num=a=>Number(a.n)/Number(a.d);
    const fmt=a=>a.d===1n?String(a.n):a.n+"/"+a.d;
    function decimal(text) {
        const [s,e="0"]=text.toLowerCase().split("e");
        const places=(s.split(".")[1]||"").length-Number(e);
        if (Math.abs(places)>120) stop(tooLarge);
        const digits=BigInt(s.replace(".",""));
        return places>=0?q(digits,10n**BigInt(places)):q(digits*10n**BigInt(-places));
    }

    // Coefficients in ascending degree. A rational form is for limits only.
    // Every operation keeps the domain of its original operands separately.
    function trim(p) {
        while (p.length>1 && !p.at(-1).n) p.pop();
        return p;
    }
    function sum(p,r) {
        return trim(Array.from({length:Math.max(p.length,r.length)},(_,i)=>add(p[i]||zero,r[i]||zero)));
    }
    function product(p,r) {
        if (p.length+r.length>14) stop(tooLarge);
        const out=Array(p.length+r.length-1).fill(zero);
        for (let i=0;i<p.length;i++) for (let j=0;j<r.length;j++)
            out[i+j]=add(out[i+j],mul(p[i],r[j]));
        return trim(out);
    }
    const poly=n=>({n,d:[one]});
    function arithmetic(op,a,b) {
        if (!a || !b) return;
        if (op==="*") return {n:product(a.n,b.n),d:product(a.d,b.d)};
        if (op==="/") return {n:product(a.n,b.d),d:product(a.d,b.n)};
        return {n:sum(product(a.n,b.d),product(op==="-"?b.n.map(neg):b.n,a.d)),d:product(a.d,b.d)};
    }
    function exactRoot(n) {
        if (n<2n) return n;
        let r=n, next=(r+1n)/2n;
        while (next<r) { r=next; next=(r+n/r)/2n; }
        if (r*r!==n) stop("This quadratic has irrational roots. Only rational boundaries are solved here.");
        return r;
    }
    function roots(p) {
        if (p.length===1) return [];
        if (p.length===2) return [div(neg(p[0]),p[1])];
        if (p.length>3) stop("The boundary polynomial has degree above two.");
        const [c,b,a]=p;
        const delta=sub(mul(b,b),mul(q(4n),mul(a,c)));
        if (delta.n<0n) return [];
        const s=q(exactRoot(delta.n),exactRoot(delta.d));
        return [div(sub(neg(b),s),mul(two,a)),div(add(neg(b),s),mul(two,a))];
    }

    // First nonzero Taylor coefficient at t via synthetic division. Its
    // order gives the sign on either side and the limit of a quotient.
    function leading(p,t) {
        for (let order=0;p.length;order++) {
            const reduced=[];
            let v=p.at(-1);
            for (let i=p.length-2;i>=0;i--) {
                reduced.push(v);
                v=add(p[i],mul(t,v));
            }
            if (v.n) return {order,v};
            p=reduced.reverse();
        }
        return {order:Infinity,v:zero};
    }
    function sign(p,t,side) {
        const {v,order}=leading(p,t);
        if (order && !side) return 0;
        return cmp(v,zero)*(side<0 && order%2 ? -1 : 1);
    }
    function limit(form,t,side) {
        const a=leading(form.n,t), b=leading(form.d,t);
        if (!b.v.n) return NaN;
        if (a.order>b.order) return 0;
        if (a.order<b.order) return sign(form.n,t,side)*sign(form.d,t,side)*Infinity;
        return num(div(a.v,b.v));
    }

    const sameTree=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const isVar=n=>n && (n.op==="x" || n.op==="y");
    const isPi=n=>n && ["PI","pi"].includes(n.op);
    // Recognize integer multiples of pi times the independent variable.
    // A decimal approximation of pi never satisfies this identity.
    function piMultiple(tree) {
        const [a,b]=tree.args;
        if (isVar(tree)) return {x:1,pi:0,k:one};
        if (isPi(tree)) return {x:0,pi:1,k:one};
        if (["tau","TAU"].includes(tree.op)) return {x:0,pi:1,k:two};
        if (/^[.0-9]/.test(tree.op)) return {x:0,pi:0,k:decimal(tree.op)};
        if (tree.op==="-" && !b) {
            const item=piMultiple(a);
            return item && {...item,k:neg(item.k)};
        }
        if (tree.op!=="*") return;
        const u=piMultiple(a),v=piMultiple(b);
        if (u && v) return {x:u.x+v.x,pi:u.pi+v.pi,k:mul(u.k,v.k)};
    }
    function sinIndex(tree) {
        if (tree.op!=="sin") return;
        const factor=piMultiple(tree.args[0]);
        if (factor?.x===1 && factor.pi===1 && factor.k.d===1n) return factor.k.n;
    }

    // A sorted finite sign chart. No midpoint sampling is required: all
    // possible sign changes were enumerated before evaluating each side.
    function describe(axis,chart) {
        const runs=[];
        let start=null, included=false, inside=chart[0].left;
        for (const {t,center,right} of chart) {
            if (inside && (!center || !right)) runs.push([start,included,t,center]);
            if (!inside && center && !right) runs.push([t,true,t,true]);
            if (right && (!inside || !center)) { start=t; included=center; }
            inside=right;
        }
        if (inside) runs.push([start,included,null,false]);
        if (!runs.length) return "No real inputs";
        if (runs.length===1) {
            const [a,ai,b,bi]=runs[0];
            if (!a && !b) return "All real "+axis;
            if (!a) return axis+(bi?" ≤ ":" < ")+fmt(b);
            if (!b) return axis+(ai?" ≥ ":" > ")+fmt(a);
            if (a===b) return axis+" = "+fmt(a);
            return fmt(a)+(ai?" ≤ ":" < ")+axis+(bi?" ≤ ":" < ")+fmt(b);
        }
        if (!runs[0][0] && !runs.at(-1)[2] && runs.slice(1).every(([a],i)=>a===runs[i][2]))
            return axis+" ≠ "+runs.slice(1).map(([a])=>fmt(a)).join(", ");
        return axis+" ∈ "+runs.map(([a,ai,b,bi])=>a===b?"{"+fmt(a)+"}":
            (ai?"[":"(")+(a?fmt(a):"−∞")+", "+(b?fmt(b):"∞")+(bi?"]":")")).join(" ∪ ");
    }
    // at(t,0) gives the defined value, at(t,±1) the corresponding one-sided
    // limit. null means outside the domain, NaN means limit not established.
    // Floating point is used only to place proven, finite symbols on screen.
    const total = {
        sin:Math.sin,cos:Math.cos,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,
        asinh:Math.asinh,atan:Math.atan,exp:Math.exp,exp2:x=>2**x,abs:Math.abs,
        cbrt:Math.cbrt,radians:x=>x*Math.PI/180,degrees:x=>x*180/Math.PI,
        min:Math.min,max:Math.max,hypot:Math.hypot
    };
    const restricted = {
        sqrt:[Math.sqrt,[[0,">="]]],inversesqrt:[x=>1/Math.sqrt(x),[[0,">"]]],
        log:[Math.log,[[0,">"]]],ln:[Math.log,[[0,">"]]],
        log2:[Math.log2,[[0,">"]]],log10:[Math.log10,[[0,">"]]],
        asin:[Math.asin,[[-1,">="],[1,"<="]]],acos:[Math.acos,[[-1,">="],[1,"<="]]],
        atanh:[Math.atanh,[[-1,">"],[1,"<"]]],acosh:[Math.acosh,[[1,">="]]]
    };
    const compare={"<":s=>s<0,"<=":s=>s<=0,">":s=>s>0,">=":s=>s>=0,"==":s=>s===0,"!=":s=>s!==0};
    function solve(tree,axis) {
        const cuts=new Map();
        function polynomialTest(p,op) {
            for (const t of roots(p)) cuts.set(fmt(t),t);
            return (t,side)=>compare[op](sign(p,t,side));
        }
        function test(a,op,b) {
            const diff=arithmetic("-",a.form,b.form);
            if (!diff || diff.d.length!==1 || !diff.d[0].n)
                stop("This restriction needs a polynomial comparison with rational coefficients.");
            return polynomialTest(diff.d[0].n<0n?diff.n.map(neg):diff.n,op);
        }
        function nonzero(a) {
            if (a.nonzero) return a.nonzero();
            if (!a.form) stop("The denominator has no supported symbolic zero rule.");
            return polynomialTest(a.form.n,"!=");
        }
        const constant=v=>({form:poly([v]),at:()=>num(v)});
        const nil=constant(zero);
        // Do not infer validity from an arithmetic result. A cancelled factor
        // must still be excluded, even inside a larger expression or a power.
        function binary(a,b,fn) {
            return (t,s)=>{
                const x=a.at(t,s), y=b.at(t,s);
                return x===null || y===null ? null : fn(x,y,t,s);
            };
        }
        function build(node) {
            const {op,args}=node;
            if (isVar(node)) return {form:poly([zero,one]),at:t=>num(t)};
            if (/^[.0-9]/.test(op)) return constant(decimal(op));
            if (isPi(node)) return {at:()=>Math.PI};
            if (op==="TAU" || op==="tau") return {at:()=>2*Math.PI};
            if (op==="e") return {at:()=>Math.E};
            if (op==="true" || op==="false") return {at:()=>op==="true"};
            const [a,b,c]=args.map(build);
            if (op==="?:") return {at:(t,s)=>{
                const choose=a.at(t,s);
                return choose===null?null:(choose?b:c).at(t,s);
            }};
            if (op==="&&" || op==="||") return {at:(t,s)=>{
                const first=a.at(t,s);
                return first===null || first===(op==="||") ? first : b.at(t,s);
            }};
            if (op==="!") return {at:(t,s)=>{const v=a.at(t,s); return v===null?null:!v;}};
            if (Object.hasOwn(compare,op)) {
                const matches=test(a,op,b);
                return {at:binary(a,b,(x,y,t,s)=>matches(t,s))};
            }
            if (op==="-" && !b) return {
                form:arithmetic("-",nil.form,a.form),nonzero:()=>nonzero(a),
                at:(t,s)=>{const v=a.at(t,s); return v===null?null:-v;}
            };
            if (["+","-","*","/"].includes(op)) {
                const form=arithmetic(op,a.form,b.form);
                const valid=op==="/"?nonzero(b):null;
                const sinc=op==="/" && args[0].op==="sin" && sameTree(args[0].args[0],args[1]);
                const result={form,at:binary(a,b,(x,y,t,s)=>{
                    if (valid && !valid(t,s)) return null;
                    if (form) return limit(form,t,s);
                    if (op==="/") {
                        if (y===0) {
                            if (sinc && s) return 1;
                            if (s && b.positiveSide && Number.isFinite(x) && x!==0) return Math.sign(x)*Infinity;
                            return NaN;
                        }
                        return x/y;
                    }
                    return op==="+"?x+y:op==="-"?x-y:x*y;
                })};
                if (op==="*") result.nonzero=()=>{
                    const f=nonzero(a),g=nonzero(b);
                    return (t,s)=>f(t,s)&&g(t,s);
                };
                if (op==="/") result.nonzero=()=>nonzero(a);
                return result;
            }
            if (op==="^" || op==="pow") {
                const exponent=b.form;
                if (!exponent || exponent.n.length!==1 || exponent.d.length!==1 || !exponent.d[0].n) {
                    if (a.form?.n.length===1 && a.form.d.length===1 && a.form.n[0].n*a.form.d[0].n>0n)
                        return {at:binary(a,b,(x,y)=>Number.isFinite(y)?Math.pow(x,y):NaN)};
                    stop("This exponent requires a separate real-power analysis.");
                }
                const power=div(exponent.n[0],exponent.d[0]);
                const n=num(power);
                const check=power.d!==1n?test(a,n<0?">":">=",nil):n<0?nonzero(a):null;
                let form;
                if (a.form && power.d===1n && Math.abs(n)<=12) {
                    form=poly([one]);
                    for(let i=0;i<Math.abs(n);i++) form=arithmetic("*",form,a.form);
                    if (n<0) form={n:form.d,d:form.n};
                }
                return {form,nonzero:()=>n===0?()=>true:nonzero(a),at:binary(a,b,(x,y,t,s)=>{
                    if (check && !check(t,s)) return null;
                    return form?limit(form,t,s):Math.pow(x,n);
                })};
            }
            if (op==="step" || op==="sign") {
                const u=op==="step"?b:a,v=op==="step"?a:nil;
                const below=test(u,"<",v), above=test(u,">",v);
                return {at:binary(u,v,(x,y,t,s)=>op==="step"?Number(!below(t,s)):
                    below(t,s)?-1:above(t,s)?1:0)};
            }
            if (Object.hasOwn(restricted,op)) {
                const [fn,rules]=restricted[op];
                const checks=rules.map(([k,rel])=>test(a,rel,constant(q(BigInt(k)))));
                const result={at:(t,s)=>{
                    const v=a.at(t,s);
                    if (v===null || !checks.every(check=>check(t,s))) return null;
                    // The real argument approaches zero from the permitted side.
                    return fn(v===0 ? 0 : v);
                }};
                if (op==="sqrt" || op==="inversesqrt") {
                    result.nonzero=()=>op==="sqrt" ? nonzero(a) : ()=>true;
                    result.positiveSide=true;
                }
                return result;
            }
            if (Object.hasOwn(total,op) && !(op==="atan" && b)) {
                const fn=total[op];
                if (b) return {at:binary(a,b,(x,y)=>fn(x,y))};
                const expr={at:(t,s)=>{
                    const x=a.at(t,s);
                    if (x===null) return null;
                    // exp(log(u)) approaches zero at the excluded endpoint.
                    if ((op==="exp" || op==="exp2") && x===-Infinity &&
                        ["log","ln","log2","log10"].includes(args[0].op)) return 0;
                    if (!Number.isFinite(x)) return NaN;
                    return fn(x);
                }};
                if (op==="abs" || op==="cbrt") expr.nonzero=()=>nonzero(a);
                if (["exp","exp2","cosh"].includes(op)) expr.nonzero=()=>()=>true;
                if (op==="abs") expr.positiveSide=true;
                return expr;
            }
            stop("No symbolic domain rule for "+op+" in this expression.");
        }
        const horizontal=axis==="x";
        const openPoints=[];
        const omitted=[];
        let periodic;
        function locate(t,at) {
            const left=at(t,-1),center=at(t,0),right=at(t,1);
            if ([left,center,right].some(Number.isNaN) || (center!==null && !Number.isFinite(center))) {
                omitted.push(fmt(t));
                return;
            }
            const set=new Set([left,right].filter(Number.isFinite));
            if (center!==null && (left!==center || right!==center)) openPoints.push({t:num(t),v:center,open:false});
            set.delete(center);
            for (const v of set) openPoints.push({t:num(t),v,open:true});
        }

        // Integer families are enumerated from the viewport, never by testing
        // whether a floating point sine happens to be zero at the boundary.
        let text,detail;
        const [u,v]=tree.args;
        const index=tree.op==="/"?sinIndex(v):undefined;
        const overSine=index===1n || index===-1n;
        if (["floor","ceil","trunc","fract"].includes(tree.op) && isVar(u)) {
            text="All real "+axis;
            periodic=k=>{
                if (tree.op==="trunc" && !k) return [];
                const other=tree.op==="ceil" || (tree.op==="trunc" && k<0)?k+1:k-1;
                return [{t:k,v:tree.op==="fract"?0:k,open:false},{t:k,v:tree.op==="fract"?1:other,open:true}];
            };
            detail="Jumps at integer boundaries have separate included and excluded values.";
        } else if (tree.op==="tan" && isVar(u)) {
            text=axis+" ≠ π/2 + kπ, k ∈ ℤ";
            detail="The excluded inputs are poles. There is no finite endpoint.";
        } else {
            const fn=build(overSine?u:tree);
            const sorted=[...cuts.values()].sort(cmp);
            if (!sorted.length) sorted.push(zero);
            const chart=sorted.map(t=>({
                t,left:fn.at(t,-1)!==null,center:fn.at(t,0)!==null,right:fn.at(t,1)!==null
            }));
            text=describe(axis,chart);
            for (const t of cuts.values()) {
                if (!overSine) locate(t,fn.at);
                else if (t.d!==1n) omitted.push(fmt(t));
            }
            if (overSine) {
                const n=sinIndex(u);
                if (text==="All real "+axis) text=axis+" ∉ ℤ";
                else text+=" and "+axis+" ∉ ℤ";
                if (n!==undefined) {
                    // l'Hopital at k gives n cos(nπk) / (m cos(mπk)).
                    periodic=k=>[{t:k,v:Number(n/index)*((n-index)*BigInt(k)%2n?-1:1),open:true}];
                    detail="Integer inputs are excluded. The derivative ratio gives the finite limits.";
                } else if (fn.form?.n.length===1 && fn.form.n[0].n && fn.form.d.length===1 && !cuts.size) {
                    detail="Integer inputs are poles of the quotient. There is no finite endpoint.";
                } else {
                    detail="Integer inputs are excluded. The limits of this quotient are unresolved.";
                    omitted.push("integers");
                }
            }
        }
        const profile=openPoints.length || periodic ? {horizontal,points:openPoints,periodic} : undefined;
        if (omitted.length && !detail) detail="No marker where the limit is unresolved at "+axis+" = "+omitted.join(", ")+".";
        if (!detail) detail=openPoints.length?"Filled points are included. Rings show excluded finite limits.":
            "There are no finite boundary markers for this rule.";
        return {status:"solved",text,detail,markers:omitted.length?"partial":"solved",profile};
    }

    function analyze(tree,output,gpuOnly) {
        const unavailable=(text,detail)=>({status:"unresolved",text,detail,markers:"unresolved"});
        if (gpuOnly) return unavailable("WebGL only","Shader operations can draw a curve without a symbolic domain rule.");
        if (!tree) return unavailable("Implicit relation","The solver needs y = f(x) or x = f(y). Implicit curves do not get endpoint markers.");
        try { return solve(tree,output==="y"?"x":"y"); }
        catch (error) {
            if (!(error instanceof Unresolved)) throw error;
            return unavailable("Unresolved",error.message+" No endpoint markers are inferred.");
        }
    }
    return {analyze};
})();
if (typeof module!=="undefined") module.exports=CartesDomain;
