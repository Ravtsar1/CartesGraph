// / <reference types="p5" />

/** @param {import('p5')} env */
const sketch = (env) => {
    let scalarf1 = new ScalarFieldDrawer(env,
        /* wgsl */`return 1.1 * sin(sin(x - 10. * sin(d)) * 3. * a + sin(25.* b * sin(x / (5. * c)) * sin(y / (5. * c))) + cos(cos(y) * (2. * d)));`,
        {  
            addVar: ['a', 'b', 'c', 'd'],
        }
    );

    let scalarf2 = new ScalarFieldDrawer(env,
        /* wgsl */`
        float xn = x * cos(theta) + y * sin(theta);
        float yn = y * cos(theta) - x * sin(theta);
        return sin(xn * 3.1415926535)*sin(yn * 3.1415926535);
        `,
        {
            color: [1.00, 0.60, 0.10, 1],
            resolution: 5,
            addVar: ['theta']
        }
    );

    let coorHandler = new CoordinateHandler(env);
    
    env.preload = () => {
        coorHandler.load();
        scalarf1.compileShader();
        scalarf2.compileShader();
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
        scalarf1.update([
            0.5 + 0.5 * Math.sin(Math.PI * env.frameCount / 100.), 
            0.5 + 0.5 * Math.sin(Math.PI * env.frameCount / 200.), 
            0.6 + 0.2 * Math.sin(Math.PI * env.frameCount / 300.), 
            0.5 + 0.5 * Math.sin(Math.PI * env.frameCount / 400.)
        ])
        scalarf1.drawOn(coorHandler);
        scalarf2.update([env.frameCount / 1000.])
        scalarf2.drawOn(coorHandler);
    
        coorHandler.drawUnitNumbers();
    }
}

new p5(sketch);
