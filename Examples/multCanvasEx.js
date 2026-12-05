/** @param {import('p5')} env */
const sketch1 = (env) => {
    let cnv;
    let coorHandler = new CoordinateHandler(env);

    // Loading the shader
    env.preload = () => {
        // Load the sample custom shader, or replace the fragment shader path with your own.
        let majminShader = env.loadShader('/Simulator/Coordinate-Handler/default.vert', '/Examples/mandlebrot.frag');
        coorHandler.load(majminShader);
    }

    // Setting up the canvas and coordinate handler
    env.setup = () => {
        cnv = env.createCanvas(env.windowWidth / 2, env.windowHeight / 2, env.WEBGL);
        cnv.parent('canvas1');
        coorHandler.setup(cnv);
        
        env.pixelDensity(1);
        env.rectMode(env.CENTER);
        env.noStroke();
    }   

    // Handling mouse wheel events
    env.mouseWheel = (event) => {
        coorHandler.handleZoom(event);
    }

    // Main draw function
    env.draw = () => {
        env.clear();
        env.background(0.18 * 255, 0.18 * 255, 0.18 * 255);

        coorHandler.update();
        coorHandler.drawGrid();
        coorHandler.drawUnitNumbers();
    }
}

/** @param {import('p5')} env */
const sketch2 = (env) => {
    let formula = new FormulaDrawer(env,
        /* wgsl */`
        float a = 0.5; // 0. < a < 1.
        float b = 2.; // b > 1.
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
            colorPlus: [1.00, 0.60, 0.10, 0.4],
            colorMinus: [1.00, 0.60, 0.10, 0.2],
        }
    )
    
    let coorHandler = new CoordinateHandler(env);
    
    env.preload = () => {
        coorHandler.load();
        formula.compileShader();
    }
    
    env.setup = () => {
        let cnv = env.createCanvas(env.windowWidth / 2, env.windowHeight / 2, env.WEBGL);
        cnv.parent('canvas2');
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
        formula.drawOn(coorHandler);
    
        coorHandler.drawUnitNumbers();
    }
}

/** @param {import('p5')} env */
const sketch3 = (env) => {
    let formula = new FormulaDrawer(env,
        /* wgsl */`return sin(sin(x) * 3. + sin(25.*sin(x / 5.)*sin(y / 5.)) + cos(cos(y) * 2.));`
    );
    
    let coorHandler = new CoordinateHandler(env);
    
    env.preload = () => {
        coorHandler.load();
        formula.compileShader();
    }
    
    env.setup = () => {
        let cnv = env.createCanvas(env.windowWidth / 2, env.windowHeight / 2, env.WEBGL);
        cnv.parent('canvas3');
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
        formula.drawOn(coorHandler);
    
        coorHandler.drawUnitNumbers();
    }
}

/** @param {import('p5')} env */
const sketch4 = (env) => {
    let formula = new FormulaDrawer(env,
        /* wgsl */`return y * y + x * x - 4.;`,
        {
            colorIntersect: [1.00, 0.90, 0.20, 1],
            colorPlus: [0, 0, 0, 0],
            colorMinus: [0, 0, 0, 0],
        }
    );
    
    let coorHandler = new CoordinateHandler(env);
    
    env.preload = () => {
        coorHandler.load();
        formula.compileShader();
    }
    
    env.setup = () => {
        let cnv = env.createCanvas(env.windowWidth / 2, env.windowHeight / 2, env.WEBGL);
        cnv.parent('canvas4');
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
        formula.drawOn(coorHandler);
    
        coorHandler.drawUnitNumbers();
    }
}

new p5(sketch1);
new p5(sketch2);
new p5(sketch3);
new p5(sketch4);
