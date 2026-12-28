// The catalog is the allowlist and the source for the insert menu and shader tests.
// It covers numeric expressions in a GLSL ES 3.00 fragment shader. Each example
// evaluates to one number. Only the editor's 2D filter input is exposed as tex0.
const CartesBuiltins = (() => {
    const catalog = new Map();
    function group(category, examples) {
        for (const [name, example] of Object.entries(examples)) {
            catalog.set(name, {name, category, example});
        }
    }
    group("Angles", {
        radians:"radians(x)", degrees:"degrees(x)", sin:"sin(x)", cos:"cos(x)", tan:"tan(x)",
        asin:"asin(x)", acos:"acos(x)", atan:"atan(x)", atan2:"atan2(y,x)",
        sinh:"sinh(x)", cosh:"cosh(x)", tanh:"tanh(x)", asinh:"asinh(x)", acosh:"acosh(x)", atanh:"atanh(x)"
    });
    group("Powers", {
        pow:"pow(x,3)", exp:"exp(x)", log:"log(x)", exp2:"exp2(x)", log2:"log2(x)",
        sqrt:"sqrt(x)", inversesqrt:"inversesqrt(x)", ln:"ln(x)", log10:"log10(x)", cbrt:"cbrt(x)"
    });
    group("Common", {
        abs:"abs(x)", sign:"sign(x)", floor:"floor(x)", trunc:"trunc(x)", round:"round(x)",
        roundEven:"roundEven(x)", ceil:"ceil(x)", fract:"fract(x)", mod:"mod(x,2)", modf:"modf(x)",
        min:"min(x,1)", max:"max(x,0)", clamp:"clamp(x,-1,1)", mix:"mix(x,1,0.5)",
        step:"step(0,x)", smoothstep:"smoothstep(-1,1,x)", isnan:"float(isnan(x))", isinf:"float(isinf(x))"
    });
    group("Geometry", {
        length:"length(vec2(x,y))", distance:"distance(vec2(x,y),vec2(1,0))",
        dot:"dot(vec2(x,y),vec2(x,y))", cross:"cross(vec3(x,1,0),vec3(1,y,0)).z",
        normalize:"normalize(vec2(x,1)).x", faceforward:"faceforward(vec2(0,1),vec2(x,y),vec2(1,0)).y",
        reflect:"reflect(vec2(x,y),vec2(0,1)).x", refract:"refract(vec2(x,y),vec2(0,1),0.5).x",
        hypot:"hypot(x,y)"
    });
    group("Matrices", {
        matrixCompMult:"matrixCompMult(mat2(x),mat2(2))[0][0]", outerProduct:"outerProduct(vec2(x,1),vec2(2,y))[0][0]",
        transpose:"transpose(mat2(1,x,y,1))[1][0]", determinant:"determinant(mat2(x,1,1,y))",
        inverse:"inverse(mat2(x,1,1,y))[0][0]"
    });
    for (const name of ["lessThan","lessThanEqual","greaterThan","greaterThanEqual","equal","notEqual"]) {
        group("Logic", {[name]:"float(any(" + name + "(vec2(x,y),vec2(0))))"});
    }
    group("Logic", {any:"float(any(bvec2(x<0,y<0)))", all:"float(all(bvec2(x<0,y<0)))", not:"float(not(bvec2(x<0,y<0)).x)"});
    group("Derivatives", {dFdx:"dFdx(sin(x))",dFdy:"dFdy(y^2)",fwidth:"fwidth(sin(x*y))"});
    group("Bits", {
        floatBitsToInt:"float(floatBitsToInt(x))", floatBitsToUint:"float(floatBitsToUint(x))",
        intBitsToFloat:"intBitsToFloat(floatBitsToInt(x))", uintBitsToFloat:"uintBitsToFloat(floatBitsToUint(x))"
    });
    for (const suffix of ["Unorm2x16","Snorm2x16","Half2x16"]) {
        const pack = "pack" + suffix, unpack = "unpack" + suffix;
        group("Packing", {[pack]:"float(" + pack + "(vec2(x,y)))", [unpack]:unpack + "(" + pack + "(vec2(x,y))).x"});
    }
    const texture = {
        textureSize:"int(0)", texture:"vec2(x,y)", textureProj:"vec3(x,y,1)",
        textureLod:"vec2(x,y),0", textureOffset:"vec2(x,y),ivec2(1,0)",
        texelFetch:"ivec2(x,y),int(0)", texelFetchOffset:"ivec2(x,y),int(0),ivec2(1,0)",
        textureProjOffset:"vec3(x,y,1),ivec2(1,0)", textureLodOffset:"vec2(x,y),0,ivec2(1,0)",
        textureProjLod:"vec3(x,y,1),0", textureProjLodOffset:"vec3(x,y,1),0,ivec2(1,0)",
        textureGrad:"vec2(x,y),vec2(1,0),vec2(0,1)", textureGradOffset:"vec2(x,y),vec2(1,0),vec2(0,1),ivec2(1,0)",
        textureProjGrad:"vec3(x,y,1),vec2(1,0),vec2(0,1)", textureProjGradOffset:"vec3(x,y,1),vec2(1,0),vec2(0,1),ivec2(1,0)"
    };
    for (const [name, args] of Object.entries(texture)) {
        group("Texture", {[name]:name === "textureSize" ? "float(textureSize(tex0,int(0)).x)" : name+"(tex0,"+args+").r"});
    }
    // Older p5 fragment shaders use GLSL ES 1.00 names for the same 2D sampler.
    const legacy = new Map([
        ["texture2D","texture"], ["texture2DProj","textureProj"],
        ["texture2DLod","textureLod"], ["texture2DProjLod","textureProjLod"]
    ]);
    for (const [name,current] of legacy) {
        group("Texture",{[name]:name+"(tex0,"+texture[current]+").r"});
    }
    group("Constructors", {float:"float(x)", int:"float(int(x))", uint:"float(uint(abs(x)))", bool:"float(bool(x))"});
    for (let n = 2; n <= 4; n++) {
        for (const prefix of ["","b","i","u"]) {
            const name = prefix + "vec" + n;
            group("Constructors", {[name]:"float("+name+"(x).x)"});
        }
        group("Constructors", {["mat"+n]:"mat"+n+"(x)[0][0]"});
        for (let m = 2; m <= 4; m++) {
            const name = "mat" + n + "x" + m;
            group("Constructors", {[name]:name+"(x)[0][0]"});
        }
    }

    const scalar = {
        radians:x=>x*Math.PI/180, degrees:x=>x*180/Math.PI, sin:Math.sin, cos:Math.cos, tan:Math.tan,
        asin:Math.asin, acos:Math.acos, atan:Math.atan, atan2:Math.atan2,
        sinh:Math.sinh, cosh:Math.cosh, tanh:Math.tanh, asinh:Math.asinh, acosh:Math.acosh, atanh:Math.atanh,
        pow:Math.pow, exp:Math.exp, log:Math.log, ln:Math.log, log10:Math.log10, exp2:x=>2**x, log2:Math.log2,
        sqrt:Math.sqrt, inversesqrt:x=>1/Math.sqrt(x), cbrt:Math.cbrt, abs:Math.abs, sign:Math.sign,
        floor:Math.floor, trunc:Math.trunc, round:Math.round,
        roundEven:x=>x-Math.floor(x)===.5 ? 2*Math.round(x/2) : Math.round(x),
        ceil:Math.ceil, fract:x=>x-Math.floor(x), mod:(x,y)=>x-y*Math.floor(x/y), modf:x=>x-Math.trunc(x),
        min:Math.min, max:Math.max, clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
        mix:(a,b,t)=>a*(1-t)+b*t, step:(a,x)=>Number(x>=a),
        smoothstep:(a,b,x)=>{const t = Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t);},
        isnan:Number.isNaN, isinf:x=>Math.abs(x)===Infinity,
        lessThan:(a,b)=>a<b, lessThanEqual:(a,b)=>a<=b, greaterThan:(a,b)=>a>b,
        greaterThanEqual:(a,b)=>a>=b, equal:(a,b)=>a===b, notEqual:(a,b)=>a!==b, not:a=>!a
    };
    const component = (v,i) => Array.isArray(v) ? v[i] : v;
    function spread(fn, values) {
        const vector = values.find(Array.isArray);
        return vector ? vector.map((_,i)=>fn(...values.map(v=>component(v,i)))) : fn(...values);
    }
    const dot = (a,b) => Array.isArray(a) ? a.reduce((s,x,i)=>s+x*b[i],0) : a*b;
    const geometric = {
        dot, length:a=>Math.sqrt(dot(a,a)), distance:(a,b)=>geometric.length(spread((x,y)=>x-y,[a,b])),
        normalize:a=>spread(x=>x/geometric.length(a),[a]),
        cross:(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]),
        reflect:(a,n)=>spread((x,y)=>x-2*dot(n,a)*y,[a,n]),
        faceforward:(n,i,r)=>dot(r,i)<0?n:spread(x=>-x,[n]),
        refract:(i,n,eta)=>{
            const c=dot(n,i), k=1-eta*eta*(1-c*c);
            return spread((x,y)=>k<0?0:eta*x-(eta*c+Math.sqrt(k))*y,[i,n]);
        },
        hypot:Math.hypot, any:a=>a.some(Boolean), all:a=>a.every(Boolean)
    };
    const bases = {"":"float",i:"int",u:"uint",b:"bool"};
    function typeInfo(type) {
        const vector = /^([iub]?)vec([234])$/.exec(type);
        if (vector) return {type, base:bases[vector[1]], n:+vector[2], vector:true};
        const matrix = /^mat([234])(?:x([234]))?$/.exec(type);
        if (matrix) return {type, base:"float", n:+matrix[1], rows:+(matrix[2]||matrix[1]), matrix:true};
        return {type, base:type, n:1};
    }
    const vectorOf = (base,n) => n===1 ? base : (base==="float" ? "" : base[0])+"vec"+n;
    const mat = (c,r) => "mat"+c+(c===r?"":"x"+r);

    return {catalog, legacy, scalar, geometric, spread, typeInfo, vectorOf, mat};
})();
if (typeof module !== "undefined" && module.exports) module.exports = CartesBuiltins;
