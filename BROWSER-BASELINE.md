# CartesGraph browser baseline

20 December 2026 · [Original renderer](https://github.com/Ravtsar1/CartesGraph/actions/runs/50646352053) · [Corrected renderer](https://github.com/Ravtsar1/CartesGraph/actions/runs/50646654151) · [Resize contract](ARCHITECTURE.md#resize-and-sampling-contract)

A 480 × 270 canvas resized to 270 × 480 kept its landscape aspect. With a vertical span of 4, one unit then covered 37.97 pixels horizontally and 120 vertically. Automatic aspect now gives **120 pixels per unit on both axes**. Locking the aspect at 1.5 keeps a horizontal span of 6.

| Before | After |
| --- | --- |
| ![Narrow ellipse with gaps along its sides](benchmarks/portrait-before.png) | ![Round unit circle with a continuous outline](benchmarks/portrait-after.png) |
| 76 × 242 pixel bounding box | 242 × 242 pixel bounding box |

These two images show the same sharp-mode unit circle centered at the origin. They are offscreen renders at density 1 using Mesa 25.0.7 llvmpipe, OpenGL ES 3.2. The initial shader would not compile on Mesa because a global initializer read uniforms. For the left image only, a diagnostic copy removed that unused initializer while preserving the old viewport and sampling math. The right image uses the corrected shader directly. All ten demo shader pairs and two diagnostic pairs then compiled and linked on Mesa.

## Browser checks

Both runs used p5.js 1.9.3, headless Chrome 159 on Linux and ANGLE with Vulkan SwiftShader. Each page occupied a 960 × 540 browser viewport at density 1. The four-canvas page used four independent 480 × 270 canvases. The tests dispatched mouse drag and wheel events after timing, then inspected camera state and read back linked WebGL uniforms.

| Filter input | Old values, both densities | New values at density 1 | New values at density 2 |
| --- | --- | --- | --- |
| Landscape canvas | 960 × 540 | 480 × 270 | 960 × 540 |
| Portrait canvas | 960 × 540 | 270 × 480 | 540 × 960 |
| Offscreen framebuffer | 960 × 540 | 120 × 90 | 240 × 180 |

The original values happened to match the landscape canvas at density 2, which could mask the bug in a single-size test. The formula and scalar drawers now sample one physical texel in either direction. Logical input coordinates and overlay positions still use the canvas size.

The [corrected run](https://github.com/Ravtsar1/CartesGraph/actions/runs/50646654151) passed all 21 tests with no skips, failures or TODOs. Each of the eight canvases panned and zoomed independently. Resizing one left the other three cameras unchanged. WebGL pixel reads found the yellow circle at x = 118 and 842 in frame 1 and at x = 51 and 909 in frame 20, on the horizontal centerline. Neither run reported a console or WebGL error.

## Frame intervals

Each page ran in a fresh Chrome profile. After a five-second warm-up, the probe collected three consecutive windows of at least ten seconds each. A window ends at the first animation callback past its boundary. Each pair gives the median and 95th percentile (nearest rank) in milliseconds. The pooled column combines individual intervals from all three windows. N counts callbacks with a preceding timestamp in those windows.

### Original renderer · [7634e9b](https://github.com/Ravtsar1/CartesGraph/commit/7634e9bfd78633b53fb18ac914e7b60edd0c5165)

| Demo | First frame (ms) | Shader init (ms) | N | Window 1 | Window 2 | Window 3 | Pooled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Formulas | 1520.2 | 274.8 | 14 | 2900.0 / 3166.4 | 2299.8 / 2549.9 | 2283.3 / 2316.5 | 2308.2 / 3166.4 |
| Grid and rectangle | 910.8 | 53.3 | 319 | 100.0 / 133.4 | 100.0 / 116.7 | 100.0 / 100.1 | 100.0 / 116.7 |
| Scalar contours | 901.7 | 94.2 | 121 | 300.0 / 333.4 | 300.0 / 316.7 | 300.0 / 316.7 | 300.0 / 316.7 |
| Mandelbrot | 894.7 | 168.3 | 206 | 166.7 / 233.4 | 166.6 / 183.4 | 166.7 / 183.4 | 166.7 / 200.0 |
| Four canvases | 1736.8 | 232.7 | 62 | 566.7 / 1683.2 | 566.6 / 1649.9 | 550.0 / 616.7 | 566.6 / 650.0 |

### Corrected renderer · [9c775bf](https://github.com/Ravtsar1/CartesGraph/commit/9c775bf62570391f31fd1c47ca16ae7847fa27e1)

| Demo | First frame (ms) | Shader init (ms) | N | Window 1 | Window 2 | Window 3 | Pooled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Formulas | 1473.7 | 212.5 | 12 | 4199.8 / 4233.1 | 3333.2 / 3449.9 | 3299.9 / 3583.2 | 3366.5 / 4233.1 |
| Grid and rectangle | 878.8 | 62.6 | 220 | 149.9 / 283.3 | 150.0 / 166.7 | 150.0 / 150.1 | 150.0 / 183.3 |
| Scalar contours | 871.6 | 83.8 | 82 | 416.7 / 466.7 | 433.3 / 433.4 | 433.3 / 433.4 | 433.3 / 450.1 |
| Mandelbrot | 804.3 | 36.9 | 126 | 250.0 / 300.0 | 250.0 / 266.7 | 250.0 / 266.7 | 250.0 / 283.2 |
| Four canvases | 1846.8 | 261.0 | 38 | 866.6 / 1050.0 | 866.6 / 916.7 | 866.7 / 933.2 | 866.6 / 966.5 |

First frame measures navigation through the first observation that every sketch has drawn. Shader initialization sums the first calls to `p5.Shader.init` for new programs up to that observation, including p5’s internal programs. It overlaps startup. Neither measure isolates GPU execution or the exact time pixels reached a display.

The formula demo had the longest frame intervals on this software renderer. It combines multiple layers and a 100-iteration series. Profile those layers individually before attributing the cost to a specific shader. The full runs used separate GitHub runners. The corrected run had longer frame intervals on every page, including the unchanged Mandelbrot shader. The paired check below compares both versions on one runner.

## Same-runner comparison

A [third job](https://github.com/Ravtsar1/CartesGraph/actions/runs/50647271998) ran both versions back to back on one machine. It held the probe, p5.js and examples constant, changing only the `Simulator/` files. Each variant used a fresh Chrome process, five seconds of warm-up and one window of at least ten seconds. The order alternated by page. These short samples help check for a consistent shift in frame time.

| Demo | Original N | Median / p95 (ms) | Corrected N | Median / p95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Formulas | 6 | 1916.5 / 2450.0 | 7 | 1899.9 / 2066.6 |
| Grid and rectangle | 133 | 83.3 / 100.0 | 133 | 83.3 / 100.0 |
| Scalar contours | 45 | 233.4 / 283.3 | 43 | 233.4 / 299.9 |
| Mandelbrot | 75 | 149.9 / 199.9 | 76 | 141.7 / 166.7 |
| Four canvases | 23 | 500.0 / 566.6 | 20 | 500.0 / 583.2 |

The increase seen across separate runners did not repeat on one runner. The median was unchanged for the grid, contours and four-canvas page. The other two medians decreased slightly. The formula sample contained only six and seven intervals, so it cannot establish a speedup. These are software-rendering measurements. Hardware GPU timings remain open.

## Reproduce

Run from the repository root with Node.js 20 or newer, Chrome and access to cdnjs. The [runner](benchmarks/run.js) serves the existing pages on a temporary loopback port and injects the [measurement script](benchmarks/probe.js) into the test responses only. It prints one JSON record per page. Budget about four minutes on a hosted runner.

```sh
node benchmarks/run.js
```

On Windows, point the runner at the installed Chrome executable in PowerShell.

```powershell
$env:CHROME_BIN = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
node benchmarks/run.js
```

For a full regression run, set `CARTESGRAPH_BENCHMARK=1` before `npm test`. On a push to `development`, including `[benchmark]` in the head commit message opts into the same test on GitHub Actions. Normal offline runs intentionally skip Chrome. The full Git history is needed for the separate Orbital compatibility check.

Run `node benchmarks/run.js --compare` to compare the checked-out renderer to the original at `7634e9b`. This command needs that commit in local Git history. The equivalent development push marker is `[compare-renderers]`. This shorter mode only measures timing. Use the full benchmark for gestures, pixel checks and shader uniforms.

Repeat on a laptop for hardware timings. Check host page scrolling, sidebar resizing and recovery after tab hiding when integrating the editor.
