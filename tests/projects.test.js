const {test} = require("node:test");
const assert = require("node:assert/strict");
const {webcrypto} = require("node:crypto");
const vm = require("node:vm");
const {root, read} = require("./p5-fixture");
const {readdirSync} = require("node:fs");
const {join} = require("node:path");
const {bundle} = require("../Editor/standalone");

const html = bundle(Buffer.from("// p5 replaced for unit tests"), read("licenses/p5-LGPL-2.1.txt"), {localP5:true});
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const paths = [...html.matchAll(/<button type="button" data-project="([^"]+)">/g)].map(match => match[1]);
const examples = paths.map(file => JSON.parse(read("Examples/" + file)));
const sines = paths.indexOf("SumOfTwoSines.cartes");
const circle = paths.indexOf("CircleAndLines.cartes");
const context = vm.createContext({TextEncoder});
for (const script of scripts.slice(0,-1)) vm.runInContext(script, context);
const files = vm.runInContext("CartesProjectFile", context);

test("version 1 example files match the offline gallery including hidden layers", () => {
    const gallery = vm.runInContext("CartesProjectExamples", context);
    const disk = readdirSync(join(root, "Examples"), {recursive:true, withFileTypes:true})
        .filter(entry => entry.isFile()).map(entry => join(entry.parentPath ?? entry.path, entry.name)
            .slice(join(root, "Examples").length + 1).replaceAll("\\", "/"));
    assert.deepEqual(disk.sort(), [...paths, "README.md", "LICENSE.txt"].sort());
    assert.equal(read("Examples/LICENSE.txt"), read("Simulator/LICENSE.txt"));
    assert.deepEqual(Object.keys(gallery), paths);
    for (const path of paths) assert.equal(gallery[path], read("Examples/" + path));
    assert.ok(paths.includes("UnitCircle.cartes"));
    assert.ok(paths.includes("LineAndParabola.cartes"));
    for (const project of examples) {
        const text = files.encode(project);
        assert.deepEqual(JSON.parse(text), project);
        assert.equal(files.encode(files.decode(text)), text);
    }
});

test("gallery captions use the title in the file and a hint without a subject label", () => {
    const captions = [...html.matchAll(/<button type="button" data-project="([^"]+)">[\s\S]*?<b>([^<]+)<\/b><small>([^<]+)<\/small>/g)];
    assert.equal(captions.length, paths.length);
    for (const [, path, title, hint] of captions) {
        assert.equal(title, JSON.parse(read("Examples/" + path)).title);
        assert.doesNotMatch(title + " " + hint, /\b(?:art|artistic|physics|mathematics)\b|&middot;|\u00b7/i);
    }
});

test("the grid-free examples use portable equations with contours inside the initial view", () => {
    const {compile} = require("../Simulator/equation/Equation");
    for (const [file, count] of [["WovenPetals.cartes", 8], ["SineRibbons.cartes", 9]]) {
        const project = examples[paths.indexOf(file)];
        assert.equal(project.view.grid, false);
        assert.equal(project.layers.length, count);
        assert.equal(new Set(project.layers.map(row => row.color)).size, count);
        for (const row of project.layers) {
            assert.ok(row.visible && row.opacity > 0);
            const curve = compile(row.source);
            assert.equal(curve.gpuOnly, false);
            // The innermost radius is positive. Stay away from atan(0,0).
            if (file === "WovenPetals.cartes") {
                for (let i = 0; i < 28; i++) {
                    const a = Math.PI * i / 14;
                    const at = r => curve.residual(r * Math.cos(a), r * Math.sin(a));
                    assert.ok(at(.25) * at(project.view.span / 2) < 0, row.name);
                }
            } else {
                for (let x = -4; x <= 4; x += .25) {
                    const edge = project.view.span / 2;
                    assert.ok(curve.residual(x, -edge) * curve.residual(x, edge) < 0, row.name);
                }
            }
        }
    }
});

test("reject malformed, executable, oversized and unsupported project data before installation", () => {
    for (const change of [
        p => p.version = 2, p => p.format = "Other", p => p.layers = [],
        p => p.layers = Array(33).fill(p.layers[0]), p => p.script = "alert(1)",
        p => p.layers[0].source = "window.alert(x)", p => p.layers[1].source = "sin(",
        p => p.layers[0].name = "", p => p.layers[1].visible = 0, p => p.layers[1].opacity = .4,
        p => p.layers[0].color = "red", p => p.layers[1].radius = 99, p => p.layers[0].lineWidth = 1.1,
        p => p.layers[1].glow = -5, p => p.view.span = 0, p => p.view.x = Infinity,
        p => p.view.markers = 1, p => p.view.grid = null, p => delete p.layers[0].name
    ]) {
        const p = structuredClone(examples[sines]);
        change(p);
        assert.throws(() => files.validate(p));
    }
    assert.throws(() => files.decode("{"), /JSON/);
    assert.throws(() => files.decode("\u03c0".repeat(131073)), /256 KiB/);
    const draft = structuredClone(examples[circle]);
    draft.layers[2].source = "";
    assert.throws(() => files.decode(files.encode(draft, {draft:true})), /empty/);
});

