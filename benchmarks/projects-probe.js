// Served only to the isolated Chrome profile in the editor regression test.
(() => {
    const endpoint = document.currentScript.dataset.result;
    const id = name => document.getElementById(name);
    const control = (index, name) => id("layers").children[index].querySelector("." + name);
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const check = (ok, message) => { if (!ok) throw Error(message); };
    const records = () => Object.keys(localStorage).filter(k => k.startsWith("CartesGraph.draft.v1."));
    const report = JSON.parse(sessionStorage.getItem(endpoint) || '{"errors":[]}');
    addEventListener("error", e => report.errors.push(e.message || "Page error"));
    addEventListener("unhandledrejection", e => report.errors.push(String(e.reason)));

    async function until(condition, label) {
        const end = performance.now() + 12000;
        while (!await condition()) {
            check(performance.now() < end, "Timed out waiting for " + label);
            await wait(60);
        }
        await frame();
        await frame();
    }
    async function edit(index, value) {
        const input = control(index, "equation");
        input.value = value;
        input.dispatchEvent(new Event("input", {bubbles:true}));
        input.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter"}));
        await until(() => id("status").textContent === "Live" && !id("dirtyDot").hidden, "edited graph");
    }
    async function example(file, title) {
        id("projects").click();
        id("starters").querySelector('[data-project="' + file + '"]').click();
        await until(() => id("currentTitle").textContent === title, title);
    }
    function open(bytes) {
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], "Sines-7-8.cartes"));
        id("projectInput").files = transfer.files;
        id("projectInput").dispatchEvent(new Event("change"));
    }
    function reload(next) {
        report.phase = next;
        sessionStorage.setItem(endpoint, JSON.stringify(report));
        location.reload();
    }
    async function run() {
        await until(() => !id("projects").disabled, "editor startup");
        check(id("engine").textContent === "WebGL 2" &&
            id("surface").querySelector("canvas")?.getContext("webgl2"), "Expected an active WebGL 2 context");
        if (!report.phase) {
            await example("SumOfTwoSines.cartes", "Sum of two sines");
            await edit(2, "y = sin(7*x) + sin(8*x)");
            control(1, "visible").click();
            id("grid").click();
            id("markers").click();
            id("plus").click();
            await frame();
            const pixels = () => id("surface").querySelector("canvas").toDataURL();
            const before = pixels();
            id("saveProject").click();
            id("projectName").value = "Sines-7-8";
            id("saveForm").requestSubmit();
            check(id("verifySave").open && !id("dirtyDot").hidden, "Unconfirmed save cleared changes");

            // Chrome performs the real download. The runner only serves a completed file.
            let exported;
            await until(async () => {
                const response = await fetch(endpoint + "/saved", {cache:"no-store"});
                if (response.status === 202) return false;
                check(response.status === 200, "Cannot read the downloaded project");
                exported = await response.arrayBuffer();
                return true;
            }, "the .cartes download on disk");
            const data = JSON.parse(new TextDecoder().decode(exported));
            check(data.title === "Sines-7-8" && data.layers[2].source === "y = sin(7*x) + sin(8*x)" &&
                !data.layers[1].visible && !data.view.grid && !data.view.markers && data.view.span < 6.4, "Bad file data");
            report.downloadBytes = exported.byteLength;
            id("confirmSave").click();
            check(id("dirtyDot").hidden && !records().length, "Confirmed copy retained an active draft");
            await example("CircleAndLines.cartes", "Circle and lines");
            open(exported);
            await until(() => id("currentTitle").textContent === "Sines-7-8", "file import");
            check(pixels() === before, "Downloaded file changed the graph");
            report.reopened = true;

            await edit(0, "y = 2*x");
            await until(() => records().length === 1, "first timed autosave");
            report.first = records()[0];
            return reload("second");
        }

        if (report.phase === "second") {
            const response = await fetch(endpoint + "/saved");
            open(await response.arrayBuffer());
            await until(() => id("currentTitle").textContent === "Sines-7-8", "same-title import");
            await edit(0, "y = 3*x");
            await until(() => records().length === 2, "second timed autosave");
            return reload("recover");
        }

        const other = records().find(key => key !== report.first);
        const untouched = localStorage.getItem(other);
        check(untouched && JSON.parse(JSON.parse(untouched).data).layers[0].source === "y = 3*x", "Second draft lost");
        id("projects").click();
        const drafts = [...id("drafts").querySelectorAll(".row button:first-child")];
        check(drafts.length === 2, "Drafts with the same title collided");
        const original = drafts.find(button => button.querySelector("code").textContent.startsWith("y = 2*x"));
        check(original, "Missing equation preview");
        original.click();
        await until(() => id("currentTitle").textContent === "Sines-7-8" && !id("dirtyDot").hidden, "draft recovery");
        check(control(0,"equation").value === "y = 2*x" && control(1,"visible").getAttribute("aria-pressed") === "false",
            "Recovered a different graph");
        await until(() => records().length === 3, "independent recovered copy");
        check(localStorage.getItem(other) === untouched, "Recovery modified the other draft");
        report.recovered = true;
        delete report.first;
        return true;
    }
    addEventListener("load", async () => {
        try { if (!await run()) return; }
        catch (error) { report.errors.push(String(error)); }
        await fetch(endpoint, {method:"POST", body:JSON.stringify(report)});
    });
})();
