# CartesGraph

CartesGraph is a browser-based graph editor. Type an equation, layer curves, adjust the view and save your work as an editable `.cartes` file. Start with the [editor](Editor/index.html) or explore the [editable projects](Examples/README.md).

The [JavaScript library demos](Demos/README.md) show how to embed the renderer in p5.js sketches, plot scalar fields, animate variables and load custom shaders.

The [editor](Editor/LICENSE.txt) uses PolyForm Perimeter 1.0.1. The [library and other original project files](Simulator/LICENSE.txt) use MIT. Third-party components retain their own licenses. See the [license guide](LICENSE).

## Try the equation editor

Open [Editor/index.html](Editor/index.html) from a downloaded checkout in a modern browser. You can double-click the file. **WebGL 2 is required.** Keep the checkout together. The editor loads its own copy of p5.js 1.9.3 from `vendor/` and works offline. If startup fails, check browser graphics acceleration and use **Try again**. The separate [developer demos](Demos/README.md) use a local server.

### Compare the WebGL renderers

Choose **Projects → Sine ribbons**. Use the bottom bar to try **Individual**, **Single shader** or **RGBA ×4** while dragging and zooming. Individual is the default. The choice lasts until reload and never changes a saved project. If a shader group fails, the status bar says **Using Individual**.

Choose **Compare** to replay 20 warm frames per mode from the same view. Use the PNG links to inspect the strokes and **Save measurements** to keep the timings. Choose **Compare without glow** to repeat with glow disabled temporarily. Close the dialog to stop. The original camera and styles stay in place. Repeat with **Woven petals** or your own project. See the [renderer comparison](benchmarks/LAYERS.md) for results and test details.

### Edit and save a project

The editor starts with a yellow circle. Choose **Projects** and try **Woven petals** or **Sine ribbons**. Both open with the grid hidden. Use the grid button to see the axes. Each [starter](Examples/README.md) opens an independent copy with its own camera and layers. **Quick examples** keeps your view and edits the selected row or appends a preset. You can also use **Open** or drop one of the [example files](Examples/README.md) onto the graph.

1. Open **Sum of two sines** and change **Sum** to `y = sin(7*x) + sin(8*x)`. Press Enter. More peaks fit between the same two envelopes.
2. Hide the lower envelope, zoom in and turn off the grid. Choose **Save a copy** and name the project `Sines-7-8`.
3. Check your downloads before choosing **I saved the file**. If the download was blocked or canceled, choose **Keep unsaved**. The yellow dot and replacement warning remain.
4. Switch to **Circle and lines**. Use **Open** to reopen `Sines-7-8.cartes`. Check the edited sum, hidden envelope and zoom. **Save PNG** exports an image separately.

After a reload, look under **Projects** for recoverable drafts on the same device and browser. Local storage can be unavailable, especially in private browsing or when opening files directly. Download a copy for long-term storage. See the [file format and recovery guide](PROJECTS.md).

### Quick examples and equations

In **Quick examples**, open **All topics** to choose a group, or search for a name, formula or function. Select a single curve to load it into the row with the yellow label. The [gallery](Editor/Examples.js) includes examples from every function family in the editor.

- Choose **Piecewise** for two levels, a sine joined to a square root, three regions, a rectangular pulse and an implicit curve joining a half circle to a half ellipse. In the pulse, change `x <= 1` to `x <= 2` to widen it on the right.
- Compare `x*y - 1` with `x*y - 1 = 0` in **Basics**. Watch the vertical asymptote move from x = 1 to x = 0.
- In **Domains and poles**, compare **Removable hole** with **Complete line**. The first graph has a hollow circle at (1, 2). The second passes through it. **Square root** has a filled endpoint at (0, 0). For a jump, change `y = x < 0 ? -1 : 1` to `y = x <= 0 ? -1 : 1` to see the two markers swap.
- Choose **Layered graphs** to append named, styled rows. Try **Sine and cosine** and hide **Sum** to see the two curves on their own. Existing rows and the current view are preserved.

To plot two curves manually, leave the initial circle in place. Choose **Add equation**, enter `y = x` and press Enter. The eye hides a curve and × removes its row. Both graphs share one viewport.

Click a name like **Equation 1** to change it. Enter or clicking away saves the name. Escape cancels. Clear it to restore its original number. Names are for display and do not change the formula.

The editor draws from top to bottom. The bottom row draws last and appears in front, including in PNG exports. Drag the dotted handle or click the arrows to reorder rows. With a row focused, **Alt + ↑** moves it back one step and **Alt + ↓** brings it forward. Each row keeps its formula, style and visibility.

