// Run the example pages in isolated headless Chrome processes. No editor or
// simulation code is bundled into the runner. The benchmark is opt-in.
const { spawn } = require("node:child_process");
const { createServer } = require("node:http");
const { mkdtemp, readFile, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");

const root = resolve(__dirname, "..");
const types = { js: "text/javascript", css: "text/css", otf: "font/otf", html: "text/html" };

async function measure(page) {
    const profile = await mkdtemp(join(tmpdir(), "cartesgraph-"));
    const resultPath = "/" + randomUUID();
    const server = createServer(async (req, res) => {
        try {
            if (req.method === "POST" && req.url === resultPath) {
                let data = "";
                for await (const chunk of req) data += chunk;
                res.end("ok");
                server.emit("measurement", JSON.parse(data));
                return;
            }
            const path = new URL(req.url, "http://localhost").pathname;
            if (path === "/") {
                res.writeHead(200, { "Content-Type": "text/html" }).end(
                    '<!doctype html><iframe width="960" height="540" src="/Examples/' + page + '.html"></iframe>'
                );
                return;
            }
            if (!/^\/(Examples|Simulator|benchmarks)\/[\w./-]+$/.test(path) || path.includes("..")) {
                res.writeHead(404).end();
                return;
            }
            let body = await readFile(join(root, path));
            if (path === "/Examples/" + page + ".html") {
                const probe = '<script src="/benchmarks/probe.js" data-result="' + resultPath + '"></script>';
                body = body.toString().replace('<script src="/Examples/', probe + '<script src="/Examples/');
            }
            const mime = types[path.split(".").pop()] || "text/plain";
            res.writeHead(200, { "Content-Type": mime }).end(body);
        } catch {
            res.writeHead(404).end();
        }
    });
    let chrome, timer;
    try {
        server.listen(0, "127.0.0.1");
        await once(server, "listening");
        const url = 'http://127.0.0.1:' + server.address().port + '/';
        const args = ["--headless", "--window-size=1100,800", "--force-device-scale-factor=1",
            "--no-first-run", "--user-data-dir=" + profile, url];
        if (process.env.GITHUB_ACTIONS) args.unshift("--use-gl=angle", "--use-angle=swiftshader");
        chrome = spawn(process.env.CHROME_BIN || "google-chrome", args, { stdio: "ignore" });
        const result = await Promise.race([
            once(server, "measurement").then(([data]) => data),
            once(chrome, "exit").then(([code]) => { throw Error("Chrome exited " + code); }),
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(Error("No results within 90 s")), 90000);
            })
        ]);
        console.log("WebGL", page, JSON.stringify(result));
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

async function run() {
    const failures = [];
    for (const page of ["formulaEx", "Example", "scalarEx", "customShader", "multCanvasEx"]) {
        try {
            const result = await measure(page);
            if (result.errors.length || result.samples?.length !== 3) failures.push(page);
        } catch (error) {
            console.error(page, error.message);
            failures.push(page);
        }
    }
    if (failures.length) throw Error("Check WebGL results for " + failures.join(", "));
}

module.exports = run;
if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
