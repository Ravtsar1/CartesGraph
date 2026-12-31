# CartesGraph projects

Open [the editor](Editor/index.html), then use **Projects** for an example or **Open** for a local file. Dropping one file onto the editor also works. **Quick examples** changes just the selected formula or appends a layered preset. Both quick actions keep the camera where it is.

## Saving and recovering work

**Save a copy** downloads a new editable `.cartes` file. Check the destination and choose **I saved the file** only after the browser finishes. A download request alone leaves the yellow dot and unsaved-change warning in place. Choosing **Keep unsaved** or pressing Escape keeps editing the same graph. **Save PNG** saves an image.

The editor validates the whole file and prepares each curve before replacing the current rows. An invalid equation, an unsupported version or a renderer error leaves the current project intact. If a replacement would discard edits, choose **Keep editing**, **Save a copy** or **Discard and open**. Saving stops the pending replacement. Open the other project again when ready.

After a short pause, edits are backed up to this browser's local storage, including unfinished formulas. After reopening the editor, use **Projects** to find drafts by name and time. Recovery opens an unsaved copy so the original draft remains available. Use **Delete** to remove a draft you no longer need. Confirming a download, reverting all edits or explicitly discarding the current changes clears the active backup.

Each opening has its own storage key. Two files named `Untitled` do not overwrite one another. Drafts stay on the device and are accessible to other pages on the same origin. They can disappear if browser data is cleared. Storage may be blocked, full or scoped differently when opening a local HTML file. Check **Projects** for warnings. Use a downloaded copy for moving between browsers or for long-term storage.

## File format, version 1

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
| `title`, `name`, `source` | Nonblank single lines of at most 80, 160 and 4096 UTF-16 code units respectively. Each source must compile in the equation language, including hidden rows. |
| `view` | The camera center coordinates `x` and `y` are within ±1 billion. The shorter visible span is between 0.000001 and 100000 graph units. Grid and endpoint markers are booleans. |
| `layers` | 1 through 32 rows in drawing order. The last row appears in front. |
| `color`, `visible` | Six hexadecimal digits after # and a boolean. |
| `lineWidth`, `opacity` | 1 to 4 pixels in quarter-pixel steps and 0 to 100 in whole percentages. |
| `glow`, `radius` | 0 to 100 in steps of 5 and 3 to 18 whole pixels. |

Layout, selected row, search filters and recovery keys stay outside the file. The editor never imports JavaScript, custom shader code or renderer resources. Some expressions require WebGL 2.

## Compatibility

The [original Beats file](Examples/Physics/Beats.cartes) is a compatibility fixture. Current files use the same version as the offline prototype. Changing `version` to `2` should produce an unsupported-version error and leave the current graph intact.

Future variables, programs, fields, controls or animation data will require a new version with an explicit conversion from version 1. Keep existing source strings, styles and draw order intact, initialize only the new fields, and run the example round trips in [the project tests](tests/projects.test.js). Older readers must reject unsupported versions to avoid silently dropping data.
