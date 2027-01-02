// Injected only into isolated Chrome tests with WebGL disabled or p5 omitted.
(() => {
    const endpoint = document.currentScript.dataset.result;
    const id = name => document.getElementById(name);
    const report = {errors:[]};
    addEventListener("error", e => report.errors.push(e.message || "Page error"));
    addEventListener("unhandledrejection", e => report.errors.push(String(e.reason)));
    addEventListener("load", async () => {
        for (let i=0; i<120 && id("status").textContent==="Starting"; i++) {
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        report.cause = typeof p5 === "function" ? "no-webgl" : "no-p5";
        const failure = id("startupError");
        const expected = report.cause === "no-webgl" ? "WebGL 2" : "vendor/p5.min.js";
        if (!failure.getClientRects().length || !failure.textContent.includes(expected) ||
            id("status").textContent !== "Unavailable" || !id("retryRenderer").getClientRects().length)
            report.errors.push("Missing startup guidance for " + report.cause);
        if (id("surface").querySelector("canvas") || !id("download").disabled ||
            !id("projects").disabled || !id("addEquation").disabled || id("layers").children.length)
            report.errors.push("Unexpected graph or enabled editing after startup failure");
        id("help").click();
        if (!id("guide").open) report.errors.push("Help is unavailable");
        report.complete = true;
        await fetch(endpoint, {method:"POST",body:JSON.stringify(report)});
    });
})();
