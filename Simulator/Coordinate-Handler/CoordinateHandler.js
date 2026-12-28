// / <reference types="p5" />

/**
 * CoordinateHandler is a utility class for managing a 2D coordinate system in a graphical environment,
 * such as a canvas or WebGL context. It provides methods for converting between pixel and unit coordinates,
 * handling user interactions like dragging and zooming, and rendering grid lines and axis labels.
 * 
 * The class supports dynamic scaling and panning of the coordinate system, ensuring that grid lines and
 * labels are displayed at appropriate intervals regardless of zoom level. It also integrates with a shader
 * for efficient grid rendering and allows customization of grid appearance.
 * 
 * Typical use cases include interactive graphing tools, simulation environments, or any application
 * requiring a flexible and user-friendly 2D coordinate grid.
 *
 * @class - CoordinateHandler
 * @param {import('p5')} environment
 */
class CoordinateHandler {
    /** @param {import('p5')} environment */ 
    constructor(environment) {
        this.env = environment;
        this.centreX;
        this.centreY;
        this.sideLength;
        this.aspectSetting = 0;
        this.majorThick;
        this.minorThick;
        this.unitLenght = 1.0;
        this.p5Canvas;
        this.gridColor;
        this.gridShader;
        this.font;
        this.isActive = false;
        this.previousMouseIsPressed = false
    }

    /**
     * This function loads the resources needed for the CoordinateHandler.
     * It sets up the grid shader and font, using default resources if none are provided.
     * 
     * @param {Object} [gridShader=null] - The shader used for rendering the grid. Shader are set to default shader.
     * @param {Object} [font=null] - The font used for rendering the unit texts. Font are set to default font.
     */
    load(gridShader = null, font = null) {
        if (gridShader === null) {
            this.gridShader = this.env.loadShader('/Simulator/Coordinate-Handler/default.vert', '/Simulator/Coordinate-Handler/default.frag');
        } else {
            this.gridShader = gridShader;
        }

        if (font === null) {
            this.font = this.env.loadFont('/Simulator/assets/Inconsolata.otf');
        } else {
            this.font = font;
        }
    }
    
    /**
     * This function sets up the CoordinateHandler with initial parameters.
     * 
     * @param {Object} p5Canvas - The p5.js canvas object for rendering.
     * @param {number} centreX - The x-coordinate of the grid center in unit space to focus the first time.
     * @param {number} centreY - The y-coordinate of the grid center in unit space to focus the first time.
     * @param {number} sideLength - The length of the grid's side in unit space.
     * @param {number} sideLengthRatio - Grid width/height, or 0 to follow the canvas.
     * @param {number} majorThick - The thickness of major grid lines in pixels.
     * @param {number} minorThick - The thickness of minor grid lines in pixels.
     * @param {number[]} gridColor - RGBA color array for the grid lines.
     */
    setup(
        p5Canvas, 
        centreX = 0., 
        centreY = 0., 
        sideLength = 3.01, 
        sideLengthRatio = 0., 
        majorThick = 2,
        minorThick = 1, 
        gridColor=[0.7, 0.7, 0.8, 1.0]
    ) {
        this.p5Canvas = p5Canvas;
        this.centreX = centreX;
        this.centreY = centreY;
        this.sideLength = sideLength;
        this.sideLengthRatio = sideLengthRatio;
        this.majorThick = majorThick;
        this.minorThick = minorThick;
        this.gridColor = gridColor;

        this.constrainUnit125();
    }

    // Resolve on read so pointer events between resizeCanvas() and update()
    // already use the same aspect as the next frame.
    get sideLengthRatio() {
        if (this.aspectSetting !== 0) return this.aspectSetting;
        return this.hasSize() ? this.env.width / this.env.height : 1;
    }

    set sideLengthRatio(value) {
        this.aspectSetting = value;
    }

    hasSize() {
        return this.env.width > 0 && this.env.height > 0;
    }

    /** Supply the current bounds and the physical dimensions of p5's filter input. */
    setLayerUniforms(shader, env) {
        if (!this.hasSize()) return false;

        // p5 1.9.3 filters the active framebuffer, or the main drawing buffer.
        // A framebuffer can have its own size and pixel density.
        const framebuffer = env._renderer?.activeFramebuffer?.();
        const target = framebuffer ?? env;
        const gl = framebuffer ? null : env.drawingContext;
        const density = target.pixelDensity();
        const width = gl?.drawingBufferWidth ?? target.width * density;
        const height = gl?.drawingBufferHeight ?? target.height * density;
        if (!(width > 0 && height > 0)) return false;

        const [minx, maxx, miny, maxy] = this.getMinMaxVal();
        shader.setUniform("minx", minx);
        shader.setUniform("maxx", maxx);
        shader.setUniform("miny", miny);
        shader.setUniform("maxy", maxy);
        // Keep the uniform names used by existing sketches.
        shader.setUniform("windowWidth", width);
        shader.setUniform("windowHeight", height);
        return true;
    }

