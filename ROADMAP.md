# CartesGraph development roadmap

Build a GPU-accelerated editor for implicit relations, interactive controls and presentations. Use the same graph engine in the editor and third-party HTML pages. Preserve existing p5 sketches, custom shaders and simulation overlays.

## Current handoff · 31 December 2026

[January schedule](#january-2027-schedule) · [Daily plan](#daily-plan) · [Completed work](#completed-work) · [Domain reference](DOMAINS.md)

The [editor](Editor/index.html) draws independent one-line equations over the dark shader grid. Use **Add equation** to put `y = x` over the initial circle. Rename a row or drag it to reorder the graph. The bottom row draws last and appears in front. Each row keeps its own draft, last valid plot, visibility, color, opacity, line width and glow. Quick examples and functions target the selected row. Projects opens an editable graph with its own view. See the [README](README.md#try-the-equation-editor) for the portable build.

The [v0.2 checkpoint](benchmarks/CHECKPOINT-v0.2.md) cleared independent layers for further development. The browser checks covered editing, ordering, style, PNG export, resizing, labels, GPU cleanup and all five original demos. A separate comparison caught a straight line breaking at 624 × 464 in Canvas 2D. The fix keeps it connected while rejecting jumps. The v0.2 review and discontinuity investigation finished on December 30. The January 1 buffer stays free.

### Follow-up on December 30

A [row-by-row test](https://github.com/Ravtsar1/CartesGraph/actions/runs/52679946980) reproduced disappearing tails for `y=1/x` and `y=ln(x)` on both renderers. The editor now uses [equivalent contours](ARCHITECTURE.md#stroke-width-near-asymptotes) for those equations. The [updated browser review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52680749784) measures width and position from Home through 42 zoom-out steps and checks that the extra negative branch of `log(x)` stays absent.

The original January 3–6 review, parser, pole and jump work finished on December 30. The review found that `exp(log(x))` and `1/(1/x)` returned zero at x = 0. The compiler now preserves the inner exclusions and follows only the active conditional branch. The [17-plot review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52751986052) covered four views per renderer and density, including a shifted pole, a continuous corner, steps and both sides of a circle. A subsequent [Canvas test](tests/software-renderer.test.js) checks jumps smaller than a sampling cell.

### December 31 results

The original January 7 and 8 tasks finished early. Under **Quick examples → Domains and poles**, compare **Removable hole** with **Complete line** and **Square root**. The [browser review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52900328061) checked 19 graphs at four viewport settings on WebGL 2 and Canvas 2D at 1× and 2×. The nearest bright pixel to the square root's origin was at most 0.71 CSS pixels away. At (1, 2) the quotient's nearest stroke was 3.49–3.91 CSS pixels away. Canvas antialiasing accounts for some edge differences. All 24 PNGs in that run matched their respective previews, including a panned graph with another layer behind the ring.

The [symbolic solver](Simulator/equation/Domain.js), [function reference](DOMAINS.md) and two-circle toggle are now in the editor. The [latest plot review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52906155873) checked both marker settings. All 28 PNG comparisons matched their previews across WebGL 2 and Canvas 2D at 1× and 2×. The [editor checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/52906442145) covered the gallery and interactive editing. The portable file includes 65 examples and 126 function names. Catalog coverage records which symbolic rules exist and where they stop.

### What is still missing

- **Composed expressions.** Direct `fract(x)` has a rule. The gallery examples **Sawtooth**, **Alternating steps** and **Repeating triangles** still need symbolic rules that work through surrounding operations. [Domain.js](Simulator/equation/Domain.js) currently tries a polynomial comparison for `step` and `sign`. It lacks scalar `mod` and `%` domain rules. See the January checks below.
- **Plot verification.** Repeated roots have symbolic tests. The next pass adds repeated-root pixel checks and broader panning coverage. Dense oscillations, extreme zoom and arbitrary implicit boundaries remain limited.
- **Editable fractals.** The [Mandelbrot demo](Demos/mandlebrot.frag) uses a dedicated shader. The equation editor still needs bounded iteration, local state, early exit and per-pixel color output to author such plots directly.

### Language direction

**Equation** stays the default for every layer. A bare expression means `y = expression`. Existing equalities, functions and error recovery must keep working. **Program** will be an optional multiline mode for a single layer. Keep both drafts intact, share a typed expression parser and parameter bindings, and preserve the last successful render on errors. A program can compute a zero contour or a field used for coloring.

For example, keep `x^2 + y^2 = 4` as a one-line equation. The proposed multiline equivalent below illustrates the design. The syntax is provisional.

```text
let radius = 2
let distanceSquared = x^2 + y^2
return distanceSquared - radius^2
```

Add bounded loops only after local scope, branch handling and error locations are tested. Limit total work across nested loops. A one-line Mandelbrot or Julia shortcut should use the same evaluator as the editable program. Record iteration and zoom limits. Keep project files declarative and validate imported source before rendering.

## January 2027 schedule

**Next session · Saturday, January 2**

Open the gallery examples **Sawtooth** and **Alternating steps**. In [Domain.js](Simulator/equation/Domain.js), separate the proof that an input is allowed from the work of locating jumps. Use the same logic for nested functions, conditional expressions and modulo. Keep symbolic reasoning as the source of domain and marker claims.

**January 1 stays free.** The 51 outstanding items from the January 9–February 28 plan and six new parser tasks now fit into 19 planned sessions. The v1.0 readiness decision moves from February 28 to **January 20**. This is a planning target. Publication, deployment and a merge into `main` remain separate decisions.

| January dates in Jakarta | Outcome | Review |
| --- | --- | --- |
| 2–4 | Domain membership, jumps, rounding, nested functions and modulo | Recheck the gallery, plot pixels and exported images |
| 5–6 | Shared parameters, sliders and animation | v0.3 |
| 7–8 | Optional multiline Program layers | Compare with one-line equations |
| 9–11 | Bounded iteration, Mandelbrot, Julia and one-line presets | Reference counts, zoom and frame times |
| 12–13 | Custom controls and a working demo | v0.4 |
| 14–15 | Project files, recovery, presentation and sharing | v0.5 |
| 16–17 | JavaScript SDK, iframe and p5 integration | v0.6 |
| 18–20 | Performance, accuracy, browser coverage and release candidate | v1.0 go or no-go |

The **CartesGraph Development** calendar follows this plan. Numbered events on the same date are ordered parts of a single session. Each day has one outcome and a **five-hour maximum for the whole day**, including verification and notes. Estimates are time budgets. Finish early when the checks pass. On Sundays, prioritize testing and resolving one blocker.

At the end of each session, check off verified steps here and record the tests, remaining limitations and next starting point. If a prerequisite fails, use the available review time and move dependent work in both places. Keep unverified work open.

### What the domain review must demonstrate

The current [function reference](DOMAINS.md) describes shipped support. These are **planned checks** for the next solver revision. Test the original formula at the boundary and the limits of the complete expression on both sides. Do not infer membership from sampled pixels. Use positive, zero and negative integer indices where applicable.

| Input | Expected domain | Expected behavior |
| --- | --- | --- |
| `2*fract(x)-1` | All real x | At each integer k, include (k, −1) and exclude (k, 1). |
| `step(0.5,fract(x))` | All real x | Include 0 at each integer reset and 1 at each half-integer threshold. The other level is open. |
| `2*step(0,sin(pi*x))-1` | All real x | Include (k, 1) and exclude (k, −1) at every integer k. |
| `sign(sin(pi*x))` | All real x | Include 0 at the integers with two distinct excluded limits, −1 and 1. |
| `mod(x,2)` and `x%2` | All real x | Match the same floor-based remainder rule on negative inputs. Include 0 and exclude 2 at every even integer. |
| `abs(mod(x,4)-2)-1` | All real x | Both one-sided limits equal the included value at each reset. Draw no jump markers. |
| `mod(x,x-1)` | x ≠ 1 | Keep the excluded input even if the full set of resets cannot be solved. |
| `fract(1/x)` | x ≠ 0 | Report the known domain separately from unresolved jumps accumulating near zero. |
| `floor(x)+fract(x)` | All real x | The result equals x. Keep the line continuous across integer inputs. |

## Daily plan

All dates use Asia/Jakarta. Follow the CartesGraph Development calendar for current session dates. It places the v0.3 animation work on January 8 after project file integration.

### 2027-01-01 · New Year buffer

Keep this date free. No new work is due.

### 2027-01-02 · Symbolic domains and composed jumps

**Start** · Inspect the current domain report for `2*fract(x)-1`. The solver handles only the direct `fract(x)` form today.

- [ ] **Separate domains from jumps** · 75 min · Track input membership, one-sided limits and jump locations independently. Preserve restrictions from each original operand and evaluate only the selected branch. Keep an unresolved marker calculation local to the affected boundary.
  - Report all real x for `step(0,sin(pi*x))`, `2*fract(x)-1` and `mod(x,2)`. Keep x ≠ 0 for `fract(1/x)` and `mod(1,x)`. If the jump set is unknown, show that uncertainty separately.
- [ ] **Compose symbolic boundary rules** · 100 min · Let inner operations supply candidate boundaries. Carry the left limit, actual value and right limit through the whole expression. Support affine shifts, scaling including negative slopes, and changes of output such as abs. Only mark genuine jumps, holes and endpoints.
  - Show a filled point at (k,−1) and a ring at (k,1) for `2*fract(x)-1` at every visible integer k. Verify that `floor(x)+fract(x)` has no jump and a reversed input swaps the correct sides.
- [ ] **Generalize fractional parts and rounding** · 95 min · Handle integer and half-integer thresholds of affine inputs for floor, ceil, trunc, fract, modf, round and roundEven. Distinguish floor-based fract from signed modf. Respect exact equality, negative inputs and ties. Document any renderer-dependent tie cases.
  - Check `2*fract(3*x-1)-1`, `ceil(-2*x)`, trunc(x) at zero, modf(-1.25) and positive and negative half ties. Suppress unproven markers while retaining the known domain.

**Stop** · Membership stays visible even when a nested jump cannot be located. Verify the transformed sawtooth and a continuous cancellation. Budget 270 minutes in total.

### 2027-01-03 · Review discontinuities and add missing tests

**Start** · Compare the new rules with the gallery and the existing 19-plot baseline.

- [ ] **Check periodic and nested examples** · 60 min · Use the gallery examples **Sawtooth**, **Staircase**, **Alternating steps** and **Repeating triangles** as fixtures. Add shifted and reflected inputs, a composed `step(0.5,fract(x))`, an excluded input and a continuous cancellation. Write the expected input sets, side limits, filled values and missing markers before more changes.
  - Record which checks pass and which require the upcoming threshold or modulo rules. Verify against hand-derived values around negative, zero and positive boundaries. Keep an unsupported nested case as a control.
- [ ] **Extend discontinuity regression tests** · 90 min · Extend the existing 19-plot review with repeated roots, a panned boundary and the new gallery fixtures. Reuse the implicit circle and steep line as controls. Check for false bridges and missing valid branches under zoom, resize and fractional pans.
  - The checks distinguish membership, endpoint symbols and curve pixels. Confirm the baseline still passes and record new failing inputs for the next session without weakening existing expectations.

**Stop** · Save a short list of reproducible cases for Monday. Use the remaining time for one blocker or rest. Budget 150 minutes in total.

### 2027-01-04 · Modulo, thresholds and plotting accuracy

**Start** · Use Sunday’s failing cases to extend the shared boundary logic.

- [ ] **Solve scalar mod and %** · 95 min · Share a floor-based remainder rule for `mod(u,v)` and floating-point u % v. Preserve both operand domains and exclude v = 0. Solve resets symbolically for affine inputs with a nonzero constant modulus. Use branch checks in both renderers to avoid false connecting strokes.
  - Check `mod(x,2)`, `x%2`, `mod(-x,2)`, `mod(x,-2)` and `mod(x,x-1)`. The variable divisor excludes 1 even if resets are unresolved. The triangle `abs(mod(x,4)-2)-1` stays continuous across each reset.
- [ ] **Combine thresholds and periodic inputs** · 95 min · Share threshold rules across step, sign, comparisons and piecewise branches. Cover affine inputs, supported sin and cos identities and nested fractional parts. Include both resets and crossings. Use symbolic identities at exact multiples of π. Carry unresolved cases explicitly without sampling for markers.
  - For `2*step(0,sin(pi*x))-1`, verify filled (k,1) and hollow (k,−1) at integers. Test `sign(sin(pi*x))`, a shifted cosine, `step(0.5,fract(x))` and its equivalent conditional at and between boundaries.
- [ ] **Plotting accuracy checkpoint** · 90 min · Review poles, jumps, holes, restricted domains and continuous controls. Rerun the new examples in WebGL 2 and Canvas 2D at 1× and 2×. Verify both marker settings and PNG parity. Update the Domain line, offline guide, DOMAINS.md and examples to match the tested rules.
  - Record results, supported input forms, unresolved limits and any remaining renderer differences. Keep ordinary one-line graphs working. Carry any blocking failure forward before variables.

**Stop** · Verify actual marker locations, continuous joins, toggles and exported images. List any cases still beyond the rules. Budget 280 minutes in total.

### 2027-01-05 · Create a parameter and its slider

**Start** · Try `x^2 + y^2 = r^2` in the editor and follow r from parsing into the controls.

- [ ] **Variable state model** · 80 min · Define named finite parameters, scope, update notifications and validation. Reserve coordinates, built-in names and constants. Separate values from expression structure.
  - Create and update r in code without rewriting the equation. Reject duplicate or reserved names and non-finite values.
- [ ] **Detect undefined parameters** · 75 min · Distinguish missing parameters from coordinates, functions and mistakes in identifiers. Make suggestions explicit.
  - Entering `x^2 + y^2 = r^2` offers to create r. A misspelled function produces a useful error.
- [ ] **Slider UI and bindings** · 105 min · Bind a configurable slider and numeric display to a named variable. Validate the default, minimum, maximum and step.
  - Adjust r using mouse and keyboard, then check the displayed value and invalid ranges.

**Stop** · Offer to create r, validate its range and adjust it with a mouse or keyboard. Budget 260 minutes in total.

### Animate shared variables · v0.3 (January 8 on the calendar)

**Start** · Connect the slider to affected layers and count shader compilations.

- [ ] **Reactive GPU updates** · 85 min · Connect numeric changes to shader uniforms. Refresh only affected layers. Count compilations during ordinary updates.
  - Moving the slider changes the circle without recompiling on each step. Record the measured compilation count.
- [ ] **Variable validation and catch-up** · 45 min · Test shared parameters, invalid inputs, duplicate names, removal and multiple layer bindings. Keep this as a light review.
  - Two layers can share a parameter. A rejected value preserves the last valid state and graph.
- [ ] **Animation controls** · 95 min · Drive a time variable with play, pause, speed and reset controls. Reuse the variable update path.
  - Animate `y = sin(x + t)`. Pause, change speed and reset without creating an extra draw loop.
  - [ ] Update both gallery files with one shared phase per project. Start at the current still frame. For a 12-second loop use `p = 2*pi*t/12` with `t` in seconds.
    - [Woven petals](Examples/WovenPetals.cartes) · Add `+p` inside the cosine for Blue through Mint and `-p` for Rose through Gold. The two groups turn in opposite directions.
    - [Sine ribbons](Examples/SineRibbons.cartes) · Add `+p`, `-2*p` and `+p` to the three trigonometric arguments in order. Keep each row's original offset.
- [ ] **v0.3 checkpoint and buffer** · 45 min · Check interactive parameters, animation and the original graph examples. Fix the most important outstanding issue.
  - [ ] Save and reopen both animated projects offline. Verify pause, speed, the loop boundary and reset against the original still frames. Check that playback uses one loop with no shader recompilation per frame. Retest a version 1 file.
  - Record slider responsiveness, compilation behavior and remaining blockers before beginning multiline programs.

**Stop** · Demonstrate the circle slider and `y = sin(x+t)` with playback, then record the v0.3 result. Budget 270 minutes in total.

### 2027-01-07 · Compile the first multiline graph

**Start** · Use the single-line circle as the reference for an optional Program layer.

- [ ] **Design optional Program mode** · 55 min · Keep Equation as the default one-line input on every layer. Sketch an optional multiline Program editor with its own draft. Define how a program returns a curve or a per-pixel value. Reuse the expression grammar.
  - Document equivalent one-line and multiline circle examples, a fractal sketch and expected errors. Switching modes must preserve the original text.
- [ ] **Parse multiline statements and local values** · 105 min · Extend the shared parser with line breaks, local bindings, assignments and a return expression. Retain source locations and reuse the built-in functions.
  - Parse a three-line calculation with a local value. Report undefined names and malformed statements at the correct line and column.
- [ ] **Compile a program into a curve** · 105 min · Translate validated statements into typed operations and a scalar residual. Keep local names separate from graph parameters. Match the reference evaluator to the GPU output.
  - The multiline circle and `x^2 + y^2 = 4` have the same sampled values and visible branches. Changing a bound parameter updates both.

**Stop** · Show matching circle values and branches in both forms, with useful errors for invalid local values. Budget 265 minutes in total.

### 2027-01-08 · Mix Equation and Program layers

**Start** · Add scoped branches and a per-layer editor to the shared expression parser.

- [ ] **Program branches and scope** · 75 min · Add if and else with explicit block scope. Reuse the one-line conditional and the rules for undefined regions.
  - A piecewise program and its one-line equivalent draw the same disconnected branches. Reject incompatible types, missing returns and leaked local names.
- [ ] **Integrate the multiline editor** · 90 min · Add an optional Program choice per layer with a multiline text area, line numbers, Run and error locations. Keep ordinary equation editing live.
  - Switch between Equation and Program without losing either draft. An invalid program keeps its last successful output and other layers visible.
- [ ] **Program validation and resource limits** · 65 min · Limit source size, nesting, generated operations and compile effort. Reject unknown statements and any unbounded execution. Test rapid edits and cleanup.
  - Reject oversized and invalid programs with a clear location. One-line expressions still work and old GPU resources are released.
- [ ] **Program mode checkpoint and buffer** · 45 min · Test single-line and multiline layers together, including sliders, resizing and syntax recovery. Fix a blocker or leave the remaining time free.
  - Demonstrate equivalent plots in both modes. Record the accepted grammar and any restrictions before introducing iteration.

**Stop** · Verify preserved drafts, bounded work, error recovery and equivalent piecewise output before adding loops. Budget 275 minutes in total.

### 2027-01-09 · Draw an editable Mandelbrot set

**Start** · Use the validated Program layer and the original Mandelbrot shader as a reference.

- [ ] **Bounded iteration for fractals** · 95 min · Add a counted loop with a validated upper bound, local state and early exit. Enforce a total iteration budget across nested loops.
  - Compare a short recurrence with a reference calculation. Reject unbounded or excessive loops before compiling. A failed edit keeps the last frame.
- [ ] **Render per-pixel fields and escape counts** · 90 min · Add a scalar field output and palette alongside implicit contours. Evaluate a field once per pixel where possible. Define a distinct interior value for fractals.
  - Render a radial field and a small escape-count test. Check that field colors, the shader grid and an ordinary curve can coexist.
- [ ] **Mandelbrot in the editor** · 90 min · Port the existing custom shader example to an editable bounded program. Start z at zero, update z = z² + c and color by escape iteration. Keep the existing demo as a reference.
  - Check that c = 0 and c = -1 stay bounded under the test limit and c = 2 escapes. Compare several counts with a CPU reference, then pan and zoom.

**Stop** · Show the field beside an ordinary equation and compare key escape counts with the CPU calculation. Budget 275 minutes in total.

### 2027-01-10 · Review fractal accuracy and speed

**Start** · Repeat the same Mandelbrot view at increasing iteration counts and zoom levels.

- [ ] **Check fractal precision and performance** · 150 min · Profile iteration cost, deep zoom, resizing and export on the Mandelbrot program. Compare CPU reference samples with field colors. Record the available renderer, a practical preview limit and the fallback behavior.
  - Record frame times and the first visible precision limits. Recheck pan and zoom with a lower iteration budget. Carry these reference settings into the Julia checks.

**Stop** · Record usable preview settings and the limits of the tested renderer. Keep the rest of Sunday free. Budget 150 minutes in total.

### 2027-01-11 · Interactive Julia sets and one-line shortcuts

**Start** · Bind two parameters to the shared bounded fractal evaluator.

- [ ] **Julia sets with interactive parameters** · 105 min · Use the pixel as the initial z and bind the real and imaginary parts of c to two sliders. Reuse the same iteration and color path.
  - Two different c values yield different Julia sets. Check reference pixels and confirm that moving a slider reuses the program.
- [ ] **One-line fractal shortcuts** · 85 min · Offer compact Mandelbrot and Julia calls or presets in Equation mode backed by the same bounded program. Show the multiline version for editing without overwriting the one-liner.
  - Load a fractal from one line and compare escape counts with the full program. Invalid limits produce an error. Ordinary equations stay unchanged.
- [ ] **Fractal and language checkpoint** · 70 min · Retest one-line equations, discontinuities, multiline programs, Mandelbrot and Julia. Recheck Julia at the measured precision and iteration limits. Reserve time for one numerical or performance issue.
  - Record what passed, including known gaps and any deferred features. Begin the custom control work once the shared language is stable.

**Stop** · Match the shortcuts to full programs and record the language and fractal checkpoint. Budget 260 minutes in total.

### 2027-01-12 · Build controls for a shared graph

**Start** · Use a graph with an Equation and a Program sharing a parameter.

- [ ] **Custom control schema** · 80 min · Define declarative control types and layout. Keep control configuration independent of the renderer and shared across Equation and Program layers.
  - Validate a minimal control description and reject invalid targets.
- [ ] **Control-to-variable binding** · 90 min · Let a creator bind a slider to a named variable shared by one-line equations and programs.
  - Changing an authored slider updates only the layers that use its variable.
- [ ] **Custom buttons and actions** · 80 min · Implement reset, set, play and pause as predefined actions. Keep program execution within the plotting language.
  - A configured button resets a parameter or playback without affecting other projects.

**Stop** · A configured slider and reset or playback button update the intended layers. Budget 250 minutes in total.

### 2027-01-13 · Finish a configurable demo · v0.4

**Start** · Add the remaining control types to one editable graph.

- [ ] **Checkboxes and numerical inputs** · 70 min · Bind a checkbox and a numeric field to validated values.
  - Test both controls in one example. Reject invalid input without changing the last valid state.
- [ ] **Dropdowns and labels** · 60 min · Configure option lists, labels and allowed values.
  - A dropdown updates a bound value and its visible label.
- [ ] **Control layout and demo** · 85 min · Order controls and preview one editable graph.
  - A creator can rearrange controls, preview the graph and change its parameters.
- [ ] **v0.4 checkpoint and buffer** · 45 min · Test control bindings, validation and state changes. Fix one blocker and defer cosmetic changes.
  - Record the working demo and the remaining control limitations.

**Stop** · Reorder and use the controls, reject invalid edits and record the v0.4 result. Budget 260 minutes in total.

### 2027-01-14 · Save and recover mixed projects

**Start** · Use the controls demo to specify a versioned project with both source modes.

- [ ] **Versioned project format** · 75 min · Design a versioned JSON schema for both source modes, active mode, variables, iteration limits, palettes, bounds, styling and authored controls.
  - Document a project containing a one-line equation and a multiline program with shared parameters.
- [ ] **Import and export projects** · 105 min · Revalidate source and budgets on import. Export a mixed project and reload it. Reject unsupported versions or malformed data.
  - A project round-trips with both layer types and controls. A failed import preserves the open project.
- [ ] **Local save and autosave** · 85 min · Add local save, autosave and recovery by project identity.
  - Reopen a saved project after reload. A storage failure or name collision cannot erase another project.

**Stop** · Reload both drafts and all settings. Test failed imports, autosave recovery and collisions. Budget 265 minutes in total.

### 2027-01-15 · Present and share projects · v0.5

**Start** · Open the saved mixed project in a read-only presentation with its authored controls.

- [ ] **Editor and presentation modes** · 70 min · Hide editing tools while keeping the graph and creator-authored controls. Share state across the two views.
  - Switch views without losing the graph, active program or parameters.
- [ ] **Presentation fullscreen** · 60 min · Test a responsive fullscreen graph with controls, keyboard navigation and exit.
  - Exiting presentation restores the editor and current graph state.
- [ ] **Sharing and viewer handoff** · 75 min · Define a portable sharing path for validated projects. Keep hosting and public sharing separate.
  - Reopen a shared example locally or document what the viewer still needs.
- [ ] **v0.5 checkpoint and buffer** · 55 min · Retest import, export, recovery, presentation and project compatibility.
  - Record the supported versions, resolve a blocker and update the SDK handoff.

**Stop** · Exit fullscreen with state intact and reopen the portable example. Record the v0.5 handoff. Budget 260 minutes in total.

### 2027-01-16 · Embed the shared graph engine

**Start** · Use the portable example and API draft to define a minimal independent viewer.

- [ ] **Stable JavaScript API** · 65 min · Document the shared graph lifecycle, versioning and minimal API for adding a layer and setting variables.
  - External JavaScript can mount a graph, update it and dispose of it cleanly.
- [ ] **Library build and packaging** · 70 min · Produce a reusable core module without editor UI dependencies.
  - A separate test page loads the module and plots a curve.
- [ ] **Embeddable viewer and iframe** · 70 min · Build a viewer for validated project input with configurable dimensions. Recheck source limits when embedding.
  - An iframe in a separate HTML page can resize and display a saved project.
- [ ] **External program integration** · 65 min · Use the public API from an external JavaScript or p5 sketch. Test host-owned drawing, an overlay, multiple instances and cleanup.
  - Resize, change a parameter and dispose of the graph without stopping the host.

**Stop** · Mount, update, resize and dispose of the viewer in an iframe and external host without interrupting p5 drawing. Budget 270 minutes in total.

### 2027-01-17 · Review integrations and SDK · v0.6

**Start** · Check the external host example and attempt a minimal custom element around the viewer.

- [ ] **Web component adapter** · 50 min · Prototype a custom element around the graph viewer. Define attributes and lifecycle.
  - Mount and remove a minimal cartes-graph component or document the prototype's remaining blocker.
- [ ] **SDK documentation and examples** · 55 min · Write installation and integration steps with a runnable example and configuration limits.
  - A new developer can reproduce one complete integration.
- [ ] **v0.6 checkpoint and buffer** · 55 min · Check the shared core, editor, iframe and SDK against the baseline. Review remaining regressions.
  - Update the release checklist and resolve the highest priority integration blocker.

**Stop** · Record the integration result and any prototype limitation. Leave unused Sunday time free. Budget 160 minutes in total.

### 2027-01-18 · Measure speed and verify the mathematics

**Start** · Repeat the original benchmarks on the same available machine before changing performance-sensitive code.

- [ ] **GPU benchmark comparison** · 80 min · Repeat the original demos and compare multiple layers, parameters, function calls and iteration-heavy programs on the same available machine.
  - Record frame times, shader compilation and hardware details. Rank the measured bottlenecks.
- [ ] **Targeted rendering optimization** · 85 min · Fix one measured bottleneck with a small change. Keep mathematical behavior stable.
  - Repeat affected measurements and document the result. Defer major redesigns.
- [ ] **Mathematical correctness tests** · 105 min · Recheck multiple roots, steep curves, jumps, poles, undefined regions, zoom precision, programs and fractal escape counts.
  - Record a regression summary with reproducible failures, any unresolved domains, and known rendering limits.

**Stop** · Compare timings before and after any measured fix. Recheck domains, jumps, implicit curves and fractal counts. Budget 270 minutes in total.

### 2027-01-19 · Prepare the release candidate

**Start** · Run the available browser and mobile checks against the candidate feature set.

- [ ] **Browser and layout verification** · 85 min · Check available browsers, fallback behavior, keyboard navigation, mobile layout and resizing.
  - Record a compatibility matrix and fix the most important layout or input defect.
- [ ] **Gallery and release documentation** · 80 min · Prepare a gallery of equations, discontinuous examples, a programmable fractal and a graph with interactive controls. Document supported syntax and limits.
  - Check all gallery links and run the getting-started example.
- [ ] **Release candidate and staging check** · 100 min · Build the release candidate and inspect assets, console output and the offline edition. Use staging only if available and authorized.
  - Record a verified build and either a staging result or an explicit blocker.

**Stop** · Validate the offline build, gallery and documentation. Record a staging result only if authorized, otherwise note the gap. Budget 265 minutes in total.

### 2027-01-20 · Decide v1.0 readiness

**Start** · Read the verified build notes, compatibility results, benchmark comparison and remaining issues.

- [ ] **v1.0 readiness review** · 150 min · Review the release candidate, numerical accuracy, program limits, performance, compatibility, documentation and open issues. Keep the final day available for a blocking fix and a repeat of the affected checks.
  - Record a go or no-go decision, evidence and release notes or a revised plan. Publishing, deploying and merging into main require a separate decision.

**Stop** · Record the decision and evidence. If blocked, name the next fix and retest. Keep publication separate. Budget 150 minutes in total.

## Completed work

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

### Plotting work completed ahead of schedule

- [x] 2026-12-30 · **Reproduce discontinuities in one-line graphs** (previously January 2) — Collect small examples using y = 1/x, y = tan(x), y = floor(x), step(0,x), x < 0 ? -1 : 1, sqrt(x) and a removable hole. Compare the current WebGL and Canvas 2D output.
  - Record expected branches, jumps, holes and excluded regions. Save at least one reproducible rendering defect or document which cases already pass.
- [x] 2026-12-30 · **Review and catch-up** (previously January 3) — Finish one carryover or review the discontinuity examples. Preserve the original one-line equation workflow.
  - Recorded loss of exclusions in nested expressions and prioritized the branch checks.

- [x] 2026-12-30 · **Parser update for domains and branches** (previously January 4) — Keep simple expressions and equalities. Track division, restricted domains and branch choices in the parsed expression so renderers can tell undefined samples from ordinary values. Review function overload errors.
  - Check 1/x, sqrt(x), log(x) and a conditional against known points on both sides of their boundaries. An invalid expression keeps the last valid graph.
- [x] 2026-12-30 · **Plot poles without false lines** (previously January 5) — Teach the WebGL contour pass to reject spurious crossings at poles. Use validity and local samples. Preserve steep continuous curves.
  - Check y = 1/x and y = tan(x) at two zoom levels. No connecting line should appear at the asymptotes. Keep y = 100*x and both branches of x^2 + y^2 = 4.
- [x] 2026-12-30 · **Plot step functions and piecewise jumps** (previously January 6) — Separate branches at jumps for floor, ceil, sign, step and the existing conditional syntax. Keep simple cases expressible on one line.
  - Check y = floor(x) and x < 0 ? -1 : 1. The horizontal pieces remain visible with no vertical bridge. A continuous absolute-value corner stays joined.
- [x] 2026-12-31 · **Domain boundaries and removable holes** (previously January 7) — Respect excluded points in square roots, logarithms and quotients. Define how open and closed endpoints are displayed and which holes can be resolved at the current scale.
  - Test y = sqrt(x), y = log(x) and y = (x^2 - 1)/(x - 1). Show the right domain, preserve the gap at x = 1 and record any sampling limit.
- [x] 2026-12-31 · **Match the fallback and exported graphs** (previously January 8) — Apply branch and domain checks to the software sampler for supported expressions. Keep export consistent with the displayed renderer.
  - Compare a pole, a jump and a continuous control at 1× and 2×. Inspect the exported PNG and document any fallback differences.

- [x] 2026-12-31 · **Symbolic domain reports and marker visibility** — Documented the limits of all 126 catalog entries, added the offline warning and guide, tested hidden and visible markers, and expanded the gallery.

## Decisions still open

- How should missing parameters be suggested without colliding with built-in names or local variables?
- How should the editor explain unresolved jump families or overlapping markers separately from the known domain?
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
