# Periodic and nested equations

Baseline at `d9cc0e4` on development, using Node 20.13.1. The four named
equations come from Quick examples. The review checks the JavaScript
evaluator, the symbolic domain and the coordinates returned by
`Endpoints.find`. A missing symbol counts one dot or ring at one tested
input. These counts say nothing about the pixels of the underlying curve.

Run from the repository root.

```powershell
node benchmarks/periodic-review.js
node benchmarks/periodic-review.js --details
node --test tests/periodic.test.js
```

Use `node benchmarks/periodic-review.js --strict` to require full resolution.
It exits with code 1 on this baseline. The ordinary checks allow unresolved
cases and two known value errors. They reject new value errors, mismatched
side samples, unexpected markers, incorrect solved answers and regressions
in the three solved controls. A future fix can pass without retaining a
known failure.

## Expected behavior and measured gaps

For integer `k`, read each triple as **left limit, value at x, right limit**.
A dash means the value is excluded or the indicated limit does not exist.
At jumps the middle value gets a filled dot. Each distinct finite limit
different from the value gets a hollow ring. A continuous corner gets neither.
An excluded input with two equal finite limits gets one ring.

The input set is **all real x** except where the table says otherwise.
Each row uses `k = -2, -1, 0, 1, 2` where applicable. For Alternating steps,
`s = (-1)^k`. The last column counts missing symbols across the tested inputs.

| Quick example | Boundary x | Expected triple | Symbolic result | Missing |
| --- | --- | --- | --- | ---: |
| Staircase · `floor(x)` | k | (k−1, k, k) | Solved | 0 |
| Sawtooth · `2*fract(x)-1` | k | (1, −1, −1) | Unresolved | 10 |
| Alternating steps · `2*step(0,sin(pi*x))-1` | k | (−s, 1, s) | Unresolved | 10 |
| Repeating triangles · `abs(mod(x,4)-2)-1` | 4k and 4k+2 | (1, 1, 1) and (−1, −1, −1) | Unresolved | 0 |

**Alternating steps has a separate value error.** At every integer,
`sin(πk) = 0` and `step(0,0) = 1`. The evaluator gave `1, -1, 1, 1, -1`
at the five integers in order. At −1 and 2, floating-point sine is slightly
negative. The expected dot stays at 1 and the ring stays at −1 regardless
of parity. A threshold rule must distinguish exact zeros from nearby
negative values.

| Other equation | Boundary x | Expected triple | Symbolic result | Missing |
| --- | --- | --- | --- | ---: |
| `fract(x)` | k | (1, 0, 0) | Solved | 0 |
| `floor(x-0.5)` | k+½ | (k−1, k, k) | Unresolved | 10 |
| `fract(-x)` | k | (0, 0, 1) | Unresolved | 10 |
| `2*fract(3*x-1)-1` | k/3 | (1, −1, −1) | Unresolved | 10 |
| `step(0.5,fract(x))` | k and k+½ | (1, 0, 0) and (0, 1, 1) | Unresolved | 20 |
| `floor(x)+fract(x)` | k | (k, k, k) | Unresolved | 0 |
| `mod(x,2)` | 2k | (2, 0, 0) | Unresolved | 10 |
| `x%2` | 2k | (2, 0, 0) | Unresolved | 10 |
| `mod(-x,2)` | 2k | (0, 0, 2) | Unresolved | 10 |
| `mod(x,-2)` | 2k | (0, 0, −2) | Unresolved | 10 |
| `(x^2-1)/(x-1)`, x ≠ 1 | 1 | (2, —, 2) | Solved | 0 |
| `mod(x,x-1)`, x ≠ 1 | 1 | (0, —, 0) | Unresolved | 1 |
| `fract(1/x)`, x ≠ 0 | 1/k for k ≠ 0, and 0 | (0, 0, 1) and (—, —, —) | Unresolved | 8 |

## How to read the results

- **Composition.** Writing `fract(u) = u - floor(u)` gives the reset at each
  integer. A decreasing input reverses the sides. Scaling the output
  transforms all three values. Adding `floor(x)` back cancels the jump.
- **Thresholds.** The nested step switches on at each half integer and
  off at the next integer. Both families matter, including negative inputs.
- **Modulo.** Use `u - v*floor(u/v)`. At a triangle reset, the remainder
  jumps from 4 to 0, but both give 1 after the absolute value and shift.
  At the excluded input 1 in `mod(x,x-1)`, the magnitude is bounded by
  `abs(x-1)`, so the two limits are zero. Only this hole is checked for
  the variable divisor.
- **Unsupported control.** Each nonzero reciprocal reset is locally
  decreasing. At zero, `x = 1/(n+c)` approaches zero from either side as
  the integer n tends to positive or negative infinity. Choosing c = ¼
  or ¾ gives two different limiting values on each side. Leave zero
  unmarked even if the nonzero resets become supported.

Across **17 equations and 87 boundary inputs**, 14 domains were unresolved,
2 center values differed and 119 of 140 expected symbols were absent.
The missing symbols comprise 59 dots and 60 rings.
The three controls supplied all 21 of their symbols. No unexpected symbols
appeared at the tested coordinates. All 172 samples at `x ± h`, with
`h = 3 * 2^-20`, fell within `7h` of the finite limits. The tolerance covers
the largest local slope (6). No side samples were used to infer a limit
or decide membership. The projection check isolates each center column
at 100 vertical CSS pixels per unit. It does not assess zoom, overlap
suppression, fragment shaders or exported images.
