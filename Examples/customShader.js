/** @param {import('p5')} env */
const sketch = (env) => {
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
        cnv = env.createCanvas(env.windowWidth, env.windowHeight, env.WEBGL);
        cnv.parent('canvas-container');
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
        

        // Put your drawable here
        
        
        coorHandler.drawUnitNumbers();
    }
}
new p5(sketch);
