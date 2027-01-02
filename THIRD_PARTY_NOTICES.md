# CartesGraph distribution notes

See the [license guide](LICENSE) for the terms covering our code. Keep each component's notices with it. In the editor, open **Help → Licenses**.

## p5.js 1.9.3

The editor loads [vendor/p5.min.js](vendor/p5.min.js), the unmodified [p5.js 1.9.3](https://github.com/processing/p5.js/tree/v1.9.3) browser build. The five separate JavaScript demos still load it from cdnjs. The standard offline build embeds the unmodified minified runtime. p5.js and its use are covered by the [GNU Lesser General Public License 2.1](licenses/p5-LGPL-2.1.txt).

For a release, provide the notices and LGPL text. Offer the exact library sources, including their upstream notices and build scripts, and the matching CartesGraph build inputs alongside the download. An upstream link identifies the source version. Check the actual distribution package against LGPL sections 4 and 6 before publishing.

### Replace p5.js locally

For a checkout, point the p5.js script tag in [Editor/index.html](Editor/index.html) at a compatible local build. For an offline rebuild, start with a fresh checkout and leave that tag unchanged. From the repository root run

```sh
node Editor/standalone.js path/to/compatible-p5.js licenses/p5-LGPL-2.1.txt LocalCartesGraph.html --local-p5
```

Use a JavaScript browser build compatible with the 1.9.3 interface. Only use code you trust. The local option marks the replacement in Help and skips the stock file checksum. The standard build still requires the exact original file. If redistributing changes to p5.js, identify them and their dates, supply the corresponding modified sources and preserve the upstream terms. Users can modify their copy and debug those modifications.

## Inconsolata

Copyright 2006 Raph Levien. [Inconsolata.otf](Simulator/assets/Inconsolata.otf) and its embedded copy use the [SIL Open Font License 1.1](Simulator/assets/SIL%20Open%20Font%20License.txt). Keep the copyright and font license with the font.

## Developer examples and tools

- The five HTML demos in `Demos/` also load p5.sound from cdnjs. The [p5.js-sound project](https://github.com/processing/p5.js-sound/blob/main/LICENSE) uses MIT, copyright 2014–2015 The Processing Foundation. Preserve those notices if bundling the add-on. The editor does not load it.
- The `hsv2rgb` helper in [mandlebrot.frag](Demos/mandlebrot.frag) matches the function [published by Sam Hocevar](https://stackoverflow.com/a/17897228) under WTFPL.
- [@types/p5 1.7.7](https://www.npmjs.com/package/@types/p5/v/1.7.7) is an MIT development dependency for type information. It is not shipped in the editor. Keep its package notices if distributing it.
