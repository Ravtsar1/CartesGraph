/** @param {import('p5')} env */
const sketch = (env) => {
    let formula1 = new FormulaDrawer(env,
        /* wgsl */`return sin(sin(x) * 3. + sin(25. * sin(x / 5.) * sin(y / 5.)) + cos(cos(y) * 2.));`
    );
    let formula2 = new FormulaDrawer(env,
        /* wgsl */`return y * y + x * x - pow(radius, 2.);`,
        {
            colorIntersect: [1.00, 0.90, 0.20, 1],
            colorPlus: [0, 0, 0, 0],
            colorMinus: [0, 0, 0, 0],
            addVar: ['radius']
        }
    );
    
    let formula3 = new FormulaDrawer(env,
        /* wgsl */`
        // float a = 0.3; // 0. < a < 1.
        float b = 3.; // b > 1.
        float n = 0.;
        float result = 0.;
        float phase = 3.1415926535 * x / b;
        for (int i = 0; i < 100; i++) {
            phase = mod(phase * b, 2. * 3.1415926535);
            result += pow(a, n) * cos(phase);
            n++;
        }
        return y - result;
        `,
        {
            colorIntersect: [1.00, 0.60, 0.10, 1],
            colorPlus: [0, 0, 0, 0],
            colorMinus: [0, 0, 0, 0],
            addVar: ['a'],
            funcMode: 0
        }
    )
    
    let coorHandler = new CoordinateHandler(env);
    
    env.preload = () => {
        coorHandler.load();
        formula1.compileShader();
        formula2.compileShader();
        formula3.compileShader();
    }
    
    env.setup = () => {
        let cnv = env.createCanvas(env.windowWidth, env.windowHeight, env.WEBGL);
        cnv.parent('canvas-container');
        coorHandler.setup(cnv);
        
        env.pixelDensity(1);
    }   
    
    env.mouseWheel = (event) => {
        coorHandler.handleZoom(event);
    }
    
    env.draw = () => {
        env.clear();
        env.background(0.18 * 255, 0.18 * 255, 0.18 * 255);
        
        coorHandler.update();
        coorHandler.drawGrid();
        
        // Draw formula
        formula1.drawOn(coorHandler);
        formula2.update([Math.sin(env.frameCount / 50.) + 2.])
        formula2.drawOn(coorHandler);
        formula3.update([[Math.sin(env.frameCount / 50.) / 5. + 0.2]])
        formula3.drawOn(coorHandler);
    
        coorHandler.drawUnitNumbers();
    }
}

new p5(sketch);
