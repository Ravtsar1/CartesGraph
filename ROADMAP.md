# CartesGraph development roadmap

Build a GPU-accelerated editor for implicit relations, interactive controls and presentations. Use the same graph engine in the editor and third-party HTML pages. Preserve existing p5 sketches, custom shaders and simulation overlays.

## Current handoff · 3 January 2027

The editor now requires WebGL 2. It uses the local p5.js runtime offline. Keep Canvas 2D for axis labels and PNG composition only. Test future graph features in WebGL 2 at 1× and 2×. Historical comparisons below describe the previous implementation.

[January schedule](#january-2027-schedule) · [Daily plan](#daily-plan) · [Completed work](#completed-work) · [Domain reference](DOMAINS.md)

The [editor](Editor/index.html) draws independent one-line equations over the dark shader grid. Use **Add equation** to put `y = x` over the initial circle. Rename a row or drag it to reorder the graph. The bottom row draws last and appears in front. Each row keeps its own draft, last valid plot, visibility, color, opacity, line width and glow. Quick examples and functions target the selected row. Projects opens an editable graph with its own view. See the [README](README.md#try-the-equation-editor) for the portable build.

The [v0.2 checkpoint](benchmarks/CHECKPOINT-v0.2.md) cleared independent layers for further development. The browser checks covered editing, ordering, style, PNG export, resizing, labels, GPU cleanup and all five original demos. A separate comparison caught a straight line breaking at 624 × 464 in Canvas 2D. The fix keeps it connected while rejecting jumps. The v0.2 review and discontinuity investigation finished on December 30.

There are eight [gallery projects](Examples/README.md) on `development`, including the new **Steps and ramps**. The last approved merge on `main` has seven. **Woven petals** and **Sine ribbons** are still graphs. Their playback and offline checks are due January 8.

[Merged editor](https://github.com/Ravtsar1/CartesGraph/commit/a42fada55ddb2152b7ea3a0c676a6d63691a11e9) · [Chrome checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/53175429596) · [Main branch checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/53176160025)

### Follow-up on December 30

A [row-by-row test](https://github.com/Ravtsar1/CartesGraph/actions/runs/52679946980) reproduced disappearing tails for `y=1/x` and `y=ln(x)` on both renderers. The editor now uses [equivalent contours](ARCHITECTURE.md#stroke-width-near-asymptotes) for those equations. The [updated browser review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52680749784) measures width and position from Home through 42 zoom-out steps and checks that the extra negative branch of `log(x)` stays absent.

The original January 3–6 review, parser, pole and jump work finished on December 30. The review found that `exp(log(x))` and `1/(1/x)` returned zero at x = 0. The compiler now preserves the inner exclusions and follows only the active conditional branch. The [17-plot review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52751986052) covered four views per renderer and density, including a shifted pole, a continuous corner, steps and both sides of a circle. A subsequent [Canvas test](https://github.com/Ravtsar1/CartesGraph/blob/64a31f6/tests/software-renderer.test.js) checked jumps smaller than a sampling cell.

### December 31 results

The original January 8 and 8 tasks finished early. Under **Quick examples → Domains and poles**, compare **Removable hole** with **Complete line** and **Square root**. The [browser review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52900328061) checked 19 graphs at four viewport settings on WebGL 2 and Canvas 2D at 1× and 2×. The nearest bright pixel to the square root's origin was at most 0.71 CSS pixels away. At (1, 2) the quotient's nearest stroke was 3.49–3.91 CSS pixels away. Canvas antialiasing accounts for some edge differences. All 24 PNGs in that run matched their respective previews, including a panned graph with another layer behind the ring.

The [symbolic solver](Simulator/equation/Domain.js), [function reference](DOMAINS.md) and two-circle toggle are now in the editor. The [December plot review](https://github.com/Ravtsar1/CartesGraph/actions/runs/52906155873) checked both marker settings. All 28 PNG comparisons matched their previews across WebGL 2 and Canvas 2D at 1× and 2×. The [editor checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/52906442145) covered the gallery and interactive editing. The portable file includes 65 examples and 126 function names. Catalog coverage records which symbolic rules exist and where they stop.

### What is still missing

- **Composed expressions.** Direct `fract(x)` has a rule. The gallery examples **Sawtooth**, **Alternating steps** and **Repeating triangles** still need symbolic rules that work through surrounding operations. [Domain.js](Simulator/equation/Domain.js) currently tries a polynomial comparison for `step` and `sign`. It lacks scalar `mod` and `%` domain rules. See the January checks below.
- **Plot verification.** The [27-plot review](benchmarks/DISCONTINUITY-REVIEW.md) covers repeated roots, fractional pans, and marker visibility. Dense oscillations, extreme zoom and arbitrary implicit boundaries remain limited.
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

Continue **Monday, January 4** with the symbolic solver. Open **Steps and ramps** and separate the valid inputs of each formula from its jumps. January 5 covers modulo and periodic thresholds. Both experimental renderers arrived on January 3. Use January 6 for hardware measurements and tuning, January 7 for sliders, January 8 for playback and January 10 for static-layer caching.

The **January 20** review decides whether the editor is ready for v1.0. Keep January 21–24 open for fixes, retests or rest. The library work is conditional on editor stability. Publishing, deploying and merging further changes each require approval.

| Date | Planned outcome | Budget |
| --- | --- | ---: |
| Jan 3 | Completed · Discontinuity project and renderer comparison | 275 min |
| Jan 4 | Separate domains from jumps and compose rules | 270 min |
| Jan 5 | Resolve modulo and periodic thresholds | 280 min |
| Jan 6 | Verify and tune the three renderers on hardware | 275 min |
| Jan 7 | Save a circle with an adjustable radius | 260 min |
| Jan 8 | Animate Woven petals and Sine ribbons · v0.3 | 270 min |
| Jan 9 | Compile an optional multiline program | 265 min |
| Jan 10 | Check program recovery and cache static layers | 235 min |
| Jan 11 | Edit Equation and Program layers together | 220 min |
| Jan 12 | Draw and save a Mandelbrot set | 275 min |
| Jan 13 | Add Julia sets and one-line fractal presets | 260 min |
| Jan 14 | Bind sliders and buttons to the graph | 250 min |
| Jan 15 | Save an adjustable sum of two sines · v0.4 | 260 min |
| Jan 16 | Present and share an editable project · v0.5 | 260 min |
| Jan 17 | Check precision, gallery files and distribution notices | 205 min |
| Jan 18 | Benchmark rendering and verify graph accuracy | 270 min |
| Jan 19 | Verify the editor release candidate | 265 min |
| Jan 20 | Decide whether the editor is ready for v1.0 | 150 min |
| Jan 21–24 | Editor fixes, retests or rest | Open |
| Jan 25 | Test a reusable library package | 135 min |
| Jan 26 | Try iframe, p5 and web component integrations | 185 min |
| Jan 27 | Review the API, examples and compatibility | 110 min |
| Jan 28 | Test a local library extraction | 150 min |
| Jan 29 | Test a pinned library version and rollback | 145 min |
| Feb 1 | Review the split and any separate release approvals | 150 min |

All dates use **Asia/Jakarta**. Each total includes implementation, verification and notes within a five-hour daily limit. Follow the listed order in **CartesGraph Development**. Use `development` for new work. Record results and unresolved cases at the end of each session. If a prerequisite fails, fix it before starting dependent work and update both the calendar and this plan.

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

### 2027-01-03 · Completed · Discontinuity project and renderer comparison

**275 min planned** · Completed on `development`. The experimental rendering work scheduled for January 6 also landed early.

- [x] **Check periodic and nested examples** · 60 min · Use Sawtooth, Staircase, Alternating steps and Repeating triangles from Quick examples. Add shifted and reflected inputs, a composed `step(0.5,fract(x))`, an excluded input and a continuous cancellation. Write the expected input sets, side limits, filled values and missing markers before more changes.
  - Record which checks pass and which require the upcoming threshold or modulo rules. Verify against hand-derived values around negative, zero and positive boundaries. Keep an unsupported nested case as a control.
- [x] **Extend discontinuity regression tests** · 90 min · Extend the existing 19-plot review with repeated roots, a panned boundary and the new gallery fixtures. Reuse the implicit circle and steep line as controls. Check for false bridges and missing valid branches under zoom, resize and fractional pans.
  - The checks distinguish membership, endpoint symbols and curve pixels. Confirm the baseline still passes and record new failing inputs for the next session without weakening existing expectations.
- [x] **Check saved discontinuous graphs** · 60 min · Reopened **Steps and ramps** from both the gallery and file picker at 1× and 2×. The camera, styles, marker preference and pixels matched. Sawtooth, Alternating steps and Repeating triangles remain unresolved in the symbolic analysis.
- [x] **Profile multi-layer rendering** · 65 min · Compared 1, 4, 8, 9, 16 and 32 equations with glow off and on at both densities. Saved [timings and PNG references](https://github.com/Ravtsar1/CartesGraph/blob/development/benchmarks/LAYERS.md). The grouped paths reduced draw counts. Their warm camera moves required no shader relinks.

**Result** · Fixed intermediate clipping when combining glowing lines. The largest measured difference from Individual fell from 39 to 1 out of 255 per RGB channel. The software renderer cannot settle which path performs best on a physical GPU.

### 2027-01-04 · Separate domains from jumps and compose rules

**270 min** · Reopen **Steps and ramps**. Start with Sawtooth and compare its reported domain with its jump locations.

- [ ] **Separate domains from jumps** · 75 min · Track input membership, one-sided limits and jump locations independently. Preserve restrictions from each original operand and evaluate only the selected branch. Keep an unresolved marker calculation local to the affected boundary.
  - Report all real x for `step(0,sin(pi * x))`, `2 * fract(x)-1` and mod(x,2). Keep x ≠ 0 for fract(1/x) and mod(1,x). If the jump set is unknown, show that uncertainty separately.
- [ ] **Compose symbolic boundary rules** · 100 min · Let inner operations supply candidate boundaries. Carry the left limit, actual value and right limit through the whole expression. Support affine shifts, scaling including negative slopes, and changes of output such as abs. Only mark genuine jumps, holes and endpoints.
  - Show a filled point at (k,−1) and a ring at (k,1) for `2 * fract(x)-1` at every visible integer k. Verify that `floor(x)+fract(x)` has no jump and a reversed input swaps the correct sides.
- [ ] **Generalize fractional parts and rounding** · 95 min · Handle integer and half-integer thresholds of affine inputs for floor, ceil, trunc, fract, modf, round and roundEven. Distinguish floor-based fract from signed modf. Respect exact equality, negative inputs and ties. Document any renderer-dependent tie cases.
  - Check `2 * fract(3 * x-1)-1`, ceil(-2 * x), trunc(x) at zero, modf(-1.25) and positive and negative half ties. Suppress unproven markers while retaining the known domain.

**Stop** · Prove the allowed inputs separately from the jump set. Check scaling, reflection and cancellation.

### 2027-01-05 · Resolve modulo and periodic thresholds

**280 min** · Use the saved January 3 cases and the January 4 composition rules. Keep the checks symbolic.

- [ ] **Solve scalar mod and %** · 95 min · Share a floor-based remainder rule for `mod(u,v)` and floating-point u % v. Preserve both operand domains and exclude v = 0. Solve resets symbolically for affine inputs with a nonzero constant modulus. Use WebGL 2 branch checks to avoid false connecting strokes.
  - Check mod(x,2), x%2, mod(-x,2), mod(x,-2) and `mod(x,x-1)`. The variable divisor excludes 1 even if resets are unresolved. The triangle abs(mod(x,4)-2)-1 stays continuous across each reset.
- [ ] **Combine thresholds and periodic inputs** · 95 min · Share threshold rules across step, sign, comparisons and piecewise branches. Cover affine inputs, supported sin and cos identities and nested fractional parts. Include both resets and crossings. Use symbolic identities at exact multiples of π. Carry unresolved cases explicitly without sampling for markers.
  - For `2 * step(0,sin(pi * x))-1`, verify filled (k,1) and hollow (k,−1) at integers. Test sign(sin(pi * x)), a shifted cosine, `step(0.5,fract(x))` and its equivalent conditional at and between boundaries.
- [ ] **Plotting accuracy checkpoint** · 90 min · Review poles, jumps, holes, restricted domains and continuous controls. Rerun the new examples in WebGL 2 at 1× and 2×. Verify both marker settings and PNG parity. Update the Domain line, offline guide, `DOMAINS.md` and examples to match the tested rules.
  - Record results, supported input forms, unresolved limits and any remaining renderer differences. Keep ordinary one-line graphs working. Carry any blocking failure forward before variables.

**Stop** · Check markers, continuous joins and PNGs in WebGL 2. Update the offline guide and domain reference.

### 2027-01-06 · Verify and tune the three renderers on hardware

**275 min** · The coverage and shared-glow implementations are complete. Use the [January 3 measurements](https://github.com/Ravtsar1/CartesGraph/blob/development/benchmarks/LAYERS.md) as a software reference.

- [ ] **Profile the grouped shaders on hardware** · 105 min · Run Individual, Single shader and RGBA ×4 on a hardware-accelerated browser at normal editor size. Replay Woven petals, Sine ribbons and the 32-layer scene at 1× and 2×. Repeat with and without glow. Alternate the order of modes and record the GPU, dimensions, draw and copy counts, median, p95, setup and edit latency.
  - Separate time spent setting WebGL state on the CPU from shader work where tooling permits. Keep software results separate. If hardware is unavailable, leave the hardware decision open and use the time for repeatable profiling.
- [ ] **Tune shared glow and verify compositing** · 90 min · Use the measurements to test one focused change to field evaluation or color copies. Check the January 3 clipping fix, different radii, alpha, hidden and reordered layers, hollow markers, asymptotes and the frozen grid texture. Exercise invalid edits and GPU cleanup.
  - Compare the live canvas and exported PNGs at both densities. Keep the original images and publish before and after results. Revert the experiment if it loses pixels or makes editing slower without a compensating gain.
- [ ] **Decide when to use each renderer** · 80 min · Repeat the matched runs on the same device. Compare the first frame, warm interaction, edit latency and texture memory. Check the saved JSON and PNG results with both glow settings and confirm recovery after a failed link.
  - Keep Individual as the default unless repeated hardware measurements and image checks justify a change. Keep all three modes available for manual comparison. Document the decision before slider integration.

**Stop** · Record the result and any device limitations. Preserve the manual comparison while moving on to sliders.

### 2027-01-07 · Save a circle with an adjustable radius

**260 min** · Open Unit circle. Try `x^2 + y^2 = r^2` and keep the original file readable.

- [ ] **Variable state model** · 80 min · Define named finite parameters, scope, update notifications and validation. Reserve coordinates, built-in names and constants. Separate values from expression structure.
  - Create and update r in code without rewriting the equation. Reject duplicate or reserved names and non-finite values.
- [ ] **Detect undefined parameters** · 75 min · Distinguish missing parameters from coordinates, functions and mistakes in identifiers. Make suggestions explicit.
  - Entering `x^2 + y^2 = r^2` offers to create r. A misspelled function produces a useful error.
- [ ] **Slider UI and bindings** · 105 min · Bind a configurable slider and numeric display to a named variable. Validate the default, minimum, maximum and step.
  - Adjust r using mouse and keyboard, then check the displayed value and invalid ranges. Save and reopen its value and range. Preserve older v1 files and reject unsupported versions safely.

**Stop** · Allow creation and keyboard adjustment of a validated parameter without changing unrelated layers.

### 2027-01-08 · Animate Woven petals and Sine ribbons · v0.3

**270 min** · Connect sliders to the renderer and count shader compilations.

- [ ] **Reactive GPU updates** · 85 min · Connect numeric changes to shader uniforms. Refresh only affected layers. Count compilations during ordinary updates.
  - Moving the slider changes the circle without recompiling on each step. Record the measured compilation count. A slider update must reuse the compiled batch.
- [ ] **Variable validation and catch-up** · 45 min · Test shared parameters, invalid inputs, duplicate names, removal and multiple layer bindings. Keep this as a light review.
  - Two layers can share a parameter. A rejected value preserves the last valid state and graph.
- [ ] **Animation controls** · 95 min · Drive a time variable with play, pause, speed and reset controls. Reuse the variable update path. Apply the same clock to every curve within a project.
  - Animate `y = sin(x + t)`. Pause, change speed and reset without creating an extra draw loop.
  - Use one shared phase `p = 2*pi*t/12` per project for a 12-second loop. Start at the existing still frame.
  - [Woven petals](Examples/WovenPetals.cartes) · Add `+p` inside the cosine for Blue through Mint and `-p` for Rose through Gold. The two groups turn in opposite directions.
  - [Sine ribbons](Examples/SineRibbons.cartes) · Add `+p`, `-2*p` and `+p` to the three trigonometric arguments in order. Keep each row’s original offset.
- [ ] **Save an animated project · v0.3** · 45 min · Check slider response, uniform updates and animation. Save and reopen both Woven petals and Sine ribbons with shared parameters and playback settings. Recheck the first equation-only file.
  - The saved project restores the same parameter values without spawning another loop. Record the compilation count, warmed frame times and blockers. Compare with the January 6 measurements.
  - Refresh the bundled gallery. Save and reopen both projects offline, check pause and speed, compare reset with the original stills, and check the loop boundary. Verify a single draw loop and no shader recompilation per frame.

**Stop** · Compare both reopened projects with their original stills. Record frame-loop and shader compilation counts.

### 2027-01-09 · Compile an optional multiline program

**265 min** · Use the one-line circle as the reference. Keep Equation as the default.

- [ ] **Design optional Program mode** · 55 min · Keep Equation as the default one-line input on every layer. Sketch an optional multiline Program editor with its own draft. Define how a program returns a curve or a per-pixel value. Reuse the expression grammar.
  - Document equivalent one-line and multiline circle examples, a fractal sketch and expected errors. Switching modes must preserve the original text.
- [ ] **Parse multiline statements and local values** · 105 min · Extend the shared parser with line breaks, local bindings, assignments and a return expression. Retain source locations and reuse the built-in functions.
  - Parse a three-line calculation with a local value. Report undefined names and malformed statements at the correct line and column.
- [ ] **Compile a program into a curve** · 105 min · Translate validated statements into typed operations and a scalar residual. Keep local names separate from graph parameters. Match the reference evaluator to the GPU output.
  - The multiline circle and `x^2 + y^2 = 4` have the same sampled values and visible branches. Changing a bound parameter updates both.

**Stop** · Match sampled values in both modes and locate invalid statements by line and column.

### 2027-01-10 · Check program recovery and cache static layers

**235 min** · Use the existing multiline parser and saved circle.

- [ ] **Program validation and resource limits** · 65 min · Limit source size, nesting, generated operations and compile effort. Reject unknown statements and any unbounded execution. Test rapid edits and cleanup.
  - Reject oversized and invalid programs with a clear location. One-line expressions still work and old GPU resources are released.
- [ ] **Preserve mixed project drafts** · 75 min · Prepare a file with one Equation and one Program sharing a parameter. Define serialization of both drafts and the active mode, including validation and resource caps on reopen.
  - A round trip keeps source text and active mode. Corrupt or oversized data leaves the open project intact. Retest older files, local drafts, cross-tab conflicts and the two January 8 animated projects.
  - Preserve layer order, style, camera, parameters and authored settings through recovery. Reject malformed projects before replacing the open graph.
- [ ] **Implement and test static-layer caching** · 95 min · Measure each rendering mode with caching disabled first. After the program recovery checks, reuse contiguous unchanged layers during playback where blending permits. Invalidate on viewport, density, grid, style, visibility, order, formula and relevant parameter changes. Limit memory and release stale resources.
  - Compare a mixed static and animated scene against full redraws and both fully animated gallery projects. Check reset, PNG, no stale pixels and no per-frame shader recompilation. Keep caching only for measured wins.

**Stop** · Verify limits before execution, test both drafts and compare cached output with a full redraw before enabling reuse.

### 2027-01-11 · Edit Equation and Program layers together

**220 min** · Use the January 10 mixed project to test branches and editing. Prioritize integration and recovery.

- [ ] **Program branches and scope** · 75 min · Add if and else with explicit block scope. Reuse the one-line conditional and the rules for undefined regions.
  - A piecewise program and its one-line equivalent draw the same disconnected branches. Reject incompatible types, missing returns and leaked local names.
- [ ] **Integrate the multiline editor** · 90 min · Add an optional Program choice per layer with a multiline text area, line numbers, Run and error locations. Keep ordinary equation editing live.
  - Switch between Equation and Program without losing either draft. An invalid program keeps its last successful output and other layers visible.
- [ ] **Review the multiline editor** · 55 min · Open both kinds of layer together, resize the graph and test slider changes and syntax recovery. Add an editable circle program to the gallery.
  - Confirm the one-line and multiline versions agree after export and reload. Record restrictions before introducing loops.

**Stop** · Check mode switches, error recovery, both drafts, bindings and resizing.

### 2027-01-12 · Draw and save a Mandelbrot set

**275 min** · Use the existing shader and CPU reference for comparison.

- [ ] **Bounded iteration for fractals** · 95 min · Add a counted loop with a validated upper bound, local state and early exit. Enforce a total iteration budget across nested loops.
  - Compare a short recurrence with a reference calculation. Reject unbounded or excessive loops before compiling. A failed edit keeps the last frame.
- [ ] **Render per-pixel fields and escape counts** · 90 min · Add a scalar field output and palette alongside implicit contours. Evaluate a field once per pixel where possible. Define a distinct interior value for fractals.
  - Render a radial field and a small escape-count test. Check that field colors, the shader grid and an ordinary curve can coexist.
- [ ] **Make Mandelbrot.cartes editable** · 90 min · Port the existing Mandelbrot shader to a bounded Program with field coloring. Start z at zero and iterate z² + c. Keep the shader as a developer reference.
  - Verify that 0 and −1 stay bounded under the test limit and 2 escapes. Compare CPU counts, pan, zoom, save and reopen the example.

**Stop** · Reopen an editable bounded program with a field palette and the expected escape counts.

### 2027-01-13 · Add Julia sets and one-line fractal presets

**260 min** · Use the same bounded evaluator for both project types.

- [ ] **Julia sets with interactive parameters** · 105 min · Use the pixel as the initial z and bind the real and imaginary parts of c to two sliders. Reuse the same iteration and color path.
  - Two different c values yield different Julia sets. Check reference pixels and confirm that moving a slider reuses the program.
- [ ] **One-line fractal shortcuts** · 85 min · Offer compact Mandelbrot and Julia calls or presets in Equation mode backed by the same bounded program. Show the multiline version for editing without overwriting the one-liner.
  - Load a fractal from one line and compare escape counts with the full program. Invalid limits produce an error. Ordinary equations stay unchanged.
- [ ] **Review and save both fractals** · 70 min · Test the one-line shortcuts and editable programs. Add Julia.cartes with two sliders. Save field palette, iteration limits and view. Keep ordinary equations working.
  - Reopen both gallery projects. Compare escape counts at known coordinates and check invalid budgets on import.

**Stop** · Match reference counts in both modes and reopen the gallery files.

### 2027-01-14 · Bind sliders and buttons to the graph

**250 min** · Start with a parameter shared across two layers.

- [ ] **Custom control schema** · 80 min · Define declarative control types and layout. Keep control configuration independent of the renderer and shared across Equation and Program layers.
  - Validate a minimal control description and reject invalid targets.
- [ ] **Control-to-variable binding** · 90 min · Let a creator bind a slider to a named variable shared by one-line equations and programs.
  - Changing an authored slider updates only the layers that use its variable.
- [ ] **Custom buttons and actions** · 80 min · Implement reset, set, play and pause as predefined actions. Keep program execution within the plotting language.
  - A configured button resets a parameter or playback without affecting other projects.

**Stop** · A configured slider and playback or reset button update the intended graph.

### 2027-01-15 · Save an adjustable sum of two sines · v0.4

**260 min** · Start from Sum of two sines. Keep the original project available for comparison.

- [ ] **Checkboxes and numerical inputs** · 70 min · Bind a checkbox and a numeric field to validated values.
  - Test both controls in one example. Reject invalid input without changing the last valid state.
- [ ] **Dropdowns and labels** · 60 min · Configure option lists, labels and allowed values.
  - A dropdown updates a bound value and its visible label.
- [ ] **Build the adjustable sine project** · 85 min · Save the controlled variant as `WaveInterference.cartes`. Use the gallery title Adjustable sine sum. Give the two sine terms and their sum a shared clock, editable coefficients, colors and visibility.
  - Reorder controls, run playback, save the project and reopen it from the gallery. Confirm the sum matches both component curves at the same time.
- [ ] **Review custom controls · v0.4** · 45 min · Reopen Adjustable sine sum and check every binding, invalid input and reset. Confirm that earlier projects with no custom controls still load.
  - Document the demo and remaining limitations. Fix one blocking issue before presentation work.
  - Save and restore the controls in the same order, with their bindings and current values.

**Stop** · Save and reopen the adjustable graph with the same time, controls and layers. Use a descriptive title in the gallery.

### 2027-01-16 · Present and share an editable project · v0.5

**260 min** · Open Adjustable sine sum with its custom controls.

- [ ] **Editor and presentation modes** · 70 min · Hide editing tools while keeping the graph and creator-authored controls. Share state across the two views.
  - Switch views without losing the graph, active program or parameters.
- [ ] **Presentation fullscreen** · 60 min · Test a responsive fullscreen graph with controls, keyboard navigation and exit.
  - Exiting presentation restores the editor and current graph state.
- [ ] **Share a portable editable copy** · 75 min · Provide a local viewer handoff for validated .cartes files. Test sharing with the standalone editor, including missing features and version errors. Keep hosting optional.
  - A second browser session can open, present, edit and resave the project without the creator’s local storage.
- [ ] **Review presentations and projects · v0.5** · 55 min · Retest presentation, fullscreen exit, file recovery, compatibility and portability across one-line, animated, mixed and fractal projects.
  - Record supported project versions and any remaining editor blockers. Public SDK work is independent of this review.

**Stop** · Return from fullscreen with state intact and hand a working copy to another browser session.

### 2027-01-17 · Check precision, gallery files and distribution notices

**205 min** · Check the offline gallery and saved files in a fresh session.

- [ ] **Review fractal precision and speed** · 95 min · Benchmark Mandelbrot and Julia at several zooms and iteration counts. Compare WebGL 2 previews and PNG exports against reference pixels.
  - Record frame times, precision limits and a usable budget. Save practical defaults in the example files.
- [ ] **Audit the public example gallery** · 75 min · Open every public .cartes file offline. Check the original seven, including Woven petals and Sine ribbons, plus all new projects with jumps, controls, programs or fractal fields. Include a simple editable flower and an older v1 file. Keep JavaScript references in developer documentation.
  - Each listed project opens, edits and saves a copy. No example requires hand-editing JavaScript. Document any unsupported effect and the verified project count.
- [ ] **Verify notices and rebuild the portable editor** · 35 min · Prepare the exact p5.js sources and build inputs alongside the candidate. Rebuild with the stock file and a compatible replacement. Check Help → Licenses in the hosted and offline builds. Check font, add-on and shader notices and record the source locations. Verify the replacement works offline.
  - Finish with a reproducible handoff or a specific blocker for the January 19 release candidate. Keep this local. Do not publish.

**Stop** · Record the outcome for every file and verify the rebuilt portable editor. Keep the remaining Sunday buffer free.

### 2027-01-18 · Benchmark rendering and verify graph accuracy

**270 min** · Use the same machine and saved views for all comparisons. Repeat the January 3, 6 and 10 comparisons for Individual, Single shader and RGBA ×4, each with caching off and on. Include Woven petals and Sine ribbons during playback.

- [ ] **GPU benchmark comparison** · 80 min · Repeat the original demos and compare multiple layers, parameters, function calls and iteration-heavy programs on the same available machine.
  - Record frame times, shader compilation and hardware details. Rank the measured bottlenecks.
- [ ] **Targeted rendering optimization** · 85 min · Choose one remaining bottleneck from the hardware comparison. Check edit latency as well as warm redraws. Keep mathematical behavior stable.
  - Repeat affected measurements and document the result. Defer major redesigns.
- [ ] **Mathematical correctness tests** · 105 min · Recheck multiple roots, steep curves, jumps, poles, undefined regions, zoom precision, programs and fractal escape counts.
  - Record a regression summary with reproducible failures, any unresolved domains, and known rendering limits.

**Stop** · Repeat affected gallery and portable checks after any optimization. Compare timings and recheck ordinary equations, jumps, implicit curves and fractal counts.

### 2027-01-19 · Verify the editor release candidate

**265 min** · Open the gallery and simulate a first visit in available browsers.

- [ ] **Browser and layout verification** · 85 min · Check WebGL 2 startup, the unsupported-browser message, keyboard navigation, mobile layout and resizing.
  - Record a compatibility matrix and fix the most important layout or input defect.
- [ ] **Lead with the editor in the documentation** · 80 min · Put opening the editor, creating a graph, quick inserts, opening a project, editing it and saving a copy first. Update example previews and the migration guide. Link the separate developer reference.
  - Follow the getting-started instructions from a clean browser and check all project links, offline help and developer demo links.
- [ ] **Release candidate and staging check** · 100 min · Build the release candidate and inspect assets, console output and the offline edition. Use staging only if available and authorized. Check the completed license review and January 17 source and replacement checks. Confirm both builds include the right notices and record any missing source materials before distribution.
  - Record a verified build and either a staging result or an explicit blocker.

**Stop** · Verify the standalone editor, project links and documentation. Record blockers without publishing.

### 2027-01-20 · Decide whether the editor is ready for v1.0

**150 min** · Read the test results, compatibility matrix and release notes.

- [ ] **Editor v1.0 readiness review** · 150 min · Assess whether a new user can open the editor, create, save, reopen, present and share a project. Review accuracy, offline behavior, performance, compatibility and remaining blockers. Keep public library packaging outside the editor release criteria. Include unresolved license and dependency issues in the release decision. Confirm the editor can ship independently of the library split. Keep the January 25–29 library work conditional on a stable editor.
  - Record a go or no-go decision, evidence and a follow-up plan. No automated publishing, deployment or merge. Start optional library work only if the editor is stable.
  - If a check fails, record the blocking case, the next fix and the retest. Keep January 21–24 available for this work or rest.

**Stop** · Record the decision and remaining risks. Release approval stays separate.

## Optional library work

Start only if the January 20 review clears the editor. Use these sessions for outstanding editor blockers first. Keep the editor usable without a separate SDK. Keep the existing repository intact during extraction tests.

### 2027-01-25 · Test a reusable library package

**135 min** · Proceed only if the editor review passed. Otherwise use this session for editor blockers.

- [ ] **Draft a JavaScript API for the shared engine** · 65 min · Document the shared graph lifecycle, versioning and minimal API for adding a layer and setting variables. Assess whether CartesGraph.js is ready to separate from CartesGraph. Define a one-way dependency from the editor to the MIT module. Document what belongs in the library, the editor and the developer demos.
  - External JavaScript can mount a graph, update it and dispose of it cleanly.
- [ ] **Test independent library packaging** · 70 min · Produce a reusable core module without editor UI dependencies. Build a local versioned package from Simulator, with its MIT notice and applicable third-party notices. Check that the package has no editor dependencies. Test asset paths and the independent install. Record whether a separate repository is viable.
  - A separate test page loads the module and plots a curve.

**Stop** · Test a separate page that mounts, updates and disposes of a graph with no editor UI.

### 2027-01-26 · Try iframe, p5 and web component integrations

**185 min** · Proceed only after the editor is stable and the module works.

- [ ] **Prototype the embeddable viewer** · 70 min · Build a viewer for validated project input with configurable dimensions. Recheck source limits when embedding.
  - An iframe in a separate HTML page can resize and display a saved project.
- [ ] **External program integration** · 65 min · Use the public API from an external JavaScript or p5 sketch. Test host-owned drawing, an overlay, multiple instances and cleanup.
  - Resize, change a parameter and dispose of the graph without stopping the host.
- [ ] **Web component adapter** · 50 min · Prototype a custom element around the graph viewer. Define attributes and lifecycle.
  - Mount and remove a minimal cartes-graph component or document the prototype's remaining blocker.

**Stop** · Test iframe resizing, p5 overlays and custom element cleanup without interrupting the host.

### 2027-01-27 · Review the API, examples and compatibility

**110 min** · Proceed only when the integration examples work.

- [ ] **SDK documentation and examples** · 55 min · Write installation and integration steps with a runnable example and configuration limits.
  - A new developer can reproduce one complete integration.
- [ ] **Review reusable engine compatibility** · 55 min · Check the editor, standalone build, p5 host and viewer against the same graph. Leave public API commitments tentative pending real integration needs. Decide whether to proceed with a local extraction on January 28 and the pinned-version test on January 29. Require independent checks, a supported API surface and clean notices. Keep the library in-tree if any prerequisite fails.
  - Document supported integrations and any remaining gaps. Leave the editor independent of public SDK delivery.

**Stop** · Verify one reproducible integration and record open API questions. Do not publish a package.

### 2027-01-28 · Test a local library extraction

**150 min**

- [ ] **Prepare the CartesGraph.js repository split** · 150 min · Proceed only after the editor is stable and the January 25–27 packaging and integration checks pass. Otherwise fix the remaining blockers on development and record the next decision. Prepare a local extraction of the MIT library with attributable history, reusable tests, assets, notices and developer demos. Keep the editor and its project gallery in CartesGraph. Check that the new repository has no application-only dependencies or unrelated files. Test a clean install and a standalone graph from the isolated library.
  - Finish with a tested extraction, proposed package name and migration plan. Keep the existing checkout and history intact. Public repository creation and package publishing require their own release decision.

### 2027-01-29 · Test a pinned library version and rollback

**145 min**

- [ ] **Test the editor against a pinned library release** · 145 min · Continue after a successful local extraction. Build a versioned local package and use the exact version in an isolated editor checkout. Verify both the browser and offline build, shader and font resolution, project opening, PNG output, the p5 overlay and cleanup. Test rollback before removing any in-tree fallback.
  - Finish with the compatibility results, a version and rollback plan, and a go/no-go decision on the CartesGraph.js repository, npm and CDN release. If approved separately, migrate through development. No automatic publication or merge to main.

### 2027-02-01 · Review the split and any separate release approvals

**150 min**

- [ ] **Conditional CartesGraph.js split** · 150 min · Check the January 29 decision and owner approvals first. If the extraction or its approvals are pending, resolve remaining blockers or leave this time free. With approval for the new repository, create CartesGraph.js from the tested MIT extraction, preserve history and notices, configure its tests and verify a clean checkout. Keep the original CartesGraph repository focused on the editor. On development, pin the tested library version and retest both builds and offline projects. Keep main unchanged. Only with explicit package release approval, publish the tested version to npm, verify the versioned CDN URL from a separate page and record rollback instructions. If release approval is pending, use the locally tested package and record the remaining publication step.
  - Finish with repository and version references, passing integration checks, or an exact list of deferred steps. This is a planning entry and does not trigger publication.

## Completed work

- [x] Dec 31 · Reviewed the first editable project and mapped the five p5 sketches to their developer demos.
- [x] Jan 1 · Verified version 1 `.cartes` files, Open, Save a copy, import failures and draft recovery, including cross-tab changes.
- [x] Jan 2 · Separated quick inserts from editable projects and placed the five developer examples in `Demos/`. Reviewed license boundaries and recorded outstanding rights and notice questions.
- [x] Jan 2 · Merged seven editable projects into `main`, including **Woven petals** and **Sine ribbons**. Both are static until the animation work. Chrome checked every project using WebGL at 1× and 2× and Canvas 2D.
- [x] Jan 3 · Saved **Steps and ramps** in the offline gallery. [Chrome checks](https://github.com/Ravtsar1/CartesGraph/actions/runs/53334558525) restored the equations, camera and styles after opening the file. The three unresolved symbolic cases remain on January 4–5.
- [x] Jan 3 · Implemented Single shader and RGBA ×4 with shared glow ahead of January 6. Added Compare with PNG and JSON downloads. The [24-case comparison](https://github.com/Ravtsar1/CartesGraph/blob/development/benchmarks/LAYERS.md) found Individual fastest in 18 cases on SwiftShader. Retain the selector and Individual default pending hardware tests.

### Earlier milestones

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
