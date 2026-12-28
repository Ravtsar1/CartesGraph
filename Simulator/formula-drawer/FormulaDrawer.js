/**
 * @typedef {Object} FormulaDrawerOptions
 * @property {number[]} [colorIntersect=[1, 1, 1, 1]] RGBA color for the zero-level equation line.
 * @property {number[]} [colorPlus=[0.38, 0.12, 0.12, 0.6]] RGBA overlay for the region where the formula is positive.
 * @property {number[]} [colorMinus=[0.12, 0.12, 0.38, 0.6]] RGBA overlay for the region where the formula is negative.
 * @property {string[]} [addVar=[]] Additional uniform float names that can be used inside the formula.
 * @property {number} [funcMode=1] Intersection rendering mode. Use 0 for a sharp line and 1 for the default glow effect. Mode 2 uses a smooth editor stroke.
 */

/**
 * Draws an implicit 2D equation on top of a CoordinateHandler grid.
 *
 * The formula is GLSL-style code inserted into a shader function as
 * `float funcForm(float x, float y)`. The equation is drawn where the
 * returned value crosses zero.
 */
class FormulaDrawer {
    /**
     * @param {import('p5')} environment The p5 instance passed into an instance-mode sketch.
     * @param {string} formula GLSL-style function body that returns a float.
     * @param {FormulaDrawerOptions} [options] Drawing colors, variables, and line rendering mode.
     */
    constructor(environment, formula, options = {}) {
        const {
        colorIntersect = [1.0, 1.0, 1.0, 1.], 
        colorPlus = [0.38, 0.12, 0.12, 0.6], 
        colorMinus = [0.12, 0.12, 0.38, 0.6],
        addVar = [],
        funcMode = 1
        } = options;

        this.env = environment;
        this.formula = formula;
        /** @type {import('p5').Shader | undefined} */
        this.shader = undefined;
        this.colorIntersect = colorIntersect;
        this.colorPlus = colorPlus;
        this.colorMinus = colorMinus;
        this.variables = addVar;
        this.funcMode = funcMode;
    }

    /**
     * Builds GLSL uniform declarations for every variable listed in `addVar`.
     *
     * @returns {string} Shader code containing uniform float declarations.
     */
    compileAdditionalVar() {
        let varWGSLString = "";

        if (this.variables.length > 0) {
            for (let i = 0; i < this.variables.length; i++) {
                varWGSLString += `uniform float ${this.variables[i]};\n`;
            }
        }

        return varWGSLString;
    }

