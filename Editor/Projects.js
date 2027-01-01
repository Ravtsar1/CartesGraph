// The editor owns rows and camera. Only this controller handles local drafts and files.
function CartesProjects({capture, install, ready, lock}) {
    const el = id => document.getElementById(id);
    const picker = el("projectInput"), shelf = el("projectShelf"), replace = el("replaceProject");
    const save = el("projectSave"), name = el("projectName"), verify = el("verifySave");
    const files = CartesProjectFile;
    let title = "Untitled", baseline = JSON.stringify(capture(title));
    let busy = false, pending, downloaded, timer, lastDraft;
    const dirty = () => baseline !== JSON.stringify(capture(title));

    // Each opening owns a different slot, even for two files with identical names.
    // Recovering a draft leaves the original intact until the user removes it.
    const prefix = "CartesGraph.draft.v1.";
    let slot, savedAt;
    function draftMessage(text = "") {
        const status = savedAt ? "Draft saved in this browser at " + new Date(savedAt).toLocaleTimeString() + "."
            : "Drafts stay in this browser on this device.";
        el("draftStatus").textContent = text || status;
        el("projects").title = text || "Open a project or recover a local draft";
        el("projects").toggleAttribute("data-warning", !!text);
    }
    function forget() {
        clearTimeout(timer);
        let warning = "";
        if (slot) {
            try { localStorage.removeItem(slot); }
            catch { warning = "Could not remove a local draft. Check browser storage."; }
        }
        slot = lastDraft = savedAt = undefined;
        draftMessage(warning);
    }
    function flush() {
        clearTimeout(timer);
        if (busy) return;
        const project = capture(title);
        if (JSON.stringify(project) === baseline) return forget();
        let data;
        try { data = files.encode(project, {draft:true}); }
        catch (err) { draftMessage("Draft paused. " + err.message); return; }
        try {
            // A second tab can delete a draft. Check that the backup still exists.
            if (data === lastDraft && localStorage.getItem(slot) !== null) return draftMessage();
            slot ??= prefix + crypto.getRandomValues(new Uint32Array(4)).join("-");
            const updated = Date.now();
            localStorage.setItem(slot, JSON.stringify({updated, data}));
            savedAt = updated;
            lastDraft = data;
            draftMessage();
        } catch {
            draftMessage("Local draft unavailable. Check browser storage and save a copy to disk.");
        }
    }
    function refresh() {
        if (busy) return;
        const modified = dirty();
        el("dirtyDot").hidden = !modified;
        if (el("currentTitle").textContent !== title) el("currentTitle").textContent = title;
        const caption = (modified ? "* " : "") + title + " \u2014 CartesGraph";
        if (document.title !== caption) document.title = caption;
        clearTimeout(timer);
        if (modified) timer = setTimeout(flush, 450);
        else if (slot) forget();
    }
    function listDrafts() {
        const drafts = [];
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!key?.startsWith(prefix) || key === slot) continue;
                try {
                    const raw = localStorage.getItem(key);
                    const {data, updated} = JSON.parse(raw);
                    if (typeof data !== "string" || !Number.isFinite(updated) || !Number.isFinite(new Date(updated).getTime()))
                        throw Error("Invalid draft record.");
                    drafts.push({key, raw, updated, project:files.decode(data, {draft:true})});
                } catch { draftMessage("A damaged draft could not be read. Other projects are available."); }
            }
        } catch { draftMessage("Browser storage is unavailable. Use Save a copy to keep your work."); }
        el("drafts").replaceChildren();
        el("recovery").hidden = !drafts.length;
        for (const item of drafts.sort((a,b) => b.updated - a.updated)) {
            const row = document.createElement("div"), open = document.createElement("button");
            const detail = document.createElement("small"), remove = document.createElement("button");
            row.className = "row";
            open.textContent = item.project.title;
            const layers = item.project.layers;
            detail.textContent = new Date(item.updated).toLocaleString() + " \u00b7 " +
                layers.length + (layers.length === 1 ? " row" : " rows");
            const preview = document.createElement("code");
            preview.textContent = layers.map(layer => layer.source || "(empty)").join("   \u00b7   ");
            open.title = preview.textContent;
            open.append(detail, preview);
            open.onclick = () => {
                try {
                    if (localStorage.getItem(item.key) !== item.raw) {
                        listDrafts();
                        draftMessage("This draft changed in another tab. Choose a draft again.");
                        return;
                    }
                } catch {
                    draftMessage("Storage is unavailable. Reopen Projects to try again.");
                    return;
                }
                shelf.close();
                requestOpen(item.project, true);
            };
            remove.textContent = "Delete";
            remove.setAttribute("aria-label", "Delete draft of " + item.project.title);
            remove.onclick = () => {
                if (!window.confirm("Delete this local draft of " + item.project.title + "?")) return;
                try {
                    // Another tab may have updated the same draft while this list was open.
                    if (localStorage.getItem(item.key) === item.raw) localStorage.removeItem(item.key);
                    else draftMessage("This draft changed. Check its latest version before deleting.");
                } catch { draftMessage("Could not delete this draft."); }
                listDrafts();
            };
            row.append(open, remove);
            el("drafts").append(row);
        }
    }

    function problem(error, verb = "open") {
        el("projectErrorTitle").textContent = "Could not " + verb + " project";
        el("projectProblem").textContent = error.message + " Your current graph is unchanged.";
        if (!el("projectError").open) el("projectError").showModal();
    }
    function setBusy(value) {
        if (value && !busy) flush();
        busy = value;
        for (const id of ["projects","openProject","saveProject","toggle"]) el(id).disabled = value;
        lock(value);
    }
    async function apply({project, draft}) {
        setBusy(true);
        try {
            await install(project, draft);
            // Discard the previous recovery slot only after the renderer accepted every layer.
            forget();
            title = project.title;
            baseline = draft ? null : JSON.stringify(capture(title));
        } catch (error) { problem(error); }
        finally { setBusy(false); refresh(); }
    }
    function requestOpen(project, draft = false) {
        if (busy || replace.open) return;
        if (dirty()) {
            pending = {project, draft};
            el("replaceMessage").textContent = "Opening " + project.title +
                " will discard unsaved changes to " + title + ".";
            replace.showModal();
        } else apply({project, draft});
    }
    async function openFile(file) {
        if (!file || busy) return;
        setBusy(true);
        let project;
        try {
            if (file.size > files.maxBytes) throw Error("Project files can be at most 256 KiB.");
            // Reject malformed UTF-8 rather than silently rewriting names or expressions.
            const bytes = await file.arrayBuffer();
            let text;
            try { text = new TextDecoder("utf-8", {fatal:true}).decode(bytes); }
            catch { throw Error("Choose a UTF-8 encoded project file."); }
            project = files.decode(text);
        } catch (error) { problem(error); }
        finally { setBusy(false); refresh(); }
        if (project) requestOpen(project);
    }

    for (const button of document.querySelectorAll(".projectDialog .close, .projectDialog .exitProject"))
        button.onclick = () => button.closest("dialog").close();
    el("replaceNow").onclick = () => {
        const target = pending;
        replace.close();
        if (target) apply(target);
    };
    replace.addEventListener("close", () => { if (!replace.open) pending = null; });
    el("projects").onclick = () => { flush(); listDrafts(); shelf.showModal(); };
    el("openProject").onclick = () => picker.click();
    el("chooseLocal").onclick = () => { shelf.close(); picker.click(); };
    picker.onchange = () => {
        const file = picker.files[0];
        picker.value = "";
        openFile(file);
    };
    document.addEventListener("dragover", event => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    });
    document.addEventListener("drop", event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (document.querySelector("dialog[open]") || busy) return;
        if (event.dataTransfer.files.length !== 1) return problem(Error("Drop one file at a time."));
        openFile(event.dataTransfer.files[0]);
    });

    function startSave() {
        if (busy) return;
        try {
            if (!ready()) throw Error("Finish editing or remove invalid or empty rows, then try again.");
            const project = files.validate(capture(title));
            name.value = title;
            name.setCustomValidity("");
            el("projectInfo").textContent = project.layers.length +
                (project.layers.length === 1 ? " equation" : " equations") +
                " including styles, visibility, draw order and camera settings.";
            save.showModal();
            name.select();
        } catch (error) { problem(error, "save"); }
    }
    el("keepCopy").onclick = () => { replace.close(); startSave(); };
    el("saveProject").onclick = startSave;
    name.oninput = () => name.setCustomValidity("");
    el("saveForm").onsubmit = event => {
        event.preventDefault();
        const label = name.value.trim().replace(/\.cartes$/i, "").trim();
        if (!label) {
            name.setCustomValidity("Give the project a name.");
            name.reportValidity();
            return;
        }
        try {
            const project = capture(label);
            const blob = new Blob([files.encode(project)], {type:"application/octet-stream"});
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = label.replace(/[<>:"/\\|?*]/g, "-") + ".cartes";
            document.body.append(link);
            try { link.click(); }
            finally {
                link.remove();
                setTimeout(() => URL.revokeObjectURL(link.href), 30000);
            }
            // A click only requests a download. Escape, cancel or a blocked download
            // must leave the old baseline, reload warning and draft in place.
            flush();
            downloaded = project;
            el("downloadName").textContent = link.download;
            save.close();
            verify.showModal();
        } catch (error) { save.close(); problem(error, "save"); }
    };
    el("confirmSave").onclick = () => {
        if (!downloaded || !verify.open) return;
        title = downloaded.title;
        baseline = JSON.stringify(downloaded);
        verify.close();
        refresh();
    };
    verify.addEventListener("close", () => { if (!verify.open) downloaded = null; });
    document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
    window.addEventListener("beforeunload", event => {
        if (dirty()) {
            flush();
            event.preventDefault();
            event.returnValue = "";
        }
    });
    // Use the same byte limits, parser, replacement prompt and staging for files and starters.
    for (const button of el("starters").children) {
        button.onclick = () => {
            shelf.close();
            const data = CartesProjectExamples[button.dataset.project];
            if (typeof data !== "string") return problem(Error("This example is missing from the gallery."));
            openFile(new Blob([data], {type:"application/json"}));
        };
    }
    draftMessage();
    setBusy(false);
    refresh();
    return {refresh, flush};
}
