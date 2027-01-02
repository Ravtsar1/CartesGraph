# Comparing WebGL 2 equation renderers

3 January 2027 · [Chrome run](https://github.com/Ravtsar1/CartesGraph/actions/runs/53334270182) · [All measurements](layers-2027-01-03.json) · [Implementation](../ARCHITECTURE.md#comparing-layer-programs)

Keep **Individual** as the default. It had the lowest warm median in 18 of 24 trials, including all 12 without glow. **RGBA ×4** led in five trials with glow. **Single shader** led once, with four glowing sines at 1×. Small differences warrant repeat measurements. Chrome used a software renderer on a shared Linux runner. Results on an actual graphics card could differ considerably.

The largest gain for RGBA ×4 was the 32-layer glowing scene at 2×. Its median dropped from 543.7 to 461.4 ms, about 15%. Single shader reduced 96 draws to 18 but took 1143.85 ms. One program can still execute a large field switch for every pixel and every sample of the contour search. In **Woven petals**, the expensive trigonometric fields outweighed any saving from shared blur. The isolated coverage measurements below support that explanation. A native GPU profile is needed to separate branching, register pressure and bandwidth.

## Try it on your own hardware

Open [the editor](../Editor/index.html) from a local checkout. Choose **Projects → Woven petals** or **Sine ribbons**. Try the selector in the bottom bar to pan, zoom and edit in each mode. Choose **Compare**. Save the PNGs and JSON before switching to **Compare without glow**. Close the dialog to stop or restore the view. You can repeat this with your own graph. View the same project at the same size and browser zoom for each run. The selector resets on reload. Files and drafts store no rendering preference.

**Individual** validates and draws each visible equation independently. **Single shader** uses one generated fragment program for all active fields. Without glow or visible endpoints it draws them directly in one pass. With either effect it writes coverage into multiple RGBA8 targets, paging as necessary. **RGBA ×4** groups consecutive rows into four-channel coverage textures. Both grouped modes share horizontal blur and vertical blur plus compositing within compatible runs. Mixed radii can add draws. Copying the current display before a glowing run preserves intermediate color clipping. Texture copies are counted separately. No path uses Canvas 2D for equation rendering.

## Warm frames

Each cell is **median / p95 in milliseconds**. Lower is faster. Gallery scenes use their actual saved layers. The other scenes use a deterministic series of shifted sine waves. Reference PNGs from Individual with project glow at 1× follow.

![Woven petals](WovenPetals-1x.png) ![Sine ribbons](SineRibbons-1x.png)

### 1× · 160 × 96 pixels

| Scene | Glow | Individual | Single shader | RGBA ×4 |
| --- | --- | ---: | ---: | ---: |
| Offset sines (1) | Off | 1.8 / 6.5 | 3.45 / 8.4 | 4 / 9.1 |
| Offset sines (1) | On | 3.2 / 8.1 | 6.6 / 11.4 | 6.6 / 12 |
| Offset sines (4) | Off | 6.95 / 12.7 | 9.4 / 15 | 11 / 17.4 |
| Offset sines (4) | On | 14.3 / 17.3 | 13 / 18 | 15.05 / 18.9 |
| Woven petals (8) | Off | 23.85 / 27.5 | 106.1 / 115.1 | 64.95 / 75.4 |
| Woven petals (8) | On | 36.6 / 42.6 | 119.2 / 127.7 | 81.8 / 83.8 |
| Sine ribbons (9) | Off | 24.1 / 32.1 | 53.1 / 60.2 | 42.75 / 47.3 |
| Sine ribbons (9) | On | 48.75 / 58.2 | 66.8 / 85.2 | 49.25 / 57.4 |
| Offset sines (16) | Off | 30.6 / 37.4 | 69.6 / 74.1 | 45.05 / 51.5 |
| Offset sines (16) | On | 51.15 / 55.9 | 84.15 / 86.4 | 54.1 / 62.9 |
| Offset sines (32) | Off | 59.45 / 65.8 | 234.2 / 241.1 | 83.95 / 89.6 |
| Offset sines (32) | On | 107.55 / 117.5 | 279 / 287.1 | 99.4 / 103.2 |

### 2× · 320 × 192 pixels

| Scene | Glow | Individual | Single shader | RGBA ×4 |
| --- | --- | ---: | ---: | ---: |
| Offset sines (1) | Off | 16.45 / 28.6 | 34.15 / 57.9 | 37.2 / 82.2 |
| Offset sines (1) | On | 38.45 / 62.3 | 49.6 / 52.8 | 50.3 / 53.6 |
| Offset sines (4) | Off | 64.65 / 109.9 | 80.3 / 86.8 | 83.7 / 88 |
| Offset sines (4) | On | 97.5 / 160.6 | 97.5 / 101.1 | 96.25 / 99.9 |
| Woven petals (8) | Off | 96.6 / 148.5 | 412 / 439.8 | 253.95 / 276.6 |
| Woven petals (8) | On | 176.1 / 201.8 | 444.5 / 471 | 269.85 / 295.7 |
| Sine ribbons (9) | Off | 94.85 / 114.9 | 183.8 / 206.7 | 135.75 / 157.9 |
| Sine ribbons (9) | On | 187.25 / 320.1 | 266.2 / 305.8 | 183.95 / 205.9 |
| Offset sines (16) | Off | 128.9 / 180.6 | 276 / 295.9 | 190.15 / 208.5 |
| Offset sines (16) | On | 255.9 / 319 | 359.95 / 373.1 | 241.65 / 255.5 |
| Offset sines (32) | Off | 254.85 / 302.4 | 922.75 / 942.5 | 351.1 / 382.5 |
| Offset sines (32) | On | 543.7 / 657 | 1143.85 / 1184.8 | 461.4 / 470.9 |

## Where the time went

The following diagnostic uses 32 glowing layers at 2×. The last three columns are isolated draws with a one-pixel synchronization after each one. They include readback overhead. Submit is the warm median time inside the renderer before the final pixel read. It includes JavaScript state changes, driver calls and any earlier blocking on queued work. It overlaps those stages. These values cannot be added together to recover the frame time.

| Mode | Draws | Color copies | Submit, ms | Coverage, ms | Horizontal blur, ms | Vertical blur and blend, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Individual | 96 | 0 | 481.7 | 102.9 | 176.6 | 215.8 |
| Single shader | 18 | 8 | 24.65 | 981 | 88.6 | 99 |
| RGBA ×4 | 24 | 8 | 46.9 | 322.8 | 110.9 | 93.8 |

The original renderer spent the most time on the final blend and vertical blur, followed by horizontal blur and then coverage in this scene. In both grouped modes, coverage was the largest cost by a wide margin. On Woven petals at 2× it took 50.1, 392 and 228.4 ms respectively. Reducing shader work during evaluation is the priority for grouped modes.

## First draw and editing

These are single observations in ms for the same 32-layer 2× scene with glow. All modes keep independent validated row programs available for recovery. The first draw includes setup after those programs exist. The edit changes the first equation by adding 0.001 and waits for a finished frame. Group times include generating GLSL and checking link status. Drivers can defer additional work until drawing.

| Mode | First draw | First group setup | Edited row setup | Edited group setup | Edit to finished frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Individual | 536 | 0 | 22.8 | 0 | 599.3 |
| Single shader | 1412.7 | 27.9 | 24 | 5.2 | 1354 |
| RGBA ×4 | 1165.9 | 55.2 | 46.9 | 0.9 | 549.5 |

An edit relinked one group for either experiment. For Single shader that includes all equations. For RGBA ×4 it includes at most four. No warm camera move relinked a program. The first trial exposed errors up to 39/255 with overlapping glow. After clamping between rows, the maximum observed difference across all reference views was 1/255 in any RGB channel. Mixed-radius scenes with symbols, reversed or omitted rows, vertical tails and a grid lookup matched exactly at both densities. No fallback occurred in the matrix. The original renderer is a visual reference, so equal images can still share unresolved symbolic markers.

## Reproduce

Use Node.js and Chrome. Run `node benchmarks/run.js --layers` with `CHROME_BIN` set to Chrome's executable path if needed. The runner prints the temporary directory containing the 72 PNGs and two JSON reports. The gallery project and timings are local. The editor never uploads your project. CI runs the opt-in check on a development push tagged `[layers]`.

The automated run used headless Chrome 159, ANGLE Vulkan SwiftShader and a 160 × 96 CSS pixel canvas. Each mode had a setup draw, two warm-ups and 12 matched pan and zoom frames. Grid and marker overlays were off for timings. The reference image used the unchanged camera. The order was Individual, Single shader, RGBA ×4. The editor button uses your actual view, 20 warm samples and your grid and marker choices. Each timed render waits for a one-pixel read. Pauses between frames, labels and PNG encoding are outside the timed interval. These are synchronized frame times. They cannot predict interactive FPS. P95 uses the nearest rank, which is the maximum of 12 for this run.

The JSON includes browser and renderer, physical dimensions, draw counts, mode setup, edits, isolated stages and mean, maximum and over-three RGB differences. The CPU submission figure is a proxy for state overhead. Direct CPU-only and hardware GPU counters remain open for the hardware pass.
