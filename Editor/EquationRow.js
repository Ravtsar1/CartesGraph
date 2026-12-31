// One stable DOM row owns one revision stream and one last valid plot.
// Selecting another row never transfers its draft, timer or renderer resources.
class EquationRow {
    static palette = Object.freeze([
        "#ffe633", "#59d9ff", "#ff6475", "#55e288", "#c18aff",
        "#ff9d42", "#2be2c1", "#ff7acd", "#769bff", "#baef4e"
    ]);

    constructor(id, {renderer, select, remove, shift, changed}) {
        this.layer = new CartesEquation.Layer();
        this.renderer = renderer;
        this.changed = changed;
        this.visible = true;
        this.pending = false;
        this.error = null;

        this.root = document.getElementById("equationRow").content.firstElementChild.cloneNode(true);
        const find = name => this.root.querySelector("." + name);
        this.defaultName = "Equation " + id;
        this.title = find("layerTitle");
        this.rename = find("rename");
        this.nameField = find("layerName");
        this.up = find("moveUp");
        this.down = find("moveDown");
        this.remove = find("remove");
        this.color = find("color");
        // The creation ID stays fixed when rows move. Reset style uses this same default.
        const palette = EquationRow.palette;
        this.color.defaultValue = palette[(id - 1) % palette.length];
        this.input = find("equation");
        this.feedback = find("feedback");
        this.domainInfo = find("domainInfo");
        this.domainText = find("domainText");
        this.domainDetail = find("domainDetail");
        this.highlight = find("highlight");
        this.revert = find("revert");
        this.eye = find("visible");
        this.input.id = "equation-" + id;
        this.feedback.id = "feedback-" + id;
        this.input.setAttribute("aria-describedby", this.feedback.id);
        this.setName(this.defaultName);

        this.rename.onclick = () => {
            this.nameField.value = this.name;
            this.rename.hidden = true;
            this.nameField.hidden = false;
            this.nameField.focus();
            this.nameField.select();
        };
        this.nameField.onblur = () => {
            this.setName(this.nameField.value);
            this.changed(false);
            this.nameField.hidden = true;
            this.rename.hidden = false;
        };
        this.nameField.onkeydown = e => {
            if (e.isComposing || (e.key !== "Enter" && e.key !== "Escape")) return;
            e.preventDefault();
            if (e.key === "Escape") this.nameField.value = this.name;
            this.nameField.blur();
            this.rename.focus();
        };
        this.up.onclick = () => shift(this,-1);
        this.down.onclick = () => shift(this,1);
        this.root.onkeydown = e => {
            if (!e.altKey || e.isComposing || e.ctrlKey || e.metaKey) return;
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            shift(this, e.key === "ArrowUp" ? -1 : 1);
        };
        const activate = event => {
            if (!event.target.closest(".remove")) select(this);
        };
        this.root.addEventListener("focusin", activate);
        this.root.addEventListener("click", activate);
        this.remove.onclick = () => remove(this);
        this.eye.onclick = () => {
            this.setVisible(!this.visible);
            this.changed(true);
        };
        this.input.onscroll = () => { this.highlight.scrollLeft = this.input.scrollLeft; };
        this.input.oninput = () => this.edit(false);
        this.input.onkeydown = e => {
            if (e.isComposing) return;
            if (e.key === "Escape") this.restore();
            if (e.key === "Enter") this.edit(true);
        };
        this.revert.onclick = () => this.restore();

        this.opacity = find("opacity");
        this.opacityHint = find("opacityHint");
        this.lineWidth = find("lineWidth");
        this.glow = find("glow");
        this.radius = find("radius");
        this.sliders = [this.opacity, this.lineWidth, this.glow, this.radius];
        const controls = [this.color, ...this.sliders];
        for (const control of controls) {
            control.id = control.className + "-" + id;
            if (control.type === "range") control.nextElementSibling.setAttribute("for", control.id);
            control.oninput = () => {
                this.updateStroke();
                this.changed(true);
            };
        }
        find("resetStroke").onclick = () => {
            for (const control of controls) control.value = control.defaultValue;
            this.updateStroke();
            this.changed(true);
        };
        find("stroke").ontoggle = e => {
            if (e.target.open) e.target.scrollIntoView({block:"nearest"});
        };
        this.updateStroke();
    }

    // A display name is never used as a program identifier or a DOM id.
    setName(text) {
        this.name = text.trim() || this.defaultName;
        this.title.textContent = this.name;
        this.root.setAttribute("aria-label", this.name);
        this.input.setAttribute("aria-label", "Formula for " + this.name);
        this.rename.setAttribute("aria-label", "Rename " + this.name);
        this.rename.title = "Rename " + this.name;
        this.nameField.setAttribute("aria-label", "Name for " + this.name);
        this.up.setAttribute("aria-label", "Move " + this.name + " up, send backward");
        this.down.setAttribute("aria-label", "Move " + this.name + " down, bring forward");
        this.eye.setAttribute("aria-label", "Show " + this.name);
        this.color.setAttribute("aria-label", "Color for " + this.name);
        this.remove.setAttribute("aria-label", "Remove " + this.name);
    }

