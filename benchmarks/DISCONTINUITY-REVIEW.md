# Discontinuity rendering review

The [periodic review](PERIODIC-REVIEW.md) checks mathematical values and
projected symbols. This review also measures what reaches the canvas.

## Coverage

All 19 original equations and their reference points remain required. The
eight additions take the review to 27 plots. WebGL 2 runs at 1× and 2×. At each density the probe checks all plots in the home, odd-size,
even-size and zoomed-out views. It then checks the eight additions plus
Staircase, the implicit circle and the steep line after a fractional pan.

The pan uses the editor controls. Move the graph right by 40 CSS pixels,
zoom in three times, then move it left by 40 pixels. The origin ends up
`40 × 1.25³ − 40 = 38.125` CSS pixels to the right. This lands between
device pixels at both densities.

| New input | What the graph should show |
| --- | --- |
| Sawtooth | Both ramps, no vertical segment at a reset, open at 1 and filled at −1 |
| Alternating steps | Horizontal branches, open at −1 and filled at 1 at both even and odd integers |
| Repeating triangles | Unmarked corners at (0, 1) and (2, −1) |
| `y = step(0.5,fract(x))` | Falling jump at 0, rising jump at ½ |
| `y = x < 0.25 ? -1 : 1` | An open point at (¼, −1) and a filled point at (¼, 1) |
| `y = (x-1)^4/(x-1)^4` | A horizontal line with a single open point at (1, 1) |
| `y = sqrt(-(x-1)^2)` | Exactly one allowed input and one filled point at (1, 0) |
| `(y-x)^2=0` | The entire line y = x, including the origin |

The Node checks use the original equation at included and excluded inputs.
The browser
checks look for the stroke within 2 CSS pixels of a required point and
reject ink within 1.5 pixels of a clear point. On the home and panned
views, the probe compares marker visibility on and off at 18 locations.
A ring needs a clear center and ink on four sides. A dot needs a filled
center and added area. The two triangle corners must remain unchanged.

## Historical comparison before the WebGL 2 migration

[Development run 54](https://github.com/Ravtsar1/CartesGraph/actions/runs/53284584574)
ran in headless Chrome on Linux with SwiftShader for WebGL 2. This is an
accuracy check. Timings from the run do not represent hardware GPU performance.

| Check | Observed across both renderers and both densities |
| --- | --- |
| Original 19 plots | All 304 plot and view combinations passed |
| Clear points, including jump gaps | 1,300 of 1,300 clear |
| Required stroke or endpoint locations | 1,650 of 1,700 present |
| Marker checks, including the two unmarked corners | 64 passed, 80 missing symbols |
| PNG comparisons against the displayed canvas | 28 of 28 identical |

Two failure patterns account for the open items.

1. **Canvas 2D loses the repeated line.** The expression `(y-x)^2` touches
   zero without changing sign. The software contour search discarded the
   cells. It missed all five points at x = −1, −½, 0, ½ and 1 in each of
   five views at both densities. The unmarked path test also recorded zero
   segments. WebGL 2 reached every point. A missing WebGL point fails the
   regression test. The retired Canvas 2D trace needs no further work.
2. **Three inputs have no endpoint symbols.** Sawtooth lacks two, Alternating
   steps lacks four, and the nested step lacks four at the tested positions.
   The same ten absences occur in two views at two densities in both engines,
   for 80 observations. A malformed visible marker or a false bridge fails
   the review even for these cases. Staircase, the shifted jump, isolated
   point and repeated hole passed. The triangle corners remained continuous.

That run reported **90 known gaps** because it groups the 50 missed trace
points by their ten affected views and counts each of the 80 absent symbols.
The [periodic review](PERIODIC-REVIEW.md) uses a different set of inputs
and counts each symbolic coordinate once. Keep those totals separate.

## Run the current WebGL 2 review

From the repository root in PowerShell, run the equation tests and the
pixel checks. Use your Chrome executable if it is installed elsewhere.
The editor loads p5.js from the repository.

```powershell
node --test tests/plot-review.test.js tests/periodic.test.js
$env:CHROME_BIN = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
node benchmarks/run.js --review
```

The runner prints a temporary directory. Open `gpu.webp` for the home crops,
`gpu-1x.json` and `gpu-2x.json` for the measurements, and `gaps.json` for
outstanding marker checks. The current baseline has ten missing symbols
in each of two views at two densities, for 40 observations.
All stroke locations are mandatory, including the repeated line. Use
`node benchmarks/run.js --review --strict` to require every symbol too.
