// Build a portable copy from the same files as the source editor.
// node Editor/standalone.js path/to/p5.min.js path/to/p5/license.txt output.html
const {readFileSync, writeFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {createHash} = require("node:crypto");
const read = path => readFileSync(resolve(__dirname, path), "utf8");

function bundle(p5, license) {
    const hash = createHash("sha256").update(p5).digest("hex");
    if (hash !== "2fee13caa878c2350ae3923af75be5148dad7fc066ce53e837fd26a25dcb553c") {
        throw Error("Expected the unmodified p5.min.js v1.9.3 distribution.");
    }
    if (!license.includes("GNU LESSER GENERAL PUBLIC LICENSE") || !license.includes("Version 2.1")) {
        throw Error("Supply the p5.js LGPL 2.1 license.");
    }
    const font = readFileSync(resolve(__dirname,"../Simulator/assets/Inconsolata.otf")).toString("base64");
    const css = read("editor.css").replace("../Simulator/assets/Inconsolata.otf", "data:font/otf;base64,"+font);
    const notices = read("../LICENSE") + "\n\nInconsolata\n" + read("../Simulator/assets/SIL Open Font License.txt") + "\n\np5.js 1.9.3, unmodified\n" +
        "https://github.com/processing/p5.js/tree/v1.9.3\n" + license;
    const html = read("index.html")
        .replace('<link rel="stylesheet" href="editor.css">', () => "<style>" + css + "</style>")
        .replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
            if (src === "https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.9.3/p5.min.js") {
                return '<script src="data:text/javascript;base64,' + p5.toString("base64") + '"></script>';
            }
            if (!/^[./\w-]+\.js$/.test(src)) throw Error("Unexpected script dependency");
            return "<script>\n" + read(src).replace(/<\/script/gi, "<\\/script") + "\n</script>";
        })
        .replace("</form>", () => "<details><summary>Licenses</summary><pre style='white-space:pre-wrap'>" +
            notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") + "</pre></details></form>");
    return html;
}

if (require.main === module) {
    const [script, license, out] = process.argv.slice(2);
    const html = bundle(readFileSync(script), readFileSync(license, "utf8"));
    writeFileSync(out, html, {flag:"wx"});
}
module.exports = {bundle};
