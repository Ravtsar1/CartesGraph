(async () => {
    const el = id => document.getElementById(id);
    const surface = el("surface"), plot = el("plot"), axes = el("axes");
    const divider = el("split"), panel = el("sidebar");
    const workspace = el("workspace");
    const show = (id, on) => el(id).setAttribute("aria-pressed", String(on));
    const examples = new Map();
    let pressedExample;
    const compact = matchMedia("(max-width:760px)");
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const list = el("layers");
    // Paint top to bottom. A lower row composites over the rows above it.
    const rows = [];
    let active, cancelReorder, nextId = 1;
    let disposed = false, contextLost = false;
    let width = 0, height = 0, density = 1;
    let grid = true, markers = true, frame = 0;
    let renderer, projects;

    function notice(text) {
        el("notice").textContent = text;
        el("notice").hidden = !text;
    }
    el("help").onclick = () => el("guide").showModal();
    const markerTools = el("markerTools"), tip = el("markerTip");
    const markerButton = el("markers"), domainGuide = el("domainGuide");
    markerButton.onclick = () => { markers = !markers; show("markers", markers); draw(); };
    markerTools.onpointerenter = markerTools.onfocusin = () => { tip.hidden = false; };
    markerTools.onpointerleave = e => {
        if (e.pointerType !== "touch" && !markerTools.matches(":has(:focus-visible)")) tip.hidden = true;
    };
    markerTools.onfocusout = e => {
        if (!markerTools.contains(e.relatedTarget)) tip.hidden = true;
    };
    document.addEventListener("pointerdown", e => {
        if (!markerTools.contains(e.target)) tip.hidden = true;
    });
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape" || tip.hidden) return;
        if (tip.contains(document.activeElement)) markerButton.focus();
        tip.hidden = true;
    });
    document.addEventListener("click", e => {
        const link = e.target.closest('a[href="#domainGuide"]');
        if (!link) return;
        e.preventDefault();
        if (tip.contains(link)) markerButton.focus();
        tip.hidden = true;
        domainGuide.showModal();
        domainGuide.scrollTop = 0;
    });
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
        // p5 can append the canvas before context creation fails and before
        // the instance registers it for removal.
        surface.replaceChildren();
        const missing = typeof p5 !== "function";
        const message = el("startupError");
        message.querySelector("h2").textContent = missing ? "Could not load p5.js" : "WebGL 2 could not start";
        message.querySelector("p").textContent = missing
            ? "Open the full CartesGraph folder with vendor/p5.min.js in place, or use the standalone HTML file."
            : "CartesGraph requires WebGL 2. Check graphics acceleration in your browser or try another WebGL 2 browser.";
        message.hidden = false;
        el("retryRenderer").onclick = () => location.reload();
        workspace.classList.add("closed");
        el("toggle").setAttribute("aria-expanded", "false");
        el("toggle").disabled = true;
        plot.querySelector(".tools").hidden = true;
        plot.removeAttribute("aria-describedby");
        el("moves").hidden = el("position").hidden = true;
        el("engine").textContent = "WebGL 2";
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

    const mode=el("renderMode"), compare=el("compareLayers"), dialog=el("comparison");
    mode.disabled=compare.disabled=false;
    mode.onchange=draw;
    function visibleLayers() {
        return rows.filter(row=>row.visible && row.style.opacity>0 && row.layer.current)
            .map(row=>({prepared:row.layer.current.prepared,style:row.style}));
    }
    const labels={individual:"Individual",single:"Single shader",rgba:"RGBA ×4"};
    let trial=0;
    const urls=[];
    function clearResults() {
        el("comparisonResults").hidden=true;
        el("timings").replaceChildren();
        for (const url of urls) URL.revokeObjectURL(url);
        urls.length=0;
    }
    dialog.querySelector(".close").onclick=()=>dialog.close();
    dialog.onclose=()=>{
        trial++;
        clearResults();
        if (!disposed) draw();
    };
    compare.onclick=()=>runComparison(false);
    async function runComparison(mute) {
        const id=++trial, status=el("comparisonStatus");
        clearResults();
        if (!dialog.open) dialog.showModal();
        const layers=visibleLayers();
        if (mute) for (const row of layers) row.style={...row.style,gain:0};
        const suffix=mute?"-no-glow":"";
        el("otherGlow").textContent=mute?"Compare with project glow":"Compare without glow";
        el("otherGlow").onclick=()=>runComparison(!mute);
        if (!layers.length || contextLost || rows.some(r=>r.pending)) {
            status.textContent="Wait for edits to finish and make at least one valid equation visible.";
            return;
        }
        const images={};
        function pause(key,i,count) {
            status.textContent=labels[key]+" · "+(i ? "frame "+i+" of "+count : "preparing shaders")+" · Close to stop";
            return new Promise((resolve,reject)=>requestAnimationFrame(()=>{
                if (id!==trial || !dialog.open || disposed) reject(Error("Cancelled"));
                else {
                    const live=visibleLayers();
                    if (live.length!==layers.length || live.some((r,j)=>r.prepared!==layers[j].prepared))
                        reject(Error("The equations changed. Run the comparison again."));
                    else resolve();
                }
            }));
        }
        try {
            const report=await CartesProfile.compare(renderer,layers,grid,markers,{
                pause,snapshot:(key,canvas)=>{ images[key]=canvas.toDataURL("image/png"); }
            });
            if (id!==trial || !dialog.open) return;
            report.density=density;
            report.glow=mute?"disabled":"project";
            el("saveReport").download="CartesGraph-renderers"+suffix+".json";
            status.textContent=report.layers+" visible · "+report.width+" × "+report.height+
                " px · "+(mute?"glow off":"project glow")+" · "+report.frames+" warm frames per mode · milliseconds";
            for (const r of report.results) {
                const row=el("timings").insertRow();
                for (const value of [labels[r.mode],r.draws,r.median.toFixed(1),r.p95.toFixed(1),
                    r.first.toFixed(1),r.diff.mean.toFixed(3)]) row.insertCell().textContent=value;
                const link=document.createElement("a");
                link.href=images[r.mode];
                link.download="CartesGraph-"+r.mode+suffix+".png";
                link.textContent="PNG";
                link.setAttribute("aria-label","Save "+labels[r.mode]+" PNG");
                row.insertCell().append(link);
            }
            const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
            const url=URL.createObjectURL(blob);
            urls.push(url);
            el("saveReport").href=url;
            el("comparisonResults").hidden=false;
        } catch (error) {
            if (id===trial) status.textContent=error.message;
        } finally {
            if (!disposed && id===trial) draw();
        }
    }

    function paint() {
        frame = 0;
        if (!width || !height || disposed || contextLost) return;
        const stats=renderer.paint(visibleLayers(),grid,markers,mode.value||"individual");
        if (stats) {
            const count=el("drawCount");
            el("renderTools").toggleAttribute("data-fallback",!!stats.fallback);
            count.textContent=stats.fallback ? "Using Individual" : stats.draws+(stats.draws===1?" draw":" draws");
            count.title=stats.fallback || "Equation draws, excluding the grid";
        }
        CartesRenderer.decorate(axes, camera, density, grid);
        projects?.refresh();
    }
    function draw() {
        if (!frame) frame = requestAnimationFrame(paint);
    }
    // Save the shorter visible span so panel resizing never counts as an edit.
    let span = 8;
    function setSpan(value) {
        span = value;
        camera.sideLength = span * Math.max(1, height / Math.max(1, width));
        camera.constrainUnit125();
        draw();
    }
    function home() {
        camera.centreX = camera.centreY = 0;
        setSpan(8);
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
        } else setSpan(span);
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
        const match = examples.get(active?.input.value);
        if (match !== pressedExample) {
            pressedExample?.setAttribute("aria-pressed", "false");
            match?.setAttribute("aria-pressed", "true");
            pressedExample = match;
        }
        if (redraw) draw();
        else projects?.refresh();
    }

    function select(row) {
        if (row === active) return;
        active?.root.classList.remove("active");
        active = row;
        row.root.classList.add("active");
        changed(false);
    }
    function updateOrder() {
        rows.forEach((row,i) => {
            row.up.disabled = i === 0;
            row.down.disabled = i === rows.length - 1;
        });
    }
    function move(row, to) {
        const from = rows.indexOf(row);
        if (from < 0 || to === from || to < 0 || to >= rows.length) return;
        const focus = row.root.contains(document.activeElement) ? document.activeElement : null;
        // Move the existing row, preserving its timer, shader and edit history.
        rows.splice(from,1);
        rows.splice(to,0,row);
        list.insertBefore(row.root, rows[to+1]?.root ?? null);
        updateOrder();
        select(row);
        if (focus) {
            const target = focus.disabled || focus.hidden ? row.input : focus;
            target.focus({preventScroll:true});
        }
        row.root.scrollIntoView({block:"nearest"});
        el("orderNotice").textContent = row.name + ", position " + (to+1) + " of " + rows.length + " from top" + (to === 0 ? ", back" : to === rows.length - 1 ? ", front" : "");
        draw();
    }
    function shift(row, delta) {
        cancelReorder?.();
        move(row,rows.indexOf(row)+delta);
    }
    function add(focus = true) {
        cancelReorder?.();
        const row = new EquationRow(nextId++, {renderer, select, remove, shift, changed});
        rows.push(row);
        list.append(row.root);
        updateOrder();
        select(row);
        if (focus) {
            row.input.focus({preventScroll:true});
            row.root.scrollIntoView({block:"nearest"});
        }
        return row;
    }
    function remove(row) {
        cancelReorder?.();
        const index = rows.indexOf(row);
        if (index < 0) return;
        rows.splice(index,1);
        row.dispose();
        updateOrder();
        if (!rows.length) add();
        else {
            if (active === row) select(rows[Math.min(index,rows.length-1)]);
            active.input.focus();
        }
        changed(true);
    }
    el("addEquation").onclick = () => add();
    el("addEquation").disabled = false;

    // Dragging only previews the insertion point until release. The arrows
    // and keyboard shortcuts go through the same move operation.
    list.onpointerdown = e => {
        const grip = e.target.closest(".grip");
        if (!grip || !e.isPrimary || e.button !== 0 || rows.length < 2) return;
        e.preventDefault();
        cancelReorder?.();
        const row = rows.find(item => item.root.contains(grip));
        const from = rows.indexOf(row);
        const events = new AbortController();
        const options = {signal:events.signal};
        let to = from, marker, scrollFrame, y = e.clientY;
        select(row);
        row.root.classList.add("dragging");
        function position() {
            // Count other row centers above the pointer. Rows can vary in height.
            to = 0;
            for (const other of rows) {
                if (other === row) continue;
                const box = other.root.getBoundingClientRect();
                if (y > box.top + box.height/2) to++;
            }
            if (marker) delete marker.dataset.drop;
            marker = to === from ? null : rows[to].root;
            if (marker) marker.dataset.drop = to < from ? "before" : "after";
        }
        function scroll() {
            const host = compact.matches ? panel : list;
            const box = host.getBoundingClientRect();
            const step = y < box.top+20 ? -8 : y > box.bottom-20 ? 8 : 0;
            const before = host.scrollTop;
            if (step) host.scrollTop += step;
            if (host.scrollTop !== before) {
                position();
                scrollFrame = requestAnimationFrame(scroll);
            }
        }
        function finish(commit) {
            events.abort();
            cancelAnimationFrame(scrollFrame);
            cancelReorder = null;
            row.root.classList.remove("dragging");
            if (marker) delete marker.dataset.drop;
            if (commit) move(row,to);
        }
        cancelReorder = () => finish(false);
        window.addEventListener("pointermove", event => {
            if (event.pointerId !== e.pointerId) return;
            y = event.clientY;
            position();
            cancelAnimationFrame(scrollFrame);
            scrollFrame = requestAnimationFrame(scroll);
        },options);
        window.addEventListener("pointerup", event => {
            if (event.pointerId !== e.pointerId) return;
            y = event.clientY;
            position();
            finish(true);
        },options);
        window.addEventListener("pointercancel", cancelReorder, options);
        window.addEventListener("blur", cancelReorder, options);
        window.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                finish(false);
            }
        },{...options,capture:true});
    };

    function loadExample(source) {
        // A quick example edits only the selected row and preserves the camera.
        active.load(source);
        active.root.scrollIntoView({block:"nearest"});
    }
    function appendLayers(layers) {
        for (const layer of layers) add(false).loadLayer(layer);
        active.root.scrollIntoView({block:"nearest"});
    }

    function buildExamples() {
        const topic = el("exampleTopic"), search = el("exampleSearch"), host = el("exampleList");
        const groups = [];
        const normalize = value => value.toLowerCase().replace(/\s+/g, "");
        function label(parent, tag, text) {
            const node = document.createElement(tag);
            node.textContent = text;
            parent.append(node);
            return node;
        }
        for (const group of CartesExamples) {
            topic.add(new Option(group.topic, group.topic));
            const section = document.createElement("section");
            label(section, "h2", group.topic);
            if (group.hint) label(section, "p", group.hint);
            const entries = [];
            for (const item of group.items) {
                const button = document.createElement("button");
                button.type = "button";
                label(button, "span", item.name);
                if (item.layers) {
                    label(button, "span", "Add " + item.layers.length + " rows").className = "addRows";
                    for (const layer of item.layers) {
                        label(button, "code", layer.source).style.setProperty("--curve", layer.color);
                    }
                    button.onclick = () => appendLayers(item.layers);
                } else {
                    button.dataset.expression = item.source;
                    button.setAttribute("aria-pressed", "false");
                    label(button, "code", item.source);
                    button.onclick = () => loadExample(item.source);
                    examples.set(item.source, button);
                }
                const terms = [group.topic, item.name, item.keywords, item.source];
                for (const layer of item.layers ?? []) terms.push(layer.name, layer.source);
                entries.push({button, text:normalize(terms.join(" "))});
                section.append(button);
            }
            host.append(section);
            groups.push({section, topic:group.topic, entries});
        }
        function filter() {
            const query = normalize(search.value);
            let found = false;
            for (const group of groups) {
                const selected = !topic.value || group.topic === topic.value;
                let visible = false;
                for (const {button, text} of group.entries) {
                    button.hidden = !selected || !text.includes(query);
                    if (!button.hidden) visible = true;
                }
                group.section.hidden = !visible;
                if (visible) found = true;
            }
            el("noExamples").hidden = found;
            host.scrollTop = 0;
        }
        search.oninput = topic.onchange = filter;
        filter();
    }
    buildExamples();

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
        setSpan(clamp(span * factor, .0001, 100000));
        const [afterX, afterY] = camera.convertPixPos2UnitPos(x, y);
        camera.centreX += beforeX - afterX;
        camera.centreY += beforeY - afterY;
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
        projects?.flush();
        if (e.persisted) return;
        cancelReorder?.();
        disposed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        window.removeEventListener("resize", layout);
        for (const row of rows) row.dispose();
        renderer.dispose();
    });
    // Opening a project stages each shader and row off-screen. Nothing in the
    // current graph is detached until the entire candidate is ready.
    function capture(title) {
        const view = {x:camera.centreX, y:camera.centreY, span, grid, markers};
        const layers = rows.map(row => ({
            name:row.name, source:row.input.value, color:row.color.value, visible:row.visible,
            lineWidth:+row.lineWidth.value, opacity:+row.opacity.value,
            glow:+row.glow.value, radius:+row.radius.value
        }));
        return {format:"CartesGraph", version:1, title, view, layers};
    }
    function lock(value) {
        workspace.inert = value;
        if (value) {
            cancelReorder?.();
            status("Opening project", "pending");
        } else changed(true);
    }
    async function install(project, draft) {
        const staged = [];
        try {
            for (const layer of project.layers) {
                const row = new EquationRow(staged.length + 1, {renderer, select, remove, shift, changed});
                staged.push(row);
                await row.loadLayer(layer);
                // Only a local draft can restore invalid/empty input for further editing.
                const unfinished = draft && (!layer.source.trim() || row.error instanceof CartesEquation.EquationError);
                if (!unfinished && (row.error || !row.layer.current))
                    throw Error("Equation " + staged.length + ". " + (row.error?.message || "Cannot draw this equation."));
                if (contextLost || disposed) throw Error("The renderer is unavailable.");
                row.setVisible(layer.visible);
            }
        } catch (error) {
            for (const row of staged) row.dispose();
            throw error;
        }
        const previous = rows.splice(0, rows.length, ...staged);
        list.replaceChildren(...rows.map(row => row.root));
        for (const row of previous) row.dispose();
        nextId = rows.length + 1;
        active = null;
        updateOrder();
        select(rows[0]);
        panel.scrollTop = list.scrollTop = 0;
        grid = project.view.grid;
        markers = project.view.markers;
        show("grid", grid);
        show("markers", markers);
        camera.centreX = project.view.x;
        camera.centreY = project.view.y;
        setSpan(project.view.span);
    }
    await add(false).load("x^2 + y^2 = 4");
    projects = CartesProjects({
        capture, install, lock,
        ready:() => rows.every(row => !row.pending && !row.error && row.input.value === row.layer.current?.source)
    });
})();
