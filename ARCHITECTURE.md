# ShaderGraph architecture

**18 December 2026** · [Core boundary](#core-boundary) · [Public API draft](API-DRAFT.md) · [First refactor](#first-refactor) · [Roadmap](ROADMAP.md)

## Rendering decision

**Keep p5.js as the default renderer and support arbitrary p5.js drawing over the graph.** A sketch author should be able to use the full p5 instance to draw a marker, a trail or an entire simulation without adding a new shape type to ShaderGraph.

The same graph data should work in the editor, a presentation and an embedded page. A sketch that calls p5.js directly still needs the p5.js adapter. The boundaries below guide implementation. The [existing classes](#what-runs-today) remain the working API.

## Core boundary

The core answers questions about the graph using ordinary numbers and data. The adapter translates between that data and one drawing surface. For example, the core can calculate which point should stay under a zooming cursor. The adapter knows where the cursor is on a particular canvas.

| Owner | Responsibilities and existing code to separate |
| --- | --- |
| Host application | Own controls, layout, project files and simulation state. Orbital's Heun integrator and trail history stay in the sketch. The editor and viewer use the same [public methods](API-DRAFT.md). |
| Graph core | Own one viewport, a map of named numeric variables and an ordered list of layers per graph. Calculate bounds, pixel conversions, grid spacing and the math in `handleDrag` and `handleZoom`. This code can run without a browser, p5.js or a GPU. |
| Math compiler | Parse bounded mathematical input into a validated expression tree and list its variables. Turn an equality into a signed residual by subtracting the right side from the left. Keep scalar fields as scalar expressions. |
| WebGL code generation | Generate GLSL and a map from variable names to internal uniform names. This takes over source construction in both drawers' `compileAdditionalVar` and `compileShader`. It can generate source without creating a canvas. |
| p5.js adapter | Own p5 resources, input events, conversion to centered WebGL coordinates, shader creation, uniform writes, filters, labels and overlay callbacks. This includes `load`, the input side of `update`, `alignWith`, `drawOn`, `drawGrid`, `drawUnitNumbers` and cleanup. |

The public API coordinates these parts. The core never calls the editor or imports a renderer. The adapter reads a consistent view of the graph for each frame. It keeps compiled programs and p5 objects outside graph data.

### Minimum renderer responsibilities

Use these operations to evaluate a replacement renderer. They are internal contracts, separate from the [public API](API-DRAFT.md#public-contract).

| Operation | What crosses the boundary | Invariant |
| --- | --- | --- |
| Measure | Logical canvas size and sampled texture dimensions | One measurement per target for a frame. An attached sketch can change size between frames. |
| Prepare a layer | Validated expression tree, variable names and style in, renderer-owned program handle out | A failed preparation leaves the active program usable. The shared graph stores no program handles. |
| Draw | A snapshot of viewport, resolved bounds, ordered visible layers and current variable values | Each pass reads that snapshot. Edits from callbacks take effect on a later frame. Drawing cannot advance physics. |
| Release | A removed layer, superseded program or disposed graph | Cancel pending work, release owned resources once and detach only listeners installed by the adapter. |

As a first integration test, use a recording adapter that consumes a circle and logs the operations. Changing the radius should draw again without preparing another program. Replacing the equation prepares only that layer. Disposing the graph while a replacement is pending must never draw the late result. Test the p5 extension separately with a real sketch.

### One graph, one viewport

- Store the center in graph units, the vertical span and either automatic or explicit aspect. In automatic mode use the canvas's logical width divided by its height. An explicit ratio controls horizontal span even when the canvas has a different shape.
- Use top-left logical pixels for input and positive Y upward in graph space. Only the p5 adapter converts to centered, Y-down WebGL positions. Preserve the existing rounding of `convertUnitPos2P5Pos`, including on odd-sized canvases.
- Supply the same bounds to the grid, every layer, overlays and labels. For neighbor samples use the actual render target's pixel dimensions. The current window-size issue is [recorded below](#priorities-for-follow-up).
- Let exactly one owner schedule frames. A mounted graph owns its canvas. An existing p5 sketch retains its canvas and calls `render()` in its own `draw`. A redraw must never advance the simulation on its own.

### Resize and sampling contract

The adapter measures each drawing surface before producing a frame. The core receives logical width and height, center, vertical span and an aspect **setting**. Store that setting separately from the resolved ratio so a resize can distinguish automatic scaling from a user-specified ratio.

| Quantity | Used for | Example with a 960 × 540 browser window |
| --- | --- | --- |
| Logical canvas width and height | Pointer positions, camera aspect and overlay placement | 480 × 270 |
| Pixel dimensions of the sampled texture | Shader offsets to adjacent texels | 480 × 270 at density 1, 960 × 540 if rendered at twice the resolution |
| Browser window size | Host layout decisions | Never substitute it for a canvas or texture size |

For a viewport centered at `(cx, cy)`, let `H` be the vertical span and `W = H × aspect`. At logical size `w × h`, project using `px = w × (0.5 + (x - cx) / W)` and `py = h × (0.5 - (y - cy) / H)`. Keep fractional values until converting to a legacy pixel API. Use the same frame's bounds for grid lines, formulas, contours, labels and overlays.

On resize, update the target, resolve automatic aspect as `w / h` and preserve center and vertical span. Keep an explicit aspect unchanged. Defer rendering a hidden or zero-size surface until dimensions are positive again. The p5 adapter reads the actual sampled target size, including density, before passing dimensions to both drawers. Keep the legacy uniform names while changing the values they carry. A one-texel offset is independent of the desired visual line thickness.

**Acceptance checks**

- Resize 480 × 270 to 270 × 480 at span 4. Automatic mode must give 120 logical pixels per graph unit on both axes. With a fixed aspect of 1.5, the horizontal span must stay 6.
- Change only one canvas on the four-canvas page. No other viewport moves. Check the circle and a p5 marker together before and after resizing.
- Test both drawers at densities 1 and 2. Compare their uniform dimensions with the actual filter texture, including when it differs from the canvas backing buffer. A hidden tab must recover when shown again.
- Scope drag and wheel handling to the active canvas. Another graph and the surrounding page must stay usable. Disposing an attached graph leaves its p5 sketch running.

### First equation parser

Start with one equality between two arithmetic expressions. This lets the editor plot a complete circle before adding sliders. Existing developer-written GLSL continues to use the original drawers.

| Decision | First release behavior |
| --- | --- |
| Atoms | Finite decimal literals, `x`, `y` and parenthesized expressions. Ignore whitespace between tokens. Reserve other identifiers for named variables. |
| Operators | A literal square suffix `^2` binds first, followed by unary signs, explicit `*` and `/`, then `+` and `-`. Binary operators at each level associate left to right. Reject implicit multiplication, chained powers, function calls and additional equals signs. |
| Limits | Initially cap input at 512 UTF-16 code units, 128 tokens and 16 levels of nesting. Enforce limits during parsing and bound generated code by reusing temporary values for squares. Review these limits against real examples. |
| Output | Lower `left = right` to `left - right`. Emit GLSL from validated nodes with float literals and multiplication for squares. Retain the sign for region shading. Never splice user text into JavaScript or GLSL. |
| Later variables | Bind named finite values through generated uniforms. Until binding exists, report an unknown variable with its input location. A slider edit updates values without rebuilding the program. |

| Input | Expected result |
| --- | --- |
| `x^2 + y^2 = 4` | At `x = 0`, both `y = -2` and `y = 2` are on the curve. The residual at the origin is negative. |
| `-x^2 = y` and `(-x)^2 = y` | At `x = 2` the first gives `y = -4` and the second gives `y = 4`. |
| `x^2 + = 4`, `2x = y`, `x = y = 1` | Show a localized error and retain the last valid plot. |
| `1/x = 0` | The syntax is valid. The pole at zero is a rendering correctness case. Track false lines separately from parser errors. |

Give each layer an edit revision. Parse and prepare a candidate without modifying the displayed program. Only the latest revision of a live layer may commit. On failure preserve the old image and the user's text. Release superseded programs. Test rapid valid, invalid and valid edits, including disposal during preparation.

### What changes when the user edits a graph

| Action | Required work |
| --- | --- |
| Move a radius slider | Set one finite numeric value by name. Update uniforms on layers using it and reuse the compiled programs. |
| Change an equation | Validate and prepare a replacement for that layer. Keep its identity and position. If parsing, binding or shader preparation fails, report the problem and keep the last successful plot. |
| Pan, zoom or resize | Update the viewport and drawing dimensions. Reproject stored graph positions for this frame. Leave equation source and simulation history alone. |
| Remove a layer or dispose of a graph | Release only resources owned by that layer or graph. Leave other canvases and host-owned p5 instances running. |

### First refactor

**Selected for 19 December** · Extract the arithmetic in `CoordinateHandler.getMinMaxVal()`. The grid, both drawers and the labels already read this method. Preserving it lets us test a single calculation without changing any caller.

All five demo pages and Orbital load the handler as a classic script. For this first step, put a pure static helper inside the existing class. This avoids a new global name or a second required script. Keep it internal to the implementation. It can move unchanged into a shared module once the library has a bundling strategy.

```js
// Candidate methods inside CoordinateHandler. Tested in memory on 18 December.
static calculateBounds(cx, cy, span, aspect) {
    const halfHeight = span / 2;
    const halfWidth = halfHeight * aspect;
    return [cx - halfWidth, cx + halfWidth, cy - halfHeight, cy + halfHeight];
}

getMinMaxVal() {
    return CoordinateHandler.calculateBounds(
        this.centreX, this.centreY, this.sideLength, this.sideLengthRatio
    );
}
```

Keep aspect resolution in `setup`. Preserve the fresh array in `[minx, maxx, miny, maxy]` order and the current arithmetic order. Center `(1, -1)`, span `4` and aspect `1.5` must give `[-2, 4, -3, 1]`. Keep changes to resizing, shader portability and event handling separate.

Run `npm test` before and after integration. The [regression tests](tests/viewport.test.js) check the existing public behavior without p5.js. After integration also call the helper directly without constructing a handler. Repeat the [browser checks](#reproduce-the-browser-baseline) when a preview is available.

## What runs today

Audited 17 December 2026 at [main · dd7e04c](https://github.com/Ravtsar1/ShaderGraph/tree/dd7e04c097f149a82aca0dac8e0e4118d78b3f34). The [Orbital branch](https://github.com/Ravtsar1/ShaderGraph/tree/66ea5f71efab5c1e2c4591cd7ba0979bc96c4f63) has the same three core classes and default grid shaders. Its Heun simulation uses the coordinate handler directly.

ShaderGraph is a set of browser scripts and five HTML demos. Each demo creates one or more p5 sketches in instance mode. The HTML loads p5.js 1.9.3 and p5.sound from cdnjs. No sound calls appear in the demos. The only npm dependency is the development package `@types/p5` (locked to 1.7.7). The development branch now has a Node test suite. The editor, parser and public API remain design targets.

| Component | What it does | What it depends on |
| --- | --- | --- |
| [CoordinateHandler](Simulator/Coordinate-Handler/CoordinateHandler.js) | Tracks center and vertical span, selects grid spacing, converts coordinates, handles drag and zoom, draws grid and labels | p5 mouse state, canvas dimensions, filters, font, text and document scrolling |
| [FormulaDrawer](Simulator/formula-drawer/FormulaDrawer.js) | Generates a shader for one implicit relation, colors both sides and draws its zero set | GLSL body, p5 shader/filter methods, current bounds and window size |
| [ScalarFieldDrawer](Simulator/scalar-field-drawer/ScalarFieldDrawer.js) | Repeats contour levels with spacing given by grid unit divided by resolution | Similar shader machinery plus grid unit and resolution |
| [Example sketches](Examples) | Compose layers, set variables, route wheel input and draw custom objects | p5 lifecycle, element IDs, script order and root-relative asset paths |

## Trace one circle through the code

In [formulaEx.js](Examples/formulaEx.js#L6-L14), the developer already supplies the residual for the equation $x^2+y^2=r^2$ as GLSL.

```glsl
return y * y + x * x - pow(radius, 2.);
```

1. During preload, the sketch loads grid assets and calls `compileShader()` on each drawer. The drawer inserts the body into `float funcForm(float x, float y)`, declares `radius` as a float uniform and calls `env.createShader`. The source is GLSL despite several comments saying WGSL.
2. Setup creates a p5 WebGL canvas at pixel density 1. The coordinate handler takes the initial width-to-height ratio from that canvas. With vertical span H and ratio A the visible half-spans are AH/2 and H/2.
3. Every frame clears the canvas, updates the camera and draws the grid. The sketch sets the circle radius to $2+\sin(\mathrm{frameCount}/50)$ using `update([value])`. The order of values must match `addVar`. This path calls `setUniform` and reuses the shader object.
4. Each `drawOn` passes the visible bounds and sampling dimensions into the shader, then calls `env.filter`. The shader reads the previous image from `tex0`, converts texture coordinates into mathematical coordinates, evaluates the residual and blends the result. The demo requests four filter passes per frame, one grid and three formulas. Labels are drawn last.

At $x=0$, the circle has roots at both $y=r$ and $y=-r$. The shader can show both because it examines a two-dimensional field without choosing a branch for y. It produces an image of the relation. It does not return a numerical list of roots.

### Where the image can be misleading

- **Sharp mode** (`funcMode: 0`) compares the center and four neighbors. A zero or mixed signs trigger the line. In a CPU check of the source predicate with step 0.02, the unit circle triggered at (0, ±0.995). Squaring the residual preserved the exact circle but lost the sign changes at these samples. Conversely, 1/x triggered at (0.005, 0) across a pole even though it has no root.
- **Glow mode** (default) uses the residual magnitude divided by a clamped estimate of gradient length from neighboring samples. Brightness is a visual approximation. Small gradients, discontinuities and deep zoom warrant separate tests.
- The positive overlay, negative overlay and line each contain a five-point sample pattern. That is up to 15 function evaluations in the source per fragment per formula. Driver optimizations and actual GPU cost remain unmeasured. Test shared samples and skipped transparent overlays before changing backends.

## Baseline evidence

The original source and tests were kept separate. The following checks used the pinned main revision.

| Check | Result | Scope |
| --- | --- | --- |
| Git integrity and JavaScript syntax | Git object verification passed. All eight tracked JS files passed Node syntax checks. | Source integrity only |
| Sketch lifecycle | Five pages, eight sketches, two draw calls per sketch completed with a p5 test double. The formula demo requested four filters, the scalar demo three. | Exercised sketch wiring and captured generated source, with no pixel rendering |
| p5 overlays | Ran the rotating rectangle and the Orbital sketch at 960×540, 480×270 and 401×601 through initial draw, activation, drag and zoom. The rectangle tracked the origin to within half a pixel per axis. All three trails ended at their body positions and the markers kept their 12-pixel diameter. | A p5 test double recorded calls, including grid before objects, labels after objects and balanced push/pop counts. |
| [Circle marker example](#drawing-over-a-graph) | At the same sizes and interaction steps, the marker matched the radius uniform projected to within half a pixel per axis. Its draw call followed all four filters and preceded the labels. | Tested the snippet in an in-memory copy of the formula sketch with a p5 test double. |
| Camera | 48 pixel-to-grid round trips and six cursor-anchored zoom checks passed across 960×540, 480×270 and 401×601. | JavaScript math |
| Parameters | 600 updates across both drawer types reused their shader objects. Six wrong-length updates were rejected. | Mock uniform setter, no driver timing |
| Static shader validation | With glslangValidator 12.3.1 and `-l`, 1 of 10 distinct original vertex/fragment pairs passed. Temporary diagnostic copies passed 8 of 10 after one change and 10 of 10 after two. | Validator portability findings. Browser compiler behavior is still unverified. |

The automated preview timed out before page load on 17 December. On 18 December Ravady reported that the local visual checks looked correct and the three original viewport tests passed. This establishes a manual reference for the existing demos. Browser/GPU details, pixel comparisons, timings, high-density behavior and other browsers remain unmeasured.

### Priorities for follow-up

1. **Check shader portability in a real browser.** [Grid](Simulator/Coordinate-Handler/default.frag#L21), [formula](Simulator/formula-drawer/FormulaDrawer.js#L161) and [scalar](Simulator/scalar-field-drawer/ScalarFieldDrawer.js#L82) declare a global `sideLenghtRatio` initialized from uniforms. The validator rejected this. Expanding the expression at its point of use in temporary copies exposed a second issue, the reserved name `partition` in the [scalar shader](Simulator/scalar-field-drawer/ScalarFieldDrawer.js#L110-L114). Renaming that local to `contourInterval` cleared the remaining diagnostics. Remove unused ratios and evaluate the grid ratio in a function if confirmed.
2. **Use dimensions of the drawing target.** The [formula](Simulator/formula-drawer/FormulaDrawer.js#L302-L303) and [scalar](Simulator/scalar-field-drawer/ScalarFieldDrawer.js#L238-L239) drawers use window dimensions for neighbor offsets. With a 960×540 window, the [four-canvas sketch](Examples/multCanvasEx.js) supplied those values to a 480×270 canvas. At density 1 the sampling offset is half a canvas pixel. Recompute automatic aspect on resize, preserve explicit ratios and check higher pixel densities.
3. **Separate page behavior from graph behavior.** [Activation](Simulator/Coordinate-Handler/CoordinateHandler.js#L106-L114) writes to the entire document's overflow. Root-relative shader and font paths assume the host serves them from the site root. Scope gestures to the graph and make asset locations configurable for slides and SDK users.
4. **Keep input typed and predictable.** [The animated series](Examples/formulaEx.js#L71) sends a nested array for a float. Check for finite scalars and supply a flat array. Keep the raw shader interface for trusted developer sketches. The editor should accept a limited math grammar with clear errors, bounded complexity, defined operators and generated uniform names.
5. **Check demo markup.** The plain grid and [Mandelbrot example](Examples/customShader.js) have distinct entry points. Both HTML files have a stray quote in the opening body tag.

## Drawing over a graph

Use one viewport per canvas for both shader bounds and p5 objects. Update it once, draw the grid and graph layers, run the sketch's overlay code, then draw the axis labels. Keep the existing script-tag workflow and direct drawing calls working.

For example, in [formulaEx.js](Examples/formulaEx.js), replace the calls from `formula2.update` through `formula3.drawOn` with the block below. The shader and the marker at $(r, 0)$ share one radius. Zoom out if that point leaves the view.

```js
const wave = Math.sin(env.frameCount / 50);
const r = 2 + wave;
formula2.update([r]);
formula2.drawOn(coorHandler);
formula3.update([wave / 5 + 0.2]);
formula3.drawOn(coorHandler);

const [px, py] = coorHandler.convertUnitPos2P5Pos(r, 0);
env.push();
try {
  env.noStroke();
  env.fill(255);
  env.circle(px, py, 12);
} finally {
  env.pop();
}
```

The position follows pan and zoom. For a size that scales with the graph, convert lengths from graph units as in [the rotating rectangle](Examples/Example.js). The [Orbital sketch](https://github.com/Ravtsar1/ShaderGraph/blob/66ea5f71efab5c1e2c4591cd7ba0979bc96c4f63/Examples/orbital.js) stores trail points in graph units and converts them each frame, so the whole path moves with the viewport.

For a future managed overlay, give trusted host code the actual p5 instance and the current coordinate helpers. Wrap each callback in `push()` and `pop()` as above to isolate styles and transforms. Keep callbacks, custom shader code and p5 resources out of portable project data. Loading a graph must never execute JavaScript from the project file.

### When to revisit the renderer

Consider a direct WebGL prototype if profiling identifies a p5-specific bottleneck or an integration requirement p5.js cannot meet. Compare the same scenes, hardware, resolution and pixel density. Measure shader cost and full-canvas passes separately. Keep the p5.js path available for sketches that use it.

## Reproduce the browser baseline

From the project root run `python -m http.server 8000 --bind 127.0.0.1` with access to cdnjs. Start at [the formula demo](http://127.0.0.1:8000/Examples/formulaEx.html). Record browser, graphics device, canvas size, density, console errors and whether both arcs animate. Then check the grid rectangle, scalar contours, custom fractal and four-canvas page. Verify each canvas can pan and zoom independently. See the [roadmap](ROADMAP.md) for the next session.

For performance comparisons use the same machine, browser, scene and canvas dimensions before and after a change. Start at 960 × 540 and density 1. Record startup to first visible plot separately. After a five-second warm-up, collect three 10-second samples of animation-frame intervals and report the median and 95th percentile in milliseconds. Record shader preparation separately if instrumented. Frame intervals alone cannot isolate GPU execution or compilation time. Repeat the [resize checks](#resize-and-sampling-contract) at density 2 and note any unavailable measurements.
