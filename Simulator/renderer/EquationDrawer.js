// Render coverage only. Neither the background nor the glow belongs in the mask.
class EquationDrawer extends FormulaDrawer {
    // Full-screen triangle. All passes use bottom-left framebuffer coordinates.
    static vertex = `#version 300 es
        void main() {
            vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
            gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
        }`;

    compileShader(branch) {
        const fragment = EquationDrawer.kernel([{glsl:this.formula, branch}]) + `
            out vec4 pixel;
            void main() {
                float mask = coverage(origin + gl_FragCoord.xy * unitsPerPixel);
                pixel = vec4(mask, 0.0, 0.0, 1.0);
            }`;
        this.shader = this.env.createShader(EquationDrawer.vertex, fragment);
    }

    // The three renderers use the same root search. Only the generated
    // field dispatcher and the storage of the resulting masks differ.
    static kernel(fields, grouped=false) {
        // Give each distinct denominator or piece its own key. Comparing the
        // tuple avoids treating two simultaneous sign changes as cancellation.
        const width = Math.max(1,...fields.map(f=>f.branch?.count ?? 0));
        const keys = Array.from({length:width},(_,i)=>"key"+i);
        const body = field => {
            if (!field.branch) return field.glsl;
            // Pad the compiler's Region constructor so every switch arm
            // returns the same type even with differently nested conditions.
            const pad = "0.0,".repeat(width-field.branch.count);
            return field.branch.glsl.replace("region = Region(", "region = Region("+pad);
        };
        const dispatch = grouped
            ? "switch (cgIndex) {\n"+fields.map((f,i)=>"case "+i+": {\n"+body(f)+"\n}").join("\n")+
              "\n}\nreturn 0.0;"
            : body(fields[0]);
        return `#version 300 es
            precision highp float;
            precision highp int;
            uniform sampler2D tex0;
            uniform vec2 origin, unitsPerPixel;
            ${grouped ? "int cgIndex; float halfWidth;" : "uniform float halfWidth;"}

            // Native pow is undefined for negative bases even when n is an integer.
            float cgPower(float a, float n) {
                if (n == 0.0) return 1.0;
                if (a == 0.0 && n < 0.0) return uintBitsToFloat(0x7fc00000u);
                if (a >= 0.0) return pow(a,n);
                if (n != trunc(n)) return uintBitsToFloat(0x7fc00000u);
                return (mod(n,2.0) == 0.0 ? 1.0 : -1.0) * pow(-a,n);
            }

            struct Region { float ${keys.join(", ")}; };

            float funcForm(float x, float y, out Region region) {
                region = Region(${keys.map(()=>"0.0").join(", ")});
                ${dispatch}
            }

            bool valid(float v) { return !(isnan(v) || isinf(v)); }

            float nearby(vec2 p, Region center) {
                Region neighbor;
                float value = funcForm(p.x, p.y, neighbor);
                return neighbor == center ? value : uintBitsToFloat(0x7fc00000u);
            }

            // Use a one-sided difference at domain boundaries and sharp jumps.
            float slope(float back, float z, float ahead) {
                float a = z - back, b = ahead - z;
                if (!valid(a)) return valid(b) ? b : 0.0;
                if (!valid(b)) return a;
                if (abs(a) > 4.0 * abs(b)) return b;
                if (abs(b) > 4.0 * abs(a)) return a;
                return 0.5 * (a + b);
            }

            bool crosses(float z, float v) {
                return valid(v) && (v == 0.0 || sign(z) != sign(v));
            }

            // A steep exponential can vary by orders of magnitude inside one
            // stroke. Refine only the local interval if the tangent estimate fails.
            float refine(vec2 p, vec2 axis, float z, float endValue, Region center) {
                float lo = 0.0, hi = 1.0, a = z, b = endValue;
                for (int i = 0; i < 6; ++i) {
                    float mid = (lo + hi) * 0.5;
                    float v = nearby(p + mid * axis,center);
                    if (!valid(v)) return 1.0;
                    if (v == 0.0) return mid;
                    if (sign(v) == sign(z)) { lo = mid; a = v; }
                    else { hi = mid; b = v; }
                }
                float fraction = mix(lo,hi,a/(a-b));
                float error = nearby(p + fraction * axis,center);
                // Bisection also converges on jumps. Accept only an actual
                // improvement over both endpoint residuals.
                if (!valid(error) || abs(error) > 0.25 * min(abs(z),abs(endValue))) return 1.0;
                return fraction;
            }

            float coverage(vec2 p) {
                // The axial samples enclose the stroke even for a diagonal.
                float reach = halfWidth + 0.5;
                float h = 1.415 * reach;
                vec2 offset = h * unitsPerPixel;
                Region center;
                float z = funcForm(p.x,p.y,center);
                if (!valid(z)) return 0.0;
                float l = nearby(p - vec2(offset.x, 0.0),center);
                float r = nearby(p + vec2(offset.x, 0.0),center);
                float b = nearby(p - vec2(0.0, offset.y),center);
                float t = nearby(p + vec2(0.0, offset.y),center);
                if (z == 0.0) {
                    // A flat zero plateau (including underflow) isn't a contour.
                    return ((valid(l) && l != 0.0) || (valid(r) && r != 0.0) ||
                            (valid(b) && b != 0.0) || (valid(t) && t != 0.0)) ? 1.0 : 0.0;
                }

                vec2 g = vec2(slope(l,z,r), slope(b,z,t));
                bool crossX = crosses(z,l) || crosses(z,r);
                bool crossY = crosses(z,b) || crosses(z,t);
                bool bracket = crossX || crossY;
                if (!bracket) {
                    // A double root can touch zero without a sign change.
                    // Fit a local quadratic and verify the putative minimum below.
                    if (!(valid(l) && valid(r) && valid(b) && valid(t))) return 0.0;
                    if (!(abs(z) <= min(abs(l),abs(r)) || abs(z) <= min(abs(b),abs(t)))) return 0.0;
                    g = 0.5 * vec2(r-l, t-b);
                    float curvature = 0.5 * ((r-z)+(l-z)+(t-z)+(b-z));
                    if (!valid(curvature) || curvature * sign(z) <= 0.0) return 0.0;
                    float ratio = dot(g / curvature, g / z);
                    if (!valid(ratio) || abs(ratio - 4.0) > 0.15) return 0.0;
                    g *= 0.5;
                }

                // Scale before squaring so large gradients cannot overflow length().
                float scale = max(abs(g.x), abs(g.y));
                if (valid(scale) && scale > 0.0) {
                    vec2 n = g / scale;
                    vec2 stepToRoot = -(z / scale) * n / dot(n,n);
                    float d = h * length(stepToRoot);
                    if (d < reach) {
                        float error = nearby(p + stepToRoot * offset,center);
                        float tolerance = (bracket ? 0.35 : 0.01) * abs(z) + 0.0001 * scale;
                        if (valid(error) && abs(error) <= tolerance)
                            return 1.0 - smoothstep(halfWidth - 0.5, reach, d);
                    }
                }
                if (!bracket) return 0.0;
                bool alongX = crossX && (!crossY || abs(g.x) > abs(g.y));
                bool negative = alongX ? crosses(z,l) : crosses(z,b);
                vec2 axis = alongX ? vec2(offset.x,0.0) : vec2(0.0,offset.y);
                float endpoint = alongX ? (negative ? l : r) : (negative ? b : t);
                float d = h * refine(p, negative ? -axis : axis, z, endpoint, center);
                return 1.0 - smoothstep(halfWidth - 0.5, reach, d);
            }`;
    }

    drawOn(camera, bloom, style, ends) {
        bloom.draw(this.shader._glProgram, camera.getMinMaxVal(), this.env.pixelDensity(), style, ends);
    }
}
