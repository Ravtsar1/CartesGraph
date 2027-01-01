# Domains and endpoint markers

Open **Quick examples → Domains and poles**. Pick **Removable hole**, then **Complete line**. They follow the same line, but only the first excludes (1, 2). Expand **Domain** below the equation to see why.

The **two-circle button** below the grid control turns both kinds of marker on or off for all equations and the saved PNG. Markers start on. Hover over the button or focus it with Tab to see the warning. Follow **Domain documentation** for the offline guide. You can also open the guide from any Domain line or Help. Press Escape to close it.

## What the symbols tell you

| What you see | What you can conclude |
| --- | --- |
| Filled dot | The original formula includes this endpoint, jump value or isolated point. |
| Hollow circle | A finite one-sided limit is excluded at that location. The same input may still have a different, filled value. |
| No symbol | Check the Domain line. The curve might be continuous, run to infinity, have an unresolved limit or have markers hidden at this scale. |
| A line through a suspected gap | Pixels alone cannot establish whether that input belongs to the graph. |

For `y = x < 0 ? -1 : 1`, **every real x is allowed**. At x = 0 the left branch approaches −1, so (0, −1) is hollow. The right branch includes zero, so (0, 1) is filled. Change `<` to `<=` to swap them.

## Read the result before trusting a plot

| Domain line | Meaning | Example |
| --- | --- | --- |
| A set of inputs | The symbolic rules determined membership for the original expression. Expand the row for marker details. | `sqrt(4-x^2)` gives −2 ≤ x ≤ 2. |
| A set and **Limit unresolved** | Membership is known. At least one boundary lacks a supported limit calculation. The editor skips markers there. | `sin(1/x)` excludes 0. Its values oscillate without a finite limit. |
| **Unresolved** | A necessary restriction exceeds the solver. The editor skips all endpoint markers on this row. | `1/(x+sin(x))` needs a zero rule for a sum involving sine. |
| **Implicit relation** | There is no supported single input and output. | `x^2 + y^2 = 4` |
| **WebGL only** | The expression uses shader operations outside the scalar solver. | `y = dFdx(x)` |

**Unresolved** is different from **No real inputs**. The latter means the solver established that every input fails a restriction, as in `ln(-x^2)`. An unsupported expression may still draw correctly. A failed edit keeps the previous valid plot on screen and hides its domain report until the expression is restored or corrected.

Read ℤ as the integers, ∉ as “is not in” and ∪ as “or”. Brackets include an endpoint and parentheses exclude it. For example, `sqrt(x^2-4)` allows (−∞, −2] ∪ [2, ∞).

## Rules for scalar expressions

A name in the Functions tab tells you that the editor accepts a call. **Its role in the formula determines which symbolic rules are needed.** For example, `sin(x)` accepts all real x. The denominator in `1/sin(x)` also requires finding every zero of sine. The current solver handles the special denominator `sin(pi*x)`, but leaves `1/sin(x)` unresolved.

The rules below cover explicit `y = f(x)`, `x = f(y)`, reversed equalities and bare expressions of x. For the sideways form, read y as the input. Each argument must itself have a supported domain.

| Operation or scalar function | What the solver establishes |
| --- | --- |
| Numbers, the input, `pi`, `tau`, `e` | No restriction by themselves. Decimal literals are reduced to exact fractions. A decimal approximation of π cannot trigger a π identity. |
| Addition, subtraction, multiplication | Both operands must be defined. |
| Division | Both operands must be defined and the denominator must be nonzero. Zeros can be found for supported polynomials, factored products, rational forms and certain wrappers such as absolute value and square root. |
| `sin`, `cos`, `atan` with one argument, `sinh`, `cosh`, `tanh`, `asinh`, `radians`, `degrees` | Preserve the domain of the argument. Angles use radians for the trig functions. |
| `abs`, `exp`, `exp2`, `cbrt` | Preserve the argument's domain. Use `cbrt(x)` for a real cube root at negative x. |
| `min`, `max`, `hypot` | Both scalar arguments must be defined. |
| `sqrt` | Argument ≥ 0. |
| `inversesqrt`, `log`, `ln`, `log2`, `log10` | Argument > 0. |
| `asin`, `acos` | Argument in [−1, 1]. |
| `atanh`, `acosh` | Argument in (−1, 1) for atanh, or ≥ 1 for acosh. |
| `pow` and `^` | Integer exponents allow signed bases. Negative powers exclude zero. A noninteger rational exponent requires a nonnegative base, strictly positive for a negative exponent. A positive rational constant base allows a variable exponent, as in `3^x`. The editor treats an exponent of zero as 1 wherever both operands are defined. |
| `sign`, `step`, comparisons, logical operators, `?:` | Supported polynomial comparisons select each branch and its boundary value. For step, equality selects 1. Logical conditions short-circuit. All branches must be analyzable even when some are unreachable. |

### Special forms

| Exact form | Result and limits |
| --- | --- |
| `tan(x)` | Excludes π/2 + kπ for every integer k. These are poles. |
| `floor(x)`, `ceil(x)`, `trunc(x)`, `fract(x)` | All real inputs. Integer jumps get separate values on the two sides. Truncation has no jump at zero. |
| `sin(u)/u` | For matching expressions with supported zeros and a vanishing argument, the finite limit is 1. Try `sin(abs(x-1))/abs(x-1)`. |
| `sin(n*pi*x)/sin(pi*x)` | For an integer multiplier n, exclude every integer k. The limit is n times (−1) raised to (n−1)k. For n = 2, circles alternate between 2 and −2. |
| Other quotients over `sin(pi*x)` | If the numerator's domain is known, exclude the integers from it. A nonzero rational constant numerator gives poles. Other limits may be unresolved. |
| `exp(ln(x))` | x > 0. The limit from the right is 0, so the origin is hollow. |