    /**
     * Compiles the shader used to draw equation regions and zero-level intersections.
     *
     * Call this in `env.preload()` before calling `drawOn`.
     *
     * @returns {void}
     */
    compileShader() {
        const additionalUniform = this.compileAdditionalVar();

        const formulaDrawerFunc = [
            /* wgsl */`
            // This is a function for drawing intersection of a given formula
            vec4 formulDrawerIntersec(float winx, float winy, vec4 oriColor, vec4 newColor) {
                vec2 pos_c = win2GridPos(winx, winy);
                float z_c = funcForm(pos_c.x, pos_c.y);

                // Sample neighbors
                vec2 pos_t = win2GridPos(winx, winy - 1. / windowHeight);
                float z_t = funcForm(pos_t.x, pos_t.y);
                vec2 pos_b = win2GridPos(winx, winy + 1. / windowHeight);
                float z_b = funcForm(pos_b.x, pos_b.y);
                vec2 pos_l = win2GridPos(winx - 1. / windowWidth, winy);
                float z_l = funcForm(pos_l.x, pos_l.y);
                vec2 pos_r = win2GridPos(winx + 1. / windowWidth, winy);
                float z_r = funcForm(pos_r.x, pos_r.y);  

                bool isAllPlus = (z_c > 0.) && (z_t > 0.) && (z_b > 0.) && (z_l > 0.) && (z_r > 0.);
                bool isAllMinus = (z_c < 0.) && (z_t < 0.) && (z_b < 0.) && (z_l < 0.) && (z_r < 0.);
                bool isTherePlusMinus = (!(isAllPlus)) && (!(isAllMinus));

                if ((z_c == 0.) || isTherePlusMinus) {
                    return over(oriColor, newColor);
                } else {
                    return oriColor;
                }
            }`,
            /* wgsl */`
            // Formula drawer with neon glare effect
            vec4 formulDrawerIntersec(float winx, float winy, vec4 oriColor, vec4 newColor) {
                vec2 pos_c = win2GridPos(winx, winy);
                float z_c = funcForm(pos_c.x, pos_c.y);

                // Sample neighbors
                vec2 pos_t = win2GridPos(winx, winy - 1. / windowHeight);
                float z_t = funcForm(pos_t.x, pos_t.y);
                vec2 pos_b = win2GridPos(winx, winy + 1. / windowHeight);
                float z_b = funcForm(pos_b.x, pos_b.y);
                vec2 pos_l = win2GridPos(winx - 1. / windowWidth, winy);
                float z_l = funcForm(pos_l.x, pos_l.y);
                vec2 pos_r = win2GridPos(winx + 1. / windowWidth, winy);
                float z_r = funcForm(pos_r.x, pos_r.y);

                // 1. Estimate Gradient
                float dx = (z_r - z_l);
                float dy = (z_t - z_b);
                float gradLen = length(vec2(dx, dy));

                // 2. Estimate Distance
                float dist = abs(z_c) / min(max(gradLen, 1e-6), 1e+4);

                // --- CONTROLS FOR THICKNESS ---
                // Increase this value to make the line generally brighter and fatter
                float baseBrightness = 0.3; 
                
                // Decrease this value to make the "core" of the line tighter, 
                // Increase it to make the core softer.
                float coreSoftness = 0.02; 
                
                // 3. Calculate Intensity
                // Formula: Brightness / (Distance + Softness)
                float intensity = baseBrightness / (dist + coreSoftness);
                
                // Raising to a lower power (e.g. 0.8) makes the tail of the glow longer (wider).
                // Raising to a higher power (e.g. 2.0) makes it sharper/thinner.
                intensity = pow(intensity, 0.8); 

                // Clamp to prevent infinite brightness
                intensity = clamp(intensity, 0.0, 1.0);

                // 4. Color Blending
                return over(oriColor, vec4(newColor.rgb, intensity * newColor.a));
            }`,
            // Estimate distance in physical pixels. Use one-sided differences
            // conservatively near poles to avoid painting a division jump.
            /* glsl */`
            uniform float cgPixelDensity;
            vec4 formulDrawerIntersec(float u, float v, vec4 base, vec4 ink) {
                vec2 point = win2GridPos(u, v);
                vec2 stepSize = vec2((maxx - minx) / windowWidth, (maxy - miny) / windowHeight);
                float z = funcForm(point.x, point.y);
                vec2 forward = vec2(funcForm(point.x + stepSize.x, point.y),
                                    funcForm(point.x, point.y + stepSize.y)) - z;
                vec2 backward = z - vec2(funcForm(point.x - stepSize.x, point.y),
                                         funcForm(point.x, point.y - stepSize.y));
                vec2 slope = min(abs(forward), abs(backward));
                float gradient = length(slope);
                if (!(gradient > 0.0)) return z == 0.0 ? over(base, ink) : base;
                float distancePx = abs(z) / gradient;
                float radius = 1.45 * cgPixelDensity;
                if (!(distancePx < radius + 0.75)) return base;
                float alpha = 1.0 - smoothstep(radius - 0.75, radius + 0.75, distancePx);
                return over(base, vec4(ink.rgb, ink.a * alpha));
            }`
        ]

        const fragShader = /* wgsl */`
        #ifdef GL_ES
        precision highp float;
        #endif

        varying vec2 pos;

        uniform sampler2D tex0;
        uniform float minx;
        uniform float maxx;
        uniform float miny;
        uniform float maxy;
        uniform float windowWidth;
        uniform float windowHeight;
        ${additionalUniform}

        // ------------- Function for Color Blending ---------------------
        vec4 over(vec4 bottom, vec4 top) {
            // top OVER bottom (source over destination)
            float outA = top.a + bottom.a * (1.0 - top.a);
            vec3 outRGB = (top.rgb * top.a + bottom.rgb * bottom.a * (1.0 - top.a)) / max(outA, 1e-6);
            return vec4(outRGB, outA);
        }

        // ------------- Function for Coordinate Transformation ----------
        // This function transform window's coord into grid coord 
        vec2 win2GridPos(float x, float y) {
            return vec2(((maxx - minx) * x) + minx, ((maxy - miny) * -y) + maxy);
        }

        // ------------- Math Formula that will be drawn -----------------
        // This is the function form of the formula, it returns z value
        float funcForm(float x, float y) {
            ${this.formula}
        }

        // ------------- Function for Drawing ----------------------------
        // compile formula drawer function mode
        ${formulaDrawerFunc[this.funcMode]}

        // This function will draw positive region of a given formula
        vec4 formulDrawerPlus(float winx, float winy, vec4 oriColor, vec4 newColor) {
            vec2 pos_c = win2GridPos(winx, winy);
            float z_c = funcForm(pos_c.x, pos_c.y);

            vec2 pos_t = win2GridPos(winx, winy - 1. / windowHeight);
            float z_t = funcForm(pos_t.x, pos_t.y);

            vec2 pos_b = win2GridPos(winx, winy + 1. / windowHeight);
            float z_b = funcForm(pos_b.x, pos_b.y);

            vec2 pos_l = win2GridPos(winx - 1. / windowWidth, winy);
            float z_l = funcForm(pos_l.x, pos_l.y);

            vec2 pos_r = win2GridPos(winx + 1. / windowWidth, winy);
            float z_r = funcForm(pos_r.x, pos_r.y);  

            bool isAllPlus = (z_c > 0.) && (z_t > 0.) && (z_b > 0.) && (z_l > 0.) && (z_r > 0.);

            if (isAllPlus) {
                return over(oriColor, newColor);
            } else {
                return oriColor;
            }
        }

        // This function will draw negative region of a given formula
        vec4 formulDrawerMinus(float winx, float winy, vec4 oriColor, vec4 newColor) {
            vec2 pos_c = win2GridPos(winx, winy);
            float z_c = funcForm(pos_c.x, pos_c.y);

            vec2 pos_t = win2GridPos(winx, winy - 1. / windowHeight);
            float z_t = funcForm(pos_t.x, pos_t.y);

            vec2 pos_b = win2GridPos(winx, winy + 1. / windowHeight);
            float z_b = funcForm(pos_b.x, pos_b.y);

            vec2 pos_l = win2GridPos(winx - 1. / windowWidth, winy);
            float z_l = funcForm(pos_l.x, pos_l.y);

            vec2 pos_r = win2GridPos(winx + 1. / windowWidth, winy);
            float z_r = funcForm(pos_r.x, pos_r.y);  

            bool isAllMinus = (z_c < 0.) && (z_t < 0.) && (z_b < 0.) && (z_l < 0.) && (z_r < 0.);

            if (isAllMinus) {
                return over(oriColor, newColor);
            } else {
                return oriColor;
            }
        }

        void main() {
            vec4 c = texture2D(tex0, pos);

            c = formulDrawerPlus(pos.x, pos.y, c, vec4(${this.colorPlus[0]}, ${this.colorPlus[1]}, ${this.colorPlus[2]}, ${this.colorPlus[3]}));
            c = formulDrawerMinus(pos.x, pos.y, c, vec4(${this.colorMinus[0]}, ${this.colorMinus[1]}, ${this.colorMinus[2]}, ${this.colorMinus[3]}));
            c = formulDrawerIntersec(pos.x, pos.y, c, vec4(${this.colorIntersect[0]}, ${this.colorIntersect[1]}, ${this.colorIntersect[2]}, ${this.colorIntersect[3]}));
            
            gl_FragColor = c;
        }
        `

        const vertShader = /* wgsl */ `
        attribute vec3 aPosition;
        attribute vec2 aTexCoord;

        varying vec2 pos;

        void main() {
            pos = aTexCoord;

            vec4 position = vec4(aPosition, 1.0);
            position.xy = position.xy * 2.0;

            gl_Position = position;
        }
        `
        this.shader = this.env.createShader(vertShader, fragShader);
    }

