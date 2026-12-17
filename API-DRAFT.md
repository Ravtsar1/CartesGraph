# ShaderGraph JavaScript API draft

**18 December 2026 · Design only.** The names below describe the intended JavaScript interface. For code you can run today, use the [existing examples](Examples/README.md) and the [working overlay pattern](ARCHITECTURE.md#drawing-over-a-graph).

## Embed a graph with a radius slider

A web page supplies a container and a range input. The graph owns the canvas it creates inside that container. This example uses a fixed drawing size and a vertical span of eight graph units, so the full circle fits at every slider value.

```html
<div id="plot"></div>
<label>Radius <input id="radius" type="range" min="0.1" max="3" step="0.1" value="2"></label>
```

```js
async function mountCircle(host, slider) {
    const graph = await ShaderGraph.mount(host, {
        width: 800, height: 600, span: 8
    });
    const syncRadius = () => graph.setVariable("r", slider.valueAsNumber);

    try {
        syncRadius();
        await graph.addEquation("x^2 + y^2 = r^2");
        slider.addEventListener("input", syncRadius);
        syncRadius(); // The user may have moved the slider during compilation.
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

The slider changes a number. ShaderGraph sends the new radius to the existing shader. The same page can create another graph with its own variable named `r` and a different viewport.

## Use an existing p5 sketch

The sketch can keep its own WebGL canvas and simulation loop. This example assumes an existing p5 instance `p` and an array of bodies with `x` and `y` in graph units. Call the helper once after creating the canvas. The sketch can continue drawing while the graph loads.

```js
async function attachBodies(p, bodies) {
    const graph = await ShaderGraph.attachP5(p);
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
| `await ShaderGraph.mount(element, { width, height, span })` | Return a ready graph using p5.js by default. Create a canvas and manage input and redraws inside this element. Width and height are positive integer logical pixels. |
| `await ShaderGraph.attachP5(p, { span })` | Return a graph using the existing p5 WebGL canvas. The sketch owns clearing, resizing and scheduling. Read its current dimensions at each render. Never start another draw loop. |

Both start centered at the origin with automatic aspect. The optional vertical span is positive and finite, defaulting to the current `3.01`. The options object is optional for `attachP5`. Reject initialization on missing resources or an invalid target and release any partially created resources.

### Editing and drawing

| Call | Behavior |
| --- | --- |
| `graph.setVariable(name, value)` | Create or update a graph-local finite number. Reject invalid names, reserved coordinates `x` and `y`, arrays, strings and nonfinite values before changing state. |
| `graph.getVariable(name)` | Return the number or `undefined` for an unknown name. |
| `await graph.addEquation(text)` | Prepare a validated implicit equation. Append a layer and return its handle on success. The expression can refer to `x`, `y` and named variables already defined on this graph. |
| `await layer.setEquation(text)` | Replace the expression on this layer after successful preparation. Preserve the handle, style and drawing order. |
| `layer.remove()` | Remove this layer and release its resources. Repeated removal is harmless. |
| `graph.resize(width, height)` | Resize a mounted canvas and update automatic aspect, preserving center and vertical span. On an attached canvas use the sketch's `p.resizeCanvas` instead. |
| `graph.render()` | Draw one frame now using the latest committed data. On a mounted graph this also satisfies any outstanding redraw request. |
| `graph.onDrawP5(callback)` | p5 extension. Register a synchronous overlay and return a function that unregisters it. Run callbacks in registration order. `view.toP5Position(x, y)` returns centered WebGL pixels for this frame. |
| `graph.dispose()` | Cancel pending work, release graph resources, detach graph listeners and unregister callbacks. Remove only a canvas created by this graph. Safe to call repeatedly. |

Mounted graphs combine changes into one redraw on the next animation frame. Attached graphs wait for their host's next `render()`. An overlay alone does not start an animation. The host owns its controls and removes its own event listeners.

### Failed edits

For example, when a user edits `x^2 + y^2 = r^2` to `x^2 + = r^2`, the editor should keep the incomplete text in the input while the last valid circle remains visible.

- Reject the edit with a diagnostic containing a message and the location in the input when known. Unknown variables should be identified by name. An unsuccessful addition creates no layer.
- Only the latest edit to a layer can replace its program. Discard stale results even if they finish later. Removing a layer or disposing a graph cancels pending work and prevents later callbacks from reinstalling it.
- Accept mathematical expressions as data. Keep developer-supplied GLSL and JavaScript callbacks in trusted sketches. Never evaluate text from a saved graph as JavaScript.

## Scope of the first implementation

Start with a circle, named radius, editing, independent canvases and the p5 extension. Existing `CoordinateHandler`, `FormulaDrawer`, `ScalarFieldDrawer` and custom shaders remain usable directly. Add dedicated public methods for contour styles, animation controls and importing projects when their behavior is defined. The [architecture](ARCHITECTURE.md#core-boundary) keeps those additions independent of the editor layout.