    // Check if the mouse is within the canvas bounds
    isMouseInCanvas() {
        return this.hasSize() && this.env.mouseX >= 0 && this.env.mouseX <= this.env.width && this.env.mouseY >= 0 && this.env.mouseY <= this.env.height;
    }

    updatePreviousMouse() {
        if (this.env.mouseIsPressed) {
            this.previousMouseIsPressed = true;
        } else {
            this.previousMouseIsPressed = false;
        }
    }
    
    // If you click the canvas, it will activate. If your cursor is outside the canvas it will deactivate.
    handleActivation() {
        if (this.isMouseInCanvas() && this.env.mouseIsPressed && !this.isActive && !this.previousMouseIsPressed) {
            this.isActive = true;
            document.body.style.overflow = 'hidden'; 
        } else if (!this.isMouseInCanvas() && this.isActive) {
            this.isActive = false;
            document.body.style.overflow = 'auto';   
        }
    }

    // If you click and drag the mouse, the coordinate will move
    handleDrag() {
        // the var mouseIsPressed is a default var from p5
        if(this.env.mouseIsPressed && this.isMouseInCanvas() && this.isActive) {
            let dx = this.convertPix2UnitX((this.env.pmouseX - this.env.mouseX));
            let dy = this.convertPix2UnitY((this.env.pmouseY - this.env.mouseY));
    
            this.centreX += dx;
            this.centreY -= dy;
        }
    }

    // Zoom in or  zoom out if you scroll the mouse wheel
    handleZoom(event) {
        if(!this.isMouseInCanvas() || !this.isActive) {
            return; // Do nothing if the mouse is not in the canvas
        }
        // Mouse unit position prior to zoom
        let pmousePos = this.convertPixPos2UnitPos(this.env.mouseX, this.env.mouseY);
        
        // Do zoom in or zoom out
        if(event.delta < 0) {
            this.sideLength *= 10/11;
        } else {
            this.sideLength *= 11/10;
        }
        this.constrainUnit125();
        
        // Mouse unit position after the zoom
        let mousePos = this.convertPixPos2UnitPos(this.env.mouseX, this.env.mouseY);

        this.centreX += pmousePos[0] - mousePos[0];
        this.centreY += pmousePos[1] - mousePos[1];

    }

    /**
     * @param {number} cx - Horizontal center in graph units.
     * @param {number} cy - Vertical center in graph units.
     * @param {number} span - Visible height in graph units.
     * @param {number} aspect - Resolved ratio of graph width to height.
     * @returns {number[]} [minx, maxx, miny, maxy]
     */
    static calculateBounds(cx, cy, span, aspect) {
        const halfHeight = span / 2;
        const halfWidth = halfHeight * aspect;
        return [cx - halfWidth, cx + halfWidth, cy - halfHeight, cy + halfHeight];
    }

    /** @returns {number[]} [minx, maxx, miny, maxy] */
    getMinMaxVal() {
        return CoordinateHandler.calculateBounds(
            this.centreX, this.centreY, this.sideLength, this.sideLengthRatio
        );
    }

    convertPix2UnitX(pixel){
        return pixel * this.sideLength * this.sideLengthRatio / this.env.width;
    }

    convertPix2UnitY(pixel){
        return pixel * this.sideLength / this.env.height;
    }

    convertUnit2PixX(unit){
        return unit * this.env.width / (this.sideLength * this.sideLengthRatio);
    }

    convertUnit2PixY(unit){
        return unit * this.env.height / this.sideLength;
    }

    convertPixPos2UnitPos(pixelPosX, pixelPosY){
        let rx; // the distance of the pixel to the center of the window in x direction
        let ry; // the distance of the pixel to the center of the window in y direction
        rx = pixelPosX - this.env.width / 2;
        ry = pixelPosY - this.env.height / 2;

        // Convert those distances to unit distances
        let rxU = this.convertPix2UnitX(rx);
        let ryU = this.convertPix2UnitY(ry);

        // Determent the position in unit
        let xPos = this.centreX + rxU;
        let yPos = this.centreY - ryU;

        return [xPos, yPos];
    }

    convertUnitPos2PixPos(unitPosX, unitPosY){
        let rx; // the distance of the x pos to the centerX
        let ry; // the distance of the y pos to the centerY
        rx = unitPosX - this.centreX;
        ry = unitPosY - this.centreY;

        // Convert those distances to pixel distances
        let rxP = this.convertUnit2PixX(rx);
        let ryP = this.convertUnit2PixY(ry);

        // Determent the position in pixel
        let xPos = Math.round(this.env.width / 2 + rxP);
        let yPos = Math.round(this.env.height / 2 - ryP);

        return [xPos, yPos];
    }