    /**
     * Updates the current values of variables declared in `addVar`.
     *
     * The value order must match the variable name order passed to `addVar`.
     *
     * @param {number[]} addVarVal Values for the additional uniform variables.
     * @returns {void}
     */
    update(addVarVal) {
        if (addVarVal.length != this.variables.length) {
            throw new Error(`addVarVal length (${addVarVal.length}) does not match variables length (${this.variables.length})`);
        }

        if (this.variables.length > 0) {
            for (let i = 0; i < this.variables.length; i++) {
                this.shader.setUniform(this.variables[i], addVarVal[i]);
            }
        }
    }
    
    /**
     * Sends the current CoordinateHandler bounds to the shader.
     *
     * @param {CoordinateHandler} cHandler Coordinate system used for the current drawing pass.
     * @returns {boolean} Whether the filter input has a drawable size.
     */
    alignWith(cHandler) {
        return cHandler.setLayerUniforms(this.shader, this.env);
    }

    /**
     * Draws the formula on the canvas aligned with the given CoordinateHandler.
     *
     * @param {CoordinateHandler} cHandler Coordinate system used for the current drawing pass.
     * @returns {void}
     */
    drawOn(cHandler) {
        if (!this.alignWith(cHandler)) return;
        if (this.funcMode === 2) {
            const target = this.env._renderer?.activeFramebuffer?.() ?? this.env;
            this.shader.setUniform("cgPixelDensity", target.pixelDensity());
        }
        this.env.filter(this.shader);
    }
}
