# ShaderGraph development roadmap

Build a GPU-accelerated editor for implicit relations, interactive controls and presentations. Use the same graph engine in the editor and third-party HTML pages. Preserve existing p5 sketches, custom shaders and simulation overlays.

## Current handoff · 18 December 2026

The [core boundary](ARCHITECTURE.md#core-boundary) is defined. The graph owns the viewport, equations, layer order and variables. The p5.js adapter owns the drawing resources and input. The host owns controls and physics. An embedded graph can manage its own canvas. A p5 sketch can keep its existing canvas and frame loop.

The [public API draft](API-DRAFT.md) covers mounting, attaching to p5, resizing, editing equations, changing variables, drawing overlays, rendering and cleanup. Its examples illustrate the planned interface. The current runtime still uses the three original classes.

| Check on 18 December | Result |
| --- | --- |
| [Viewport tests](tests/viewport.test.js) | All three passed on the current handler and the in-memory candidate. Run `node --test tests/viewport.test.js` from the repository root to test the checked-out handler. |
| [Bounds prototype](ARCHITECTURE.md#first-refactor) | Both the extracted calculation and the delegating method exactly matched the original in 480 combinations of center, span and aspect. |
| Existing sketches | Compared the original and candidate with p5 test doubles. Drawing calls and uniform values matched across the five demo pages and Orbital at three sizes during initial draw, activation, drag and zoom. |
| API examples | Exercised the snippets with a temporary graph test double and the existing coordinate and formula classes. Checked two independent sliders, uniform reuse, cleanup on failure and removal, and body positions after the viewport changed. The double used a fixed circle expression. No parser or new runtime API was shipped. |

Browser pixels and GPU performance remain unverified. The [browser baseline](ARCHITECTURE.md#reproduce-the-browser-baseline) is still planned for the buffer session. The schedule is unchanged.

## Next session · 19 December

1. Run `node --test tests/viewport.test.js` before making changes. Check the current branch and any pending edits.
2. Integrate the [tested bounds calculation](ARCHITECTURE.md#first-refactor) behind `CoordinateHandler.getMinMaxVal()`. Keep the existing method signature, result order, aspect selection and single-script loading.
3. Add a direct test of the pure helper without constructing a handler. Repeat the regression tests and compare the existing sketches, including the Orbital trail endpoints and p5 overlays. Record the results and any browser limitation.

**Stop after this single extraction.** Keep larger viewport changes, shader fixes, the equation parser and editor UI for separate work.

## Previous session · 17 December 2026

- Completed the [architecture audit](ARCHITECTURE.md) of [main at dd7e04c](https://github.com/Ravtsar1/ShaderGraph/commit/dd7e04c097f149a82aca0dac8e0e4118d78b3f34) and compared the Orbital branch.
- **Agreed direction.** Keep p5.js as the default renderer. Make the shared graph core independent of p5.js and preserve [arbitrary p5 drawing over the graph](ARCHITECTURE.md#drawing-over-a-graph). The existing sketches use this capability today. The renderer split is planned.
- The examples generate GLSL from developer-provided code. Uniform updates, multiple layers and independent sketches already exist. Typed equations need a parser and a safe path from expressions to GLSL.
- With a p5 test double, the rectangle and Orbital trails stayed aligned during drag and zoom at three canvas sizes. The browser preview timed out before page load. Retry the [visual checks](ARCHITECTURE.md#reproduce-the-browser-baseline) during the baseline session, including shader diagnostics and canvas dimensions.
- Only documentation was added. No runtime update, branch merge, deployed release or framework migration was performed.

## Daily plan

These dates reflect the ShaderGraph Development calendar on 17 December 2026. Keep the plan flexible. Work on one deliverable per session, record what was actually tested, and carry unfinished work into a buffer or reschedule it with the user. Update affected dates and the handoff together when the plan changes. Release dates are review targets.

### Engine foundation

- [x] 2026-12-17 · Repository audit & architecture
- [x] 2026-12-18 · Define reusable core boundary
- [ ] 2026-12-19 · Extract core increment
- [ ] 2026-12-20 · Baseline & catch-up

### v0.2 · Interactive editor

- [ ] 2026-12-21 · Editor UI design
- [ ] 2026-12-22 · Website editor shell
- [ ] 2026-12-23 · Connect GPU canvas
- [ ] 2026-12-24 · Live equation editing
- [ ] 2026-12-25 · Multiple graph layers
- [ ] 2026-12-26 · Layer style controls
- [ ] 2026-12-27 · v0.2 checkpoint & buffer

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

- Which expression syntax ships first, including implicit multiplication and exponent rules? How should the editor offer to create missing variables before resubmitting an equation?
- How should the editor distinguish invalid regions, poles and repeated roots?
- Which devices, resolutions and frame-time targets should serve as the performance baseline?
- How should existing sketches opt in to a library build while retaining their current script-tag use?