Direct tangent, integer jumps and the sine-denominator rules apply to the whole expression. A shift, a nested call or an algebraically equivalent rewrite can fall outside these rules. For example, `floor(2*x)` and `tan(x+1)` are unresolved.

### Accepted calls outside the symbolic rules

These functions may be useful for drawing. Their presence can leave the domain unresolved, or require WebGL. The output type must still be suitable for the equation.

| Family | Calls without a general domain rule |
| --- | --- |
| Angles | `atan2`, two-argument `atan` |
| Rounding and interpolation | `round`, `roundEven`, `mod`, `modf`, `clamp`, `mix`, `smoothstep`, `isnan`, `isinf`. The remainder operator `%` also lacks a rule. |
| Geometry | `length`, `distance`, `dot`, `cross`, `normalize`, `faceforward`, `reflect`, `refract` |
| Matrices | `matrixCompMult`, `outerProduct`, `transpose`, `determinant`, `inverse` |
| Vector logic | `lessThan`, `lessThanEqual`, `greaterThan`, `greaterThanEqual`, `equal`, `notEqual`, `any`, `all`, `not` |
| Screen derivatives | `dFdx`, `dFdy`, `fwidth` |
| Bit conversions | `floatBitsToInt`, `floatBitsToUint`, `intBitsToFloat`, `uintBitsToFloat` |
| Packing | `packUnorm2x16`, `unpackUnorm2x16`, `packSnorm2x16`, `unpackSnorm2x16`, `packHalf2x16`, `unpackHalf2x16` |
| Texture reads | `textureSize`, `texture`, `textureProj`, `textureLod`, `textureOffset`, `texelFetch`, `texelFetchOffset`, `textureProjOffset`, `textureLodOffset`, `textureProjLod`, `textureProjLodOffset`, `textureGrad`, `textureGradOffset`, `textureProjGrad`, `textureProjGradOffset`, `texture2D`, `texture2DProj`, `texture2DLod`, `texture2DProjLod` |
| Conversions and vectors | `float`, `int`, `uint`, `bool`, `vec2`, `vec3`, `vec4`, `bvec2`, `bvec3`, `bvec4`, `ivec2`, `ivec3`, `ivec4`, `uvec2`, `uvec3`, `uvec4`. Component selection also leaves the symbolic rules. |
| Matrix constructors | `mat2`, `mat3`, `mat4`, `mat2x2`, `mat2x3`, `mat2x4`, `mat3x2`, `mat3x3`, `mat3x4`, `mat4x2`, `mat4x3`, `mat4x4` |

## How the parser reaches an answer

1. The [compiler](Simulator/equation/Equation.js) keeps the original operations, including every divisor and comparison, before rewriting a formula for rendering. This preserves exclusions such as x = 1 in `(x^2-1)/(x-1)`.
2. The [domain solver](Simulator/equation/Domain.js) collects restrictions. For ordinary boundary comparisons it solves linear and quadratic polynomials with rational coefficients. Real roots must be rational. Negative discriminants and repeated roots are handled directly. For example, `sqrt(4-x^2)` is solved, while `sqrt(2-x^2)` would need irrational endpoints and is unresolved.
3. At each boundary, the first nonzero polynomial term determines the sign on either side. The solver checks the exact boundary separately, including the active branch. This catches the double root in `1/(x-1)^2` even though the denominator never changes sign.
4. For a rational limit, the orders of the numerator and denominator at the boundary determine whether the quotient tends to zero, a finite ratio or infinity. For `(x^2-1)/(x-1)` both orders are one, and the leading coefficients give 2. The original division still excludes the input. Only a finite excluded limit earns a ring.
5. The [display code](Simulator/renderer/Endpoints.js) projects the results to pixels. Panning changes which symbols are visible. It does not search for a hole using nearby samples.

## Remaining limits

- A general expanded polynomial above degree two is outside the root solver. A higher-degree product may work when each factor can be checked separately. Intermediate polynomial degree is capped at 12 and exact fractions have a size limit. Very large expressions can return **Unresolved**.
- General trig equations, many nested restrictions and arbitrary powers such as `x^x` lack rules. A **Limit unresolved** message cannot distinguish an existing limit beyond the rules from a limit that genuinely does not exist.
- Continuous functions at established boundaries and positions on screen use floating-point arithmetic. Pixel sampling, overflow, rounding and closely spaced values can hide detail or make two different values appear equal. The displayed curve remains a numerical rendering, even when domain membership is known.
- Overlapping symbols are suppressed. A row hides all markers if more than 24 would be visible or if a periodic rule would examine more than 48 integer inputs in view. Zoom in or hide overlapping rows. An earlier curve may show through a ring on a later curve.
- Turning markers off changes only the display and PNG. Original domain checks and branch separation remain active.

For reproducible examples, see the [symbolic tests](tests/symbolic.test.js), [projection tests](tests/endpoints.test.js) and [browser pixel checks](benchmarks/plot-probe.js).
