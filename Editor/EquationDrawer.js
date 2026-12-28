// Render coverage only. Neither the background nor the glow belongs in the mask.
class EquationDrawer extends FormulaDrawer {
    // Full-screen triangle. All passes use bottom-left framebuffer coordinates.
    static vertex = `#version 300 es
        void main() {
            vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
            gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
        }`;

    compileShader() {
        const fragment = `#version 300 es
            precision highp float;
            precision highp int;
            out vec4 pixel;
            uniform sampler2D tex0;
            uniform vec2 origin, unitsPerPixel;
            uniform float halfWidth;

            // Native pow is undefined for negative bases even when n is an integer.
            float cgPower(float a, float n) {
                if (n == 0.0) return 1.0;
                if (a == 0.0 && n < 0.0) return uintBitsToFloat(0x7fc00000u);
                if (a >= 0.0) return pow(a,n);
                if (n != trunc(n)) return uintBitsToFloat(0x7fc00000u);
                return (mod(n,2.0) == 0.0 ? 1.0 : -1.0) * pow(-a,n);
            }

            float funcForm(float x, float y) {
                ${this.formula}
            }

            bool valid(float v) { return !(isnan(v) || isinf(v)); }

            float field(vec2 p) { return funcForm(p.x, p.y); }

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

            float coverage(vec2 p) {
                // The axial samples enclose the stroke even for a diagonal.
                float reach = halfWidth + 0.5;
                float h = 1.415 * reach;
                vec2 offset = h * unitsPerPixel;
                float z = field(p);
                float l = field(p - vec2(offset.x, 0.0));
                float r = field(p + vec2(offset.x, 0.0));
                float b = field(p - vec2(0.0, offset.y));
                float t = field(p + vec2(0.0, offset.y));
                if (!valid(z)) return 0.0;
                if (z == 0.0) {
                    // A flat zero plateau (including underflow) isn't a contour.
                    return ((valid(l) && l != 0.0) || (valid(r) && r != 0.0) ||
                            (valid(b) && b != 0.0) || (valid(t) && t != 0.0)) ? 1.0 : 0.0;
                }

                vec2 g = vec2(slope(l,z,r), slope(b,z,t));
                bool bracket = crosses(z,l) || crosses(z,r) || crosses(z,b) || crosses(z,t);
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
                if (!valid(scale) || scale <= 0.0) return 0.0;
                vec2 n = g / scale;
                vec2 stepToRoot = -(z / scale) * n / dot(n,n);
                float d = h * length(stepToRoot);
                if (!valid(d) || d >= reach) return 0.0;

                // A sign flip across a pole or a jump need not contain a root.
                // Require the estimated point to actually approach zero.
                float error = field(p + stepToRoot * offset);
                if (!valid(error) || abs(error) > (bracket ? 0.35 : 0.01) * abs(z) + 0.0001 * scale)
                    return 0.0;
                return 1.0 - smoothstep(halfWidth - 0.5, reach, d);
            }

            void main() {
                float mask = coverage(origin + gl_FragCoord.xy * unitsPerPixel);
                pixel = vec4(mask, 0.0, 0.0, 1.0);
            }`;
        this.shader = this.env.createShader(EquationDrawer.vertex, fragment);
    }

    drawOn(camera, bloom, style) {
        bloom.draw(this.shader._glProgram, camera.getMinMaxVal(), this.env.pixelDensity(), style);
    }
}
