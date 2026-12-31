# CartesGraph development roadmap

Build a GPU-accelerated editor for implicit relations, interactive controls and presentations. Use the same graph engine in the editor and third-party HTML pages. Preserve existing p5 sketches, custom shaders and simulation overlays.

## Current handoff · 31 December 2026

The [editor](Editor/index.html) draws independent one-line equations over the dark shader grid. Use **Add equation** to put `y = x` over the initial circle. Rename a row or drag it to reorder the graph. The bottom row draws last and appears in front. Each row keeps its own draft, last valid plot, visibility, color, opacity, line width and glow. Examples and functions go to the selected row. See the [README](README.md#try-the-equation-editor) for the portable build.

The [v0.2 checkpoint](benchmarks/CHECKPOINT-v0.2.md) cleared independent layers for further development. The browser checks covered editing, ordering, style, PNG export, resizing, labels, GPU cleanup and all five original demos. A separate comparison caught a straight line breaking at 624 × 464 in Canvas 2D. The fix keeps it connected while rejecting jumps. The December 31 review and January 2 investigation finished on December 30. The January 1 buffer stays free.

### Follow-up on December 30

A [row-by-row test](https://github.com/Ravtsar1/CartesGraph/actions/runs/52679946980) reproduced disappearing tails for `y=1/x` and `y=ln(x)` on both renderers. The editor now uses [equivalent contours](ARCHITECTURE.md#stroke-width-near-asymptotes) for those equations. The [updated browser review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52680749784) measures width and position from Home through 42 zoom-out steps and checks that the extra negative branch of `log(x)` stays absent.

The January 3–6 review, parser, pole and jump work finished on December 30. The review found that `exp(log(x))` and `1/(1/x)` returned zero at x = 0. The compiler now preserves the inner exclusions and follows only the active conditional branch. The [17-plot review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52751986052) covered four views per renderer and density, including a shifted pole, a continuous corner, steps and both sides of a circle. A subsequent [Canvas test](tests/software-renderer.test.js) checks jumps smaller than a sampling cell.

### December 31 results

The January 7 and 8 tasks finished early. Under **Examples → Domains and poles**, compare **Removable hole** with **Complete line** and **Square root**. The [browser review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52900328061) checked 19 graphs at four viewport settings on WebGL 2 and Canvas 2D at 1× and 2×. The nearest bright pixel to the square root's origin was at most 0.71 CSS pixels away. At (1, 2) the quotient's nearest stroke was 3.49–3.91 CSS pixels away. Canvas antialiasing accounts for some edge differences. All 24 PNGs matched their respective previews, including a panned graph with another layer behind the ring.

### What is still missing

- **Sampling limits.** [Finite endpoints](ARCHITECTURE.md#finite-endpoints) currently cover explicit scalar curves. Dense, oscillating and general implicit boundaries still need attention. The next regression pass should include repeated roots and more panning checks.
- **Editable fractals.** The [Mandelbrot demo](Examples/mandlebrot.frag) uses a dedicated shader. The equation editor still needs bounded iteration, local state, early exit and per-pixel color output to author such plots directly.

### Language direction

**Equation** stays the default for every layer. A bare expression means `y = expression`. Existing equalities, functions and error recovery must keep working. **Program** will be an optional multiline mode for a single layer. Keep both drafts intact, share a typed expression parser and parameter bindings, and preserve the last successful render on errors. A program can compute a zero contour or a field used for coloring.

For example, keep `x^2 + y^2 = 4` as a one-line equation. The proposed multiline equivalent below illustrates the design. The syntax is provisional.

```text
let radius = 2
let distanceSquared = x^2 + y^2
return distanceSquared - radius^2
```

Add bounded loops only after local scope, branch handling and error locations are tested. Limit total work across nested loops. A one-line Mandelbrot or Julia shortcut should use the same evaluator as the editable program. Record iteration and zoom limits. Keep project files declarative and validate imported source before rendering.

### Schedule changes

The December 21–24 editor work landed on December 28. Preserve the completed milestones and move only outstanding work. Dates below are Jakarta calendar dates.

| Original plan | Revised target |
| --- | --- |
| Dec 25–27 · Layers, styles, v0.2 review | Dec 29–31 |
| Dec 28–Jan 3 · Variables and animation | Jan 11–17 |
| Jan 4–31 · Controls through release review | Feb 1–28 |

January 1–10 covers recovery and discontinuous plots. January 18–31 covers optional programs and fractals. February 28 is a readiness decision. Publishing requires separate authorization.

## Daily plan

Keep one primary outcome per session within the five-hour daily allowance. Sundays are for checking progress and resolving a blocker. If a prerequisite slips, move dependent work together in the calendar and this file. Record which checks ran, which failed and what to try next.

### Completed work

- [x] 2026-12-17 · Repository audit & architecture
- [x] 2026-12-18 · Define reusable core boundary
- [x] 2026-12-19 · Extract viewport bounds and test the helper directly
- [x] 2026-12-20 · Record the [five-demo browser baseline](BROWSER-BASELINE.md) and fix portrait aspect and both shader sampling defects.
- [x] 2026-12-21 through 2026-12-24 · Editor design, responsive layout, GPU canvas and live single-equation editing. Completed December 28.
- [x] 2026-12-28 · Restore the example shader grid, expand the one-line language and catalog, and separate contour detection from the Gaussian glow.

### v0.2 · Finish the editor

- [x] 2026-12-29 · **Multiple graph layers** — Give each equation row its own source, visibility, revision and rendering resources. Keep the existing single-line input and dark shader grid.
  - Draw a circle and a line together. Toggle, edit and remove either without changing the other. An invalid or stale edit affects only its own row.
- [x] 2026-12-30 · **Layer color and opacity** (completed December 29) — Bind color and opacity to each layer, keep yellow as the default and use the same settings in PNG export.
  - Style the line and circle differently. Check that changing one leaves the other and the grid intact in both preview and PNG.
- [x] 2026-12-31 · **v0.2 checkpoint and buffer** (completed December 30) — Retest edits, visibility, styling, overlays, resize, cleanup and the five original examples. Use remaining time for one blocking issue.
  - Run the automated suite and one visual review. Log outstanding defects and decide whether independent layers are ready. Carry unresolved work to the buffer.

### New Year · Recovery and reproduction

- [ ] 2027-01-01 · **New Year buffer** — Keep the day free. If the December checkpoint found a blocker, record its reproduction steps or finish one small fix.
  - No new feature is due. Leave a short note only if the plan needs to change.
- [x] 2027-01-02 · **Reproduce discontinuities in one-line graphs** (completed December 30) — Collect small examples using y = 1/x, y = tan(x), y = floor(x), step(0,x), x < 0 ? -1 : 1, sqrt(x) and a removable hole. Compare the current WebGL and Canvas 2D output.
  - Record expected branches, jumps, holes and excluded regions. Save at least one reproducible rendering defect or document which cases already pass.
- [x] 2027-01-03 · **Review and catch-up** (completed December 30) — Finish one carryover or review the discontinuity examples. Preserve the original one-line equation workflow.
  - Pick the first failing example for Monday. If everything is ready, keep the day free.

### One-line equations · Discontinuities and domains

- [x] 2027-01-04 · **Parser update for domains and branches** (completed December 30) — Keep simple expressions and equalities. Track division, restricted domains and branch choices in the parsed expression so renderers can tell undefined samples from ordinary values. Review function overload errors.
  - Check 1/x, sqrt(x), log(x) and a conditional against known points on both sides of their boundaries. An invalid expression keeps the last valid graph.
- [x] 2027-01-05 · **Plot poles without false lines** (completed December 30) — Teach the WebGL contour pass to reject spurious crossings at poles. Use validity and local samples. Preserve steep continuous curves.
  - Check y = 1/x and y = tan(x) at two zoom levels. No connecting line should appear at the asymptotes. Keep y = 100*x and both branches of x^2 + y^2 = 4.
- [x] 2027-01-06 · **Plot step functions and piecewise jumps** (completed December 30) — Separate branches at jumps for floor, ceil, sign, step and the existing conditional syntax. Keep simple cases expressible on one line.
  - Check y = floor(x) and x < 0 ? -1 : 1. The horizontal pieces remain visible with no vertical bridge. A continuous absolute-value corner stays joined.
- [x] 2027-01-07 · **Domain boundaries and removable holes** (completed December 31) — Respect excluded points in square roots, logarithms and quotients. Define how open and closed endpoints are displayed and which holes can be resolved at the current scale.
  - Test y = sqrt(x), y = log(x) and y = (x^2 - 1)/(x - 1). Show the right domain, preserve the gap at x = 1 and record any sampling limit.
- [x] 2027-01-08 · **Match the fallback and exported graphs** (completed December 31) — Apply branch and domain checks to the software sampler for supported expressions. Keep export consistent with the displayed renderer.
  - Compare a pole, a jump and a continuous control at 1× and 2×. Inspect the exported PNG and document any fallback differences.
- [ ] 2027-01-09 · **Discontinuity regression tests** — Automate pixel checks near known breaks during pan, zoom and resize. Include an implicit curve, a steep line and a repeated root as controls.
  - The test suite detects a false bridge or a missing valid branch. Record edge cases that still need work.
- [ ] 2027-01-10 · **Plotting accuracy checkpoint and buffer** — Review the reference graphs and fix at most one blocker. Defer further syntax expansion if the new renderer regresses ordinary equations.
  - Record pass or fail for poles, jumps, restricted domains, holes and continuous controls. Keep a list of remaining mathematical limitations.

### v0.3 · Variables and animation

- [ ] 2027-01-11 · **Variable state model** — Define named finite parameters, scope, update notifications and validation. Reserve coordinates, built-in names and constants. Separate values from expression structure.
  - Create and update r in code without rewriting the equation. Reject duplicate or reserved names and non-finite values.
- [ ] 2027-01-12 · **Detect undefined parameters** — Distinguish missing parameters from coordinates, functions and mistakes in identifiers. Make suggestions explicit.
  - Entering x^2 + y^2 = r^2 offers to create r. A misspelled function produces a useful error.
- [ ] 2027-01-13 · **Slider UI and bindings** — Bind a configurable slider and numeric display to a named variable. Validate the default, minimum, maximum and step.
  - Adjust r using mouse and keyboard, then check the displayed value and invalid ranges.
- [ ] 2027-01-14 · **Reactive GPU updates** — Connect numeric changes to shader uniforms. Refresh only affected layers. Count compilations during ordinary updates.
  - Moving the slider changes the circle without recompiling on each step. Record the measured compilation count.
- [ ] 2027-01-15 · **Variable validation and catch-up** — Test shared parameters, invalid inputs, duplicate names, removal and multiple layer bindings. Keep this as a light review.
  - Two layers can share a parameter. A rejected value preserves the last valid state and graph.
- [ ] 2027-01-16 · **Animation controls** — Drive a time variable with play, pause, speed and reset controls. Reuse the variable update path.
  - Animate y = sin(x + t). Pause, change speed and reset without creating an extra draw loop.
- [ ] 2027-01-17 · **v0.3 checkpoint and buffer** — Check interactive parameters, animation and the original graph examples. Fix the most important outstanding issue.
  - Record slider responsiveness, compilation behavior and remaining blockers before beginning multiline programs.

### Language · Optional multiline programs

- [ ] 2027-01-18 · **Design optional Program mode** — Keep Equation as the default one-line input on every layer. Sketch an optional multiline Program editor with its own draft. Define how a program returns a curve or a per-pixel value. Reuse the expression grammar.
  - Document equivalent one-line and multiline circle examples, a fractal sketch and expected errors. Switching modes must preserve the original text.
- [ ] 2027-01-19 · **Parse multiline statements and local values** — Extend the shared parser with line breaks, local bindings, assignments and a return expression. Retain source locations and reuse the built-in functions.
  - Parse a three-line calculation with a local value. Report undefined names and malformed statements at the correct line and column.
- [ ] 2027-01-20 · **Compile a program into a curve** — Translate validated statements into typed operations and a scalar residual. Keep local names separate from graph parameters. Match the reference evaluator to the GPU output.
  - The multiline circle and x^2 + y^2 = 4 have the same sampled values and visible branches. Changing a bound parameter updates both.
- [ ] 2027-01-21 · **Program branches and scope** — Add if and else with explicit block scope. Reuse the one-line conditional and the rules for undefined regions.
  - A piecewise program and its one-line equivalent draw the same disconnected branches. Reject incompatible types, missing returns and leaked local names.
- [ ] 2027-01-22 · **Integrate the multiline editor** — Add an optional Program choice per layer with a multiline text area, line numbers, Run and error locations. Keep ordinary equation editing live.
  - Switch between Equation and Program without losing either draft. An invalid program keeps its last successful output and other layers visible.
- [ ] 2027-01-23 · **Program validation and resource limits** — Limit source size, nesting, generated operations and compile effort. Reject unknown statements and any unbounded execution. Test rapid edits and cleanup.
  - Reject oversized and invalid programs with a clear location. One-line expressions still work and old GPU resources are released.
- [ ] 2027-01-24 · **Program mode checkpoint and buffer** — Test single-line and multiline layers together, including sliders, resizing and syntax recovery. Fix a blocker or leave the remaining time free.
  - Demonstrate equivalent plots in both modes. Record the accepted grammar and any restrictions before introducing iteration.

### Language · Iteration and fractals

- [ ] 2027-01-25 · **Bounded iteration for fractals** — Add a counted loop with a validated upper bound, local state and early exit. Enforce a total iteration budget across nested loops.
  - Compare a short recurrence with a reference calculation. Reject unbounded or excessive loops before compiling. A failed edit keeps the last frame.
- [ ] 2027-01-26 · **Render per-pixel fields and escape counts** — Add a scalar field output and palette alongside implicit contours. Evaluate a field once per pixel where possible. Define a distinct interior value for fractals.
  - Render a radial field and a small escape-count test. Check that field colors, the shader grid and an ordinary curve can coexist.
- [ ] 2027-01-27 · **Mandelbrot in the editor** — Port the existing custom shader example to an editable bounded program. Start z at zero, update z = z² + c and color by escape iteration. Keep the existing demo as a reference.
  - Check that c = 0 and c = -1 stay bounded under the test limit and c = 2 escapes. Compare several counts with a CPU reference, then pan and zoom.
- [ ] 2027-01-28 · **Julia sets with interactive parameters** — Use the pixel as the initial z and bind the real and imaginary parts of c to two sliders. Reuse the same iteration and color path.
  - Two different c values yield different Julia sets. Check reference pixels and confirm that moving a slider reuses the program.
- [ ] 2027-01-29 · **One-line fractal shortcuts** — Offer compact Mandelbrot and Julia calls or presets in Equation mode backed by the same bounded program. Show the multiline version for editing without overwriting the one-liner.
  - Load a fractal from one line and compare escape counts with the full program. Invalid limits produce an error. Ordinary equations stay unchanged.
- [ ] 2027-01-30 · **Fractal precision and performance** — Profile iteration cost, deep zoom, resize and export. Set a practical preview limit and document hardware and fallback constraints.
  - Record frame times and precision limits on the available renderer. Check that reducing the iteration count keeps navigation usable.
- [ ] 2027-01-31 · **Fractal and language checkpoint** — Retest one-line equations, discontinuities, multiline programs, Mandelbrot and Julia. Reserve time for one numerical or performance issue.
  - Record what passed, including known gaps and any deferred features. Begin the custom control work once the shared language is stable.

### v0.4 · Custom UI builder

- [ ] 2027-02-01 · **Custom control schema** — Define declarative control types and layout. Keep control configuration independent of the renderer and shared across Equation and Program layers.
  - Validate a minimal control description and reject invalid targets.
- [ ] 2027-02-02 · **Control-to-variable binding** — Let a creator bind a slider to a named variable shared by one-line equations and programs.
  - Changing an authored slider updates only the layers that use its variable.
- [ ] 2027-02-03 · **Custom buttons and actions** — Implement reset, set, play and pause as predefined actions. Keep program execution within the plotting language.
  - A configured button resets a parameter or playback without affecting other projects.
- [ ] 2027-02-04 · **Checkboxes and numerical inputs** — Bind a checkbox and a numeric field to validated values.
  - Test both controls in one example. Reject invalid input without changing the last valid state.
- [ ] 2027-02-05 · **Dropdowns and labels** — Configure option lists, labels and allowed values.
  - A dropdown updates a bound value and its visible label.
- [ ] 2027-02-06 · **Control layout and demo** — Order controls and preview one physics or mathematics demo.
  - A creator can rearrange controls, preview the graph and change its parameters.
- [ ] 2027-02-07 · **v0.4 checkpoint and buffer** — Test control bindings, validation and state changes. Fix one blocker and defer cosmetic changes.
  - Record the working demo and the remaining control limitations.

### v0.5 · Presentation and projects

- [ ] 2027-02-08 · **Editor and presentation modes** — Hide editing tools while keeping the graph and creator-authored controls. Share state across the two views.
  - Switch views without losing the graph, active program or parameters.
- [ ] 2027-02-09 · **Versioned project format** — Design a versioned JSON schema for both source modes, active mode, variables, iteration limits, palettes, bounds, styling and authored controls.
  - Document a project containing a one-line equation and a multiline program with shared parameters.
- [ ] 2027-02-10 · **Import and export projects** — Revalidate source and budgets on import. Export a mixed project and reload it. Reject unsupported versions or malformed data.
  - A project round-trips with both layer types and controls. A failed import preserves the open project.
- [ ] 2027-02-11 · **Local save and autosave** — Add local save, autosave and recovery by project identity.
  - Reopen a saved project after reload. A storage failure or name collision cannot erase another project.
- [ ] 2027-02-12 · **Presentation fullscreen** — Test a responsive fullscreen graph with controls, keyboard navigation and exit.
  - Exiting presentation restores the editor and current graph state.
- [ ] 2027-02-13 · **Sharing and viewer handoff** — Define a portable sharing path for validated projects. Keep hosting and public sharing separate.
  - Reopen a shared example locally or document what the viewer still needs.
- [ ] 2027-02-14 · **v0.5 checkpoint and buffer** — Retest import, export, recovery, presentation and project compatibility.
  - Record the supported versions, resolve a blocker and update the SDK handoff.

### v0.6 · Embedding and SDK

- [ ] 2027-02-15 · **Stable JavaScript API** — Document the shared graph lifecycle, versioning and minimal API for adding a layer and setting variables.
  - External JavaScript can mount a graph, update it and dispose of it cleanly.
- [ ] 2027-02-16 · **Library build and packaging** — Produce a reusable core module without editor UI dependencies.
  - A separate test page loads the module and plots a curve.
- [ ] 2027-02-17 · **Embeddable viewer and iframe** — Build a viewer for validated project input with configurable dimensions. Recheck source limits when embedding.
  - An iframe in a separate HTML page can resize and display a saved project.
- [ ] 2027-02-18 · **External program integration** — Drive a graph from an external JavaScript or p5 demonstration via the public API.
  - Resize, change a parameter and dispose of the graph without stopping the host.
- [ ] 2027-02-19 · **Web component adapter** — Prototype a custom element around the graph viewer. Define attributes and lifecycle.
  - Mount and remove a minimal cartes-graph component or document the prototype's remaining blocker.
- [ ] 2027-02-20 · **SDK documentation and examples** — Write installation and integration steps with a runnable example and configuration limits.
  - A new developer can reproduce one complete integration.
- [ ] 2027-02-21 · **v0.6 checkpoint and buffer** — Check the shared core, editor, iframe and SDK against the baseline. Review remaining regressions.
  - Update the release checklist and resolve the highest priority integration blocker.

### v1.0 · Release readiness

- [ ] 2027-02-22 · **GPU benchmark comparison** — Repeat the original demos and compare multiple layers, parameters, function calls and iteration-heavy programs on the same available machine.
  - Record frame times, shader compilation and hardware details. Rank the measured bottlenecks.
- [ ] 2027-02-23 · **Targeted rendering optimization** — Fix one measured bottleneck with a small change. Keep mathematical behavior stable.
  - Repeat affected measurements and document the result. Defer major redesigns.
- [ ] 2027-02-24 · **Mathematical correctness tests** — Recheck multiple roots, steep curves, jumps, poles, undefined regions, zoom precision, programs and fractal escape counts.
  - Publish a regression summary with reproducible failures and known rendering limits.
- [ ] 2027-02-25 · **Browser and layout verification** — Check available browsers, fallback behavior, keyboard navigation, mobile layout and resizing.
  - Record a compatibility matrix and fix the most important layout or input defect.
- [ ] 2027-02-26 · **Gallery and release documentation** — Prepare a gallery of equations, discontinuous examples, a programmable fractal and a physics demo. Document supported syntax and limits.
  - Check all gallery links and run the getting-started example.
- [ ] 2027-02-27 · **Release candidate and staging check** — Build the release candidate and inspect assets, console output and the offline edition. Use staging only if available and authorized.
  - Record a verified build and either a staging result or an explicit blocker.
- [ ] 2027-02-28 · **v1.0 readiness review** — Review the release checklist, numerical accuracy, program limits, performance, compatibility, docs and outstanding blockers. Keep publication a separate decision.
  - Record a go or no-go decision with release notes or a revised plan. Do not publish automatically.

## Decisions still open

- How should missing parameters be suggested without colliding with built-in names or local variables?
- Which isolated holes and endpoints should be marked explicitly, and when is a plot too coarse to resolve them?
- What spelling should the multiline statements and field outputs use? How should the preview signal that a work limit was reached?
- Which devices, iteration counts, zoom depths and frame-time targets should define acceptable interactive performance?
- How should existing sketches opt in to a library build while retaining their current script tags?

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
| Domain checks and branch-aware sampling | Discontinuous plots | Check poles, step edges and holes at different scales without losing steep curves. |
| Scoped multiline expressions and bounded iteration | Fractal fields | Compare escape counts and colors at known points with a reference evaluator. |
| Serializable graph state separated from callbacks | Project files, presentation and embedding | A saved graph reopens without executing host code. |
| One owner for each canvas and draw loop | Library integration and the p5 extension | Disposing an attached graph leaves the host sketch running. Automated and real browser checks cover both ownership modes. |

## Previous session · 17 December 2026

- Completed the [architecture audit](ARCHITECTURE.md) of [main at dd7e04c](https://github.com/Ravtsar1/CartesGraph/commit/dd7e04c097f149a82aca0dac8e0e4118d78b3f34) and compared the Orbital branch.
- **Agreed direction.** Keep p5.js as the default renderer. Make the shared graph core independent of p5.js and preserve [arbitrary p5 drawing over the graph](ARCHITECTURE.md#drawing-over-a-graph). The existing sketches use this capability today. The renderer split is planned.
- The examples generate GLSL from developer-provided code. Uniform updates, multiple layers and independent sketches already exist. Typed equations need a parser and a safe path from expressions to GLSL.
- With a p5 test double, the rectangle and Orbital trails stayed aligned during drag and zoom at three canvas sizes. The browser preview timed out before page load. Retry the [visual checks](ARCHITECTURE.md#reproduce-the-browser-baseline) during the baseline session, including shader diagnostics and canvas dimensions.
- Only documentation was added. No runtime update, branch merge, deployed release or framework migration was performed.