    updateStroke() {
        for (const control of this.sliders) {
            const text = control.value + (control === this.glow || control === this.opacity ? "%" : " px");
            control.nextElementSibling.value = text;
            control.setAttribute("aria-valuetext", text);
        }
        this.radius.disabled = this.glow.valueAsNumber === 0;
        const color = this.color.value;
        this.root.style.setProperty("--curve", color);
        this.color.title = "Change color (" + color.toUpperCase() + ")";
        this.opacityHint.textContent = this.opacity.valueAsNumber === 100 ? "" : this.opacity.value + "% opacity";
        this.style = {
            rgb: [1,3,5].map(i => parseInt(color.slice(i,i+2),16)),
            opacity: this.opacity.valueAsNumber / 100,
            width: this.lineWidth.valueAsNumber,
            gain: this.glow.valueAsNumber / 100,
            radius: this.radius.valueAsNumber
        };
    }

    setVisible(on) {
        this.visible = on;
        this.eye.setAttribute("aria-pressed", String(on));
        this.eye.title = on ? "Hide curve" : "Show curve";
        this.showFeedback();
    }

    showFeedback() {
        const error = this.error;
        this.root.classList.toggle("bad", !!error);
        this.input.setAttribute("aria-invalid", String(!!error));
        this.revert.hidden = !(error && this.layer.current);
        const current = this.layer.current, report = current?.domain;
        this.domainInfo.hidden = !report || !!error || this.pending || current.source !== this.input.value;
        if (!this.domainInfo.hidden) {
            const partial = report.markers === "partial";
            this.domainText.textContent = report.text + (partial ? " · Limit unresolved" : "");
            this.domainText.classList.toggle("uncertain", report.status !== "solved" || partial);
            this.domainDetail.textContent = report.detail;
        }
        this.highlight.replaceChildren();
        if (Number.isInteger(error?.at)) {
            const token = document.createElement("mark");
            token.textContent = this.input.value[error.at] || " ";
            this.highlight.append(this.input.value.slice(0, error.at), token);
            this.highlight.scrollLeft = this.input.scrollLeft;
        }
        if (error) {
            const detail = error instanceof CartesEquation.EquationError
                ? "Column " + (error.at + 1) + " · " + error.message
                : this.renderer.name === "Canvas 2D" ? "This operation requires WebGL 2." :
                "The shader rejected this expression. Check the argument types in Functions.";
            this.feedback.textContent = detail + (this.layer.current ? " Last valid equation kept." : "");
        } else this.feedback.textContent = this.visible ? "" : "Curve hidden";
    }

    edit(immediate) {
        clearTimeout(this.timer);
        const revision = this.layer.invalidate();
        const source = this.input.value;
        this.error = null;
        this.pending = !!(source.trim() || this.layer.current);
        this.showFeedback();
        this.changed(false);
        if (!this.pending) return;
        if (immediate) return this.apply(revision, source);
        this.timer = setTimeout(() => this.apply(revision, source), 160);
    }

    async apply(revision, source) {
        const layer = this.layer;
        try {
            if (source !== layer.current?.source && !await layer.replace(revision, source, this.renderer.prepare)) return;
        } catch (error) {
            if (layer.disposed || revision !== layer.revision) return;
            this.error = error;
        }
        if (layer.disposed || revision !== layer.revision) return;
        this.pending = false;
        this.showFeedback();
        this.changed(!this.error);
    }

    // Apply gallery styles to a fresh row through the same controls as a user edit.
    loadLayer(layer) {
        this.setName(layer.name);
        this.color.value = layer.color;
        for (const slider of this.sliders) {
            slider.value = layer[slider.className] ?? slider.defaultValue;
        }
        this.updateStroke();
        return this.load(layer.source);
    }

    load(source) {
        this.input.value = source;
        this.input.scrollLeft = 0;
        this.setVisible(true);
        return this.edit(true);
    }

    restore() {
        if (!this.layer.current) return;
        this.input.value = this.layer.current.source;
        this.edit(true);
        this.input.focus();
    }

    insert(name) {
        const {selectionStart: from, selectionEnd: to, value} = this.input;
        this.input.setRangeText(name + "(" + value.slice(from,to) + ")", from, to, "end");
        this.input.focus();
        if (from === to) this.input.setSelectionRange(from + name.length + 1, from + name.length + 1);
        this.edit(false);
    }

    dispose() {
        clearTimeout(this.timer);
        this.layer.dispose();
        this.root.remove();
    }
}
