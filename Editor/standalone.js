// Build a portable copy from the same files as the source editor.
// node Editor/standalone.js path/to/p5.min.js licenses/p5-LGPL-2.1.txt output.html [--local-p5]
const {readFileSync, writeFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {createHash} = require("node:crypto");
const read = path => readFileSync(resolve(__dirname, path), "utf8");

function bundle(p5, license, {localP5 = false} = {}) {
    const hash = createHash("sha256").update(p5).digest("hex");
    if (!p5.length) throw Error("Empty p5.js build.");
    if (!localP5 && hash !== "2fee13caa878c2350ae3923af75be5148dad7fc066ce53e837fd26a25dcb553c") {
        throw Error("Expected the unmodified p5.min.js v1.9.3 distribution.");
    }
    if (!license.includes("GNU LESSER GENERAL PUBLIC LICENSE") || !license.includes("Version 2.1") || !license.includes("END OF TERMS AND CONDITIONS")) {
        throw Error("Supply the p5.js LGPL 2.1 license.");
    }
    const font = readFileSync(resolve(__dirname,"../Simulator/assets/Inconsolata.otf")).toString("base64");
    const css = read("editor.css").replace("../Simulator/assets/Inconsolata.otf", "data:font/otf;base64,"+font);
    const runtime = localP5 ? "Local p5.js replacement" : "p5.js 1.9.3, unmodified";
    const notices = [
        read("../LICENSE"), read("NOTICE.txt"), read("LICENSE.txt"), read("../Simulator/LICENSE.txt"),
        "Inconsolata\nCopyright 2006 Raph Levien.\n" + read("../Simulator/assets/SIL Open Font License.txt"),
        runtime + "\n" + license
    ].join("\n\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    const online = /<details id="licenses">[\s\S]*?<\/details>/;
    const page = read("index.html");
    if (!online.test(page)) throw Error("Missing Help license section.");
    const html = page
        .replace('<link rel="stylesheet" href="editor.css">', () => "<style>" + css + "</style>")
        .replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
            if (src === "https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.9.3/p5.min.js") {
                return '<script src="data:text/javascript;base64,' + p5.toString("base64") + '"></script>';
            }
            if (!/^[./\w-]+\.js$/.test(src)) throw Error("Unexpected script dependency");
            return "<script>\n" + read(src).replace(/<\/script/gi, "<\\/script") + "\n</script>";
        })
        .replace(online, () => '<details id="licenses"><summary>Licenses</summary>' +
            '<p>' + runtime + ' and its use are covered by LGPL 2.1. ' +
            '<a href="https://github.com/processing/p5.js/tree/v1.9.3" target="_blank" rel="noopener noreferrer">Upstream source</a></p>' +
            '<pre>' + notices + '</pre></details>');
    return html;
}

if (require.main === module) {
    const [script, license, out, flag] = process.argv.slice(2);
    if (flag && flag !== "--local-p5") throw Error("Unknown option " + flag);
    const html = bundle(readFileSync(script), readFileSync(license, "utf8"), {localP5:flag === "--local-p5"});
    writeFileSync(out, html, {flag:"wx"});
}
module.exports = {bundle};
