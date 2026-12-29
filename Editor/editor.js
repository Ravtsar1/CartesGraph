(async () => {
    const el = id => document.getElementById(id);
    const surface = el("surface"), plot = el("plot"), axes = el("axes");
    const divider = el("split"), panel = el("sidebar");
    const workspace = el("workspace");
    const show = (id, on) => el(id).setAttribute("aria-pressed", String(on));
    const examples = [...document.querySelectorAll("[data-expression]")];
    const compact = matchMedia("(max-width:760px)");
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const rows = [];
    let active, nextId = 1;
    let disposed = false, contextLost = false;
    let width = 0, height = 0, density = 1;
    let grid = true, frame = 0;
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
        contextLost = true;
        notice("The graphics context was lost. Reload to restore the graph.");
        el("download").disabled = true;
    });

    function paint() {
        frame = 0;
        if (!width || !height || disposed || contextLost) return;
        const layers = rows.filter(row => row.visible && row.style.opacity > 0 && row.layer.current)
            .map(row => ({prepared: row.layer.current.prepared, style: row.style}));
        renderer.paint(layers, grid);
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
    function changed(redraw) {
        const ready = rows.some(row => row.layer.current);
        el("download").disabled = contextLost || !ready;
        if (rows.some(row => row.error)) status("Check equation", "error");
        else if (rows.some(row => row.pending)) status("Editing", "pending");
        else if (!ready) status("Enter equation", "pending");
        else status(rows.some(row => row.visible && row.style.opacity > 0 && row.layer.current) ? "Live" : "Hidden", "ok");
        for (const button of examples) {
            button.setAttribute("aria-pressed", String(active?.input.value === button.dataset.expression));
        }
        if (redraw) draw();
    }

    function select(row) {
        if (row === active) return;
        active?.root.classList.remove("active");
        active = row;
        row.root.classList.add("active");
        changed(false);
    }
    function add(focus = true) {
        const row = new EquationRow(nextId++, {renderer, select, remove, changed});
        rows.push(row);
        el("layers").append(row.root);
        select(row);
        if (focus) {
            row.input.focus({preventScroll:true});
            row.root.scrollIntoView({block:"nearest"});
        }
        return row;
    }
    function remove(row) {
        const index = rows.indexOf(row);
        if (index < 0) return;
        rows.splice(index,1);
        row.dispose();
        if (!rows.length) add();
        else {
            if (active === row) select(rows[Math.min(index,rows.length-1)]);
            active.input.focus();
        }
        changed(true);
    }
    el("addEquation").onclick = () => add();
    el("addEquation").disabled = false;

    function loadExample(source) {
        // A preset must not move the other curves out of view.
        if (rows.length === 1) home();
        active.load(source);
        active.root.scrollIntoView({block:"nearest"});
    }
    for (const button of examples) button.onclick = () => loadExample(button.dataset.expression);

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
            insert.onclick = () => active.insert(name);
            const tryIt = document.createElement("button");
            tryIt.textContent = "Try";
            tryIt.title = example;
            tryIt.setAttribute("aria-label","Plot "+example);
            tryIt.onclick = () => loadExample(example);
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
        disposed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        window.removeEventListener("resize", layout);
        for (const row of rows) row.dispose();
        renderer.dispose();
    });
    await add(false).load("x^2 + y^2 = 4");
})();
