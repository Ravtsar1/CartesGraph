// One stable DOM row owns one revision stream and one last valid plot.
// Selecting another row never transfers its draft, timer or renderer resources.
class EquationRow {
    constructor(id, {renderer, select, remove, changed}) {
        this.layer = new CartesEquation.Layer();
        this.renderer = renderer;
        this.changed = changed;
        this.visible = true;
        this.pending = false;
        this.error = null;

        this.root = document.getElementById("equationRow").content.firstElementChild.cloneNode(true);
        const find = name => this.root.querySelector("." + name);
        const title = find("layerTitle");
        this.input = find("equation");
        this.feedback = find("feedback");
        this.highlight = find("highlight");
        this.revert = find("revert");
        this.eye = find("visible");
        title.id = "title-" + id;
        title.textContent = "Equation " + id;
        this.root.setAttribute("aria-labelledby", title.id);
        this.input.id = "equation-" + id;
        title.htmlFor = this.input.id;
        this.feedback.id = "feedback-" + id;
        this.input.setAttribute("aria-describedby", this.feedback.id);
        this.eye.setAttribute("aria-label", "Show equation " + id);
        find("remove").setAttribute("aria-label", "Remove equation " + id);

        const activate = event => {
            if (!event.target.closest(".remove")) select(this);
        };
        this.root.addEventListener("focusin", activate);
        this.root.addEventListener("click", activate);
        find("remove").onclick = () => remove(this);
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

        this.color = find("color");
        this.color.setAttribute("aria-label", "Color for equation " + id);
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