// Exercise the shipped scripts, including parser, row edits and dialogs. The CI
// editor probe covers real controls and rendering. Here we can inject failures.
const tick = () => new Promise(resolve => setImmediate(resolve));
class Element {
    constructor(className = "") {
        this.className = className;
        this.value = this.defaultValue = ({color:"#ffe633", opacity:"100", lineWidth:"2", glow:"80", radius:"9"})[className] ?? "";
        this.textContent = "";
        this.children = [];
        this.dataset = {};
        this.style = {setProperty() {}};
        this.classList = {add() {}, remove() {}, toggle() {}};
        this.nextElementSibling = {setAttribute() {}};
        this.clientWidth = 940;
        this.clientHeight = 600;
        this.fields = {};
        this.listeners = {};
    }
    get valueAsNumber() { return Number(this.value); }
    get content() { return {firstElementChild:{cloneNode:() => new Element("layer")}}; }
    querySelector(selector) { return this.fields[selector] ??= new Element(selector.slice(1)); }
    addEventListener(event, fn) { (this.listeners[event] ??= []).push(fn); }
    emit(event, data) { for (const fn of this.listeners[event] ?? []) fn(data); }
    setAttribute(key, value) { this[key] = String(value); }
    getAttribute(key) { return this[key]; }
    replaceChildren(...items) { this.children = items; }
    append(...items) { this.children.push(...items); }
    insertBefore(item, next) {
        this.children = this.children.filter(child => child !== item);
        this.children.splice(next ? this.children.indexOf(next) : this.children.length, 0, item);
    }
    click() { if (!this.disabled) this.onclick?.(); }
    showModal() { this.open = true; }
    close() { this.open = false; this.emit("close"); }
    contains() { return false; }
    remove() {} focus() {} select() {} add() {} scrollIntoView() {} setCustomValidity() {} toggleAttribute() {}
}
class Storage extends Map {
    get length() { return this.size; }
    key(i) { return [...this.keys()][i]; }
    getItem(k) { return this.get(k) ?? null; }
    setItem(k, v) { this.set(k, v); }
    removeItem(k) { this.delete(k); }
}
async function editor(storage = new Storage()) {
    const ids = new Map();
    for (const [,key] of html.slice(0,html.indexOf("<script src")).matchAll(/ id="([^"]+)"/g)) {
        assert.ok(!ids.has(key), key);
        ids.set(key, new Element());
    }
    const id = key => { assert.ok(ids.has(key), key); return ids.get(key); };
    for (const path of paths) {
        const button = new Element();
        button.dataset.project = path;
        id("starters").append(button);
    }
    const document = Object.assign(new Element(), {
        getElementById:id, body:new Element(), querySelectorAll:() => [], fonts:{load:() => Promise.resolve()},
        createElement:() => new Element()
    });
    let download;
    const renderer = {
        camera:{constrainUnit125() {}, convertPixPos2UnitPos:() => [0,0]},
        name:"Test renderer", element:new Element(), live:0, fail:0,
        prepare() {
            if (renderer.fail && --renderer.fail === 0) throw Error("simulated shader failure");
            renderer.live++;
            return {dispose() { renderer.live--; }};
        },
        paint() {}, resize() {}, dispose() {}
    };
    const window = new Element();
    const env = vm.createContext({
        document, window, innerWidth:1280, innerHeight:730, devicePixelRatio:1,
        matchMedia:() => ({matches:false}), ResizeObserver:class { observe() {} disconnect() {} },
        Option:class {}, requestAnimationFrame:setImmediate, cancelAnimationFrame:clearImmediate,
        console, Blob, TextEncoder, TextDecoder, crypto:webcrypto, localStorage:storage, renderer,
        URL:{createObjectURL(blob) { download = blob; return "blob:test"; }, revokeObjectURL() {}},
        setTimeout:(cb, ms) => ms === 30000 ? 0 : setTimeout(cb, ms), clearTimeout
    });
    for (const script of scripts.slice(0,-1)) vm.runInContext(script, env);
    vm.runInContext("CartesRenderer.mount = async () => renderer; CartesRenderer.decorate = () => {}", env);
    await vm.runInContext(scripts.at(-1), env);
    await tick();
    const row = (i, field) => id("layers").children[i].querySelector("." + field);
    const pick = async i => { id("projects").click(); id("starters").children[i].click(); await tick(); };
    const load = async raw => {
        id("projectInput").files = [new Blob([raw])];
        id("projectInput").onchange();
        await tick(); await tick();
    };
    const save = async (title, confirm = true) => {
        id("saveProject").click();
        assert.ok(id("projectSave").open, id("projectProblem").textContent);
        id("projectName").value = title;
        id("saveForm").onsubmit({preventDefault() {}});
        assert.ok(id("verifySave").open);
        if (confirm) id("confirmSave").click();
        else id("verifySave").close();
        return JSON.parse(await download.text());
    };
    const warns = () => {
        let warning = false;
        window.emit("beforeunload", {preventDefault() { warning = true; }});
        return warning;
    };
    const gallery = vm.runInContext("CartesProjectExamples", env);
    return {id, row, pick, load, save, warns, renderer, storage, gallery};
}

