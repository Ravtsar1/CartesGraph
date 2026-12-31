const {test} = require("node:test");
const assert = require("node:assert/strict");
const {kernel} = require("../Simulator/renderer/Bloom");

test("linear sampling reconstructs a bounded, normalized Gaussian at both densities", () => {
    for (const density of [1,2]) for (let radius = 3; radius <= 18; radius++) {
        const r = radius * density;
        const {center, pairs} = kernel(r);
        assert.equal(pairs.length, 2 * Math.ceil(r / 2));
        const samples = new Float64Array(r+2);
        samples[0] = center;
        for (let i = 0; i < pairs.length; i += 2) {
            const offset = pairs[i], weight = pairs[i+1];
            const left = Math.floor(offset), fraction = offset - left;
            assert.equal(left,i+1);
            samples[left] += weight * (1 - fraction);
            samples[left+1] += weight * fraction;
        }
        const total = samples.reduce((sum,w) => sum + 2*w, -center);
        assert.ok(Math.abs(total - 1) < 1e-7);
        assert.equal(samples[r+1], 0);
        for (let i = 0; i <= r; i++) {
            const expected = center * Math.exp(-(i*i)/(2*(r/3)**2));
            assert.ok(Math.abs(samples[i] - expected) < 1e-7);
        }
    }
});

test("reject out-of-bounds Gaussian tap counts", () => {
    for (const r of [0,-1,37,3.5,NaN]) assert.throws(() => kernel(r), RangeError);
});
