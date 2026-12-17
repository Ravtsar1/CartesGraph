// Observe sketch calls and shader inputs without a DOM, GPU or network.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const root = join(__dirname, "..");
const read = file => readFileSync(join(root, file), "utf8");

function environment(width, height) {
    const calls = [];
    const env = {
        width, height, windowWidth: width, windowHeight: height,
        mouseX: 50, mouseY: 40, mouseIsPressed: false, frameCount: 0,
        calls, shaders: [],
        createCanvas(w, h) {
            env.width = w;
            env.height = h;
            return { parent() {} };
        },
        pixelDensity(value) {
            if (value !== undefined) env.density = value;
            return env.density ?? 1;
        },
        loadFont() { return {}; },
        loadShader(vertex, fragment) {
            return env.createShader(read(vertex.slice(1)), read(fragment.slice(1)));
        },
        createShader(vertex, fragment) {
            const shader = {
                vertex, fragment, uniforms: {},
                setUniform(key, value) { shader.uniforms[key] = value; }
            };
            env.shaders.push(shader);
            return shader;
        }
    };
    for (const name of [
        "rectMode", "noStroke", "clear", "background", "filter", "push", "translate",
        "rotate", "scale", "fill", "rect", "pop", "textSize", "textFont", "text",
        "circle", "noFill", "stroke", "strokeWeight", "beginShape", "vertex", "endShape"
    ]) {
        env[name] = (...args) => calls.push({ name, args });
    }
    return env;
}

function loadClass(path, name) {
    return vm.runInNewContext(read(path) + "\n" + name, {}, { filename: path });
}

module.exports = { root, read, environment, loadClass };
