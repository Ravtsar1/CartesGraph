# Examples

For editable equations, open the [CartesGraph editor](../Editor/index.html) directly and choose a topic under **Quick examples**. The **Piecewise** topic includes five curves. **Layered graphs** adds two or three styled equations at a time. The **Functions** tab has a runnable example for each built-in.

## Editable projects

Choose **Projects** in the editor or use **Open** to load a downloaded file from this folder. Both routes use the same reader. A full project brings its own equations, styles and view. When the current graph has unsaved edits, choose whether to keep editing, save a copy or discard the edits.

| Project | Try this |
| --- | --- |
| [Unit circle](Mathematics/UnitCircle.cartes) | Change the right side from 1 to 4 to double the radius. Zoom out if the larger circle crosses the frame. |
| [Line and parabola](Mathematics/LineAndParabola.cartes) | Start with two crossings. Change the line to `y = x - 2.25` for one tangency, then `y = x - 3` for no intersections. |
| [Circle study](Mathematics/CircleStudy.cartes) | Reveal the hidden tangent and compare it with the secant. |
| [Beats](Physics/Beats.cartes) | Increase both frequencies by the same amount and watch the envelopes stay in place. |
| [Standing waves](Artistic/StandingWaves.cartes) | Change the level of one contour or hide a layer. |

Use **Save a copy** to keep your edited version. Opening the built-in starter again restores its original settings. See the [file and recovery guide](../PROJECTS.md).

## Updating the gallery

Edit the subject's `.cartes` file here. For a new starter, add a button in [the editor](../Editor/index.html) under `#starters`. Give it a thumbnail, the exact project title, a short hint and a `data-project` path relative to this folder. Run these commands from the repository root.

```sh
node Editor/standalone.js --sync-projects
node --test tests/projects.test.js
```

Commit the file and the generated [offline data](../Editor/ProjectExamples.js) together. The build checks that the embedded copies match. Local pages and portable builds can then open the gallery without a network request.

## Reuse

These starter projects use the [MIT License](LICENSE.txt). Keep the notice with copies or substantial portions. Your own material remains yours.

The five JavaScript sketches and their shader moved to [Demos](../Demos/README.md). Use the same filenames under /Demos/ when updating local bookmarks. Direct links to the former sketch paths need updating.
