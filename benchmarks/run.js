// Run the example pages in isolated headless Chrome processes. No editor or
// simulation code is bundled into the runner. The benchmark is opt-in.
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { createServer } = require("node:http");
const { mkdir, mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");

const root = resolve(__dirname, "..");
const types = { js: "text/javascript", css: "text/css", otf: "font/otf", html: "text/html" };

const pages = ["formulaEx", "Example", "scalarEx", "customShader", "multCanvasEx"];
const original = "7634e9bfd78633b53fb18ac914e7b60edd0c5165";

async function measure(page, variant, density = 1, reviewPlots = false) {
    const editor = page === "editor";
    const projectFiles = editor && variant === "projects";
    const startupFailure = editor && (variant === "no-webgl" || variant === "no-p5");
    const entry = editor ? "/Editor/index.html" : "/Demos/" + page + ".html";
    const profile = await mkdtemp(join(tmpdir(), "cartesgraph-"));
    const resultPath = "/" + randomUUID();
    const downloads = join(profile, "Downloads");
    const server = createServer(async (req, res) => {
        try {
            if (req.method === "POST" && req.url === resultPath) {
                let data = "";
                for await (const chunk of req) data += chunk;
                res.end("ok");
                server.emit("measurement", JSON.parse(data));
                return;
            }
            // Only the test's own export can be read back, under its isolated profile.
            if (projectFiles && req.method === "GET" && req.url === resultPath + "/saved") {
                res.setHeader("Cache-Control", "no-store");
                try {
                    const saved = await readFile(join(downloads, "Sines-7-8.cartes"));
                    res.writeHead(200, {"Content-Type":"application/json"}).end(saved);
                } catch (error) {
                    res.writeHead(error.code === "ENOENT" ? 202 : 500).end();
                }
                return;
            }
            const path = new URL(req.url, "http://localhost").pathname;
            if (path === "/") {
                res.writeHead(200, { "Content-Type": "text/html" }).end(
                    '<!doctype html><iframe width="960" height="540" src="' + entry + '"></iframe>'
                );
                return;
            }
            if (!/^\/(Demos|Simulator|benchmarks|Editor|vendor)\/[\w./-]+$/.test(path) || path.includes("..")) {
                res.writeHead(404).end();
                return;
            }
            // Change only the renderer. Both variants use the same examples and probe.
            let body = variant === "original" && path.startsWith("/Simulator/")
                ? execFileSync("git", ["show", original + ":" + path.slice(1)], { cwd: root })
                : await readFile(join(root, path));
            if (path === entry && editor) {
                const editorProbe = variant==="layers" ? "layers-probe" : startupFailure ? "startup-probe" : projectFiles ? "projects-probe" : "editor-probe";
                const probe = reviewPlots
                    ? '<script src="/benchmarks/plot-cases.js"></script><script src="/benchmarks/plot-probe.js" data-result="' + resultPath + '"></script>'
                    : '<script src="/benchmarks/' + editorProbe + '.js" data-result="' + resultPath + '"></script>';
                body = body.toString().replace("<head>", "<head>" + probe);
                if (variant === "layers") body = body.replace('<script src="editor.js"></script>', "");
                if (variant === "no-p5") body = body.replace('<script src="../vendor/p5.min.js"></script>', "");
            } else if (path === entry) {
                const mode = variant ? "data-paired" : "";
                const probe = `<script src="/benchmarks/probe.js" data-result="${resultPath}" ${mode}></script>`;
                body = body.toString().replace('<script src="/Demos/', probe + '<script src="/Demos/');
            }
            const mime = types[path.split(".").pop()] || "text/plain";
            res.writeHead(200, { "Content-Type": mime }).end(body);
        } catch {
            res.writeHead(404).end();
        }
    });
    let chrome, timer;
    try {
        if (projectFiles) {
            await mkdir(downloads);
            await mkdir(join(profile, "Default"));
            await writeFile(join(profile, "Default", "Preferences"), JSON.stringify({
                download:{default_directory:downloads, prompt_for_download:false, directory_upgrade:true}
            }));
        }
        server.listen(0, "127.0.0.1");
        await once(server, "listening");
        const url = 'http://127.0.0.1:' + server.address().port + '/';
        const args = ["--headless", "--window-size=1100,800", "--force-device-scale-factor=" + density,
            "--no-first-run", "--user-data-dir=" + profile, url];
        if (variant === "no-webgl") args.unshift("--disable-webgl");
        else if (process.env.GITHUB_ACTIONS) args.unshift("--use-gl=angle", "--use-angle=swiftshader");
        chrome = spawn(process.env.CHROME_BIN || "google-chrome", args, { stdio: "ignore" });
        const result = await Promise.race([
            once(server, "measurement").then(([data]) => data),
            once(chrome, "exit").then(([code]) => { throw Error("Chrome exited " + code); }),
            new Promise((_, reject) => {
                const seconds=variant==="layers" ? 220 : editor && variant==="gpu" ? 120 : 90;
                timer = setTimeout(() => reject(Error("No results within "+seconds+" s")), seconds*1000);
            })
        ]);
        const {preview, ...metrics} = result;
        if (variant!=="layers") console.log("WebGL", variant ? page + "-" + variant : page, JSON.stringify(metrics));
        return result;
    } finally {
        clearTimeout(timer);
        if (chrome?.pid && chrome.exitCode === null && chrome.signalCode === null) {
            chrome.kill();
            await once(chrome, "exit");
        }
        server.close();
        await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
}

// A shorter same-host check isolates runner variability. Alternate the order
// across scenes and run each pair back-to-back in fresh Chrome profiles.
async function compare() {
    execFileSync("git", ["cat-file", "-e", original], { cwd: root });
    for (const [index, page] of pages.entries()) {
        const order = index % 2 ? ["current", "original"] : ["original", "current"];
        for (const variant of order) {
            const result = await measure(page, variant);
            assert.deepEqual(result.errors, []);
            assert.equal(result.samples.length, 1);
        }
    }
}

async function run() {
    const failures = [];
    for (const page of pages) {
        try {
            const result = await measure(page);
            assert.deepEqual(result.errors, []);
            assert.equal(result.samples.length, 3);
            const multi = page === "multCanvasEx";
            const size = multi ? [480, 270] : [960, 540];
            assert.deepEqual(result.sizes, Array(multi ? 4 : 1).fill([...size, 1]));
            const expectedLayers = { formulaEx: 3, scalarEx: 2, multCanvasEx: 3 }[page] || 0;
            assert.equal(result.demoUniforms?.length ?? 0, expectedLayers);
            if (expectedLayers) assert.deepEqual(result.resize.map(item => item.density), [1, 2]);
            for (const pair of result.demoUniforms || []) assert.deepEqual(pair, size);
            for (const sample of result.resize || []) {
                const d = sample.density;
                assert.deepEqual(sample.landscape, [480 * d, 270 * d]);
                assert.deepEqual(sample.portrait, [270 * d, 480 * d]);
                assert.deepEqual(sample.offscreen, [120 * d, 90 * d]);
                assert.deepEqual(sample.scale, [120, 120]);
                assert.equal(sample.fixedSpan, 6);
            }
        } catch (error) {
            console.error(page, error.message);
            failures.push(page);
        }
    }
    if (failures.length) throw Error("Check WebGL results for " + failures.join(", "));
}

async function editor() {
    for (const variant of ["no-webgl","no-p5"]) {
        const failure = await measure("editor", variant);
        assert.deepEqual(failure.errors, []);
        assert.equal(failure.cause, variant);
        assert.ok(failure.complete);
    }
    for (const d of [1,2]) {
        const report = await measure("editor", "gpu", d);
        assert.deepEqual(report.errors, []);
        assert.equal(report.engine, "WebGL 2");
        assert.equal(report.density, d);
        if (d === 1) assert.ok(report.compiled >= 126);
        assert.ok(report.complete);
    }
    const projects = await measure("editor", "projects");
    assert.deepEqual(projects.errors, []);
    assert.ok(projects.downloadBytes > 0 && projects.reopened && projects.recovered);
}

// Keep known gaps separate from the required pixels. A malformed marker or
// unexpected connecting stroke always fails, including in unresolved scenes.
function checkPlots(report, scenes) {
    const issues=[];
    assert.deepEqual(report.samples.map(s=>s.view),["home","odd","even","wide","pan"]);
    for (const sample of report.samples) {
        const panned=sample.view==="pan";
        assert.equal(sample.shift,panned?38.125:0);
        for (const scene of scenes) {
            if (panned && !scene.pan) continue;
            const plot=sample.plots[scene.key];
            const where=report.engine+" "+report.density+"x "+sample.view+" "+scene.source;
            assert.ok(plot,where);
            assert.deepEqual(plot.unexpected ?? [],[],where+" covered an excluded point");
            assert.deepEqual(plot.missing ?? [],[],where+" missing a required point");
            if (!scene.marks || !(panned || sample.view==="home")) continue;
            assert.deepEqual(plot.marks?.map(m=>[m.x,m.y,m.type]),scene.marks,where+" marker probes");
            for (const mark of plot.marks) {
                if (mark.ok) continue;
                const {x,y,type}=mark;
                if (scene.pendingMarkers && mark.unchanged) issues.push({where,x,y,missing:type});
                else assert.fail(where+" expected "+type+" at "+x+","+y);
            }
        }
    }
    return issues;
}

async function review() {
    const scenes = require("./plot-cases");
    const directory = await mkdtemp(join(tmpdir(),"cartesgraph-review-"));
    console.log("Plot review", directory);
    const issues=[];
    for (const d of [1,2]) {
        const report = await measure("editor","gpu",d,true);
        assert.deepEqual(report.errors,[]);
        assert.equal(report.engine,"WebGL 2");
        assert.equal(report.density,d);
        assert.ok(report.complete);
        assert.equal(report.exports.length,7);
        const {preview, ...measurements}=report;
        await writeFile(join(directory,"gpu-"+d+"x.json"),JSON.stringify(measurements,null,2));
        issues.push(...checkPlots(report,scenes));
        assert.equal(report.tails.length,8);
        for (const tail of report.tails) {
            for (const key of ["upper","lower","log"]) {
                const {min,max,error,gaps} = tail[key];
                const where = report.engine+" "+d+"x "+key+" step "+tail.steps+" width "+tail.width;
                assert.equal(gaps,0,where+" missing rows");
                assert.ok(min>=tail.width-0.25 && max<=tail.width+0.25,where+" thickness "+min+".."+max);
                assert.ok(error<=0.3,where+" center drift "+error);
            }
        }
        if (d===1) {
            const bytes = Buffer.from(preview,"base64");
            assert.equal(bytes.toString("ascii",8,12),"WEBP");
            await writeFile(join(directory,"gpu.webp"),bytes);
        }
    }
    await writeFile(join(directory,"gaps.json"),JSON.stringify(issues,null,2));
    console.log("Plot review completed",scenes.length,"scenes,",issues.length,"known gaps");
    if (process.argv.includes("--strict")) assert.deepEqual(issues,[]);
}

async function layers() {
    const directory=await mkdtemp(join(tmpdir(),"cartesgraph-layers-"));
    console.log("Layer captures",directory);
    for (const d of [1,2]) {
        const {preview,...report}=await measure("editor","layers",d);
        console.log("LAYER ENV",d,JSON.stringify({...report,cases:undefined}));
        for (const item of report.cases) console.log("LAYER REPORT",d,JSON.stringify(item));
        await writeFile(join(directory,d+"x.json"),JSON.stringify(report,null,2));
        for (const [key,png] of Object.entries(preview))
            await writeFile(join(directory,d+"x-"+key+".png"),Buffer.from(png,"base64"));
        // Optional CI reference images use only the two built-in examples.
        if (d===1 && process.env.GITHUB_EVENT_PATH &&
            JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,"utf8")).head_commit?.message?.includes("[captures]")) {
            for (const key of ["8-glow-individual","9-glow-individual"])
                for (const part of preview[key].match(/.{1,3000}/g)) console.log("LAYER PNG",key,part);
        }
        assert.deepEqual(report.errors,[]);
        assert.equal(report.cases.length,12);
        assert.equal(report.params.deviceScale,d);
        assert.deepEqual([report.params.width,report.params.height],[160*d,96*d]);
        assert.equal(report.checks.length,6);
        for (const diff of report.checks) assert.ok(diff.mean<1 && diff.peak<=6, JSON.stringify(diff));
        for (const {n,glow,results} of report.cases) {
            const [individual,single,rgba]=results;
            assert.equal(individual.draws,n*(glow?3:2));
            assert.equal(rgba.draws,Math.ceil(n/4)*(glow?3:2));
            if (!glow) assert.equal(single.draws,1);
            for (const r of results) {
                assert.equal(r.relinks,0);
                assert.equal(r.edit.links,r.mode==="individual"?0:1);
                assert.ok(r.diff.mean<1.5 && r.diff.peak<=12, JSON.stringify(r.diff));
            }
        }
    }
}

module.exports = { layers, run, compare, editor, review, checkPlots };
if (require.main === module) {
    const task = process.argv.includes("--layers") ? layers : process.argv.includes("--review") ? review : process.argv.includes("--compare") ? compare : run;
    task().catch(error => { console.error(error); process.exitCode = 1; });
}