test("open an example, edit the graph and reopen the downloaded copy in a fresh editor", async () => {
    const {id, row, pick, save, storage, warns} = await editor();
    assert.equal(row(0,"equation").value, "x^2 + y^2 = 4");
    await pick(sines);
    const input = row(2,"equation");
    input.value = "y = sin(7*x) + sin(8*x)";
    input.oninput();
    input.onkeydown({key:"Enter"});
    await tick();
    row(1,"visible").click();
    row(2,"moveUp").click();
    const name = row(1,"layerName");
    name.value = "Edited sum";
    name.onblur();
    const width = row(0,"lineWidth");
    width.value = "3.25";
    width.oninput();
    id("grid").click();
    id("markers").click();
    id("plus").click();
    const edited = await save("Sines-7-8");
    assert.equal(edited.layers[1].source, input.value);
    assert.equal(edited.layers[1].name, "Edited sum");
    assert.equal(edited.layers[0].lineWidth, 3.25);
    assert.equal(edited.layers[2].visible, false);
    assert.deepEqual(edited.view, {x:0,y:0,span:6.4*.8,grid:false,markers:false});
    assert.equal(warns(), false);
    assert.equal(storage.length, 0);
    const fresh = await editor(storage);
    await fresh.load(JSON.stringify(edited));
    assert.deepEqual(await fresh.save(edited.title), edited);
    for (const [i, project] of examples.entries()) {
        await fresh.pick(i);
        assert.deepEqual(await fresh.save(project.title), project);
    }
});

test("unconfirmed downloads retain warnings and drafts, even through Save a copy on replacement", async () => {
    const {id, pick, warns, save, storage} = await editor();
    id("grid").click();
    const canceled = await save("My graph", false);
    assert.ok(warns());
    assert.equal(storage.length, 1);
    await pick(circle);
    assert.ok(id("replaceProject").open);
    id("keepCopy").click();
    id("projectSave").close();
    assert.ok(warns());
    assert.deepEqual(await save("My graph"), canceled);
    assert.equal(warns(), false);
    assert.equal(storage.length, 0);
    await pick(circle);
    assert.equal(id("currentTitle").textContent, "Circle and lines");
});

test("bad imports and renderer failures leave all rows, unsaved edits and resources intact", async () => {
    const {id, row, renderer, load, warns} = await editor();
    id("markers").click();
    const original = row(0,"equation");
    for (const value of ["{", JSON.stringify({...examples[sines],version:99}), "x".repeat(262145)]) {
        await load(value);
        assert.ok(id("projectError").open);
        assert.ok(!id("replaceProject").open);
        id("projectError").close();
    }
    await load(JSON.stringify(examples[circle]));
    id("replaceProject").close();
    assert.ok(warns());
    await load(JSON.stringify(examples[circle]));
    renderer.fail = 2;
    id("replaceNow").click();
    await tick();
    assert.ok(id("projectError").open);
    assert.equal(row(0,"equation"), original);
    assert.equal(renderer.live, 1);
    assert.equal(id("markers").getAttribute("aria-pressed"), "false");
    assert.ok(warns());
});