New equations cycle through ten colors in creation order. Equations 1 and 11 start yellow. Moving or deleting a row leaves the other colors alone. Layered examples apply their own colors over these defaults.

Choose the color square beside an equation to tint its line and glow. Open **Line & glow** to set **Opacity** from 0% to 100%. Try a green circle and a pink line at 50% to see them blend where they cross. **Reset style** restores the selected row’s assigned color at full opacity with the original width and glow. **Save PNG** includes the visible curves, their styles and the current grid setting.

Try `y =` in the line’s row. Its line stays visible while the row explains the error. Edit the circle, then press Escape in the line’s input to restore the line's last valid equation. Removing the last row gives you a fresh empty input.

To check the original single-equation controls, save any edits and reload the page first.

1. Change `x^2 + y^2 = 4` to `x^2 + y^2 = 9`. The radius grows from 2 to 3.
2. Try `x^2 + = 4`. Check the highlighted equals sign and the preserved radius-3 curve. Escape restores the last good input.
3. Drag the divider, collapse the panel and reopen it. Pan with the pointer, zoom with the wheel, then press 0 with the graph focused. The circle should stay round.
4. Select **Exponential** (`y = 3^x`), turn off the grid and zoom out. The empty area on the right should stay charcoal even after the graph leaves the top edge.
5. Open **Line & glow**. Set **Glow** to 0% to isolate the stroke. Raise it to see the halo, adjust its radius independently of line width, or use **Reset style**. Save PNG includes these settings.

The WebGL 2 editor uses the original CartesGraph grid shader on charcoal and Inconsolata labels. Open **Functions** to search the [catalog](Simulator/equation/Builtins.js), insert a function around a selection or click **Try** to plot its example.

| Type this | Result |
| --- | --- |
| `sin(x) + 0.5*cos(3*x)` | An expression by itself means y equals that expression |
| `y = -x^4 + 3*x^2` | Powers bind before a leading minus |
| `2^x` or `x^-3` | Variable and negative exponents |
| `x < 0 ? -x : sqrt(x)` | Piecewise curve |
| `x*y - 1 = 0` | The hyperbola with asymptotes on the axes. Omitting `= 0` means `y = x*y - 1` and moves the vertical asymptote to x = 1. |
| `y = exp(log(x))` | The line y = x only for positive x |
| `x < 0 ? log(-x) : sqrt(x)` | A logarithm on the left and a square root on the right |
| `y = ceil(x)` | Horizontal steps with no vertical connectors |
| `length(vec2(x,y)) = 2 + cos(5*atan(y,x))` | Five lobes in polar coordinates |
| `y = determinant(mat2(x,1,1,x))` | A scalar from a matrix |

A filled dot marks an included point. A hollow circle marks an excluded finite limit. Poles have no finite endpoint. Use the **two-circle button below the grid** to show or hide both symbols in the graph and exported PNG. Hover over the button or focus it with Tab for a warning and a separate documentation link.

Expand **Domain** on an equation to see which inputs the parser can establish symbolically. **Limit unresolved** means membership is known but a limit calculation is missing. **Unresolved** means the parser could not establish the full domain. A missing marker never proves continuity. See [Domains and endpoint markers](DOMAINS.md) for the supported functions, examples and display limits.

The editor also accepts pasted π, τ, ², ³, ×, ÷ and −, and translates older p5 calls such as `texture2D(tex0,vec2(x,y)).r` into GLSL ES 3.00.

