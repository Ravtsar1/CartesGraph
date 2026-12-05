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
        

        // Example rectangle
        env.push();
        let rectPos = coorHandler.convertUnitPos2P5Pos(0, 0);
        env.translate(rectPos[0], rectPos[1]);
        env.scale(env.width/(env.height * coorHandler.sideLengthRatio), 1.0, 1.0);
        env.rotate(env.frameCount * 0.01); 
        env.fill(255); // White fill
        env.rect(0, 0, coorHandler.convertUnit2PixY(1.0), coorHandler.convertUnit2PixY(0.5)); // Draw rectangle at origin with width 100, height 50
        env.pop();
        
        coorHandler.drawUnitNumbers();
    }
}
new p5(sketch);