test("drafts survive a reload and isolate equal titles, including incomplete input", async () => {
    const a = await editor();
    const input = a.row(0,"equation");
    input.value = "sin(";
    input.oninput();
    input.onkeydown({key:"Enter"});
    await tick();
    a.id("saveProject").click();
    assert.ok(a.id("projectError").open);
    assert.ok(a.warns());
    const b = await editor(a.storage);
    b.id("grid").click();
    assert.ok(b.warns());
    assert.equal(a.storage.size, 2);
    const fresh = await editor(a.storage);
    fresh.id("projects").click();
    const drafts = fresh.id("drafts").children;
    assert.equal(drafts.length, 2);
    drafts.find(d => d.children[0].title.includes("sin(")).children[0].click();
    await tick();
    assert.equal(fresh.row(0,"equation").value, "sin(");
    assert.equal(fresh.row(0,"equation").getAttribute("aria-invalid"), "true");
    assert.ok(fresh.warns());
});

test("storage quota errors leave manual export available", async () => {
    const storage = new Storage();
    storage.setItem = () => { throw Error("QuotaExceededError"); };
    const {id, save, warns} = await editor(storage);
    id("markers").click();
    assert.ok(warns());
    assert.match(id("draftStatus").textContent, /storage/);
    assert.equal((await save("Offline")).view.markers, false);
    assert.equal(warns(), false);
});

test("quick formulas edit one row and layered presets append without reframing", async () => {
    const {id, pick, save} = await editor();
    await pick(sines);
    id("plus").click();
    const buttons = id("exampleList").children.flatMap(s => s.children).filter(b => b.onclick && !b.disabled);
    const one = buttons.find(b => b.dataset.expression);
    const multiple = buttons.find(b => b.children[1]?.className === "addRows");
    one.click();
    await tick();
    const result = await save("Quick");
    assert.equal(result.layers[0].source, one.dataset.expression);
    assert.deepEqual(result.layers.slice(1), examples[sines].layers.slice(1));
    assert.equal(result.view.span, 6.4*.8);
    multiple.click();
    await tick();
    const layered = await save("Layered");
    assert.deepEqual(layered.layers.slice(0,3), result.layers);
    assert.deepEqual(layered.view, result.view);
    assert.deepEqual(layered.layers.slice(3).map(l => l.source), multiple.children.slice(2).map(c => c.textContent));
});

test("the documented v1 starter and structural schema agree with the reader", () => {
    const schema = JSON.parse(read("schemas/cartes-v1.schema.json"));
    const sample = files.decode(read("PROJECTS.md").split("```json")[1].split("```")[0]);
    assert.equal(schema.properties.format.const, sample.format);
    assert.equal(schema.properties.version.const, sample.version);
    assert.equal(schema.properties.layers.maxItems, files.maxRows);
    for (const [rules, value] of [[schema, sample], [schema.properties.view, sample.view],
        [schema.$defs.layer, sample.layers[0]]]) {
        assert.deepEqual([...rules.required].sort(), Object.keys(value).sort());
        assert.deepEqual(Object.keys(rules.properties).sort(), Object.keys(value).sort());
        assert.equal(rules.additionalProperties, false);
    }
    const limit = schema.$defs.layer.properties.source.maxLength;
    sample.layers[0].source = "y=x".padEnd(limit);
    assert.doesNotThrow(() => files.validate(sample));
    sample.layers[0].source += " ";
    assert.throws(() => files.validate(sample), /512/);
    const draft = files.encode(sample, {draft:true});
    assert.equal(files.decode(draft, {draft:true}).layers[0].source.length, limit+1);
});

test("migrate the original Beats v1 project through the live editor and preserve every field", async () => {
    const {load, save, id} = await editor();
    const original = read("tests/fixtures/Beats-v1.cartes");
    const expected = JSON.parse(original);
    assert.equal(expected.version, 1);
    assert.equal(expected.layers[2].source, "y = sin(4*x) + sin(5*x)");
    await load(original);
    assert.equal(id("currentTitle").textContent, "Beats");
    assert.deepEqual(await save("Beats"), expected);
    await load(JSON.stringify({...expected, version:2, variables:[]}));
    assert.match(id("projectProblem").textContent, /Unsupported project version/);
    id("projectError").close();
    assert.deepEqual(await save("Beats"), expected);
});

test("invalid UTF-8 cannot change a project title or replace an edit", async () => {
    const {id, load, warns, row} = await editor();
    const input = row(0,"equation");
    id("grid").click();
    const bytes = Buffer.from(JSON.stringify(examples[sines]));
    bytes[bytes.indexOf(examples[sines].title)] = 255;
    await load(bytes);
    assert.match(id("projectProblem").textContent, /UTF-8/);
    assert.equal(row(0,"equation"), input);
    assert.ok(!id("replaceProject").open && warns());
});

