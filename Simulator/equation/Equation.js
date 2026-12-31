// A typed expression compiler. No raw editor text is ever emitted as shader code.
const CartesEquation = (() => {
    const builtins = typeof CartesBuiltins !== "undefined" ? CartesBuiltins : require("./Builtins");
    const {catalog, scalar, geometric, spread, typeInfo, vectorOf, mat} = builtins;
    class EquationError extends Error {
        constructor(message, at) {
            super(message);
            this.name = "EquationError";
            this.at = at;
        }
    }
    function fail(at,message) { throw new EquationError(message,at); }

    const symbol = new Map([["π","pi"],["τ","tau"],["−","-"],["×","*"],["÷","/"]]);
    function tokenize(source) {
        if (source.length > 512) fail(512,"Use at most 512 characters.");
        const tokens = [];
        const pattern = /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?|[A-Za-z_]\w*|<=|>=|==|!=|&&|\|\||<<|>>|./gy;
        for (const match of source.matchAll(pattern)) {
            const value = symbol.get(match[0]) ?? match[0], at = match.index;
            if (/^\s/.test(value)) continue;
            if (tokens.length >= 128) fail(at,"Use at most 128 tokens.");
            if (value==="²" || value==="³") {
                if (tokens.length+2 > 128) fail(at,"Use at most 128 tokens.");
                tokens.push({kind:"^",value:"^",at},{kind:"number",value:value==="²"?"2":"3",at});
                continue;
            }
            if (value === "/" && ["*", "/"].includes(source[at+1])) fail(at,"Comments are not expressions.");
            let kind = value;
            if (/^(?:\d|\.\d)/.test(value)) {
                const n = Number(value);
                if (!Number.isFinite(Math.fround(n)) || (/[1-9]/.test(value.split(/[eE]/)[0]) && Math.fround(n)===0)) {
                    fail(at,"Number outside the shader range.");
                }
                kind = "number";
            } else if (/^[A-Za-z_]/.test(value)) {
                kind = "name";
            } else if (!"+-*/^()=,.[]%!<>?:&|~".includes(value[0])) fail(at,"Unexpected character.");
            tokens.push({kind,value,at});
        }
        tokens.push({kind:"end",at:source.length});
        return tokens;
    }

    const constants = new Map([["pi",Math.PI],["PI",Math.PI],["tau",2*Math.PI],["TAU",2*Math.PI],["e",Math.E]]);
    const literal = n => /[.e]/.test(String(n)) ? String(n) : n+".0";
    const priorities = new Map([
        ["||",1], ["&&",2], ["|",3], ["&",4], ["==",5], ["!=",5], ["<",6],[">",6],["<=",6],[">=",6],
        ["<<",7],[">>",7], ["+",8], ["-",8], ["*",9], ["/",9], ["%",9]
    ]);
    const binary = {
        "+":(a,b)=>a+b, "-":(a,b)=>a-b, "*":(a,b)=>a*b, "/":(a,b)=>a/b, "%":scalar.mod,
        "==":(a,b)=>a===b, "!=":(a,b)=>a!==b, "<":(a,b)=>a<b, ">":(a,b)=>a>b, "<=":(a,b)=>a<=b, ">=":(a,b)=>a>=b,
        "&&":(a,b)=>a&&b, "||":(a,b)=>a||b, "&":(a,b)=>a&b, "|":(a,b)=>a|b, "<<":(a,b)=>a<<b, ">>":(a,b)=>a>>b
    };
    // Tests for real-valued inputs. The same predicate is emitted for each
    // component of a GLSL vector overload.
    const domains = new Map([
        ["sqrt", [u=>u+" >= 0.0", u=>u>=0]],
        ...["log","ln","log2","log10","inversesqrt"].map(name=>[name,[u=>u+" > 0.0",u=>u>0]]),
        ...["asin","acos"].map(name=>[name,[u=>"abs("+u+") <= 1.0",u=>Math.abs(u)<=1]]),
        ["acosh",[u=>u+" >= 1.0",u=>u>=1]],
        ["atanh",[u=>"abs("+u+") < 1.0",u=>Math.abs(u)<1]],
        ["tan",[u=>"mod("+u+",3.141592653589793) != 1.5707963267948966",
            u=>Math.abs(u%Math.PI)!==Math.PI/2]]
    ]);

    function compile(source) {
        const tokens = tokenize(source);
        let index = 0, depth = 0, gpuOnly = false;
        const lines = [];
        // Keep scalar boundary operands for explicit graphs. They locate candidate
        // endpoints only. The original guarded expression decides membership.
        const boundaries = [];
        function boundary(a, b, integers = false) {
            if (a.type !== "float" || (b && b.type !== "float") || (a.constant && (!b || b.constant))) return;
            // Look for zeros before even powers erase a sign change.
            if (!b && !integers && a.zeroBase) a=a.zeroBase;
            boundaries.push({sample:b ? (x,y)=>a.run(x,y)-b.run(x,y) : a.run, integers});
        }
        const peek = () => tokens[index];
        const take = kind => peek().kind === kind && tokens[index++];
        const expect = (kind,msg) => take(kind) || fail(peek().at,msg);
        function nest(at,fn) {
            if (++depth > 16) fail(at,"Use at most 16 nested expressions.");
            const result = fn();
            depth--;
            return result;
        }
        const atom = (type, ref, run, constant=false) => ({...typeInfo(type),ref,run,constant,rules:[]});
        const number = n => atom("float",literal(n),()=>n,true);
        const variable = id => ({...atom("float",id,id==="x" ? (x,y)=>x : (x,y)=>y), [id]:true});
        function emit(type, code, args, fn, canConst=true) {
            if (!fn) gpuOnly = true;
            const ref = "cg"+lines.length;
            const constant = !!fn && canConst && args.every(a=>a.constant);
            const qualifiers=constant && args.every(a=>!a.rules.length) ? "const " : "";
            lines.push(qualifiers+type+" "+ref+" = "+code+";");
            const run = !fn ? ()=>NaN : args.length===1 ? (x,y)=>fn(args[0].run(x,y)) :
                args.length===2 ? (x,y)=>fn(args[0].run(x,y),args[1].run(x,y)) :
                (x,y)=>fn(...args.map(a=>a.run(x,y)));
            const value = constant ? run() : undefined;
            const node = atom(type,ref,constant ? ()=>value : run,constant);
            node.x = args.some(a=>a.x);
            node.y = args.some(a=>a.y);
            node.code=code;
            // Products such as a^4 share their input. Carry each rule once.
            node.rules = [...new Set(args.flatMap(a=>a.rules))];
            return node;
        }

        // A guard excludes undefined points, while a key distinguishes pieces
        // separated by a pole or jump. Both use the same compiled operands on
        // the CPU and GPU. Invalid intermediate values must not be hidden by
        // operations such as exp(log(0)) or a comparison with NaN.
        function guard(node, code, test) {
            const line=lines.length-1, ok=node.ref+"Valid";
            lines[line]="bool "+ok+" = "+code+";\n"+node.type+" "+node.ref+
                " = "+ok+" ? ("+node.code+") : "+node.type+"(0);";
            node.rules.push({code:ok,test});
            return node;
        }
        function piece(node, code, key) {
            node.rules.push({code,key});
            return node;
        }
        function selected(condition, yes, no) {
            // Only the active arm can invalidate the result or split a curve.
            const rules=[...condition.rules];
            for (const [arm,on] of [[yes,true],[no,false]]) {
                if (!arm) continue;
                const active=on ? condition.ref : "!"+condition.ref;
                for (const rule of arm.rules) {
                    if (rule.test) rules.push({
                        code:"(!("+active+") || "+rule.code+")",
                        test:(x,y)=>condition.run(x,y)!==on || rule.test(x,y)
                    });
                    else rules.push({
                        code:"("+active+" ? "+rule.code+" : 0.0)",
                        key:(x,y)=>condition.run(x,y)===on ? rule.key(x,y) : 0
                    });
                }
            }
            return rules;
        }

        function compileField(node) {
            const checks=node.rules.filter(rule=>rule.test);
            const pieces=node.rules.filter(rule=>rule.key);
            const code=lines.filter(Boolean);
            if (checks.length) code.push("if (!("+checks.map(r=>r.code).join(" && ")+
                ")) return uintBitsToFloat(0x7fc00000u);");
            const end="return "+node.ref+";";
            const residual=checks.length ? (x,y)=>{
                const value=node.run(x,y);
                return !Number.isFinite(value) || checks.every(r=>r.test(x,y)) ? value : NaN;
            } : node.run;
            const field={glsl:[...code,end].join("\n"),residual};
            if (pieces.length) {
                field.branch={
                    count:pieces.length,
                    glsl:[...code,"region = Region("+pieces.map(r=>r.code).join(",")+");",end].join("\n"),
                    matches:(x,y,u,v)=>pieces.every(r=>r.key(x,y)===r.key(u,v))
                };
            }
            return field;
        }
        function numeric(a,at) {
            if (a.type==="float") return a;
            if (["int","uint"].includes(a.type)) return emit("float","float("+a.ref+")",[a],Number);
            fail(at,"Expected a number. Select a component or use length(), dot() or float().");
        }

        function divisor(node,b) {
            if (b.matrix || b.constant && !b.vector) return node;
            const zero=b.base==="float" ? "0.0" : b.base==="uint" ? "0u" : "0";
            if (b.vector) {
                return guard(node,"all(notEqual("+b.ref+","+b.type+"(0)))",
                    (x,y)=>b.run(x,y).every(v=>v!==0));
            }
            boundary(b);
            guard(node,b.ref+" != "+zero,(x,y)=>b.run(x,y)!==0);
            return piece(node,"sign(float("+b.ref+"))",(x,y)=>Math.sign(b.run(x,y)));
        }

        // A plot needs only the zero set. Keep the ordinary residual for
        // evaluating values and domains, and lower eligible scalar relations
        // to a smooth field separately. Each temporary has one consumer.
        function isolatable(node, solve) {
            const declaration = lines.length - 1;
            node.solve = target => {
                lines[declaration] = ""; // omit the singular operation in the plot
                return solve(target);
            };
            return node;
        }

        function reciprocal(node,numerator,denominator) {
            // Never clear a variable or zero numerator. Both may have a
            // common zero with the denominator and fill a removable hole.
            if (node.type!=="float" || !numerator.constant || denominator.constant ||
                !Number.isFinite(Math.fround(numerator.run())) || Math.fround(numerator.run())===0) return node;
            return isolatable(node, target => emit("float",
                target.ref+" * "+denominator.ref+" - "+numerator.ref,
                [target,denominator,numerator], (v,x,c)=>v*x-c));
        }

        function logarithm(node,argument,base) {
            if (argument.type!=="float" || argument.constant) return node;
            return isolatable(node, target => {
                // Use x-exp(y) on the vertical tail and log(x)-y on the
                // horizontal tail. Extend both along their tangent at (1,0)
                // outside the safe half. Taking the smaller field keeps even
                // a many-unit pixel footprint linear across the nearer tail.
                // exp(-80) is positive in float32 and far below pixel scale.
                const t = emit("float",target.ref+" * "+literal(base),[target],v=>v*base);
                const x = argument.ref, y = t.ref;
                return emit("float",
                    "min("+x+" - exp(clamp("+y+",-80.0,0.0)) - max("+y+",0.0), "+
                    "min("+x+" - 1.0,0.0) + log(max("+x+",1.0)) - "+y+")",
                    [argument,t], (u,v)=>Math.min(
                        u - (v>0 ? 1+v : Math.exp(Math.max(-80,v))),
                        (u>1 ? Math.log(u) : u-1) - v));
            });
        }

        function power(a,b,at) {
            if (a.matrix || b.matrix || a.base!=="float" || b.base!=="float" || (b.vector && b.n!==a.n)) {
                fail(at,"Use numeric powers with matching components.");
            }
            const exponent = b.constant && !b.vector ? b.run() : undefined;
            if (exponent===3 || exponent===4) {
                // Use direct products for small integer powers of signed bases.
                let result = a;
                for (let i=1; i<exponent; i++) result=combine("*",result,a,at);
                return result;
            }
            if (exponent===2) {
                const squared=emit(a.type,a.ref+" * "+a.ref,[a],v=>spread(x=>x*x,[v]));
                squared.zeroBase=a.zeroBase ?? a;
                return squared;
            }
            if (exponent===1) return a;
            if (exponent===0) return emit(a.type,a.type+"(1.0)",[a],v=>spread(()=>1,[v]));
            const expr = i => {
                const base = a.ref+i, n = b.ref+(b.vector ? i : "");
                return "cgPower("+base+","+n+")";
            };
            const code = a.vector ? a.type+"("+Array.from("xyzw".slice(0,a.n),c=>expr("."+c)).join(",")+")" : expr("");
            const result = emit(a.type,code,[a,b],(x,y)=>spread(Math.pow,[x,y]),false);
            if (!a.vector) {
                guard(result,"("+a.ref+" != 0.0 || "+b.ref+" >= 0.0) && ("+
                    a.ref+" >= 0.0 || "+b.ref+" == trunc("+b.ref+"))",(x,y)=>{
                        const base=a.run(x,y), exponent=b.run(x,y);
                        return (base!==0 || exponent>=0) && (base>=0 || Number.isInteger(exponent));
                    });
                if (!Number.isInteger(exponent) || exponent<0) boundary(a);
                if (exponent<0) piece(result,"sign("+a.ref+")",(x,y)=>Math.sign(a.run(x,y)));
            }
            return exponent===-1 ? reciprocal(result,number(1),a) : result;
        }

        function combine(op,a,b,at) {
            if (op==="^") return power(a,b,at);
            if ((op==="/" || op==="%") && b.constant && b.run()===0) fail(at,"Cannot divide by zero.");
            const cmp = ["==","!=","<",">","<=",">=","||","&&"].includes(op);
            if ((op==="||" || op==="&&") && (a.type!=="bool" || b.type!=="bool"))
                fail(at,"Logical operators require two conditions.");
            if ((a.base==="bool" || b.base==="bool") &&
                (!["==","!=","||","&&"].includes(op) || a.type!==b.type))
                fail(at,"Use float() to convert a Boolean to a number.");
            if (cmp && (a.n!==1 || b.n!==1)) fail(at,"Use a vector comparison function.");
            if (cmp) boundary(a,b);
            if (a.type==="sampler2D" || b.type==="sampler2D") fail(at,"Use tex0 in a texture function.");
            if (a.n!==1 && b.n!==1 && a.n!==b.n && !(a.matrix || b.matrix)) fail(at,"Vector lengths must match.");
            let type = cmp ? "bool" : a.n>1 ? a.type : b.type;
            if (a.type!==b.type && a.n===1 && b.n===1 && a.base!=="bool" && b.base!=="bool" && (a.base==="float" || b.base==="float")) {
                a=numeric(a,at); b=numeric(b,at);
                if (!cmp) type="float";
            }
            let calc = (x,y)=>Array.isArray(x)||Array.isArray(y)?spread(binary[op],[x,y]):binary[op](x,y);
            if (a.matrix || b.matrix) {
                calc=null;
                if (op==="*" && a.matrix && b.matrix) type=mat(b.n,a.rows);
                else if (op==="*" && a.matrix && b.vector) type="vec"+a.rows;
                else if (op==="*" && a.vector && b.matrix) type="vec"+b.n;
            }
            const code = op==="%" && (a.base==="float" || b.base==="float") ?
                "mod("+a.ref+","+b.ref+")" : a.ref+" "+op+" "+b.ref;
            const result = emit(type,code,[a,b],calc);
            if (op==="&&" || op==="||") {
                const and=op==="&&";
                result.rules=selected(a,and?b:null,and?null:b);
                result.run=and ? (x,y)=>a.run(x,y) && b.run(x,y) : (x,y)=>a.run(x,y) || b.run(x,y);
            }
            if (op==="/" || op==="%") divisor(result,b);
            if (a.type!=="float" || b.type!=="float" || type!=="float") return result;
            if (op==="/" && a.constant) return reciprocal(result,a,b);
            // Preserve a solvable side through a finite shift or nonzero
            // scale, e.g. y = 2*ln(x) - 3. Never invert a variable factor.
            const reverse = b.solve && a.constant;
            const term = reverse ? b : a, k = reverse ? a : b;
            if (term.solve && k.constant && Number.isFinite(Math.fround(k.run()))) {
                const inverse = {"+":"-", "-":"+", "*":"/", "/":"*"}[op];
                if (inverse && (op==="+" || op==="-" || Math.fround(k.run())!==0)) {
                    return isolatable(result, target => term.solve(reverse && op==="-"
                        ? combine("-",k,target,at) : combine(inverse,target,k,at)));
                }
            }
            return result;
        }

        function call(token, args) {
            const {at} = token;
            const name = builtins.legacy.get(token.value) ?? token.value;
            const info = catalog.get(name);
            if (!info) fail(at,"Unknown function. See the Functions tab.");
            const invalid = () => fail(at,"Try "+info.example+".");
            const arity = (...allowed) => { if (!allowed.includes(args.length)) invalid(); };
            if (!args.length) invalid();
            const [a,b,c] = args;
            const refs = args.map(v=>v.ref);
            function checked(result) {
                if (["sqrt","inversesqrt","log","ln","log2","log10","sign"].includes(name)) boundary(a);
                if (["asin","acos","atanh","acosh"].includes(name)) boundary(a,number(1));
                if (["asin","acos","atanh"].includes(name)) boundary(a,number(-1));
                if (["floor","ceil","trunc","fract"].includes(name)) boundary(a,null,true);
                if (name==="step") boundary(a,b);
                if (domains.has(name)) {
                    const [code,test]=domains.get(name);
                    const terms=a.vector ? [..."xyzw".slice(0,a.n)].map(s=>code(a.ref+"."+s)) : [code(a.ref)];
                    guard(result,terms.join(" && "),(x,y)=>{
                        const input=a.run(x,y);
                        return a.vector ? input.every(test) : test(input);
                    });
                }
                if (name==="mod") divisor(result,b);
                if (result.type!=="float") return result;
                if (name==="tan")
                    piece(result,"floor("+a.ref+" / 3.141592653589793 + 0.5)",
                        (x,y)=>Math.floor(a.run(x,y)/Math.PI+0.5));
                if (["floor","ceil","trunc","sign","step","round","roundEven"].includes(name))
                    piece(result,result.ref,result.run);
                if (name==="fract") piece(result,"floor("+a.ref+")",(x,y)=>Math.floor(a.run(x,y)));
                if (name==="atan2" || name==="atan" && b)
                    guard(result,a.ref+" != 0.0 || "+b.ref+" != 0.0",(x,y)=>a.run(x,y)!==0 || b.run(x,y)!==0);
                return result;
            }
            const invoke = (type,fn,identifier=name,params=refs,constant=true) =>
                checked(emit(type,identifier+"("+params.join(",")+")",args,fn,constant));
            if (info.category==="Texture") {
                if (a.type!=="sampler2D" || args.slice(1).some(t=>t.type==="sampler2D")) invalid();
                const count = name==="textureSize"?2 : name.includes("Grad")?4 :
                    (name.includes("Lod") || name.startsWith("texelFetch"))?3:2;
                const full = count + Number(name.endsWith("Offset"));
                if (count===2 && name!=="textureSize") arity(full,full+1);
                else arity(full);
                if (name==="textureSize" && b.type==="float") refs[1]="int("+b.ref+")";
                if (name.startsWith("texelFetch") && c.type==="float") refs[2]="int("+c.ref+")";
                return invoke(name==="textureSize"?"ivec2":"vec4",null);
            }
            if (args.some(t=>t.type==="sampler2D")) invalid();
            if (info.category==="Constructors") {
                const out = typeInfo(name);
                if (out.matrix) {
                    const count = args.reduce((n,x)=>n+x.n,0);
                    if (!(args.length===1 && !a.vector) && count!==out.n*out.rows) invalid();
                    return invoke(name,null);
                }
                if (args.some(t=>t.matrix)) invalid();
                const convert = {float:Number, int:v=>v|0, uint:v=>v>>>0, bool:Boolean}[out.base];
                if (out.n===1) {
                    arity(1);
                    if (a.vector) invalid();
                    return invoke(name,convert);
                }
                const total = args.reduce((n,v)=>n+v.n,0);
                if (total!==1 && (total<out.n || total-args.at(-1).n>=out.n)) invalid();
                return invoke(name,(...v)=>total===1 ? Array(out.n).fill(convert(v[0])) : v.flat().slice(0,out.n).map(convert));
            }
            if (info.category==="Matrices") {
                if (name==="outerProduct") {
                    arity(2);
                    if (!a.vector || !b.vector) invalid();
                    return invoke(mat(b.n,a.n),null);
                }
                if (!a.matrix) invalid();
                if (name==="matrixCompMult") arity(2);
                else arity(1);
                if ((name==="determinant" || name==="inverse") && a.n!==a.rows) invalid();
                return invoke(name==="determinant"?"float":name==="transpose"?mat(a.rows,a.n):a.type,null);
            }
            if (args.some(x=>x.matrix)) invalid();
            if (info.category==="Bits") {
                arity(1);
                const base = name==="floatBitsToInt"?"int":name==="floatBitsToUint"?"uint":"float";
                return invoke(vectorOf(base,a.n),null);
            }
            if (info.category==="Packing") {
                arity(1);
                return invoke(name.startsWith("unpack")?"vec2":"uint",null);
            }
            if (info.category==="Derivatives") {
                arity(1);
                return invoke(a.type,null);
            }
            if (name==="pow") { arity(2); return power(a,b,at); }
            if (name==="hypot") {
                arity(2);
                if (a.type!=="float" || b.type!=="float") invalid();
                return emit("float","length(vec2("+refs.join(",")+"))",args,Math.hypot);
            }
            if (name==="modf") {
                // GLSL's second argument is an out parameter. Isolate the write
                // from the input expression and optionally accept a typed scratch value.
                arity(1,2);
                if (a.base!=="float" || (b && b.type!==a.type)) invalid();
                const scratch = "cgOut"+lines.length;
                lines.push(a.type+" "+scratch+";");
                return invoke(a.type,x=>spread(scalar.modf,[x]),name,[a.ref,scratch],false);
            }
            if (name==="atan") arity(1,2);
            else if (["clamp","mix","smoothstep","faceforward","refract"].includes(name)) arity(3);
            else if (["min","max","mod","step","distance","dot","cross","reflect","atan2"].includes(name) ||
                (info.category==="Logic" && !["any","all","not"].includes(name))) arity(2);
            else arity(1);
            if (info.category==="Angles" || info.category==="Powers") {
                if (a.base!=="float" || b && a.type!==b.type) invalid();
            }
            if (name==="step" && (b.base!=="float" || a.type!=="float" && a.type!==b.type)) invalid();
            if (name==="smoothstep" && (c.base!=="float" || a.type!==b.type ||
                a.type!=="float" && a.type!==c.type)) invalid();
            if (["min","max","mod"].includes(name) &&
                (a.base!==b.base || a.base==="bool" || b.vector && a.type!==b.type)) invalid();
            if (name==="clamp" && (a.base!==b.base || a.base==="bool" || b.type!==c.type ||
                b.vector && b.type!==a.type)) invalid();
            if (name==="mix" && (a.base!=="float" || a.type!==b.type ||
                !(c.type==="float" || c.type===a.type || c.type===vectorOf("bool",a.n)))) invalid();
            if (info.category==="Logic" && !a.vector) invalid();
            if (name==="cross" && (a.type!=="vec3" || b.type!=="vec3")) invalid();
            if (name==="sqrt" && a.type==="float" && !a.constant) {
                // The slope at zero is vertical. Sample the smooth inverse contour
                // instead and retain only the nonnegative half of the parabola.
                return isolatable(invoke("float",Math.sqrt), target => {
                    const field = emit("float",a.ref+" - "+target.ref+" * "+target.ref,
                        [a,target],(u,v)=>u-v*v);
                    return guard(field,target.ref+" >= 0.0",(x,y)=>target.run(x,y)>=0);
                });
            }
            if (name==="ln" || name==="log")
                return logarithm(invoke(a.type,x=>spread(Math.log,[x]),"log"),a,1);
            if (name==="log2")
                return logarithm(invoke(a.type,x=>spread(Math.log2,[x])),a,Math.LN2);
            if (name==="log10")
                return logarithm(checked(emit(a.type,"log("+a.ref+") / log(10.0)",args,x=>spread(Math.log10,[x]))),a,Math.LN10);
            if (name==="cbrt") return emit(a.type,"sign("+a.ref+") * pow(abs("+a.ref+"),"+a.type+"(1.0/3.0))",args,x=>spread(Math.cbrt,[x]));
            if (Object.hasOwn(geometric,name)) {
                const type = ["length","distance","dot"].includes(name) ? "float" :
                    ["any","all"].includes(name) ? "bool" : a.type;
                if (["distance","dot","reflect","faceforward","refract"].includes(name) && a.type!==b.type) invalid();
                return invoke(type,geometric[name]);
            }
            const widths = new Set(args.filter(t=>t.n>1).map(t=>t.n));
            if (widths.size>1) invalid();
            const type = (["isnan","isinf"].includes(name) || info.category==="Logic") ?
                vectorOf("bool",a.n) : (name==="step"?b:name==="smoothstep"?c:a).type;
            const math = name==="atan" && b ? scalar.atan2 : scalar[name];
            return invoke(type,(...v)=>widths.size ? spread(math,v) : math(...v),name==="atan2"?"atan":name);
        }

        function primary() {
            const t=peek();
            let v;
            if (take("number")) v=number(Number(t.value));
            else if (take("(")) {
                v=nest(t.at,()=>expression());
                expect(")","Expected a closing parenthesis.");
            } else if (take("name")) {
                const id=t.value;
                if (take("(")) {
                    const args=nest(t.at,()=>{
                        const values=[];
                        if (!take(")")) {
                            do { values.push(expression()); } while (take(","));
                            expect(")","Expected a comma or closing parenthesis.");
                        }
                        return values;
                    });
                    v=call(t,args);
                } else if (id==="x" || id==="y") v=variable(id);
                else if (constants.has(id)) v=number(constants.get(id));
                else if (id==="true" || id==="false") v=atom("bool",id,()=>id==="true",true);
                else if (id==="tex0") v=atom("sampler2D","tex0",()=>NaN);
                else if (["gl_FragCoord","resolution"].includes(id)) {
                    gpuOnly=true;
                    v=atom(id==="resolution"?"vec2":"vec4",id==="resolution"?"vec2(windowWidth,windowHeight)":"gl_FragCoord",()=>NaN);
                } else fail(t.at,"Unknown name. Use x, y, pi, tau, e or a listed function.");
            } else fail(t.at,"Expected a number, coordinate or function.");
            while (true) {
                if (take(".")) {
                    const sw = expect("name","Expected a component.");
                    const set=["xyzw","rgba","stpq"].find(chars=>Array.from(sw.value).every(c=>chars.slice(0,v.n).includes(c)));
                    if (!v.vector || !set || sw.value.length>4) fail(sw.at,"Invalid vector components.");
                    const pick=Array.from(sw.value,c=>set.indexOf(c));
                    v=emit(vectorOf(v.base,pick.length),v.ref+"."+sw.value,[v],a=>pick.length===1?a[pick[0]]:pick.map(i=>a[i]));
                } else if (take("[")) {
                    const sub=expect("number","Use a constant component index.");
                    const i=Number(sub.value);
                    if (v.n===1 || !Number.isInteger(i) || i>=v.n) fail(sub.at,"Index out of bounds.");
                    expect("]","Expected a closing bracket.");
                    v=emit(v.matrix?"vec"+v.rows:v.base,v.ref+"["+i+"]",[v],arr=>arr[i]);
                } else break;
            }
            return v;
        }

        function unary() {
            const signs=[];
            while (["+","-","!","~"].includes(peek().kind)) signs.push(tokens[index++]);
            let node=primary();
            if (take("^")) node=power(node,unary(),tokens[index-1].at);
            while (signs.length) {
                const {kind,at}=signs.pop();
                if (kind==="+") continue;
                if (kind==="!" && node.type!=="bool") fail(at,"Expected a Boolean.");
                if (kind==="~" && !["int","uint"].includes(node.base)) fail(at,"Expected an integer.");
                const fn=kind==="!"?a=>!a:kind==="~"?a=>~a:a=>-a;
                const operand=node;
                node=emit(node.type,kind+node.ref,[node],v=>spread(fn,[v]));
                if (kind==="-" && operand.solve)
                    node=isolatable(node,target=>operand.solve(combine("-",number(0),target,at)));
            }
            return node;
        }

        function expression(min=0) {
            let left=unary();
            while (priorities.has(peek().kind) && priorities.get(peek().kind)>=min) {
                const {kind}=tokens[index++];
                const at=peek().at;
                left=combine(kind,left,expression(priorities.get(kind)+1),at);
            }
            if (min===0 && take("?")) {
                const at=peek().at;
                if (left.type!=="bool") fail(at,"Expected a condition before ?.");
                const yes=expression();
                expect(":","Expected : and an alternative expression.");
                const no=expression();
                if (yes.type!==no.type || yes.type==="sampler2D") fail(at,"Both alternatives must have the same type.");
                const condition=left;
                left=emit(yes.type,condition.ref+" ? "+yes.ref+" : "+no.ref,[condition,yes,no],(q,a,b)=>q?a:b);
                left.run=(x,y)=>(condition.run(x,y) ? yes : no).run(x,y);
                left.rules=selected(condition,yes,no);
                piece(left,"float("+condition.ref+")",condition.run);
            }
            if (["number","name","("].includes(peek().kind)) fail(peek().at,"Use * between factors.");
            return left;
        }

        if (peek().kind==="end") fail(0,"Enter an expression or equation.");
        const first=expression();
        const equality=!!take("=");
        const left=equality ? numeric(first,0) : variable("y");
        const at=equality ? peek().at : 0;
        const right=numeric(equality ? expression() : first,at);
        if (!take("end")) fail(peek().at,peek().kind==="="?"Use exactly one equals sign.":"Unexpected token.");
        const result=combine("-",left,right,at);
        const equation = {...compileField(result),gpuOnly};
        if (!gpuOnly && boundaries.length) {
            for (const [output,input] of [[left,right],[right,left]]) {
                if (!["x","y"].includes(output.ref) || input[output.ref]) continue;
                const horizontal = output.ref==="y";
                const along = fn => horizontal ? t=>fn(t,0) : t=>fn(0,t);
                const sign = output===left ? -1 : 1;
                equation.profile = {
                    horizontal,
                    value:along((x,y)=>sign*equation.residual(x,y)),
                    boundaries:boundaries.map(({sample,integers})=>({sample:along(sample),integers}))
                };
                break;
            }
        }
        if (!gpuOnly && !!left.solve !== !!right.solve) {
            lines.pop(); // replace the final subtraction in the rendering field
            const field = left.solve ? left.solve(right) : right.solve(left);
            equation.contour = compileField(field);
        }
        return equation;
    }

    // Issue a revision as soon as text changes, before debouncing preparation.
    class Layer {
        constructor() {
            this.revision = 0;
            this.current = null;
            this.disposed = false;
        }

        invalidate() { return ++this.revision; }

        async replace(revision, source, prepare) {
            const stale = () => this.disposed || revision !== this.revision;
            if (stale()) return false;
            let prepared;
            try {
                prepared = await prepare(compile(source));
            } catch (error) {
                if (stale()) return false;
                throw error;
            }
            if (stale()) {
                prepared.dispose();
                return false;
            }
            const previous = this.current;
            this.current = {source, prepared};
            previous?.prepared.dispose();
            return true;
        }

        dispose() {
            this.disposed = true;
            this.current?.prepared.dispose();
            this.current = null;
        }
    }

    return {compile, EquationError, Layer, catalog: [...catalog.values()]};
})();
if (typeof module !== "undefined" && module.exports) module.exports = CartesEquation;
