# CartesGraph development roadmap

Build a GPU-accelerated editor for implicit relations, interactive controls and presentations. Use the same graph engine in the editor and third-party HTML pages. Preserve existing p5 sketches, custom shaders and simulation overlays.

## Current handoff · 28 December 2026

Open [Editor/index.html](Editor/index.html) to edit one implicit equation. The live editor, responsive sidebar, graph controls, error location and last-valid-curve recovery cover the December 21–24 engineering tasks. The dark editor uses the original major/minor grid shader, yellow contour and Inconsolata edge labels. The Functions tab exposes the typed expression catalog, including arbitrary powers, vectors, matrices and WebGL 2 fragment operations. The graph can also be exported as a PNG. See [README](README.md#try-the-equation-editor) for the offline build and test instructions.

[Chrome editor checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/52228858747) exercised WebGL at densities 1 and 2 plus the 2D fallback. The 1× WebGL circle changed from 223 × 223 to 333 × 333 pixels when the right side changed from 4 to 9. A subsequent syntax error preserved that plot. At 390 × 780 the circle measured 198 × 198. The run reported 26 passes, including the editor, and skipped the separate five-demo timing benchmark. This was automated Chrome on a hosted runner. A visual review on the target laptop is still useful.

[Dark editor checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/52232476486) verified the charcoal background and both grid weights on the WebGL surface, checked ten presets and compiled 122 catalog examples. The four older 2D texture aliases were added subsequently. The Canvas 2D fallback remains an approximation for machines without WebGL 2.

## Next session · 29 December

Start with independent equation layers. Give each row its own revision, visibility and cleanup, and verify that an invalid edit in one row leaves the others alone. Then add color and opacity if time allows. Retest the v0.2 checklist before introducing named variables. The original dates below track the plan. The variable model, undefined-parameter detection and slider work are still outstanding.

## Previous session · 20 December 2026

The [browser baseline](BROWSER-BASELINE.md) covers five pages and eight canvases. Chrome reproduced all three layout defects on the original renderer. At a vertical span of 4 the resized portrait view now uses 120 logical pixels per unit on each axis. Explicit aspect 1.5 still gives a horizontal span of 6.

- The [layout tests](tests/layout.test.js) now enforce all three former TODOs, plus changes in pixel density, active framebuffer, aspect setting and zero-sized surfaces.
- Both drawers receive the sampled target dimensions. The grid shader computes its aspect inside `main` so it also compiles on stricter GLSL implementations.
- The benchmark uses software rendering on GitHub Actions. Repeat it on representative hardware before using the timings to choose an editor frame rate or renderer.

## Previous session · 19 December 2026

Implemented the [bounds extraction](ARCHITECTURE.md#first-refactor) on `development`. The existing sketches still load the same scripts and call `getMinMaxVal()`. The new test calls the helper without a handler, canvas or p5 instance.

- Before the change, `npm test` reported 13 passes. Afterward it reported 14 passes. Both runs had zero failures, zero skips and the same three layout TODOs.
- Compared both the helper and the original method against commit `090ce79`. All 480 input combinations matched exactly.
- Replayed initial draw, activation, drag and zoom at three sizes across eight demo sketches and Orbital. All 108 simulated frames matched the previous drawing calls and shader inputs. This comparison used p5 test doubles. No new browser or GPU measurements were taken.

## Previous session · 18 December 2026

The [core boundary](ARCHITECTURE.md#core-boundary) is defined. The graph owns the viewport, equations, layer order and variables. The p5.js adapter owns the drawing resources and input. The host owns controls and physics. An embedded graph can manage its own canvas. A p5 sketch can keep its existing canvas and frame loop.

The [public API draft](API-DRAFT.md) covers mounting, attaching to p5, resizing, editing equations, changing variables, drawing overlays, rendering and cleanup. Its examples illustrate the planned interface. The current runtime still uses the three original classes.

| Check on 18 December | Result |
| --- | --- |
| [Viewport tests](tests/viewport.test.js) | The three original tests passed on the current handler and the in-memory candidate. The 480 combinations now also run against the checked-out handler. |
| [Bounds prototype](ARCHITECTURE.md#first-refactor) | Both the extracted calculation and the delegating method exactly matched the original in 480 combinations of center, span and aspect. |
| Existing sketches | Compared the original and candidate with p5 test doubles. Drawing calls and uniform values matched across the five demo pages and Orbital at three sizes during initial draw, activation, drag and zoom. |
| API examples | Exercised the snippets with a temporary graph test double and the existing coordinate and formula classes. Checked two independent sliders, uniform reuse, cleanup on failure and removal, and body positions after the viewport changed. The double used a fixed circle expression. No parser or new runtime API was shipped. |

Ravady reported that the original automated tests and local visual checks passed. The subsequent [browser measurements](BROWSER-BASELINE.md) cover performance and both pixel densities.

**Repeatable checks.** Run `npm test` from the repository root. The expanded suite checks [layout and uniforms](tests/layout.test.js) and [sketch behavior](tests/sketches.test.js) with simulated p5 calls. The optional benchmark runs the actual p5 sketches in Chrome.

## Implementation order

| Prerequisite | What it enables | How to verify it |
| --- | --- | --- |
| Shared bounds and [target dimensions](ARCHITECTURE.md#resize-and-sampling-contract) | Responsive canvas and p5 overlays | A circle stays round in automatic mode. A marker follows the same point while resizing and zooming. |
| [Restricted parser](ARCHITECTURE.md#first-equation-parser) and safe layer replacement | Live equation editing | Both circle branches appear. Invalid or stale edits cannot overwrite a valid graph. |
| Independent layers and named variables | Sliders, animation and the UI builder | A variable updates the intended layers without creating a shader per frame. |
| Serializable graph state separated from callbacks | Project files, presentation and embedding | A saved graph reopens without executing host code. |
| One owner for each canvas and draw loop | Library integration and the p5 extension | Disposing an attached graph leaves the host sketch running. Automated and real browser checks cover both ownership modes. |

## Previous session · 17 December 2026

- Completed the [architecture audit](ARCHITECTURE.md) of [main at dd7e04c](https://github.com/Ravtsar1/CartesGraph/commit/dd7e04c097f149a82aca0dac8e0e4118d78b3f34) and compared the Orbital branch.
- **Agreed direction.** Keep p5.js as the default renderer. Make the shared graph core independent of p5.js and preserve [arbitrary p5 drawing over the graph](ARCHITECTURE.md#drawing-over-a-graph). The existing sketches use this capability today. The renderer split is planned.
- The examples generate GLSL from developer-provided code. Uniform updates, multiple layers and independent sketches already exist. Typed equations need a parser and a safe path from expressions to GLSL.
- With a p5 test double, the rectangle and Orbital trails stayed aligned during drag and zoom at three canvas sizes. The browser preview timed out before page load. Retry the [visual checks](ARCHITECTURE.md#reproduce-the-browser-baseline) during the baseline session, including shader diagnostics and canvas dimensions.
- Only documentation was added. No runtime update, branch merge, deployed release or framework migration was performed.

## Daily plan

Updated 28 December 2026. Keep one primary outcome per session. If a prerequisite slips, finish it before dependent features. Record tests, limitations and the next action. Keep the development calendar and roadmap aligned. Release dates are review targets.

### Engine foundation

- [x] 2026-12-17 · Repository audit & architecture
- [x] 2026-12-18 · Define reusable core boundary
- [x] 2026-12-19 · Extract viewport bounds and test the helper directly
- [x] 2026-12-20 · Record the [five-demo browser baseline](BROWSER-BASELINE.md) and fix portrait aspect and both shader sampling defects.

### v0.2 · Interactive editor

- [x] 2026-12-21 · **Editor UI design** — Design an accessible equation list, canvas, navigation and error display. Include a narrow screen and a resizable sidebar.
  - The input highlights the error, and a message identifies the last valid graph. Design review is pending.
- [x] 2026-12-22 · **Website editor shell** — Build the responsive sidebar and canvas container. Keep layout independent of p5 and reserve space for validation feedback.
  - Open the shell locally, resize the sidebar and verify that the container reports usable dimensions after hiding and reopening.
- [x] 2026-12-23 · **Connect GPU canvas** — Mount an implicit circle and connect the editor container to p5 resizing. Preserve locked aspect ratios.
  - Verify the circle and marker stay aligned while dragging the sidebar, hiding and reopening the graph and changing density. Check independent canvases and page scrolling outside the graph.
- [x] 2026-12-24 · **Live equation editing** — Prioritize the bounded equation parser in ARCHITECTURE.md. Test the signed residual before connecting text input to one layer. Never insert editor text directly into a shader.
  - Render x^2 + y^2 = 4, edit the constant, then try invalid syntax. Keep the last valid plot and show the error location. Carry incomplete parser or editing work into Dec 25.
- [ ] 2026-12-25 · **Multiple graph layers** — Finish parser and edit recovery first if needed. Then add, remove and toggle independent equation layers.
  - Two equations can coexist and toggle independently. Discard out-of-order edits. If editing takes the session, move layers ahead of styling on Dec 26.
- [ ] 2026-12-26 · **Layer style controls** — Complete independent layers before styling. Add per-layer color and opacity where supported. Defer extra controls if necessary.
  - Changing one layer leaves the other unchanged. Record any deferred work for Dec 27.
- [ ] 2026-12-27 · **v0.2 checkpoint & buffer** — Retest editing, validation, resize, layers, overlays, cleanup and existing demos. Fix blockers before adding features.
  - Run npm test and record a manual visual check. Document deferred items and decide whether the editor is ready for named variables.

### v0.3 · Variables and animation

- [ ] 2026-12-28 · Variable state model
- [ ] 2026-12-29 · Detect undefined parameters
- [ ] 2026-12-30 · Slider UI and bindings
- [ ] 2026-12-31 · Reactive GPU updates
- [ ] 2027-01-01 · Variable validation & lightweight review
- [ ] 2027-01-02 · Animation controls
- [ ] 2027-01-03 · v0.3 checkpoint & buffer

### v0.4 · Custom UI builder

- [ ] 2027-01-04 · Custom control schema
- [ ] 2027-01-05 · Control-to-variable binding
- [ ] 2027-01-06 · Custom buttons and actions
- [ ] 2027-01-07 · Checkboxes and numerical inputs
- [ ] 2027-01-08 · Dropdowns and labels
- [ ] 2027-01-09 · Control layout and demo
- [ ] 2027-01-10 · v0.4 checkpoint & buffer

### v0.5 · Presentation and projects

- [ ] 2027-01-11 · Editor and Presentation modes
- [ ] 2027-01-12 · Versioned project format
- [ ] 2027-01-13 · Import and export projects
- [ ] 2027-01-14 · Local save and autosave
- [ ] 2027-01-15 · Presentation fullscreen
- [ ] 2027-01-16 · Sharing strategy and viewer handoff
- [ ] 2027-01-17 · v0.5 checkpoint & buffer

### v0.6 · Embedding and SDK

- [ ] 2027-01-18 · Stable JavaScript API
- [ ] 2027-01-19 · Library build and packaging
- [ ] 2027-01-20 · Embed viewer / iframe
- [ ] 2027-01-21 · External program integration
- [ ] 2027-01-22 · Web component adapter
- [ ] 2027-01-23 · SDK docs and examples
- [ ] 2027-01-24 · v0.6 checkpoint & buffer

### v1.0 · Release readiness

- [ ] 2027-01-25 · GPU benchmark comparison
- [ ] 2027-01-26 · Targeted rendering optimization
- [ ] 2027-01-27 · Mathematical correctness tests
- [ ] 2027-01-28 · Browser and layout verification
- [ ] 2027-01-29 · Gallery and release documentation
- [ ] 2027-01-30 · Staging deployment
- [ ] 2027-01-31 · v1.0 release readiness & next roadmap

## Decisions still open

- How should the editor offer missing parameters without conflicting with the built-in function and constant names?
- How should the editor distinguish invalid regions, poles and repeated roots?
- Which devices, resolutions and frame-time targets should serve as the performance baseline?
- How should existing sketches opt in to a library build while retaining their current script-tag use?
