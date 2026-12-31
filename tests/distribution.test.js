const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const vm = require("node:vm");
const {bundle} = require("../Editor/standalone");
const read = path => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("Editor/index.html");
const lgpl = read("licenses/p5-LGPL-2.1.txt");

test("the library scripts load without the editor UI", () => {
    const context = vm.createContext({});
    for (const [, path] of page.matchAll(/<script src="\.\.\/(Simulator\/[^"]+\.js)">/g)) {
        vm.runInContext(read(path), context, {filename:path});
    }
    assert.equal(vm.runInContext("typeof CartesRenderer.mount",context), "function");
    assert.equal(vm.runInContext("CartesEquation.compile('y=x+1').residual(2,3)",context), 0);
    assert.equal(vm.runInContext("typeof CartesBloom.create",context), "function");
    assert.equal(vm.runInContext("typeof CartesEndpoints.find",context), "function");
});

test("the Help panel links to the correct license for each component", () => {
    const links = page.match(/<details id="licenses">([\s\S]*?)<\/details>/)[1];
    const texts = [...links.matchAll(/href="([^"]+\.txt)"/g)]
        .map(([,href]) => read("Editor/" + decodeURIComponent(href)));
    assert.ok(texts.includes(read("Editor/LICENSE.txt")));
    assert.ok(texts.includes(read("Simulator/LICENSE.txt")));
    assert.ok(texts.includes(lgpl));
    assert.ok(texts.includes(read("Simulator/assets/SIL Open Font License.txt")));
    assert.match(read("Simulator/LICENSE.txt"), /^MIT License/);
    assert.match(read("Editor/LICENSE.txt"), /CartesGraph Editor License/);
});

test("offline copies embed the license texts and mark local p5 builds", () => {
    const replacement = Buffer.from("// local p5 test double");
    assert.throws(() => bundle(replacement,lgpl), /unmodified/);
    assert.throws(() => bundle(replacement,"", {localP5:true}), /LGPL/);
    const standalone = bundle(replacement,lgpl, {localP5:true});
    assert.doesNotMatch(standalone, /<script src="(?!data:)|<link rel="stylesheet"/);
    const panels = standalone.match(/<details id="licenses">[\s\S]*?<\/details>/g);
    assert.equal(panels.length, 1);
    assert.doesNotMatch(panels[0], /href="[^"]+\.txt"|1\.9\.3, unmodified/);
    assert.match(panels[0], /Local p5\.js replacement/);
    const text = panels[0].replaceAll("&lt;","<").replaceAll("&amp;","&");
    for (const path of ["LICENSE","Editor/LICENSE.txt","Simulator/LICENSE.txt",
        "licenses/p5-LGPL-2.1.txt","Simulator/assets/SIL Open Font License.txt"]) {
        assert.ok(text.includes(read(path)),path);
    }
    assert.match(text, /Copyright 2006 Raph Levien/);
});
