(async () => {
    const el = id => document.getElementById(id);
    const surface = el("surface"), plot = el("plot"), axes = el("axes");
    const input = el("equation"), divider = el("split"), panel = el("sidebar");
    const workspace = el("workspace");
    const show = (id, on) => el(id).setAttribute("aria-pressed", String(on));
    const examples = [...document.querySelectorAll("[data-expression]")];
    const compact = matchMedia("(max-width:760px)");
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const layer = new CartesEquation.Layer();
    let width = 0, height = 0, density = 1;
    let visible = true, grid = true, frame = 0, timer;
    let renderer;

    function notice(text) {
        el("notice").textContent = text;
        el("notice").hidden = !text;
    }
    el("help").onclick = () => el("guide").showModal();
    el("toggle").onclick = () => {
        const closed = workspace.classList.toggle("closed");
        el("toggle").setAttribute("aria-expanded", String(!closed));
        if (!closed) syncPanel();
    };

    // Sidebar sizing in CSS pixels. On narrow screens the handle moves vertically.
    const preferred = {wide: null, short: null};
    function syncPanel(value) {
        const short = compact.matches;
        const side = short ? "short" : "wide";
        const length = short ? workspace.clientHeight : workspace.clientWidth;
        const max = Math.max(64, Math.min(short ? 440 : 620, length - (short ? 135 : 300)));
        const min = Math.min(max, short ? 158 : 320);
        if (Number.isFinite(value)) preferred[side] = clamp(value, min, max);
        const natural = short ? clamp(innerHeight * .31, 171, 260) : clamp(innerWidth * .27, 336, 406);
        const size = Math.round(clamp(preferred[side] ?? natural, min, max));
        workspace.style.setProperty(short ? "--short" : "--panel", size + "px");
        divider.setAttribute("aria-orientation", short ? "horizontal" : "vertical");
        divider.setAttribute("aria-valuemin", min);
        divider.setAttribute("aria-valuemax", max);
        divider.setAttribute("aria-valuenow", size);
    }
    divider.onpointerdown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        divider.setPointerCapture(e.pointerId);
    };
    divider.onpointermove = e => {
        if (!divider.hasPointerCapture(e.pointerId)) return;
        const rect = workspace.getBoundingClientRect();
        syncPanel(compact.matches ? e.clientY - rect.top : e.clientX - rect.left);
    };
    divider.onkeydown = e => {
        const keys = compact.matches ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
        const dir = keys.indexOf(e.key);
        if (dir < 0) return;
        e.preventDefault();
        syncPanel((compact.matches ? panel.offsetHeight : panel.offsetWidth) + (dir ? 20 : -20));
    };
    syncPanel();

    try { renderer = await CartesRenderer.mount(surface); }
    catch (error) {
        notice("Could not start a renderer. Reload the page to retry.");
        el("status").textContent = "Unavailable";
        console.error(error);
        return;
    }
    const camera = renderer.camera;
    el("engine").textContent = renderer.name;
    renderer.element.addEventListener("webglcontextlost", () => {
        notice("The graphics context was lost. Reload to restore the graph.");
        el("download").disabled = true;
    });

    const controls = [...el("stroke").querySelectorAll("input")];
    function updateStroke() {
        for (const control of controls) {
            const text = control.value + (control.id === "glow" ? "%" : " px");
            control.nextElementSibling.value = text;
            control.setAttribute("aria-valuetext", text);
        }
        el("radius").disabled = el("glow").valueAsNumber === 0;
        draw();
    }
    for (const control of controls) control.oninput = updateStroke;
    el("resetStroke").onclick = () => {
        for (const control of controls) control.value = control.defaultValue;
        updateStroke();
    };

    function paint() {
        frame = 0;
        if (!width || !height || layer.disposed) return;
        renderer.paint(visible ? layer.current?.prepared : null, grid, {
            width: el("lineWidth").valueAsNumber,
            gain: el("glow").valueAsNumber / 100,
            radius: el("radius").valueAsNumber
        });
        CartesRenderer.decorate(axes, camera, density, grid);
    }
    function draw() {
        if (!frame) frame = requestAnimationFrame(paint);
    }
    function home() {
        camera.centreX = camera.centreY = 0;
        camera.sideLength = 8 * Math.max(1, height / Math.max(width, 1));
        camera.constrainUnit125();
        draw();
    }
    let firstSize = true;
    function resize() {
        const w = surface.clientWidth, h = surface.clientHeight;
        const d = Math.min(2, Math.max(1, Math.round(devicePixelRatio || 1)));
        if (width === w && height === h && density === d) return;
        width = w;
        height = h;
        density = d;
        if (!w || !h) return;
        renderer.resize(w, h, d);
        axes.width = w * d;
        axes.height = h * d;
        if (firstSize) {
            firstSize = false;
            home();
        }
        draw();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    function layout() { syncPanel(); resize(); }
    window.addEventListener("resize", layout);
    resize();
    document.fonts.load("18px Inconsolata").then(draw, draw);

    function status(label, state) {
        el("status").textContent = label;
        el("status").dataset.state = state;
    }
    function mark(at) {
        const line = el("highlight");
        line.replaceChildren();
        if (!Number.isInteger(at)) return;
        const token = document.createElement("mark");
        token.textContent = input.value[at] || " ";
        line.append(input.value.slice(0, at), token, input.value.slice(at + 1));
        line.scrollLeft = input.scrollLeft;
    }
    input.onscroll = () => { el("highlight").scrollLeft = input.scrollLeft; };
    function feedback(error) {
        const failed = Boolean(error);
        const previous = layer.current;
        el("card").classList.toggle("bad", failed);
        input.setAttribute("aria-invalid", String(failed));
        el("revert").hidden = !(failed && previous);
        mark(error?.at);
        if (failed) {
            status("Check equation", "error");
            const detail = error instanceof CartesEquation.EquationError
                ? "Column " + (error.at + 1) + " · " + error.message
                : renderer.name === "Canvas 2D" ? "This operation requires WebGL 2." :
                "The shader rejected this expression. Check the argument types in Functions.";
            el("feedback").textContent = detail + (previous ? " Last valid equation kept." : "");
            notice(previous && visible ? "Showing the last valid curve" : "");
        } else {
            status(visible ? "Live" : "Hidden", "ok");
            el("feedback").textContent = visible ? "" : "Curve hidden";
            notice("");
        }
        for (const button of examples) {
            button.setAttribute("aria-pressed", String(previous?.source === button.dataset.expression));
        }
    }
    let error = null;
    async function apply(revision, text) {
        try {
            if (text !== layer.current?.source && !await layer.replace(revision, text, renderer.prepare)) return;
            if (layer.disposed || layer.revision !== revision) return;
            error = null;
            feedback(null);
            el("download").disabled = false;
            draw();
        } catch (problem) {
            if (layer.revision !== revision || layer.disposed) return;
            error = problem;
            feedback(problem);
        }
    }
    function edit(immediate) {
        clearTimeout(timer);
        const revision = layer.invalidate();
        const text = input.value;
        mark();
        if (immediate) return apply(revision, text);
        status("Editing", "pending");
        timer = setTimeout(() => apply(revision, text), 160);
    }
    function restore() {
        if (!layer.current) return;
        input.value = layer.current.source;
        edit(true);
        input.focus();
    }
    input.oninput = () => edit(false);
    input.onkeydown = e => {
        if (e.key === "Escape") restore();
        if (e.key === "Enter") edit(true);
    };
    el("revert").onclick = restore;
    function setVisibility(on) {
        visible = on;
        show("visible", on);
        el("visible").title = on ? "Hide curve" : "Show curve";
        feedback(error);
        draw();
    }
    el("visible").onclick = () => setVisibility(!visible);
    for (const button of examples) button.onclick = () => {
        input.value = button.dataset.expression;
        input.scrollLeft = 0;
        setVisibility(true);
        home();
        edit(true);
        if (compact.matches) panel.scrollTop = 0;
    };

    function switchPanel(functions) {
        show("samplesTab", !functions);
        show("functionsTab", functions);
        el("examples").hidden = functions;
        el("functions").hidden = !functions;
        if (functions && !compact.matches) el("search").focus();
    }
    el("samplesTab").onclick = () => switchPanel(false);
    el("functionsTab").onclick = () => switchPanel(true);
    function catalog() {
        const host = el("catalog");
        host.replaceChildren();
        const query = el("search").value.trim().toLowerCase();
        let section = "";
        for (const entry of CartesEquation.catalog) {
            const {category, name, example} = entry;
            if (!(category + " " + name).toLowerCase().includes(query)) continue;
            if (section !== category) {
                section = category;
                const heading = document.createElement("h2");
                heading.textContent = category;
                host.append(heading);
            }
            const row = document.createElement("div");
            row.className = "row";
            const insert = document.createElement("button");
            insert.textContent = name;
            insert.title = "Insert " + name;
            insert.onclick = () => {
                const from = input.selectionStart;
                const to = input.selectionEnd;
                const text = input.value.slice(from,to);
                input.setRangeText(name+"("+text+")",from,to,"end");
                input.focus();
                if (!text) input.setSelectionRange(from+name.length+1,from+name.length+1);
                edit(false);
            };
            const tryIt = document.createElement("button");
            tryIt.textContent = "Try";
            tryIt.title = example;
            tryIt.setAttribute("aria-label","Plot "+example);
            tryIt.onclick = () => {
                input.value = example;
                input.scrollLeft = 0;
                setVisibility(true);
                home();
                edit(true);
                if (compact.matches) panel.scrollTop=0;
            };
            row.append(insert,tryIt);
            host.append(row);
        }
        if (!host.children.length) {
            const empty = document.createElement("p");
            empty.textContent = "No matching functions.";
            host.append(empty);
        }
    }
    el("search").oninput = catalog;
    catalog();

    function zoom(factor, x = width / 2, y = height / 2) {
        if (!width || !height) return;
        const [beforeX, beforeY] = camera.convertPixPos2UnitPos(x, y);
        camera.sideLength = clamp(camera.sideLength * factor, .0001, 100000);
        const [afterX, afterY] = camera.convertPixPos2UnitPos(x, y);
        camera.centreX += beforeX - afterX;
        camera.centreY += beforeY - afterY;
        camera.constrainUnit125();
        draw();
    }
    function pan(dx, dy) {
        if (!width || !height) return;
        camera.centreX -= camera.convertPix2UnitX(dx);
        camera.centreY += camera.convertPix2UnitY(dy);
        draw();
    }
    el("plus").onclick = () => zoom(.8);
    el("minus").onclick = () => zoom(1.25);
    el("home").onclick = home;
    el("grid").onclick = () => { grid = !grid; show("grid", grid); draw(); };
    plot.onkeydown = e => {
        if (e.target !== plot || e.ctrlKey || e.metaKey || e.altKey) return;
        const actions = {
            "0":home, "+":() => zoom(.8), "=":() => zoom(.8), "-":() => zoom(1.25),
            ArrowLeft:() => pan(40, 0), ArrowRight:() => pan(-40, 0),
            ArrowUp:() => pan(0, 40), ArrowDown:() => pan(0, -40)
        };
        if (Object.hasOwn(actions, e.key)) { e.preventDefault(); actions[e.key](); }
    };
    function point(e) {
        const bounds = surface.getBoundingClientRect();
        return [e.clientX - bounds.left, e.clientY - bounds.top];
    }
    let drag;
    surface.onpointerdown = e => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.preventDefault();
        plot.focus({preventScroll:true});
        surface.setPointerCapture(e.pointerId);
        drag = point(e);
    };
    surface.onpointermove = e => {
        if (!width || !height || !e.isPrimary) return;
        const [x, y] = point(e);
        if (drag && surface.hasPointerCapture(e.pointerId)) {
            pan(x - drag[0], y - drag[1]);
            drag = [x, y];
        }
        const [u, v] = camera.convertPixPos2UnitPos(x, y);
        el("position").textContent = "x  " + u.toFixed(3) + "    y  " + v.toFixed(3);
    };
    surface.onlostpointercapture = () => { drag = null; };
    surface.onpointerleave = () => { el("position").textContent = "x  —    y  —"; };
    surface.addEventListener("wheel", e => {
        if (!e.deltaY) return;
        e.preventDefault();
        zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? .05 : .0017), -.35, .35)), ...point(e));
    }, {passive:false});

    el("download").onclick = () => {
        if (!width || !height) return;
        if (frame) cancelAnimationFrame(frame);
        paint();
        const copy = document.createElement("canvas");
        copy.width = axes.width;
        copy.height = axes.height;
        const ctx = copy.getContext("2d");
        ctx.drawImage(renderer.element, 0, 0);
        ctx.drawImage(axes, 0, 0);
        copy.toBlob(blob => {
            if (!blob) return notice("Could not export this image.");
            const a = document.createElement("a");
            a.download = "CartesGraph.png";
            a.href = URL.createObjectURL(blob);
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        });
    };

    window.addEventListener("pagehide", e => {
        if (e.persisted) return;
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        observer.disconnect();
        window.removeEventListener("resize", layout);
        layer.dispose();
        renderer.dispose();
    });
    await edit(true);
})();
