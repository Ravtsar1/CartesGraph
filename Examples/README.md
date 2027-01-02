# Examples

For editable equations, open the [CartesGraph editor](../Editor/index.html) directly and choose a topic under **Quick examples**. The **Piecewise** topic includes five curves. **Layered graphs** adds two or three styled equations at a time. The **Functions** tab has a runnable example for each built-in.

## Editable projects

Choose **Projects** in the editor or use **Open** to load a downloaded file from this folder. Both routes use the same reader. A full project brings its own equations, styles and view. When the current graph has unsaved edits, choose whether to keep editing, save a copy or discard the edits.

| Project | Try this |
| --- | --- |
| [Woven petals](WovenPetals.cartes) | Change `1.575` to `1.9` in **Blue** to move one outline outward. Hide the four warm colors to isolate the other set of curves. |
| [Sine ribbons](SineRibbons.cartes) | In **Indigo**, change `1.45` to `2`. Compare its peaks with the other eight curves. |
| [Steps and ramps](StepsAndRamps.cartes) | Hide the steps and compare the sawtooth resets with the continuous triangle corners. All three symbolic reports are still unresolved. |
| [Unit circle](UnitCircle.cartes) | Change the right side from 1 to 4 to double the radius. Zoom out if the larger circle crosses the frame. |
| [Line and parabola](LineAndParabola.cartes) | Start with two crossings. Change the line to `y = x - 2.25` for one tangency, then `y = x - 3` for no intersections. |
| [Circle and lines](CircleAndLines.cartes) | Reveal the hidden tangent and compare it with the secant. |
| [Sum of two sines](SumOfTwoSines.cartes) | Change **Sum** to `y = sin(7*x) + sin(8*x)`. Count the peaks between the two blue curves. |
| [Sine contours](SineContours.cartes) | Change `0.45` to `0.2` in the first equation. Only the yellow contours expand. |

The first two projects open with the grid hidden. Toggle the grid to see the coordinates. Both are still graphs made of editable equations.

Use **Save a copy** to keep your edited version. Opening the built-in starter again restores its original settings. See the [file and recovery guide](../PROJECTS.md).

## Updating the gallery

Keep each `.cartes` file directly in this folder. Name the graph after its curves or equations. Use the hint to suggest one edit the reader can try. For a new starter, add a button in [the editor](../Editor/index.html) under `#starters`. Give it a thumbnail, the exact project title, a short hint and a `data-project` value matching the filename. Run these commands from the repository root.

```sh
node Editor/standalone.js --sync-projects
node --test tests/projects.test.js
```

Commit the file and the generated [offline data](../Editor/ProjectExamples.js) together. The build checks that the embedded copies match. Local pages and portable builds can then open the gallery without a network request.

## Reuse

These starter projects use the [MIT License](LICENSE.txt). Keep the notice with copies or substantial portions. Your own material remains yours.

The five JavaScript sketches and their shader moved to [Demos](../Demos/README.md). Use the same filenames under /Demos/ when updating local bookmarks. Direct links to the former sketch paths need updating.