test("blocked browser storage leaves local imports and downloads available", async () => {
    const storage = new Proxy({}, {get() { throw Error("Storage disabled"); }});
    const {id, load, save, warns} = await editor(storage);
    await load(JSON.stringify(examples[sines]));
    id("markers").click();
    assert.ok(warns());
    id("projects").click();
    assert.match(id("draftStatus").textContent, /unavailable/);
    id("projectShelf").close();
    const result = await save("Manual");
    assert.equal(result.view.markers, false);
    assert.equal(warns(), false);
});

test("recheck draft storage when another tab changes or clears an active backup", async () => {
    const a = await editor();
    a.id("grid").click();
    assert.ok(a.warns());
    const [key] = a.storage.keys();
    const b = await editor(a.storage);
    b.id("projects").click();
    const stale = b.id("drafts").children[0].children[0];
    a.id("markers").click();
    assert.ok(a.warns());
    stale.click();
    assert.ok(b.id("projectShelf").open);
    assert.match(b.id("draftStatus").textContent, /changed in another tab/);
    a.storage.removeItem(key);
    assert.ok(a.warns());
    const restored = JSON.parse(JSON.parse(a.storage.getItem(key)).data);
    assert.equal(restored.view.markers, false);
    assert.equal(restored.view.grid, false);
});

test("restoring a previous formatted draft tolerates a damaged neighbor and preserves both records", async () => {
    const storage = new Storage();
    const key = "CartesGraph.draft.v1.";
    const older = JSON.stringify({updated:100, data:JSON.stringify(examples[sines],null,2)+"\n"});
    storage.setItem(key + "one", older);
    storage.setItem(key + "broken", "{");
    const {id, row, warns} = await editor(storage);
    id("projects").click();
    assert.equal(id("drafts").children.length, 1);
    assert.match(id("draftStatus").textContent, /damaged draft/);
    id("drafts").children[0].children[0].click();
    await tick();
    assert.equal(row(2,"equation").value, examples[sines].layers[2].source);
    assert.ok(warns());
    assert.equal(storage.getItem(key + "one"), older);
    assert.equal(storage.getItem(key + "broken"), "{");
    assert.equal(storage.size, 3);
});

test("each gallery starter matches opening its file and always starts as a fresh copy", async () => {
    const {id, row, load, save, pick} = await editor();
    for (const [i, original] of examples.entries()) {
        await pick(i);
        const fromGallery = await save(original.title);
        row(0, "visible").click();
        id("plus").click();
        const edited = await save("Local changes");
        assert.notDeepEqual(edited.view, original.view);
        await load(read("Examples/" + paths[i]));
        assert.deepEqual(await save(original.title), fromGallery);
        await pick(i);
        assert.deepEqual(await save(original.title), original);
    }
});

test("a quick insert keeps a single-row project's view and full replacement protects it", async () => {
    const {id, row, save, pick} = await editor();
    await pick(paths.indexOf("UnitCircle.cartes"));
    id("plus").click();
    const insert = id("exampleList").children.flatMap(s => s.children)
        .find(button => button.dataset.expression && !button.disabled);
    insert.click();
    await tick();
    const index = paths.indexOf("LineAndParabola.cartes");
    await pick(index);
    assert.ok(id("replaceProject").open);
    id("replaceProject").close();
    assert.equal(row(0,"equation").value, insert.dataset.expression);
    assert.equal((await save("Keep")).view.span, 3.2 * .8);
    await pick(index);
    assert.deepEqual(await save(examples[index].title), examples[index]);
});

test("gallery data goes through the file reader before it can replace any row", async () => {
    const {id, row, pick, warns, gallery} = await editor();
    const input = row(0,"equation");
    id("markers").click();
    for (const bad of ["{", " ".repeat(262145), JSON.stringify({...examples[sines],version:2})]) {
        gallery[paths[sines]] = bad;
        await pick(sines);
        assert.ok(id("projectError").open);
        assert.ok(!id("replaceProject").open);
        assert.equal(row(0,"equation"),input);
        assert.ok(warns());
        id("projectError").close();
    }
});

test("the steps project records the three unresolved quick examples in draw order", () => {
    const {compile} = require("../Simulator/equation/Equation");
    const quick = require("../Editor/Examples").flatMap(group=>group.items);
    const scene = examples[paths.indexOf("StepsAndRamps.cartes")];
    assert.deepEqual(scene.layers.map(l=>l.name),["Sawtooth","Alternating steps","Repeating triangles"]);
    assert.ok(scene.view.markers && scene.view.grid);
    for (const row of scene.layers) {
        assert.equal(row.source,quick.find(item=>item.name===row.name).source);
        assert.equal(compile(row.source).gpuOnly,false);
    }
});