    convertUnitPos2P5Pos(unitPosX, unitPosY){
        let rx; // the distance of the x pos to the centerX
        let ry; // the distance of the y pos to the centerY
        rx = unitPosX - this.centreX;
        ry = unitPosY - this.centreY;

        // Convert those distances to pixel distances
        let rxP = this.convertUnit2PixX(rx);
        let ryP = this.convertUnit2PixY(ry);

        // Determent the position in pixel
        let xPos = Math.round(rxP);
        let yPos = -Math.round(ryP);

        return [xPos, yPos];
    }

    // This function constrain the unit lenght into ..., 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, ...
    constrainUnit125() {
        let newUnitLength;
        let base10Unit = Math.pow(10, Math.floor(Math.log10(this.sideLength * 0.4)));
        
        if (this.sideLength * 0.4 / base10Unit >= 5) {
            newUnitLength = base10Unit * 5;
        } else if (this.sideLength * 0.4 / base10Unit >= 2) {
            newUnitLength = base10Unit * 2;
        } else {
            newUnitLength = base10Unit;
        }

        this.unitLenght = newUnitLength;
    }
    unitDisplayFormater125(unit){
        let out = '';
        if (unit != 0){
            let base10Magnitute = Math.floor(Math.log10(Math.abs(unit)));
            let base10MagnituteUnitLength = Math.floor(Math.log10(Math.abs(this.unitLenght)));
            let head = Math.abs(unit) / Math.pow(10, base10Magnitute);

            // round it for nice display
            let base10Rounding = base10Magnitute - base10MagnituteUnitLength;
            let headRounded = Math.round(head * 10 ** base10Rounding) / 10 ** base10Rounding;

            if (headRounded == 0){
                out = '0';
            } 
            else {
                if (base10Magnitute > 0){
                    out = String(headRounded) + "e+"+ String(base10Magnitute);
                } else if (base10Magnitute < 0){
                    out = String(headRounded) + "e"+ String(base10Magnitute);
                } else {
                    out = String(headRounded);
                }
                if (unit < 0){
                    out = '-' + out;
                }
            }
        } 
        else {
            out = '0';
        }
        return out;
    }

    update(){
        // Allow scrolling if mouse is not in canvas
        this.handleActivation();
        if (!this.hasSize()) return;

        // Handle drag then apply to the coordinate
        this.handleDrag();

        this.updateGridUniforms();
        this.updatePreviousMouse();
    }

    // Hosts with their own Pointer Events can refresh the grid without
    // also dispatching p5 mouse gestures or changing document scrolling.
    updateGridUniforms() {
        if (!this.hasSize()) return;
        const [minx, maxx, miny, maxy] = this.getMinMaxVal();

        this.gridShader.setUniform("minx", minx);
        this.gridShader.setUniform("maxx", maxx);
        this.gridShader.setUniform("miny", miny);
        this.gridShader.setUniform("maxy", maxy);

        this.gridShader.setUniform("canvasWidth", this.env.width);
        this.gridShader.setUniform("canvasHeight", this.env.height);

        // Send variable to draw grid
        this.gridShader.setUniform("unitLenght", this.unitLenght);
        this.gridShader.setUniform("majorThick", this.convertPix2UnitY(this.majorThick));
        this.gridShader.setUniform("minorThick", this.convertPix2UnitY(this.minorThick));
        this.gridShader.setUniform("gridColor", this.gridColor);
    }

    drawGrid(){
        if (!this.hasSize()) return;
        // apply shader to draw major and minor grid
        this.env.filter(this.gridShader);
    }

    drawUnitNumbers(){
        if (!this.hasSize()) return;
        this.env.textFont(this.font);
        this.env.textSize(20);

        const [minx, maxx, miny, maxy] = this.getMinMaxVal();

        // X-axis's number's coordinate
        let firstUnitX = minx + this.unitLenght * (minx > 0) - minx % this.unitLenght;;
        let lastUnitX = maxx - this.unitLenght * (maxx <= 0) - maxx % this.unitLenght;;
        
        // Y-axis's number's coordinate
        let firstUnitY = miny + this.unitLenght * (miny > 0) - miny % this.unitLenght;;
        let lastUnitY = maxy - this.unitLenght * (maxy <= 0) - maxy % this.unitLenght;;
        
        let numText;
        // Draw each X axis label
        let xIncre = firstUnitX;
        while(xIncre < lastUnitX){
            numText = this.unitDisplayFormater125(xIncre);
            this.drawText(xIncre, miny, numText);
            xIncre += this.unitLenght;
        }
        numText = this.unitDisplayFormater125(xIncre);
        this.drawText(xIncre, miny, numText);

        // Draw each Y axis label
        let yIncre = firstUnitY;
        while(yIncre < lastUnitY){
            numText = this.unitDisplayFormater125(yIncre);
            this.drawText(minx, yIncre, numText);
            yIncre += this.unitLenght;
        }
        numText = this.unitDisplayFormater125(yIncre);
        this.drawText(minx, yIncre, numText);
    }
    drawText(xPos, yPos, theText){
        let p5Pos = this.convertUnitPos2P5Pos(xPos, yPos);
        this.env.text(theText, p5Pos[0], p5Pos[1]);
    }
}
