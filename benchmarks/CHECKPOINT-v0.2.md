# CartesGraph v0.2 visual review

30 December 2026 · [Editor and five original demos](https://github.com/Ravtsar1/CartesGraph/actions/runs/52674179665) · [Failure before the fix](https://github.com/Ravtsar1/CartesGraph/actions/runs/52674532684) · [Editor and plot checks after the fix](https://github.com/Ravtsar1/CartesGraph/actions/runs/52675120777)

**Independent layers are ready for continued development.** Each row kept its formula, last valid plot, style and visibility through edits and reordering. The bottom row appeared in front in the preview and PNG. Three mathematical rendering issues remain open. Start the parser work with the extra branch of `log(x)`.

## Browser comparison

The top scene shows a teal circle and a pink line at 70% opacity. The ten crops below it show individual curves with the grid and glow disabled. Look at **log** in the bottom row. Only the right branch belongs to the real logarithm. In **quotient**, the point at the center should be excluded. Compare it with **solid line**.

| WebGL 2 | Canvas 2D |
| --- | --- |
| [![WebGL draws an extra logarithm branch and fills the quotient hole](v02-gpu.webp)](v02-gpu.webp) | [![Canvas draws the right logarithm branch and leaves a small gap in the quotient at this size](v02-software.webp)](v02-software.webp) |

These are the editor canvases at 1× from the Home view in hosted Chrome 159 on Linux. WebGL used ANGLE with SwiftShader. Hardware drivers may behave differently. All measurements used uncompressed pixels before WebP encoding.

## What passed

- The [first run](https://github.com/Ravtsar1/CartesGraph/actions/runs/52674179665) passed all 33 tests, including the original grid, formula, scalar field, custom shader and multiple-canvas demos.
- [After the fix](https://github.com/Ravtsar1/CartesGraph/actions/runs/52675120777), 37 tests passed. The separate five-demo benchmark was skipped in that run. The editor checks covered invalid edits, row names and order, visibility, color and opacity, glow, export, phone layout, resizing, labels and teardown. All 126 catalog examples linked at 1×. The four zoom checks for `y=3^x` passed.
- The WebGL probe tracked 40 equation programs and five mask framebuffer/texture pairs at each density. Reordering preserved the current programs. A cached page retained its graph. After final teardown none of those tracked objects remained live.

### Fixed a broken diagonal in Canvas 2D

With a 624 × 464 canvas at Home, `y=x+1` crosses sample vertices at 58 pixels per unit. Floating-point rounding could leave a tiny nonzero residual at an endpoint. The old crossing test rejected a valid segment when interpolation rounded back to that same endpoint. The path covered only 268 of 464 horizontal pixel intervals.

The [software renderer](../Simulator/renderer/renderer.js) now allows for rounding after six refinements if the difference between the two residuals has also shrunk by more than a factor of eight. The [path test](../tests/software-renderer.test.js) covers all 464 intervals and checks that the space between branches stays empty for a jump and a shifted pole.

## Ten one-line plots

Each renderer ran four views at both 1× and 2×, for eight observations per renderer per equation. Results describe the [selected coordinates](plot-cases.js). They cannot rule out defects between samples.

| Expression | Expected behavior | WebGL 2 | Canvas 2D |
| --- | --- | --- | --- |
| `y=1/x` | Opposite branches, no stroke across x = 0 | Passed | Passed |
| `y=tan(x)` | Separate branches at ±π/2 | Passed | Passed |
| `y=floor(x)` | Horizontal steps without vertical connectors | Passed | Passed |
| `step(0,x)` | Jump from 0 to 1 at x = 0 | Passed | Passed |
| `x < 0 ? -1 : 1` | Jump from −1 to 1 with empty space between | Passed | Passed |
| `y=sqrt(x)` | Start at (0, 0), stay on the right | Origin missed in 4/8, up to 4.53 px away | Origin missed in 6/8, up to 5.50 px away |
| `y=log(x)` | Only x > 0, pass through (1, 0) | Extra stroke near (−1, 0) in 8/8 | Passed |
| `y=(x^2-1)/(x-1)` | Follow x + 1 except at (1, 2) | Stroke at the hole in 8/8 | Stroke at the hole in 4/8 |
| `y=x+1` | Include (1, 2) and both neighbors | Passed | Passed after fix |
| `y=100*x` | Keep the steep continuous branch through zero | Passed | Passed |

At (1, 2) the evaluator returns a nonfinite residual for the quotient and zero for the line. The software gap depends on sample alignment. Changing the canvas from 624 × 464 to 623 × 464 brings ink back within 0.5 CSS px of the excluded point at 1×. The editor has no explicit open-circle marker yet.

## Reproduce

1. Open the [editor](../Editor/index.html). Click the house icon (**Reset view**), disable **Grid** and set Glow to 0%. Enter one expression from the table at a time and press Enter. Check the renderer name. Try `y=log(x)` first and inspect the negative x-axis.
2. Run `node --test tests/software-renderer.test.js` from the repository root for the exact diagonal and jump checks without a browser.
3. For the full comparison, run `node benchmarks/run.js --review` with Chrome and cdnjs access. Set `CHROME_BIN` to the Chrome executable if needed. Open the two WebP files in the temporary folder printed by the command. The runner forces Canvas 2D by omitting p5 in a local test fixture. It leaves the editor source unchanged.
4. Compare Home at 623 × 468 (58.5 px/unit), 623 × 464 and 624 × 464 (58 px/unit), then Home with three zoom-out clicks (29.952 px/unit). The corresponding browser frame sizes are 960 × 540, 960 × 536, 961 × 536 and 960 × 540.

The [probe](plot-probe.js) searches for a bright yellow stroke within 12 CSS pixels of each point. A required stroke must be within 2 px. A forbidden stroke within 1.5 px is reported. The command logs `missing` and `unexpected` coordinates. It fails on new discrepancies outside the three specific known cases above. Remove each exception in [the runner](run.js) as its fix lands.
