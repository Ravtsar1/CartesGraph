# CartesGraph projects

Open [the editor](Editor/index.html), then use **Projects** for an example or **Open** for a local file. Dropping one file onto the editor also works. The [project gallery](Examples/README.md) and files on disk use the same reader, validation and unsaved-changes prompt. **Quick examples** changes just the selected formula or appends a layered preset. Both quick actions keep the camera where it is.

## Saving and recovering work

**Save a copy** downloads a new editable `.cartes` file. Check the destination and choose **I saved the file** only after the browser finishes. A download request alone leaves the yellow dot and unsaved-change warning in place. Choosing **Keep unsaved** or pressing Escape keeps editing the same graph. **Save PNG** saves an image.

The editor validates the whole file and prepares each curve before replacing the current rows. An invalid equation, an unsupported version or a renderer error leaves the current project intact. If a replacement would discard edits, choose **Keep editing**, **Save a copy** or **Discard and open**. Saving stops the pending replacement. Open the other project again when ready.

After a short pause, edits are backed up to this browser's local storage, including unfinished formulas. After reopening the editor, use **Projects** to find drafts by title, time and equation preview. Check the last local save time there while editing. If another tab changes a listed draft, select it again to open the updated version. Recovery opens an unsaved copy so the original draft remains available. Use **Delete** to remove a draft you no longer need. Confirming a download, reverting all edits or explicitly discarding the current changes clears the active backup.

Each opening has its own storage key. Two files named `Untitled` do not overwrite one another. Drafts stay on the device and are accessible to other pages on the same origin. They can disappear if browser data is cleared. Storage may be blocked, full or scoped differently when opening a local HTML file. Check **Projects** for warnings. The 256 KiB limit applies to each project. The browser controls the total storage available. If a write fails, the earlier backup can be out of date. Check the warning under **Projects** and save a copy to disk.

## File format, version 1

The [version 1 JSON Schema](schemas/cartes-v1.schema.json) describes the structure for tools that read or produce projects. The editor additionally checks the encoded byte size, formula syntax and renderer support. JSON Schema counts Unicode code points. The editor checks text lengths in UTF-16 code units, so a character represented by a surrogate pair uses two units.

The extension is `.cartes` and the contents are UTF-8 JSON. A `.json` file is accepted only with the same structure. The maximum file size is 256 KiB. Here is a complete example.

```json
{
  "format": "CartesGraph",
  "version": 1,
  "title": "Unit circle",
  "view": {"x": 0, "y": 0, "span": 6, "grid": true, "markers": true},
  "layers": [{
    "name": "Circle",
    "source": "x^2 + y^2 = 1",
    "color": "#ffe633",
    "visible": true,
    "lineWidth": 2,
    "opacity": 100,
    "glow": 80,
    "radius": 9
  }]
}
```

| Field | Rules |
| --- | --- |
| `format`, `version` | Exactly `"CartesGraph"` and the number `1`. All fields are required. Unknown fields are rejected. |
| `title`, `name`, `source` | Nonblank single lines of at most 80, 160 and 512 UTF-16 code units respectively. Each source must compile in the equation language, including hidden rows. |
| `view` | The camera center coordinates `x` and `y` are within ±1 billion. The shorter visible span is between 0.000001 and 100000 graph units. Grid and endpoint markers are booleans. |
| `layers` | 1 through 32 rows in drawing order. The last row appears in front. |
| `color`, `visible` | Six hexadecimal digits after # and a boolean. |
| `lineWidth`, `opacity` | 1 to 4 pixels in quarter-pixel steps and 0 to 100 in whole percentages. |
| `glow`, `radius` | 0 to 100 in steps of 5 and 3 to 18 whole pixels. |

The parser accepts up to 512 UTF-16 code units and 128 tokens per equation. Local recovery can preserve incomplete input up to 4096 units per row. Fix errors before exporting a project. Draft data uses a separate browser record and does not change the version 1 file format.

Layout, selected row, search filters and recovery keys stay outside the file. The editor never imports JavaScript, custom shader code or renderer resources. Some expressions require WebGL 2.

## Compatibility and future features

The [original version 1 file](tests/fixtures/Beats-v1.cartes) checks compatibility with older downloads. The [project tests](tests/projects.test.js) import it into live editor rows and export it again. Every field must survive, including layer order and styling. The tests also set `version` to `2` and add an empty variables list. The current reader must report an unsupported version and leave the previous project unchanged. Run `node --test tests/projects.test.js` from the repository root.

Keep version 1 files unchanged. When a new feature requires a new file version, validate the original document under its own rules, copy the existing fields and initialize the new fields with inactive defaults. Validate the result before creating any rows. Keep the old fixture in the tests and compare the original fields after conversion. Older readers should reject unknown versions to prevent edits from silently losing information.

These are proposed extension points for a future version. They are outside the version 1 schema.

| Feature | Data to carry | Starting state for an older graph |
| --- | --- | --- |
| Variables | Stable identifiers, names and numerical values | No variables |
| Program drafts | Source text and language version, with explicit layer references | Keep every existing row in equation mode |
| Fields | Field expression, levels and color settings | No field layers |
| Controls | A reference to a variable, minimum, maximum and step | No controls |
| Animation | Target identifiers, time range, rate and keyframes | No tracks and playback stopped |

Keep machine-specific GPU resources, executable scripts and local backup keys out of exported projects.
