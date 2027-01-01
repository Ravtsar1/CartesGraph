// Use the editor's input syntax here. The gallery shows exactly what it loads.
const CartesExamples = (() => {
    const curve = (name, source, keywords = "") => ({name, source, keywords});
    return [
        {topic:"Basics", hint:"Without an equals sign, the editor reads your expression as the right side of y = …", items:[
            curve("Circle", "x^2 + y^2 = 4", "implicit"),
            curve("Sine shorthand", "sin(x)", "expression"),
            curve("Shorthand for y = x*y − 1", "x*y - 1", "expression"),
            curve("Implicit zero contour", "x*y - 1 = 0", "hyperbola"),
            curve("Pasted math symbols", "y = 2 × sin(π × x ÷ 2) − 1", "unicode constants")
        ]},
        {topic:"Piecewise", hint:"Read a ? b : c as “if a, use b, otherwise use c”.", items:[
            curve("Two levels", "y = x < 0 ? -1 : 1", "jump step"),
            curve("Sine to square root", "y = x < 0 ? sin(x) : sqrt(x)", "domain"),
            curve("Three regions", "y = x < -1 ? -2 : (x <= 1 ? x^2 : 3)", "nested conditions"),
            curve("Rectangular pulse", "y = (x >= -1 && x <= 1) ? 2 : 0", "interval logic"),
            curve("Half circle, half ellipse", "(x < 0 ? x^2 + y^2 : x^2/4 + y^2) = 4", "implicit")
        ]},
        {topic:"Layered graphs", hint:"Adds new rows below your curves. Move a row down to draw it in front.", items:[
            {name:"Crossing lines", keywords:"color opacity order width glow", layers:[
                {name:"Rising line", source:"y = x", color:"#59d9ff", lineWidth:4, glow:0},
                {name:"Falling line", source:"y = -x", color:"#ff759b", lineWidth:3, opacity:75, glow:55, radius:6}
            ]},
            {name:"Sine and cosine", keywords:"wave superposition harmonics fundamental third harmonic sum width glow", layers:[
                {name:"Sine", source:"y = sin(x)", color:"#5ad9ff", opacity:65, lineWidth:1.5, glow:0},
                {name:"Cosine", source:"y = 0.5*cos(3*x)", color:"#ff9292", opacity:65, lineWidth:1.5, glow:0},
                {name:"Sum", source:"y = sin(x) + 0.5*cos(3*x)", color:"#ffe633", lineWidth:2.5, glow:65, radius:12}
            ]}
        ]},
        {topic:"Powers and roots", items:[
            curve("Parabola", "y = x^2 - 2"),
            curve("Cubic", "y = x^3 - 3*x"),
            curve("Quartic", "y = -x^4 + 3*x^2", "precedence"),
            curve("Negative exponent", "y = x^-3", "pole"),
            curve("Fractional power", "y = pow(x, 1.5)", "domain"),
            curve("Real cube root", "y = cbrt(x)"),
            curve("Exponential", "y = 3^x", "variable exponent"),
            curve("Gaussian", "y = 2*exp(-x^2 / 2)", "bell")
        ]},
        {topic:"Domains and poles", hint:"A filled dot belongs to the graph. A hollow circle marks an excluded point. Compare the hole with the complete line.", items:[
            curve("Square root", "y = sqrt(x)", "closed endpoint"),
            curve("Removable hole", "y = (x^2 - 1)/(x - 1)", "open circle quotient"),
            curve("Repeating holes", "y = sin(2*pi*x)/sin(pi*x)", "excluded integers"),
            curve("Shifted sinc hole", "y = sin(abs(x-1))/abs(x-1)", "open circle"),
            curve("Oscillating near zero", "y = sin(1/x)", "unresolved limit"),
            curve("Unresolved denominator", "y = 1/(x + sin(x))", "symbolic limits"),
            curve("Complete line", "y = x + 1", "continuous"),
            curve("Reciprocal", "y = 1/x", "asymptote"),
            curve("Natural logarithm", "y = ln(x)", "asymptote"),
            curve("Shifted logarithm", "y = 2*log2(x + 1) - 1", "asymptote"),
            curve("Positive half of y = x", "y = exp(log(x))", "restricted"),
            curve("Upper semicircle", "y = sqrt(4 - x^2)"),
            curve("Two poles", "y = 1/(x^2 - 1)", "asymptotes"),
            curve("Guarded logarithm", "y = x <= 0 || ln(x) < 0 ? 0 : ln(x)", "logic short circuit")
        ]},
        {topic:"Angles and curves", items:[
            curve("Sine plus cosine", "y = sin(x) + 0.5*cos(3*x)", "harmonics"),
            curve("One cycle per unit", "y = sin(τ*x)", "tau constant"),
            curve("Degrees to radians", "y = cos(radians(90*x))"),
            curve("Tangent", "y = tan(x)", "poles asymptotes"),
            curve("Inverse sine", "y = asin(x)", "domain"),
            curve("Catenary", "y = cosh(x) - 2", "hyperbolic"),
            curve("Tapered cosine", "y = e^(-abs(x)/2)*cos(2*pi*x)", "damped wave constants")
        ]},
        {topic:"Steps and blends", items:[
            curve("Staircase", "y = floor(x)", "discontinuous jump"),
            curve("Sawtooth", "y = 2*fract(x) - 1", "discontinuous jump"),
            curve("Alternating steps", "y = 2*step(0, sin(pi*x)) - 1", "square wave discontinuous jump"),
            curve("Repeating triangles", "y = abs(mod(x, 4) - 2) - 1", "triangle wave periodic"),
            curve("Clipped line", "y = clamp(2*x, -1, 1)"),
            curve("Smooth transition", "y = mix(-2, 2, smoothstep(-1, 1, x))", "interpolation")
        ]},
        {topic:"Implicit and polar", items:[
            curve("Ellipse", "x^2/9 + y^2/4 = 1"),
            curve("Hyperbola", "x^2 - y^2 = 1"),
            curve("Lemniscate", "(x^2 + y^2)^2 = 9 * (x^2 - y^2)", "figure eight"),
            curve("Heart", "(x² + y² - 1)³ = x²*y³", "unicode"),
            curve("Polar flower", "length(vec2(x,y)) = 2 + cos(5*atan(y,x))", "geometry"),
            curve("CartesGraph original", "sin(sin(x)*3 + sin(25*sin(x/5)*sin(y/5)) + cos(cos(y)*2)) = 0")
        ]},
        {topic:"Vectors and geometry", items:[
            curve("Distances to two foci", "length(vec2(x+2,y)) + length(vec2(x-2,y)) = 6", "ellipse"),
            curve("Line from a dot product", "dot(vec2(x,y), vec2(2,1)) = 1", "normal to a line projection"),
            curve("Component selection", "y = normalize(vec2(x,1)).x", "swizzle"),
            curve("Vector index", "y = sin(vec2(x,2*x))[1]", "constructor"),
            curve("Vector comparison", "y = all(lessThan(abs(vec2(x,x-1)),vec2(2))) ? 1 : -1", "logic boolean interval")
        ]},
        {topic:"WebGL 2", gpuOnly:true, hint:"Toggle the grid to change the background sample. Pan the graph to see how screen coordinates behave.", items:[
            curve("Matrix determinant", "y = determinant(mat2(x,1,1,x))", "matrices"),
            curve("Rotated ellipse", "length(mat2(1,0.5,-1,0.5)*vec2(x,y)) = 2", "matrices transform"),
            curve("Slope of sine", "y = dFdx(sin(x)) / dFdx(x)", "screen derivatives"),
            curve("Clear the sign bit", "y = uintBitsToFloat(floatBitsToUint(sin(x)) & ~(uint(1) << uint(31)))", "bits absolute value"),
            curve("Half-precision cosine", "y = unpackHalf2x16(packHalf2x16(vec2(cos(x),0))).x", "half-precision wave packing"),
            curve("Background red channel", "y = 3*texture(tex0,vec2(0.5)).r", "sampler grid"),
            curve("Sine in screen pixels", "y = sin(gl_FragCoord.x/25)", "wave in screen pixels fragment coordinates")
        ]}
    ];
})();

if (typeof module !== "undefined") module.exports = CartesExamples;
