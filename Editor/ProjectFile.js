// Project files are data. Only the equation parser interprets the source strings.
const CartesProjectFile = (() => {
    const maxBytes = 256 * 1024;
    const maxRows = 32;
    const shape = (object, keys) => object && typeof object === "object" && !Array.isArray(object) &&
        keys.every(key => Object.hasOwn(object, key)) && Object.keys(object).length === keys.length;
    const label = (s, max, empty = false) => typeof s === "string" && (empty || s.trim()) &&
        s.length <= max && !/[\u0000-\u001f\u007f]/.test(s);
    const range = (value, low, high, step) => Number.isFinite(value) && value >= low &&
        value <= high && (!step || Number.isInteger(value / step));

    // Drafts may contain unfinished text. Never use this exception for a file or example.
    function validate(project, {draft = false} = {}) {
        if (project?.format !== "CartesGraph") throw Error("Choose a CartesGraph project file.");
        if (project.version !== 1) throw Error("Unsupported project version. This editor reads version 1.");
        if (!shape(project, ["format","version","title","view","layers"]) || !label(project.title, 80))
            throw Error("Check the project name and version 1 fields.");
        const {view, layers} = project;
        if (!shape(view, ["x","y","span","grid","markers"]) ||
            !range(view.x, -1e9, 1e9) || !range(view.y, -1e9, 1e9) || !range(view.span, 1e-6, 1e5) ||
            typeof view.grid !== "boolean" || typeof view.markers !== "boolean")
            throw Error("Check the camera and display settings.");
        if (!Array.isArray(layers) || !layers.length || layers.length > maxRows)
            throw Error("A project needs 1 to " + maxRows + " equations.");
        layers.forEach((layer, index) => {
            const tag = "Equation " + (index + 1) + ". ";
            if (!shape(layer, ["name","source","color","visible","opacity","lineWidth","glow","radius"]) ||
                !label(layer.name, 160) || !label(layer.source, 4096, draft))
                throw Error(tag + "Use a name and one line of math. Remove empty rows before saving.");
            if (typeof layer.visible !== "boolean" || typeof layer.color !== "string" ||
                !/^#[0-9a-f]{6}$/i.test(layer.color) || !range(layer.opacity, 0, 100, 1) ||
                !range(layer.lineWidth, 1, 4, .25) || !range(layer.glow, 0, 100, 5) ||
                !range(layer.radius, 3, 18, 1)) throw Error(tag + "Check the style and visibility.");
            if (!draft) {
                try { CartesEquation.compile(layer.source); }
                catch (error) { throw Error(tag + error.message); }
            }
        });
        return project;
    }

    function checkSize(text) {
        if (new TextEncoder().encode(text).length > maxBytes) throw Error("Project files can be at most 256 KiB.");
        return text;
    }
    function decode(text, options) {
        checkSize(text);
        let project;
        try { project = JSON.parse(text); }
        catch { throw Error("This file does not contain valid project JSON."); }
        return validate(project, options);
    }
    function encode(project, options) {
        validate(project, options);
        // Browser storage has a shared quota. Keep local drafts compact.
        if (options?.draft) return checkSize(JSON.stringify(project));
        return checkSize(JSON.stringify(project, null, 2) + "\n");
    }
    return {maxBytes, maxRows, validate, encode, decode};
})();
