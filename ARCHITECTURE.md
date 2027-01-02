# CartesGraph architecture

**31 December 2026** · [Core boundary](#core-boundary) · [Public API draft](API-DRAFT.md) · [First refactor](#first-refactor) · [Roadmap](ROADMAP.md)

## Library and editor

`Simulator/` contains the MIT parser, domain analysis, camera and rendering code. `Simulator/renderer/` groups the editor-independent WebGL 2 adapter, shader strings, coverage, glow and endpoint drawing. The browser loads these scripts in dependency order. They can use p5.js and canvas elements without reading the editor's UI. Keep imports one way, from the application to the library.

`Editor/` owns the document, DOM controls, layer list, gallery and export workflow. Keep its license separate when bundling. [Licensing guide](LICENSE) · [Distribution notes](THIRD_PARTY_NOTICES.md)

The modules still ship in one repository. Before extracting a package, verify mounting, updates and disposal from an independent page, test a pinned package in both editor builds and preserve the shader and font assets. The [API draft](API-DRAFT.md) describes a proposed interface.

## Rendering decision

**Keep p5.js as the default renderer and support arbitrary p5.js drawing over the graph.** A sketch author should be able to use the full p5 instance to draw a marker, a trail or an entire simulation without adding a new shape type to CartesGraph.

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
- Supply the same bounds to the grid, every layer, overlays and labels. For neighbor samples use the actual render target's pixel dimensions. See the [resize and sampling contract](#resize-and-sampling-contract).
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

**Implemented on 20 December.** The host still owns canvas resizing. `CoordinateHandler.sideLengthRatio` resolves the automatic setting on read so pointer events can use new dimensions even before the next draw. Assigning a positive ratio locks it. A value of zero restores automatic sizing. A zero-sized surface skips filters and labels until the next positive size.

Both drawers call `CoordinateHandler.setLayerUniforms` before filtering. In p5.js 1.9.3, `_renderer.activeFramebuffer()` selects an offscreen target with its own density. Otherwise the main WebGL drawing buffer supplies pixel dimensions, with logical size times density as a fallback. The adapter keeps the existing `windowWidth` and `windowHeight` shader names. Check the framebuffer hook when upgrading p5.js.

**Acceptance checks**

- Resize 480 × 270 to 270 × 480 at span 4. Automatic mode must give 120 logical pixels per graph unit on both axes. With a fixed aspect of 1.5, the horizontal span must stay 6.
- Change only one canvas on the four-canvas page. No other viewport moves. Check the circle and a p5 marker together before and after resizing.
- Test both drawers at densities 1 and 2. Compare their uniform dimensions with the actual filter texture, including when it differs from the canvas backing buffer. A hidden tab must recover when shown again.
- Scope drag and wheel handling to the active canvas. Another graph and the surrounding page must stay usable. Disposing an attached graph leaves its p5 sketch running.

### First equation parser

The [editor](Editor/index.html) accepts one scalar expression (interpreted as y) or an equality. [CartesEquation](Simulator/equation/Equation.js) parses both sides, computes a signed residual and emits GLSL only from validated nodes. Its Layer invalidates earlier revisions immediately, even before the input debounce expires. A failed parse or link keeps the previous program and the input error location. The adapter releases discarded WebGL programs and shaders. Existing developer-written GLSL continues to use the original drawers.

[Simulator/renderer/renderer.js](Simulator/renderer/renderer.js) updates CoordinateHandler's grid uniforms without activating the p5 mouse handler. The WebGL 2 pass clears to 18% gray and runs `drawGrid()` using the exact [vertex](Simulator/Coordinate-Handler/default.vert) and [fragment](Simulator/Coordinate-Handler/default.frag) shaders in the examples. [Simulator/renderer/grid.js](Simulator/renderer/grid.js) contains a local-file copy, checked for equality by an offline test. Update both when editing those shaders.

### Domains and branches

The compiler attaches a validity check to restricted operations such as division, roots, logarithms and inverse trigonometric functions. The checks travel with the expression, so `exp(log(x))` excludes x = 0 even though exponentiating negative infinity normally gives zero. A conditional requires a valid condition and only the chosen arm. Logical operators apply the same short-circuit rule. Invalid input produces a nonfinite residual. The shader checks the operands before computing a restricted operation and keeps its validity flag separate from the numeric value.

A branch key identifies a piece of a scalar expression. Each denominator contributes its sign, tangent contributes its period index and a conditional contributes its selected arm. Steps such as `floor`, `ceil`, `sign` and `step` contribute their output. Unselected arms do not affect the comparison. WebGL compares all keys at the pixel, its neighbors and each candidate root. The smooth rendering fields below retain the domain checks for their inputs while replacing the singular outer operation.

Multiple breaks can lie between samples with identical keys. See the [domain tests](tests/domain.test.js) and [plot coordinates](benchmarks/plot-cases.js).

### Finite endpoints

For an explicit scalar relation such as `y=f(x)` or `x=f(y)`, the compiler preserves a syntax tree before lowering the expression to GLSL. [Domain.js](Simulator/equation/Domain.js) returns an input set or an unresolved reason, a separate marker status, and optional graph coordinates or an integer-indexed family. [EquationRow](Editor/EquationRow.js) shows this report only for the current successful revision. See the [rules and limits](DOMAINS.md).

The solver builds a sign chart from rational boundary roots, including even multiplicities. It checks the original operands and the selected branch at each boundary and on either side. The first nonzero term of each polynomial determines the order and leading coefficient of a rational limit. Specific identities handle additional cases. Unsupported domains get no markers. If only a limit is unknown, that boundary is skipped. Neither samples near a boundary nor an epsilon test decide membership.

The guarded evaluator still checks individual samples. When the compiler can isolate a square root, it renders `sqrt(u) = v` with the contour `u - v*v = 0` restricted to `v >= 0`. This keeps the vertical tangent visible. The original evaluation at a negative input stays undefined.

[Endpoints.js](Simulator/renderer/Endpoints.js) projects symbolic results to CSS pixels. It omits overlapping symbols and suppresses the row's markers above 24 visible symbols or 48 candidate integers. Finite positions use floating-point arithmetic. WebGL applies markers after the blur. The grid and earlier curves show through an open ring. The toolbar toggle controls the preview and PNG exports without altering the domain report or stroke. See the [symbolic](tests/symbolic.test.js), [projection](tests/endpoints.test.js) and [browser](benchmarks/plot-probe.js) tests.

### Stroke width near asymptotes

The compiler keeps the original signed residual and GLSL for evaluation. Both editor renderers prefer an optional `contour` field that has the same visible zero set. This lets a stroke extend across a pixel containing a pole or domain boundary without evaluating the original function at the singularity. Glow and line width still use the same style controls.

- For `v = c/u` with finite nonzero constant `c`, draw `v*u - c = 0`. The denominator cannot vanish on this contour. Variable numerators keep the original form because clearing a common zero could fill a hole.
- For `v = ln(u)`, use `u - exp(v)` along the vertical tail and `ln(u) - v` along the horizontal tail. Extend the exponential above zero and the logarithm below one using their tangents at the join. The smaller of the two residuals selects the appropriate branch. The exponential argument has a lower limit of −80 so the computed root stays positive in float32 even far below the visible pixel scale.
- The compiler also handles reversed equalities, scalar powers of −1, log bases 2 and 10, and shifts or nonzero scales by constants. General compositions and variable numerators still use ordinary sampling.

The [Chrome probe](benchmarks/plot-probe.js) disables the grid and glow. It measures the width and center of the stroke by integrating antialiased pixel coverage across each row. Run `node benchmarks/run.js --review` to check the upper and lower reciprocal branches and the lower natural-log branch in WebGL 2 at both densities.

[EquationDrawer](Simulator/renderer/EquationDrawer.js) writes anti-aliased contour coverage to an R8 texture. It tests nearby values for a crossing or a possible quadratic contact. The gradient estimates distance only over the stroke footprint. If the tangent estimate fails, the renderer bisects the local sign-changing interval six times and checks the interpolated residual. This preserves steep branches while rejecting jumps that fail to approach zero. This is a local numerical test and can miss fine detail.

[Bloom](Simulator/renderer/Bloom.js) applies a normalized Gaussian to coverage alone. Its horizontal pass writes a second R8 texture. The vertical pass adds the halo outside the sharp stroke and blends the result onto the existing grid. The default 2 px stroke and 9 px blur radius are in CSS pixels. Zero glow skips both convolutions. The renderer reuses buffers across edits, recreates them for new backing dimensions and restores p5's WebGL state. Only expressions that reference `tex0` need an extra copy of the background.

WebGL 2 renders the grid, all equations, glow and endpoint symbols. Canvas 2D draws the edge numerals on a transparent overlay and combines the two layers for PNG export. The JavaScript evaluator remains available for mathematical checks. The editor loads p5.js locally. If p5.js is missing or WebGL 2 cannot start, the editor shows recovery steps and keeps Help available. A bad equation edit preserves the row’s last valid WebGL program.

| Decision | First release behavior |
| --- | --- |
| Atoms | Finite decimals including scientific notation, x, y, pi, tau, e, Boolean literals, typed constructors, function calls and parentheses. |
| Operators | Right-associative powers, unary signs, explicit multiplication and division, modulo, arithmetic, comparisons, Boolean operations, conditional expressions, swizzles and constant vector or matrix indexing. Use a single = for a relation. |
| Functions | [Catalog](Simulator/equation/Builtins.js) for GLSL ES 3.00 fragment expressions plus common math aliases. In two-argument atan, y comes first. modf returns its fractional result and writes the whole part to a private temporary. The expression language provides no assignments. |
| Rendering context | The only sampler is the p5 filter input tex0. resolution is the physical filter size. Screen-space derivatives, matrix operations, packing and texture calls require WebGL 2. Shader compilation validates overloads before replacing the live graph. |
| Limits | Cap input at 512 UTF-16 code units, 128 tokens and 16 levels of nesting. Enforce limits during parsing and bound generated code by reusing temporary values for squares. |
| Output | Lower `left = right` to `left - right`. Emit GLSL from validated nodes with float literals and multiplication for squares. Use a signed real-power helper for other scalar powers. Retain the sign for region shading. Never splice user text into JavaScript or GLSL. |
| Later variables | Bind named finite values through generated uniforms. Until binding exists, report an unknown variable with its input location. A slider edit updates values without rebuilding the program. |

| Input | Expected result |
| --- | --- |
| `x^2 + y^2 = 4` | At `x = 0`, both `y = -2` and `y = 2` are on the curve. The residual at the origin is negative. |
| `-x^2 = y` and `(-x)^2 = y` | At `x = 2` the first gives `y = -4` and the second gives `y = 4`. |
| `x^2 + = 4`, `2x = y`, `x = y = 1` | Show a localized error and retain the last valid plot. |
| `1/x = 0` | The syntax is valid. The pole at zero is a rendering correctness case. Track false lines separately from parser errors. |

### Independent equation rows

Each [EquationRow](Editor/EquationRow.js) owns a display name, a stable input, error display, visibility, stroke settings, debounce timer and [Layer](Simulator/equation/Equation.js). Edits invalidate the revision immediately. A successful replacement releases the previous program. A late result releases its own program. Parse and preparation errors keep the last valid plot on that row. Removing a row clears its timer and disposes its layer.

[The editor](Editor/editor.js) tracks selection separately from visibility. It sends visible, prepared rows in sidebar order to both the preview and PNG export. The bottom row draws last, over the others. Reordering moves the existing row and its DOM node together, so the draft, validation state, pending edit and shader stay with that equation. Display names never become DOM IDs or parser identifiers. A preset changes the selected row and preserves the camera when several rows exist. Removing the last row creates a blank input.

WebGL draws the grid once. If any visible equation samples `tex0`, the renderer copies the grid before the first curve. Each equation owns a validated program. In Individual, all curves reuse the same mask and blur textures sequentially.

### Comparing layer programs

[LayerPass](Simulator/renderer/LayerPass.js) uses the same contour search as Individual. The parser emits the field and a tuple of branch keys. A generated switch selects the field per lane. Shorter tuples are padded to preserve boundary comparisons. Colors, widths, gains, markers and the camera are uniforms. The editor retains row validation for invalid edits and a fallback if a grouped program fails to link. Only visible, valid rows with positive opacity enter the draw list. Each slot caches its ordered row references and output layout. An edit rebuilds the affected slot. An order or visibility change can invalidate subsequent slots.

* Single shader builds one coverage program. With no glow or visible endpoint symbols it directly combines premultiplied colors in one draw. Otherwise it stores four coverages per RGBA8 attachment. Larger lists reuse that program across pages limited by draw buffers, color attachments and a 16-megapixel target budget, with a minimum of one attachment.
* RGBA ×4 builds one program per four consecutive rows, reusing the same RGBA8 target. Both modes blur equal-radius neighbors together. A radius change can split the filter into multiple runs. Zero-gain channels can share a run and ignore the halo. Hollow and filled symbols are applied after blur, per lane.
* Glow can saturate RGB before the next curve. For a glowing run with multiple rows the compositor first copies the current display into a separate texture, then clamps and rounds between strokes. This copy differs from the frozen grid that equations see in `tex0`. Other runs blend onto the display directly. The bottom visible row always draws last.

Grouped masks take four bytes per physical pixel per attachment. Horizontal blur and the previous-color copy each need up to four more bytes per pixel. This excludes the ordinary row programs, reference buffers, driver storage and grid snapshot. Returning to Individual releases grouped resources. [Measurements and limitations](benchmarks/LAYERS.md) explain why the editor keeps the selector session-only.

Each row supplies an RGB color and a 0–1 opacity. Style changes redraw without recompiling the expression. The WebGL pass multiplies both the premultiplied stroke and the additive glow by opacity, using stroke coverage times opacity for the source alpha. Rows at zero opacity skip rendering. The PNG exporter uses the same ordered draw and adds the label overlay.

### What changes when the user edits a graph

| Action | Required work |
| --- | --- |
| Move a radius slider | Set one finite numeric value by name. Update uniforms on layers using it and reuse the compiled programs. |
| Change an equation | Validate and prepare a replacement for that layer. Keep its identity and position. If parsing, binding or shader preparation fails, report the problem and keep the last successful plot. |
| Pan, zoom or resize | Update the viewport and drawing dimensions. Reproject stored graph positions for this frame. Leave equation source and simulation history alone. |
| Remove a layer or dispose of a graph | Release only resources owned by that layer or graph. Leave other canvases and host-owned p5 instances running. |

### First refactor

**Implemented 19 December** · [CoordinateHandler](Simulator/Coordinate-Handler/CoordinateHandler.js) delegates `getMinMaxVal()` to the pure static helper `calculateBounds(cx, cy, span, aspect)`. The grid, both drawers and labels keep calling the original method.

All five demo pages and Orbital load the handler as a classic script. Keeping the helper inside the class avoids a new global name or a second required script. It is an internal calculation that can move unchanged into a shared module later.

```js
const { calculateBounds } = CoordinateHandler;
calculateBounds(1, -1, 4, 1.5); // [-2, 4, -3, 1]
```

The caller supplies the vertical span and resolved width-to-height ratio. The helper returns a fresh array in `[minx, maxx, miny, maxy]` order. The handler resolves automatic aspect before calling the helper.

The [viewport tests](tests/viewport.test.js) exercise the helper directly without constructing a handler and check the existing method across 480 combinations. Run `npm test` to include the example sketches.

## What runs today

Audited 17 December 2026 at [main · dd7e04c](https://github.com/Ravtsar1/CartesGraph/tree/dd7e04c097f149a82aca0dac8e0e4118d78b3f34). The [Orbital branch](https://github.com/Ravtsar1/CartesGraph/tree/66ea5f71efab5c1e2c4591cd7ba0979bc96c4f63) has the same three core classes and default grid shaders. Its Heun simulation uses the coordinate handler directly.

CartesGraph includes the equation editor, editable projects in Examples/ and five library demos in Demos/. Each demo creates one or more p5 sketches in instance mode. The HTML loads p5.js 1.9.3 and p5.sound from cdnjs. No sound calls appear in the demos. The only npm dependency is the development package `@types/p5` (locked to 1.7.7). The development branch now has a Node test suite. The multi-equation editor and its bounded parser run separately from these demos. The wider public API is still a design target.

| Component | What it does | What it depends on |
| --- | --- | --- |
| [CoordinateHandler](Simulator/Coordinate-Handler/CoordinateHandler.js) | Tracks center and vertical span, selects grid spacing, converts coordinates, handles drag and zoom, draws grid and labels | p5 mouse state, canvas dimensions, filters, font, text and document scrolling |
| [FormulaDrawer](Simulator/formula-drawer/FormulaDrawer.js) | Generates a shader for one implicit relation, colors both sides and draws its zero set | GLSL body, p5 shader/filter methods, current bounds and filter input dimensions |
| [ScalarFieldDrawer](Simulator/scalar-field-drawer/ScalarFieldDrawer.js) | Repeats contour levels with spacing given by grid unit divided by resolution | Similar shader machinery plus grid unit and resolution |
| [Developer demos](Demos/README.md) | Compose layers, set variables, route wheel input and draw custom objects | p5 lifecycle, element IDs, script order and root-relative asset paths |

## Trace one circle through the code

In [formulaEx.js](Demos/formulaEx.js#L6-L14), the developer already supplies the residual for the equation $x^2+y^2=r^2$ as GLSL.

```glsl
return y * y + x * x - pow(radius, 2.);
```

1. During preload, the sketch loads grid assets and calls `compileShader()` on each drawer. The drawer inserts the body into `float funcForm(float x, float y)`, declares `radius` as a float uniform and calls `env.createShader`. The source is GLSL despite several comments saying WGSL.
2. Setup creates a p5 WebGL canvas at pixel density 1. The coordinate handler reads the current width-to-height ratio from that canvas. With vertical span H and ratio A the visible half-spans are AH/2 and H/2.
3. Every frame clears the canvas, updates the camera and draws the grid. The sketch sets the circle radius to $2+\sin(\mathrm{frameCount}/50)$ using `update([value])`. The order of values must match `addVar`. This path calls `setUniform` and reuses the shader object.
4. Each `drawOn` passes the visible bounds and sampling dimensions into the shader, then calls `env.filter`. The shader reads the previous image from `tex0`, converts texture coordinates into mathematical coordinates, evaluates the residual and blends the result. The demo requests four filter passes per frame, one grid and three formulas. Labels are drawn last.

At $x=0$, the circle has roots at both $y=r$ and $y=-r$. The shader can show both because it examines a two-dimensional field without choosing a branch for y. It produces an image of the relation. It does not return a numerical list of roots.

### Where the image can be misleading

- **Sharp mode** (`funcMode: 0`) compares the center and four neighbors. A zero or mixed signs trigger the line. In a CPU check of the source predicate with step 0.02, the unit circle triggered at (0, ±0.995). Squaring the residual preserved the exact circle but lost the sign changes at these samples. Conversely, 1/x triggered at (0.005, 0) across a pole even though it has no root.
- **Glow mode** (default) uses the residual magnitude divided by a clamped estimate of gradient length from neighboring samples. Brightness is a visual approximation. Small gradients, discontinuities and deep zoom warrant separate tests.
- The positive overlay, negative overlay and line each contain a five-point sample pattern. That is up to 15 function evaluations in the source per fragment per formula. Driver optimizations and actual GPU cost remain unmeasured. Test shared samples and skipped transparent overlays before changing backends.

## Baseline evidence

See the [20 December measurements](BROWSER-BASELINE.md) for the development branch. The following earlier checks used the pinned main revision.

| Check | Result | Scope |
| --- | --- | --- |
| Git integrity and JavaScript syntax | Git object verification passed. All eight tracked JS files passed Node syntax checks. | Source integrity only |
| Sketch lifecycle | Five pages, eight sketches, two draw calls per sketch completed with a p5 test double. The formula demo requested four filters, the scalar demo three. | Exercised sketch wiring and captured generated source, with no pixel rendering |
| p5 overlays | Ran the rotating rectangle and the Orbital sketch at 960×540, 480×270 and 401×601 through initial draw, activation, drag and zoom. The rectangle tracked the origin to within half a pixel per axis. All three trails ended at their body positions and the markers kept their 12-pixel diameter. | A p5 test double recorded calls, including grid before objects, labels after objects and balanced push/pop counts. |
| [Circle marker example](#drawing-over-a-graph) | At the same sizes and interaction steps, the marker matched the radius uniform projected to within half a pixel per axis. Its draw call followed all four filters and preceded the labels. | Tested the snippet in an in-memory copy of the formula sketch with a p5 test double. |
| Camera | 48 pixel-to-grid round trips and six cursor-anchored zoom checks passed across 960×540, 480×270 and 401×601. | JavaScript math |
| Parameters | 600 updates across both drawer types reused their shader objects. Six wrong-length updates were rejected. | Mock uniform setter, no driver timing |
| Static shader validation | With glslangValidator 12.3.1 and `-l`, 1 of 10 distinct original vertex/fragment pairs passed. Temporary diagnostic copies passed 8 of 10 after one change and 10 of 10 after two. | Static validator diagnostics at the original revision. |

The automated preview timed out before page load on 17 December. On 18 December Ravady reported that the local visual checks looked correct and the three original viewport tests passed. The 20 December update moves the grid aspect calculation into GLSL `main`, removes unused global initializers in both drawers and renames the scalar shader’s `partition` variable to `contourInterval`.

### Priorities for follow-up

1. **Separate page behavior from graph behavior.** [Activation](Simulator/Coordinate-Handler/CoordinateHandler.js#L146-L154) writes to the entire document's overflow. Root-relative shader and font paths assume the host serves them from the site root. Scope gestures to the graph and make asset locations configurable for slides and SDK users.
2. **Keep input typed and predictable.** [The animated series](Demos/formulaEx.js#L71) sends a nested array for a float. Check for finite scalars and supply a flat array. Keep the raw shader interface for trusted developer sketches. The editor should accept a limited math grammar with clear errors, bounded complexity, defined operators and generated uniform names.
3. **Check demo markup.** The plain grid and [Mandelbrot example](Demos/customShader.js) have distinct entry points. The demo migration fixed the malformed opening body tags in both pages.

## Drawing over a graph

Use one viewport per canvas for both shader bounds and p5 objects. Update it once, draw the grid and graph layers, run the sketch's overlay code, then draw the axis labels. Keep the existing script-tag workflow and direct drawing calls working.

For example, in [formulaEx.js](Demos/formulaEx.js), replace the calls from `formula2.update` through `formula3.drawOn` with the block below. The shader and the marker at $(r, 0)$ share one radius. Zoom out if that point leaves the view.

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

The position follows pan and zoom. For a size that scales with the graph, convert lengths from graph units as in [the rotating rectangle](Demos/Example.js). The [Orbital sketch](https://github.com/Ravtsar1/CartesGraph/blob/66ea5f71efab5c1e2c4591cd7ba0979bc96c4f63/Examples/orbital.js) stores trail points in graph units and converts them each frame, so the whole path moves with the viewport.

For a future managed overlay, give trusted host code the actual p5 instance and the current coordinate helpers. Wrap each callback in `push()` and `pop()` as above to isolate styles and transforms. Keep callbacks, custom shader code and p5 resources out of portable project data. Loading a graph must never execute JavaScript from the project file.

### When to revisit the renderer

Consider a direct WebGL prototype if profiling identifies a p5-specific bottleneck or an integration requirement p5.js cannot meet. Compare the same scenes, hardware, resolution and pixel density. Measure shader cost and full-canvas passes separately. Keep the p5.js path available for sketches that use it.

## Reproduce the browser baseline

Run the [Chrome benchmark](BROWSER-BASELINE.md) to collect timings for all five demos. For an interactive check, follow these steps.

From the project root run `python -m http.server 8000 --bind 127.0.0.1` with access to cdnjs. Start at [the formula demo](http://127.0.0.1:8000/Demos/formulaEx.html). Record browser, graphics device, canvas size, density, console errors and whether both arcs animate. Then check the grid rectangle, scalar contours, custom fractal and four-canvas page. Verify each canvas can pan and zoom independently. See the [roadmap](ROADMAP.md) for the next session.

For performance comparisons use the same machine, browser, scene and canvas dimensions before and after a change. Start at 960 × 540 and density 1. Record startup to first visible plot separately. After a five-second warm-up, collect three 10-second samples of animation-frame intervals and report the median and 95th percentile in milliseconds. Record shader preparation separately if instrumented. Frame intervals alone cannot isolate GPU execution or compilation time. Repeat the [resize checks](#resize-and-sampling-contract) at density 2 and note any unavailable measurements.