Use radians, explicit multiplication and constants `pi`, `tau` or `e`. Use `log` or `ln` for the natural logarithm. Exponents associate right to left. Negative bases require integer exponents for real powers. Use `cbrt` for real cube roots. See the [grammar and limits](ARCHITECTURE.md#first-equation-parser).

Each row accepts one scalar expression or equality. It supports GLSL ES 3.00 fragment math, typed constructors, component selection, packing, derivatives and 2D texture access to the background via `tex0`. Other samplers, user shader programs, desktop-only functions and parameter sliders are outside this editor. The [domain and branch checks](ARCHITECTURE.md#domains-and-branches) keep undefined inputs out of nested expressions and check which side of a pole or jump each sample belongs to. Very dense curves, domain edges and repeated roots can still lose detail.

For a single offline HTML file, run `node Editor/standalone.js CartesGraph.html` from the project root. This uses the pinned runtime and the included LGPL 2.1 license. The destination must be new. See [local p5.js replacement and distribution instructions](THIRD_PARTY_NOTICES.md). The build embeds the renderer, grid shaders, Inconsolata, styles, scripts and notices.

Run `npm test` for offline checks. To include the editor Chrome test, set `CARTESGRAPH_EDITOR=1` in the environment and supply `CHROME_BIN` if Chrome is not named `google-chrome`. The editor checks include missing p5.js, disabled WebGL, label rendering, PNG export, file reopening and draft recovery. A development push with `[editor]` in its message opts in as well.

## Features

- Interactive 2D coordinate grid with mouse drag panning and scroll-wheel zooming.
- Automatic major and minor grid spacing using readable `1, 2, 5, 10, ...` unit steps.
- Coordinate conversion helpers for moving between grid units, canvas pixels, and p5.js WebGL positions.
- Implicit 2D equation drawing through `FormulaDrawer`.
- Positive and negative region overlays for equations of the form `f(x, y) = 0`.
- Contour plotting for scalar fields through `ScalarFieldDrawer`.
- Animated and changeable variables through shader uniforms.
- Multiple independent canvases on one page.
- Custom shader loading for specialized visuals.
- Editable project files and separate developer demos for formulas, contours, multiple canvases and custom shaders.

## Project structure

| Location | Contents |
| --- | --- |
| [Editor](Editor/index.html) | Equation editor, project workflows and portable build |
| [Examples](Examples/README.md) | Editable `.cartes` files from the Projects menu |
| [Demos](Demos/README.md) | JavaScript and p5.js sketches and the Mandelbrot shader |
| [Simulator](Simulator/) | Reusable parser, renderer, coordinate system and assets |
| [Project format](PROJECTS.md) | File rules, draft recovery and the [v1 schema](schemas/cartes-v1.schema.json) |
| [Tests](tests/) and [benchmarks](benchmarks/) | Regression tests and browser checks |

## Quick start for developers

Install the development dependency first if you want VS Code hover information and p5.js autocomplete:

```bash
npm install
```

The demo pages use paths such as `/Simulator/...`. Serve them from the repository root. The editor itself still opens directly.

From the project root:

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:8000/Demos/formulaEx.html
```

You can also use another static server, such as VS Code Live Server or `npx serve .`.

The developer demos load p5.js from a CDN, so you need an internet connection unless you replace the CDN script tags with local p5.js files.

## Testing and development plans

From the repository root with Node.js 20 or newer, run:

```bash
npm test
```

The tests use Node's built-in test runner without installing dependencies. In PowerShell, `npm.cmd test` also works. The suite exercises coordinate math, shader inputs, program reuse and the five demo pages with simulated p5 calls. The Orbital check uses the pinned Git commit from the [architecture audit](ARCHITECTURE.md#what-runs-today) and reports a skip if that commit is absent.

The [layout tests](tests/layout.test.js) cover portrait resize, fixed ratios, independent cameras, zero-sized surfaces, pixel density and offscreen framebuffers. The [test workflow](.github/workflows/tests.yml) runs the suite on pushes and pull requests to `development` and `main`.

The Chrome benchmark is optional and takes about four minutes. Run `node benchmarks/run.js` with Chrome and access to cdnjs. Set `CHROME_BIN` to the Chrome executable if it is not on your path as `google-chrome`. See the [measurements and reproduction steps](BROWSER-BASELINE.md).

Run `node benchmarks/run.js --review` to check 27 plots in WebGL 2 at 1× and 2×. The runner saves `gpu.webp`, measurements at both densities and `gaps.json` in a temporary folder. See the [plot review](benchmarks/DISCONTINUITY-REVIEW.md) for controls and known marker gaps.

The [API draft](API-DRAFT.md) and [roadmap](ROADMAP.md) describe upcoming work. The examples below use the current browser scripts.

## Development Setup

This repository does not commit `node_modules/`. The dependency files are:

- `package.json`
- `package-lock.json`

After cloning or pulling the project, run:

```bash
npm install
```

That recreates `node_modules/` locally and installs `@types/p5`, which is used by VS Code for hover information and autocomplete. The browser demos still load the p5.js runtime from the CDN script tags in each HTML file.

The project also includes:

- `.gitignore` to keep generated dependencies, editor folders, logs, and OS metadata out of Git.
- `.gitattributes` to keep text files normalized with LF line endings and mark the bundled font as binary.
- `jsconfig.json` to connect JavaScript files with the p5 type definitions.

If VS Code does not show p5 hover information after `npm install`, reload the VS Code window or run `TypeScript: Restart TS Server`.

## Controls

Click inside a canvas to activate it.

Drag with the mouse to pan around the coordinate plane.

Use the mouse wheel to zoom in or out. The zoom keeps the mouse position anchored so navigation feels natural.

When using multiple canvases, each canvas has its own `CoordinateHandler`, so each one can be moved and zoomed independently.

## Basic Usage

Every sketch follows the same general pattern:

1. Create a p5.js sketch.
2. Create a `CoordinateHandler`.
3. Load the grid shader and any drawers in `preload`.
4. Create a WebGL canvas in `setup`.
5. Update the coordinate handler and draw your objects in `draw`.

```js
/** @param {import("p5")} env */
const sketch = (env) => {
  const coorHandler = new CoordinateHandler(env);
  const formula = new FormulaDrawer(env, `return y - x * x;`);

  env.preload = () => {
    coorHandler.load();
    formula.compileShader();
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

    formula.drawOn(coorHandler);

    coorHandler.drawUnitNumbers();
  };
};

new p5(sketch);
```

## Drawing 2D Equations

Use `FormulaDrawer` to draw implicit equations. The drawer expects a GLSL-style function body that returns a float. The curve is drawn where the value crosses zero.

For example, this draws the parabola `y = x^2`:

```js
const formula = new FormulaDrawer(env, `return y - x * x;`);
```

This draws a circle with radius `2`:

```js
const circle = new FormulaDrawer(env, `return x * x + y * y - 4.;`);
```

The variables `x` and `y` are available inside the formula. Because the formula is inserted into a shader, use GLSL-style numeric syntax where needed, such as `4.` instead of just `4`.

## Highlighting Regions

`FormulaDrawer` can color the positive side, negative side, and intersection line separately:

```js
const circle = new FormulaDrawer(env, `return x * x + y * y - 4.;`, {
  colorIntersect: [1.0, 0.9, 0.2, 1.0],
  colorPlus: [1.0, 0.2, 0.2, 0.25],
  colorMinus: [0.2, 0.4, 1.0, 0.25],
});
```

Color values are RGBA arrays from `0.0` to `1.0`.

- `colorIntersect` controls the equation line.
- `colorPlus` controls the region where `f(x, y) > 0`.
- `colorMinus` controls the region where `f(x, y) < 0`.

## Contour Plots

Use `ScalarFieldDrawer` to draw contour lines for a scalar field, which is the same idea as plotting level curves of a 3D surface `z = f(x, y)`.

```js
const scalarField = new ScalarFieldDrawer(env, `return sin(x) * cos(y);`, {
  color: [1.0, 0.6, 0.1, 1.0],
  resolution: 5,
});
```

Higher `resolution` values create more contour lines per grid unit.

## Interactive Variables

Both `FormulaDrawer` and `ScalarFieldDrawer` can receive extra variables through `addVar`. These variables become shader uniforms and can be updated every frame.

```js
const circle = new FormulaDrawer(
  env,
  `return x * x + y * y - pow(radius, 2.);`,
  {
    addVar: ["radius"],
    colorIntersect: [1.0, 0.9, 0.2, 1.0],
    colorPlus: [0, 0, 0, 0],
    colorMinus: [0, 0, 0, 0],
  },
);
```

Then update it in `draw`:

```js
circle.update([Math.sin(env.frameCount / 50) + 2]);
circle.drawOn(coorHandler);
```

The order of values passed to `update` must match the order of variable names in `addVar`.

For multiple variables, list each uniform name in `addVar`, then pass the values in the same order:

```js
const ellipse = new FormulaDrawer(
  env,
  `return pow(x / radiusX, 2.) + pow(y / radiusY, 2.) - 1.;`,
  {
    addVar: ["radiusX", "radiusY"],
    colorIntersect: [0.2, 1.0, 0.8, 1.0],
    colorPlus: [0, 0, 0, 0],
    colorMinus: [0, 0, 0, 0],
  },
);
```

Then update both values together:

```js
ellipse.update([
  2 + Math.sin(env.frameCount / 60),
  1 + 0.5 * Math.cos(env.frameCount / 80),
]);
ellipse.drawOn(coorHandler);
```

## Custom Shaders

`CoordinateHandler.load()` can receive a custom shader. This is useful when you want to replace the default grid rendering with a specialized shader effect.

```js
env.preload = () => {
  const shader = env.loadShader(
    "/Simulator/Coordinate-Handler/default.vert",
    "/Demos/mandlebrot.frag",
  );

  coorHandler.load(shader);
};
```

The [custom shader](Demos/customShader.js) and [multi-canvas](Demos/multCanvasEx.js) sketches load [Demos/mandlebrot.frag](Demos/mandlebrot.frag). You can edit this sample or replace its path in `loadShader()`. The library's default grid shader remains in `Simulator/Coordinate-Handler/`.

## Examples

Use [Examples](Examples/README.md) for graphs you can open in the editor. JavaScript sketches moved to [Demos](Demos/README.md). For example, the formula demo now lives at [Demos/formulaEx.html](Demos/formulaEx.html). Update old local bookmarks to use the new folder. The library APIs are unchanged.

## Main Classes

### `CoordinateHandler`

Manages the visible coordinate system. It handles panning, zooming, grid drawing, axis labels, coordinate bounds, and coordinate conversion.

Common methods:

- `load(gridShader, font)` loads shader and font resources.
- `setup(canvas, centreX, centreY, sideLength, sideLengthRatio, majorThick, minorThick, gridColor)` initializes the coordinate system. With the default ratio of 0, each call to p5’s `resizeCanvas(width, height)` preserves equal scale on both axes. Pass a positive ratio to lock the horizontal span relative to the vertical span.
- `update()` handles activation, dragging, and shader uniforms.
- `handleZoom(event)` handles mouse wheel zoom.
- `drawGrid()` draws the grid shader.
- `drawUnitNumbers()` draws coordinate labels.
- `getMinMaxVal()` returns `[minx, maxx, miny, maxy]`.

### `FormulaDrawer`

Draws an implicit 2D formula where `f(x, y) = 0`.

Common options:

- `colorIntersect` for the equation line.
- `colorPlus` for the positive region.
- `colorMinus` for the negative region.
- `addVar` for custom animated variables.
- `funcMode` for line rendering mode.

### `ScalarFieldDrawer`

Draws contour lines for scalar fields.

Common options:

- `color` for contour color.
- `addVar` for custom animated variables.
- `resolution` for contour density.

## Troubleshooting

If the canvas is blank, check the browser console first. Shader syntax errors usually appear there.

If assets fail to load, make sure you are running the project from a local server at the project root.

If an asset works on Windows but fails after publishing, check path casing. Hosts such as GitHub Pages are case-sensitive, so `/Simulator/assets/Inconsolata.otf` and `/Simulator/assets/inconsolata.otf` are different paths.

If a formula does not draw, confirm that it returns a float and follows GLSL-style syntax.

If zooming does not work, click inside the canvas first to activate it.

If performance drops, reduce shader loop counts, lower the number of canvases, simplify formulas, or keep `env.pixelDensity(1)`.

## Licensing

| What you want to do | Terms |
| --- | --- |
| Use the editor at work, in class or for personal projects | [PolyForm Perimeter 1.0.1](Editor/LICENSE.txt) permits these uses, subject to its terms. |
| Offer a product built with the editor | The license excludes providing a competing product to others, even for free. Adding features or changing the interface does not by itself resolve competition. |
| Share a permitted editor copy or modification | Include the [terms](Editor/LICENSE.txt) or [official URL](https://polyformproject.org/licenses/perimeter/1.0.1) and pass on the [required notice](Editor/NOTICE.txt). |
| Build your own application using the library alone | [MIT](Simulator/LICENSE.txt) allows commercial use. Preserve the MIT copyright and permission notice. |
| Reuse a bundled example or a developer demo | The original [gallery projects](Examples/LICENSE.txt) and [demo code](Demos/LICENSE.txt) use MIT. Keep their notice with copies or substantial portions. |
| Distribute a web or offline build | Preserve each component's notices and follow the [third-party distribution instructions](THIRD_PARTY_NOTICES.md). |

The [license guide](LICENSE) covers this revision. Earlier permissions still apply to the material licensed under them. See the [previous editor terms](https://github.com/Ravtsar1/CartesGraph/blob/a3324bbc05b59a94d48df97baa1dd0f49f89fbaa/Editor/LICENSE.txt) and [earlier MIT release](https://github.com/Ravtsar1/CartesGraph/blob/e389d4ed55d7bd707d16d0865e08121bed4b7716/LICENSE). You retain your rights in your own graphs and project files.

Keep reusable rendering and math code in `Simulator/`. Put application UI, project workflows and editor-specific controls in `Editor/`. Submit contributions under the terms of their destination. Confirm that you have the right to license the contribution, including any material from an employer, course or collaborator. Identify any third-party code or assets and include their notices.
