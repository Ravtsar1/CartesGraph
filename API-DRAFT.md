# CartesGraph JavaScript API draft

**18 December 2026 · Design only.** The names below describe the intended JavaScript interface. For code you can run today, use the [existing examples](Examples/README.md) and the [working overlay pattern](ARCHITECTURE.md#drawing-over-a-graph).

The editor starts with a single numeric equation. Named variables and the slider example come next. The viewport, events and custom shader sections define compatibility targets for the SDK. The [roadmap](ROADMAP.md#implementation-order) gives the order of implementation.

## Embed a graph with a radius slider

A web page supplies a container and a range input. The graph owns the canvas it creates inside that container. This example assumes a module script so it can use top-level `await`. The vertical span of eight graph units keeps the full circle in view at every slider value.

```html
<div id="plot"></div>
<label>Radius <input id="radius" type="range" min="0.1" max="3" step="0.1" value="2"></label>
```

```js
async function mountCircle(host, slider) {
    const graph = await CartesGraph.mount(host, {
        width: 800, height: 600, span: 8
    });
    const syncRadius = () => graph.setVariable("r", slider.valueAsNumber);

    try {
        syncRadius();
        await graph.addEquation("x^2 + y^2 = r^2");
        syncRadius(); // The user may have moved the slider during compilation.
        slider.addEventListener("input", syncRadius);
    } catch (error) {
        graph.dispose();
        throw error;
    }

    return () => {
        slider.removeEventListener("input", syncRadius);
        graph.dispose();
    };
}

const unmount = await mountCircle(
    document.getElementById("plot"),
    document.getElementById("radius")
);
// Call unmount() when the page removes this plot.
```

The slider changes a number. CartesGraph sends the new radius to the existing shader. The same page can create another graph with its own variable named `r` and a different viewport.

## Use an existing p5 sketch

The sketch can keep its own WebGL canvas and simulation loop. This example assumes an existing p5 instance `p` and an array of bodies with `x` and `y` in graph units. Call the helper once after creating the canvas. The sketch can continue drawing while the graph loads.

```js
async function attachBodies(p, bodies) {
    const graph = await CartesGraph.attachP5(p);
    graph.onDrawP5((env, view) => {
        env.noStroke();
        env.fill(255);
        for (const body of bodies) {
            const [px, py] = view.toP5Position(body.x, body.y);
            env.circle(px, py, 12);
        }
    });
    return graph;
}
```

Store the resolved graph in the sketch. Each `p.draw` advances the physics, clears the canvas, then calls `graph?.render()`. The adapter draws the grid, visible layers, overlays and labels in that order. A sketch can add trails with `beginShape` and `vertex` before the body markers. Store trail coordinates in graph units and project them using the same `view` each frame.

The callback receives the full p5 instance. The adapter isolates each callback's transforms and styles with `push()` and `pop()` in a `finally` block. It does not isolate direct changes to raw WebGL state. A callback must not call `render()` recursively or advance the simulation. The host keeps control of physics time.

## Public contract

### Creation and ownership

| Call | Result and ownership |
| --- | --- |
| `await CartesGraph.mount(element, { width, height, span })` | Return a ready graph using p5.js by default. Create a canvas and manage input and redraws inside this element. Width and height are positive integer logical pixels. |
| `await CartesGraph.attachP5(p, { span })` | Return a graph using the existing p5 WebGL canvas. The sketch owns clearing, resizing and scheduling. Read its current dimensions at each render. Never start another draw loop. |

Both start centered at the origin with automatic aspect. The optional vertical span is positive and finite, defaulting to the current `3.01`. The options object is optional for `attachP5`. Reject initialization on missing resources or an invalid target and release any partially created resources.

### Editing and drawing

| Call | Behavior |
| --- | --- |
| `graph.setVariable(name, value)` | Create or update a graph-local finite number. Reject invalid names, reserved coordinates `x` and `y`, arrays, strings and nonfinite values before changing state. |
| `graph.getVariable(name)` | Return the number or `undefined` for an unknown name. |
| `await graph.addEquation(text)` | Prepare a validated implicit equation. Append a layer and return its handle on success. The expression can refer to `x`, `y` and named variables already defined on this graph. |
| `await layer.setEquation(text)` | Replace the expression on this layer after successful preparation. Preserve the handle, style and drawing order. |
| `layer.remove()` | Remove this layer and release its resources. Repeated removal is harmless. |
| `graph.resize(width, height)` | Resize a mounted canvas and update automatic aspect, preserving center and vertical span. On an attached canvas, reject this call and let the sketch call `p.resizeCanvas`. |
| `graph.render()` | Draw one frame now using the latest committed data. On a mounted graph this also satisfies any outstanding redraw request. |
| `graph.onDrawP5(callback)` | p5 extension. Register a synchronous overlay and return a function that unregisters it. Run callbacks in registration order. `view.toP5Position(x, y)` returns centered WebGL pixels for this frame. |
| `graph.dispose()` | Cancel pending work, release graph resources, detach graph listeners and unregister callbacks. Remove only a canvas created by this graph. Safe to call repeatedly. |

Mounted graphs combine changes into one redraw on the next animation frame. Attached graphs wait for their host's next `render()`. An overlay alone does not start an animation. The host owns its controls and removes its own event listeners.

### Viewport and coordinate conversions

| Call | Contract |
| --- | --- |
| `graph.getViewport()` | Return a detached copy of `{ centerX, centerY, span, aspect }`. The aspect setting is `"auto"` or a positive number. |
| `graph.setViewport(patch)` | Apply any subset of those fields together. Keep unspecified fields. Reject invalid fields, nonfinite numbers and nonpositive spans or ratios without mutating the view. |
| `graph.worldToPixel(x, y)` | Return a fractional `[px, py]` in logical canvas pixels measured from the top left. |
| `graph.pixelToWorld(px, py)` | Return the inverse `[x, y]` in graph units. Neither conversion clamps offscreen values. |

For an 800 × 600 canvas, the following example follows a particle while keeping it centered.

```js
graph.setViewport({ centerX: 1, centerY: -1, span: 4, aspect: "auto" });
graph.worldToPixel(1, -1);    // [400, 300]
graph.pixelToWorld(550, 150); // [2, 0]

// Later, after the simulation advances
graph.setViewport({ centerX: body.x, centerY: body.y });
```

Automatic aspect tracks the logical canvas size. A numeric aspect locks the ratio of horizontal to vertical graph span across resizes. Set `aspect: "auto"` to unlock it. A pixel from a pointer event must first be converted from page coordinates to canvas coordinates. The adapter does this for its own gestures. Only `view.toP5Position` returns rounded, centered p5 WebGL positions.

### Events

`graph.on(name, callback)` returns an unsubscribe function. For example, a user dragging the graph can disable automatic camera tracking.

```js
const stopListening = graph.on("pan", () => {
    followParticle = false;
});
// Call stopListening() when the control is removed.
```

| Event | Payload and timing |
| --- | --- |
| `pan` | `{ viewport }` after an accepted user drag. |
| `zoom` | `{ viewport, anchor }` after cursor-anchored user zoom. The anchor is a pair in graph units. The center correction emits no extra pan event. |
| `viewportChange` | `{ viewport, width, height, source }` after a drag, zoom, programmatic update or resize. The source is `"pan"`, `"zoom"`, `"api"` or `"resize"`. |
| `variableChange` | `{ name, previous, value }` after a successful change. The previous value is `undefined` on creation. |

Send detached snapshots in registration order after state commits. For a gesture, send its specific event first and then one viewport change. Programmatic camera updates never simulate a gesture. Ignore unchanged values and failed edits. Unsubscribe and dispose are idempotent. Disposal ends all notifications.

### Trusted custom shaders

Keep custom shaders specific to the renderer. To reproduce the [Mandelbrot demo](Examples/customShader.js), a host can supply a preloaded p5 shader from the same WebGL context.

```js
graph.setGridShaderP5(mandelbrotShader);
// Restore the built-in grid when the host changes scenes.
graph.setGridShaderP5(null);
```

This replaces the grid pass only. Equations, p5 overlays and labels still draw above it. Reuse the current `CoordinateHandler.load(shader)` convention for bounds and grid uniforms. The caller owns the supplied shader. Reject a mismatched context or failed preparation without losing the previous grid. Exclude shader objects, GLSL and callbacks from saved project data. Only the p5 adapter exposes this extension.

### Failed edits

For example, when a user edits `x^2 + y^2 = r^2` to `x^2 + = r^2`, the editor should keep the incomplete text in the input while the last valid circle remains visible.

- Reject the edit with a diagnostic containing `code`, `message` and, when known, a zero-based `[start, end)` range in JavaScript string indices. Distinguish syntax, unknown variable, complexity and shader errors. Name the unknown variable. An unsuccessful addition creates no layer.
- Only the latest edit to a layer can replace its program. Superseded or cancelled operations reject with `AbortError`. The editor ignores these cancelled edits. Removing a layer or disposing a graph cancels pending work and prevents later callbacks from reinstalling it.
- Accept mathematical expressions as data. Keep developer-supplied GLSL and JavaScript callbacks in trusted sketches. Never evaluate text from a saved graph as JavaScript.

## Scope of the first implementation

First render `x^2 + y^2 = 4`, edit the constant and recover from an invalid edit. Add independent layers before binding a variable such as `r`. Existing `CoordinateHandler`, `FormulaDrawer`, `ScalarFieldDrawer` and custom shaders remain usable directly. Use the editor to validate the API before stabilizing it for external developers.
