/**
 * @typedef {Object} ScalarFieldDrawerOptions
 * @property {number[]} [color=[1, 1, 1, 1]] RGBA color used for contour lines.
 * @property {string[]} [addVar=[]] Additional uniform float names that can be used inside the scalar function.
 * @property {number} [resolution=1] Number of contour subdivisions per grid unit.
 */

/**
 * Draws contour lines for a scalar field on top of a CoordinateHandler grid.
 *
 * The scalar function is GLSL-style code inserted into a shader function as
 * `float funcForm(float x, float y)`. Contours are drawn from repeated level
 * crossings of that function.
 */
class ScalarFieldDrawer {
    /**
     * @param {import('p5')} environment The p5 instance passed into an instance-mode sketch.
     * @param {string} func GLSL-style function body that returns a float.
     * @param {ScalarFieldDrawerOptions} [options] Drawing color, variables, and contour resolution.
     */
    constructor(environment, func, options = {}) {
        const {
        color = [1., 1., 1., 1.],
        addVar = [],
        resolution = 1
        } = options;

        this.env = environment;
        this.func = func;
        /** @type {import('p5').Shader | undefined} */
        this.shader = undefined;
        this.color = color;
        this.variables = addVar;
        this.resolution = resolution;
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
     * Compiles the shader used to draw contour lines.
     *
     * Call this in `env.preload()` before calling `drawOn`.
     *
     * @returns {void}
     */
    compileShader() {
        const additionalUniform = this.compileAdditionalVar();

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
        uniform float unitLength;
        uniform float resolution;
        ${additionalUniform}

        float sideLenghtRatio = (maxx - minx)/(maxy - miny);

        // ------------- Functions for Coloring --------------------------
        vec4 over(vec4 bottom, vec4 top) {
            // top OVER bottom (source over destination)
            float outA = top.a + bottom.a * (1.0 - top.a);
            vec3 outRGB = (top.rgb * top.a + bottom.rgb * bottom.a * (1.0 - top.a)) / max(outA, 1e-6);
            return vec4(outRGB, outA);
        }

        vec3 hsv2rgb(vec3 c) {
            vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
            vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
            return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
        }

        // ------------ Function for Coordinate Transformation -----------
        // This function transform window's coord into grid coord 
        vec2 win2GridPos(float x, float y) {
            return vec2(((maxx - minx) * x) + minx, ((maxy - miny) * -y) + maxy);
        }

        // -------------- Math Function that will be drawn ---------------
        // This is the function that will be drawn, it returns z value
        float funcForm(float x, float y) {
            ${this.func}
        }

        float contourFormula(float x, float y) {
            float partition = unitLength / resolution;
            float modZ = mod(funcForm(x, y) - partition / 2., partition) - partition / 2.;
            return (modZ + partition * float(modZ < (-1e-5 * unitLength)));
        }

        // ------------------- Functions for Drawing ---------------------
        vec4 scalarField(float winx, float winy, vec4 oriColor) {
            vec2 pos_c = win2GridPos(winx, winy);
            float z_c = contourFormula(pos_c.x, pos_c.y);

            // Sample neighbors
            vec2 pos_t = win2GridPos(winx, winy - 1. / windowHeight);
            float z_t = contourFormula(pos_t.x, pos_t.y);
            vec2 pos_b = win2GridPos(winx, winy + 1. / windowHeight);
            float z_b = contourFormula(pos_b.x, pos_b.y);
            vec2 pos_l = win2GridPos(winx - 1. / windowWidth, winy);
            float z_l = contourFormula(pos_l.x, pos_l.y);
            vec2 pos_r = win2GridPos(winx + 1. / windowWidth, winy);
            float z_r = contourFormula(pos_r.x, pos_r.y);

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
            intensity = pow(intensity, 0.4); 

            // Clamp to prevent infinite brightness
            intensity = clamp(intensity, 0.0, 1.0);

            // 4. Color Blending
            return over(oriColor, vec4(vec3(${this.color[0]}, ${this.color[1]}, ${this.color[2]}), intensity * float(${this.color[3]})));
        }
        
        
        // --------------------------- Main ------------------------------
        void main() {
            vec4 c = texture2D(tex0, pos);

            vec2 gridPos = win2GridPos(pos.x, pos.y);

            c = scalarField(pos.x, pos.y, c);
            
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
     * Changes how many contour subdivisions are drawn per grid unit.
     *
     * @param {number} resolution New contour density.
     * @returns {void}
     */
    updateResolution(resolution) {
        this.resolution = resolution;
    }

    /**
     * Sends the current CoordinateHandler bounds and grid unit length to the shader.
     *
     * @param {CoordinateHandler} cHandler Coordinate system used for the current drawing pass.
     * @returns {void}
     */
    alignWith(cHandler) {
        const [minx, maxx, miny, maxy] = cHandler.getMinMaxVal();
    
        this.shader.setUniform("minx", minx);
        this.shader.setUniform("maxx", maxx);
        this.shader.setUniform("miny", miny);
        this.shader.setUniform("maxy", maxy);
        
        this.shader.setUniform("windowWidth", this.env.windowWidth);
        this.shader.setUniform("windowHeight", this.env.windowHeight);
        this.shader.setUniform("unitLength", cHandler.unitLenght);
        this.shader.setUniform('resolution', this.resolution);
    }

    /**
     * Draws the contour field on the canvas aligned with the given CoordinateHandler.
     *
     * @param {CoordinateHandler} cHandler Coordinate system used for the current drawing pass.
     * @returns {void}
     */
    drawOn(cHandler) {
        this.alignWith(cHandler);
        this.env.filter(this.shader);
    }
}
