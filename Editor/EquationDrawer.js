// The editor uses GLSL ES 3.00 for the expression while reusing
// FormulaDrawer's filter alignment and the examples' yellow glow.
class EquationDrawer extends FormulaDrawer {
    compileShader() {
        const vertex = `#version 300 es
            in vec3 aPosition;
            in vec2 aTexCoord;
            out vec2 pos;
            void main() {
                pos = aTexCoord;
                gl_Position = vec4(aPosition.xy * 2.0, aPosition.z, 1.0);
            }`;
        const fragment = `#version 300 es
            precision highp float;
            precision highp int;
            in vec2 pos;
            out vec4 pixel;
            uniform sampler2D tex0;
            uniform float minx, maxx, miny, maxy, windowWidth, windowHeight;
            uniform float cgDensity;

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

            void main() {
                vec4 base = texture(tex0, pos);
                vec2 span = vec2(maxx-minx, maxy-miny);
                vec2 point = vec2(minx,maxy) + vec2(pos.x,-pos.y) * span;
                vec2 delta = span / vec2(windowWidth,windowHeight);
                float z = funcForm(point.x,point.y);
                vec2 nextVal = vec2(funcForm(point.x+delta.x,point.y),funcForm(point.x,point.y+delta.y));
                vec2 prevVal = vec2(funcForm(point.x-delta.x,point.y),funcForm(point.x,point.y-delta.y));
                vec2 slope = min(abs(nextVal-z),abs(z-prevVal));
                float grad = length(slope);
                if (isinf(z) || isnan(z) || isnan(grad) || isinf(grad)) {
                    pixel = base;
                    return;
                }
                float d = abs(z) / max(grad * cgDensity, 1e-25);
                float glow = pow(0.60 / (d + 0.04),0.8);
                float ink = max(1.0-smoothstep(0.55,1.4,d),glow * (1.0-smoothstep(5.0,15.0,d)));
                pixel = mix(base,vec4(1.0,0.9,0.2,1.0),clamp(ink,0.0,1.0));
            }`;
        this.shader = this.env.createShader(vertex, fragment);
    }

    drawOn(camera) {
        this.shader.setUniform("cgDensity", this.env.pixelDensity());
        super.drawOn(camera);
    }
}
