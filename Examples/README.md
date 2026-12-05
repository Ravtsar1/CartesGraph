# Examples

This folder contains small sketches that demonstrate the main parts of ShaderGraph. Each example is an HTML file that loads p5.js, the simulator classes it needs, and a matching JavaScript sketch.

A sample custom shader is included as [mandlebrot.frag](mandlebrot.frag). Both `Example.js` and `multCanvasEx.js` load it from `/Examples/mandlebrot.frag` together with the library's vertex shader at `/Simulator/Coordinate-Handler/default.vert`. You can edit this sample or load your own fragment shader to create a different effect.

Run the project from the repository root with a local static server:

```bash
python -m http.server 8000
```

Then open the examples through `localhost`, for example:

```text
http://localhost:8000/Examples/formulaEx.html
```

For VS Code hover information and p5.js autocomplete, run this once from the repository root:

```bash
npm install
```

This installs `@types/p5` locally. The examples themselves still load the p5.js runtime from the CDN script tags in the HTML files.

## Example Index

| File                | Demonstrates                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| `Example.html`      | Panning, zooming, coordinate conversion, and custom shader loading.                                           |
| `formulaEx.html`    | Implicit equation drawing, colored equation regions, animated variables, and multiple formulas on one canvas. |
| `scalarEx.html`     | Contour plotting for scalar fields and animated scalar-field variables.                                       |
| `multCanvasEx.html` | Four independent p5.js canvases running on the same page.                                                     |

## Shared Pattern

Most examples follow this structure:

```js
/** @param {import("p5")} env */
const sketch = (env) => {
  const coorHandler = new CoordinateHandler(env);

  env.preload = () => {
    coorHandler.load();
  };

  env.setup = () => {
    const cnv = env.createCanvas(env.windowWidth, env.windowHeight, env.WEBGL);
    cnv.parent("canvas-container");
    coorHandler.setup(cnv);
    env.pixelDensity(1);
  };

  env.mouseWheel = (event) => {
    coorHandler.handleZoom(event);
  };

  env.draw = () => {
    env.clear();
    env.background(0.18 * 255, 0.18 * 255, 0.18 * 255);

    coorHandler.update();
    coorHandler.drawGrid();

    // Draw formulas, scalar fields, or p5 objects here.

    coorHandler.drawUnitNumbers();
  };
};

new p5(sketch);
```

`CoordinateHandler` should usually be updated before drawing formulas or objects, because it sends the current coordinate bounds into the shaders.

## `Example.html`

Open:

```text
http://localhost:8000/Examples/Example.html
```

This is the simplest general example. It creates a full-window WebGL canvas, loads a custom shader through `CoordinateHandler.load()`, uses it in place of the default grid, and overlays coordinate labels and a rotating rectangle at the grid origin.

The custom shader is loaded in `preload`:

```js
const majminShader = env.loadShader(
  "/Simulator/Coordinate-Handler/default.vert",
  "/Examples/mandlebrot.frag",
);
coorHandler.load(majminShader);
```

Important parts to study:

- `coorHandler.load(majminShader)` shows how to load a custom shader.
- `coorHandler.convertUnitPos2P5Pos(0, 0)` converts a grid position into a p5.js WebGL drawing position.
- `coorHandler.convertUnit2PixY(...)` scales object dimensions from grid units to pixels.

This example is a good starting point when you want to draw your own p5.js shapes on top of the coordinate system.

## `formulaEx.html`

Open:

```text
http://localhost:8000/Examples/formulaEx.html
```

This example demonstrates `FormulaDrawer`. It draws several formulas on the same canvas:

- A complex trigonometric implicit formula.
- A circle with animated radius.
- A Weierstrass-style curve with an animated variable.

Important parts to study:

```js
let formula2 = new FormulaDrawer(
  env,
  `return y * y + x * x - pow(radius, 2.);`,
  {
    colorIntersect: [1.0, 0.9, 0.2, 1],
    colorPlus: [0, 0, 0, 0],
    colorMinus: [0, 0, 0, 0],
    addVar: ["radius"],
  },
);
```

The formula is written as shader code. It must return a float. The equation line appears where the returned value crosses zero.

The animated variable is updated every frame:

```js
formula2.update([Math.sin(env.frameCount / 50) + 2]);
formula2.drawOn(coorHandler);
```

Use this example when you want to learn:

- How to write an implicit equation.
- How to hide the positive and negative overlays.
- How to animate equation parameters.
- How to layer multiple formulas on one canvas.

## `scalarEx.html`

Open:

```text
http://localhost:8000/Examples/scalarEx.html
```

This example demonstrates `ScalarFieldDrawer`, which renders contour lines from scalar functions. You can think of this as drawing level curves of a surface `z = f(x, y)`.

Important parts to study:

```js
let scalarf2 = new ScalarFieldDrawer(
  env,
  `
    float xn = x * cos(theta) + y * sin(theta);
    float yn = y * cos(theta) - x * sin(theta);
    return sin(xn * 3.1415926535) * sin(yn * 3.1415926535);
    `,
  {
    color: [1.0, 0.6, 0.1, 1],
    resolution: 5,
    addVar: ["theta"],
  },
);
```

The `resolution` option controls contour density. Higher values create more lines per grid unit.

The animated variable is updated like this:

```js
scalarf2.update([env.frameCount / 1000]);
scalarf2.drawOn(coorHandler);
```

Use this example when you want to visualize scalar fields, level sets, height-map style equations, or contour plots.

## `multCanvasEx.html`

Open:

```text
http://localhost:8000/Examples/multCanvasEx.html
```

This example creates four independent p5.js sketches:

```js
new p5(sketch1);
new p5(sketch2);
new p5(sketch3);
new p5(sketch4);
```

Each sketch has its own canvas and its own `CoordinateHandler`. This means each canvas can be activated, dragged, and zoomed separately.

The example includes:

- A canvas using a custom shader.
- A formula with positive and negative region coloring.
- A complex implicit formula.
- A circle drawn with only its intersection line visible.

Use this example when you want to build dashboards, side-by-side comparisons, or multiple independent mathematical views on the same page.

## Editing an Example

To make your own example, copy one of the existing `.html` and `.js` pairs, then change the script path and sketch code.

Add this JSDoc line before each p5 instance-mode sketch function so VS Code understands that `env` is a p5 instance:

```js
/** @param {import("p5")} env */
const sketch = (env) => {
  // Your sketch code here.
};
```

For a formula plot, include:

```html
<script src="/Simulator/Coordinate-Handler/CoordinateHandler.js"></script>
<script src="/Simulator/formula-drawer/FormulaDrawer.js"></script>
```

For a scalar-field contour plot, include:

```html
<script src="/Simulator/Coordinate-Handler/CoordinateHandler.js"></script>
<script src="/Simulator/scalar-field-drawer/ScalarFieldDrawer.js"></script>
```

For custom p5.js drawing on the coordinate grid, you only need:

```html
<script src="/Simulator/Coordinate-Handler/CoordinateHandler.js"></script>
```

## Common Mistakes

Do not open the HTML files directly by double-clicking them. Use a local server so `/Simulator/...` paths resolve correctly.

Do not forget to call `compileShader()` on `FormulaDrawer` and `ScalarFieldDrawer` instances inside `preload`.

Do not forget to call `update([...])` before `drawOn(...)` when a drawer uses `addVar`.

Make sure the number of values passed to `update([...])` matches the number of variables in `addVar`.

Use GLSL-style float literals inside formulas, such as `2.` or `2.0`.

If p5 hover information does not appear in VS Code, run `npm install` from the repository root and then reload VS Code or run `TypeScript: Restart TS Server`.
