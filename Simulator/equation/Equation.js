// Classic script for the editor and a CommonJS export for the offline tests.
// This module deliberately knows nothing about p5, DOM elements or the GPU.
const CartesEquation = (() => {
    class EquationError extends Error {
        constructor(message, at) {
            super(message);
            this.name = "EquationError";
            this.at = at;
        }
    }

    function tokenize(source) {
        if (source.length > 512) throw new EquationError("Use at most 512 characters.", 512);
        const tokens = [];
        const pattern = /\s+|(?:\d+(?:\.\d*)?|\.\d+)|[A-Za-z_]\w*|./gy;
        for (const match of source.matchAll(pattern)) {
            const value = match[0], at = match.index;
            if (/^\s/.test(value)) continue;
            if (tokens.length >= 128) throw new EquationError("Use at most 128 tokens.", at);
            if (value === "/" && ["*", "/"].includes(source[at + 1])) {
                throw new EquationError("Use a single / for division.", at);
            }
            let kind = value;
            if (/^[\d.]/.test(value)) {
                const n = Number(value);
                if (value === "." || !Number.isFinite(Math.fround(n)) || (/[1-9]/.test(value) && Math.fround(n) === 0)) {
                    throw new EquationError("Enter a decimal number in range.", at);
                }
                kind = "number";
            } else if (/^[A-Za-z_]/.test(value)) {
                if (value !== "x" && value !== "y") {
                    throw new EquationError("Only x and y are available. Use * to multiply.", at);
                }
            } else if (!"+-*/^()=".includes(value)) {
                throw new EquationError("Unexpected character.", at);
            }
            tokens.push({kind, value, at});
        }
        tokens.push({kind: "end", at: source.length});
        return tokens;
    }

    function parse(source) {
        const tokens = tokenize(source);
        let index = 0;
        const peek = () => tokens[index];
        const take = kind => peek().kind === kind && tokens[index++];
        function fail(message) { throw new EquationError(message, peek().at); }

        function atom(depth) {
            const token = peek();
            if (take("number")) return {op: "number", value: Number(token.value)};
            if (take("x") || take("y")) return {op: token.kind};
            if (take("(")) {
                if (depth >= 16) throw new EquationError("Use at most 16 nested parentheses.", token.at);
                const node = sum(depth + 1);
                if (!take(")")) fail("Expected a closing parenthesis.");
                return node;
            }
            fail("Expected a number, x, y or parentheses.");
        }

        function unary(depth) {
            // Consume signs iteratively, keeping the square tighter than a sign.
            let negate = false;
            while (take("+") || take("-")) {
                if (tokens[index - 1].kind === "-") negate = !negate;
            }
            let node = atom(depth);
            if (take("^")) {
                if (peek().value !== "2") fail("Only the exponent ^2 is supported.");
                index++;
                node = {op: "square", left: node};
                if (peek().kind === "^") fail("Use parentheses around a repeated square.");
            }
            return negate ? {op: "negative", left: node} : node;
        }

        function product(depth) {
            let left = unary(depth);
            while (peek().kind === "*" || peek().kind === "/") {
                const op = tokens[index++].kind;
                const at = peek().at;
                const right = unary(depth);
                left = {op, left, right, at};
            }
            if (["x", "y", "(", "number"].includes(peek().kind)) fail("Use * between factors.");
            return left;
        }

        function sum(depth) {
            let left = product(depth);
            while (peek().kind === "+" || peek().kind === "-") {
                const op = tokens[index++].kind;
                left = {op, left, right: product(depth)};
            }
            return left;
        }

        const left = sum(0);
        if (!take("=")) fail("Expected = between the two sides.");
        const right = sum(0);
        if (!take("end")) fail(peek().kind === "=" ? "Use exactly one equals sign." : "Unexpected token.");
        return {op: "-", left, right};
    }

    function compile(source) {
        const root = parse(source);
        const lines = [];
        // Emit only normalized numbers, whitelisted operators and generated names.
        // A square uses its operand twice without duplicating its entire subtree.
        function emit(node) {
            switch (node.op) {
                case "number": {
                    const literal = String(node.value);
                    return /[.e]/.test(literal) ? literal : literal + ".0";
                }
                case "x": return "x";
                case "y": return "y";
            }
            const a = emit(node.left);
            let expr;
            switch (node.op) {
                case "negative": expr = "-" + a; break;
                case "square": expr = a + " * " + a; break;
                case "+": case "-": case "*": case "/":
                    expr = a + " " + node.op + " " + emit(node.right);
                    break;
                default: throw new Error("Unrecognized expression.");
            }
            const name = "cg" + lines.length;
            lines.push("float " + name + " = " + expr + ";");
            return name;
        }
        function evaluate(node, x, y) {
            switch (node.op) {
                case "number": return node.value;
                case "x": return x;
                case "y": return y;
                case "negative": return -evaluate(node.left, x, y);
                case "square": {
                    const a = evaluate(node.left, x, y);
                    return a * a;
                }
                case "+": return evaluate(node.left, x, y) + evaluate(node.right, x, y);
                case "-": return evaluate(node.left, x, y) - evaluate(node.right, x, y);
                case "*": return evaluate(node.left, x, y) * evaluate(node.right, x, y);
                case "/": return evaluate(node.left, x, y) / evaluate(node.right, x, y);
            }
        }
        // NaN stands for an unknown coordinate here. Only reject denominators
        // known to be zero without choosing a point on the graph.
        function validate(node) {
            if (node.left) validate(node.left);
            if (node.right) validate(node.right);
            if (node.op === "/" && evaluate(node.right, NaN, NaN) === 0) {
                throw new EquationError("Cannot divide by zero.", node.at);
            }
        }
        validate(root);
        const result = emit(root);
        lines.push("return " + result + ";");
        return {glsl: lines.join("\n"), residual: (x, y) => evaluate(root, x, y)};
    }

    // Issue a revision as soon as text changes, before debouncing preparation.
    class Layer {
        constructor() {
            this.revision = 0;
            this.current = null;
            this.disposed = false;
        }

        invalidate() { return ++this.revision; }

        async replace(revision, source, prepare) {
            const stale = () => this.disposed || revision !== this.revision;
            if (stale()) return false;
            let prepared;
            try {
                prepared = await prepare(compile(source));
            } catch (error) {
                if (stale()) return false;
                throw error;
            }
            if (stale()) {
                prepared.dispose();
                return false;
            }
            const previous = this.current;
            this.current = {source, prepared};
            previous?.prepared.dispose();
            return true;
        }

        dispose() {
            this.disposed = true;
            this.current?.prepared.dispose();
            this.current = null;
        }
    }

    return {compile, EquationError, Layer};
})();
if (typeof module !== "undefined" && module.exports) module.exports = CartesEquation;
