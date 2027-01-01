const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { test } = require("node:test");
const vm = require("node:vm");
const { root, read, environment } = require("./p5-fixture");

const sizes = [[960, 540], [480, 270], [401, 601]];
const pages = {
    Example: [1], customShader: [1], formulaEx: [4], scalarEx: [3],
    multCanvasEx: [1, 2, 2, 2], orbital: [1]
};

function sketches(page, width, height, source) {
    const instances = [];
    const context = vm.createContext({
        document: { body: { style: {} } },
        p5: function (sketch) {
            const env = environment(width, height);
            sketch(env);
            env.preload();
            env.setup();
            instances.push(env);
        }
    });
    // Follow the page's script order, replacing only the CDN runtime.
    // Only the pinned historical commit still has its sketch under Examples/.
    const directory = page === "orbital" ? "Examples/" : "Demos/";
    const html = source(directory + page + ".html");
    for (const [, file] of html.matchAll(/<script\s+src=["']\/([^"']+)["']/g)) {
        vm.runInContext(source(file), context, { filename: file, timeout: 3000 });
    }
    return instances;
}

function frame(env, passes, page) {
    env.calls.length = 0;
    env.frameCount++;
    env.draw();
    const calls = env.calls;
    const all = name => calls.filter(call => call.name === name);
    const filters = all("filter");
    assert.equal(filters.length, passes);
    assert.ok(calls.indexOf(filters.at(-1)) < calls.indexOf(all("text")[0]));
    assert.equal(all("push").length, all("pop").length);
    const grid = filters[0].args[0].uniforms;
    const edges = u => [u.minx, u.maxx, u.miny, u.maxy];
    assert.ok(edges(grid).every(Number.isFinite));
    for (const pass of filters.slice(1)) {
        assert.deepEqual(edges(pass.args[0].uniforms), edges(grid));
    }
    if (page === "Example") {
        const [x, y] = all("translate")[0].args;
        const { minx, maxx, miny, maxy } = grid;
        assert.ok(Math.abs(x - (-minx / (maxx - minx) - 0.5) * env.width) <= 0.500001);
        assert.ok(Math.abs(y - (maxy / (maxy - miny) - 0.5) * env.height) <= 0.500001);
    }
    if (page === "orbital") {
        const ends = all("endShape").map(end => calls[calls.indexOf(end) - 1].args.slice(0, 2));
        assert.equal(ends.length, 3);
        assert.deepEqual(ends, all("translate").map(call => call.args.slice(0, 2)));
        assert.deepEqual(all("circle").map(call => call.args[2]), [12, 12, 12]);
        assert.ok(calls.indexOf(all("circle")[2]) < calls.indexOf(all("text")[0]));
    }
    return edges(grid);
}

for (const [page, passes] of Object.entries(pages)) {
    test(`${page} draws, pans and zooms at three sizes`, t => {
        let source = read;
        if (page === "orbital") {
            // Exercise the pinned external sketch against this checkout's engine.
            const commit = "66ea5f71efab5c1e2c4591cd7ba0979bc96c4f63";
            const git = { cwd: root, encoding: "utf8" };
            if (spawnSync("git", ["cat-file", "-e", commit], git).status !== 0) {
                return t.skip("Orbital commit unavailable in this checkout");
            }
            const files = new Map(["html", "js"].map(ext => {
                const path = "Examples/orbital." + ext;
                return [path, execFileSync("git", ["show", commit + ":" + path], git)];
            }));
            source = path => files.get(path) ?? read(path);
        }
        for (const [width, height] of sizes) {
            const instances = sketches(page, width, height, source);
            assert.equal(instances.length, passes.length);
            instances.forEach((env, i) => {
                const draw = () => frame(env, passes[i], page);
                const initial = draw();
                Object.assign(env, { mouseIsPressed: true, pmouseX: env.mouseX, pmouseY: env.mouseY });
                assert.deepEqual(draw(), initial);
                env.mouseX += 31;
                env.mouseY += 19;
                const dragged = draw();
                assert.notDeepEqual(dragged, initial);
                env.mouseIsPressed = false;
                env.mouseWheel({ delta: -1 });
                const zoomed = draw();
                assert.ok(zoomed[1] - zoomed[0] < dragged[1] - dragged[0]);
            });
        }
    });
}

test("the five demos load all local scripts, styles and shader sources from their new paths", () => {
    const {readdirSync} = require("node:fs");
    const {join} = require("node:path");
    const names = Object.keys(pages).filter(name => name !== "orbital");
    assert.deepEqual(readdirSync(join(root,"Demos")).filter(f => f.endsWith(".html")).sort(),
        names.map(name => name + ".html").sort());
    for (const name of names) {
        const html = read("Demos/" + name + ".html");
        assert.match(html, /<body(?:\s[^>]*)?>/);
        assert.ok(html.includes('src="/Demos/' + name + '.js"'));
        const sketch = read("Demos/" + name + ".js");
        const resources = [...(html + sketch).matchAll(/["']\/((?:Demos|Simulator|Examples)\/[^"']+)["']/g)];
        for (const [,resource] of resources) {
            assert.doesNotMatch(resource, /^Examples\//);
            assert.ok(read(resource).length, resource);
        }
        if (["customShader", "multCanvasEx"].includes(name))
            assert.ok(sketch.includes("/Demos/mandlebrot.frag"));
    }
    assert.equal(read("Demos/LICENSE.txt"), read("Simulator/LICENSE.txt"));
});
