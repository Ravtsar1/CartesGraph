/** @param {import('p5')} env */
const sketch = (env) => {
    let cnv;
    const coorHandler = new CoordinateHandler(env);

    const G = 1;
    const MASS = 1;

    const DT = 0.0005;
    const STEPS_PER_FRAME = 40;
    const MAX_TRAIL = 2000;
    const ENERGY_SAMPLE_INTERVAL = 1000;

    let updateCount = 0;
    let simulationTime = 0;
    let initialEnergy = null;
    const energyHistory = [];

    const bodies = [
    {
        x: -1, y: 0,
        vx: 0.4, vy: 0.55,
        color: [255, 90, 90],
        trail: []
    },
    {
        x: 1, y: 0,
        vx: 0.45, vy: 0.55,
        color: [50, 150, 255],
        trail: []
    },
    {
        x: 0, y: 0,
        vx: -0.8, vy: -1.1,
        color: [255, 210, 50],
        trail: []
    }
];

    /**
     * Energi sistem untuk kondisi posisi dan kecepatan yang diberikan.
     * Semua benda memakai MASS yang sama, sesuai perhitungan percepatan.
     *
     * K = sum(0.5 * MASS * (vx^2 + vy^2))
     * U = -sum_{i < j}(G * MASS^2 / r_ij)
     *
     * @param {{x: number, y: number, vx: number, vy: number}[]} [state=bodies]
     * @returns {number} Energi total (kinetik + potensial).
     */
    function calculateEnergy(state = bodies) {
        let kinetic = 0;
        let potential = 0;

        for (let i = 0; i < state.length; i++) {
            const body = state[i];
            kinetic += 0.5 * MASS * (body.vx ** 2 + body.vy ** 2);

            // i < j agar energi tiap pasangan tidak dihitung dua kali.
            for (let j = i + 1; j < state.length; j++) {
                const r = Math.hypot(
                    state[j].x - body.x,
                    state[j].y - body.y
                );
                potential -= G * MASS * MASS / r;
            }
        }

        return kinetic + potential;
    }

    function recordEnergy() {
        // Hitung sekali per sampel; simpan energi kondisi paling awal sebagai acuan.
        const total = calculateEnergy();
        if (initialEnergy === null) {
            initialEnergy = total;
        }

        // Positif berarti energi bertambah; negatif berarti energi berkurang.
        // Nilai absolut acuan menjaga arti tanda saat energi awal negatif.
        // Galat relatif tidak terdefinisi jika energi awal nol.
        const errorPercent = initialEnergy === 0
            ? null
            : 100 * (total - initialEnergy) / Math.abs(initialEnergy);

        const sample = {
            step: updateCount,
            time: simulationTime,
            total,
            errorPercent
        };

        energyHistory.push(sample);
        console.log('Energi total dan galat (%):', sample);
    }

    // Data dan fungsi dapat diakses dari instance p5 untuk pengolahan lanjutan.
    env.energyHistory = energyHistory;
    env.calculateEnergy = calculateEnergy;

    function accelerations(state) {
        return state.map((body, i) => {
            let ax = 0;
            let ay = 0;

            for (let j = 0; j < state.length; j++) {
                if (j === i) continue;

                const dx = state[j].x - body.x;
                const dy = state[j].y - body.y;
                const r = Math.hypot(dx, dy);
                const factor = G * MASS / (r * r * r);

                ax += factor * dx;
                ay += factor * dy;
            }

            return { ax, ay };
        });
    }

    function update(dt) {
        const a0 = accelerations(bodies);

        // Prediksi Euler.
        const predicted = bodies.map((body, i) => ({
            x: body.x + body.vx * dt,
            y: body.y + body.vy * dt,
            vx: body.vx + a0[i].ax * dt,
            vy: body.vy + a0[i].ay * dt
        }));

        const a1 = accelerations(predicted);

        // Koreksi Heun.
        bodies.forEach((body, i) => {
            body.x += 0.5 * (body.vx + predicted[i].vx) * dt;
            body.y += 0.5 * (body.vy + predicted[i].vy) * dt;
            body.vx += 0.5 * (a0[i].ax + a1[i].ax) * dt;
            body.vy += 0.5 * (a0[i].ay + a1[i].ay) * dt;
        });

        updateCount += 1;
        simulationTime += dt;

        if (updateCount % ENERGY_SAMPLE_INTERVAL === 0) {
            recordEnergy();
        }
    }

    function drawBody(body) {
        const p = coorHandler.convertUnitPos2P5Pos(body.x, body.y);

        env.push();
        env.translate(p[0], p[1], 1);
        env.noStroke();
        env.fill(...body.color);
        env.circle(0, 0, 12);
        env.pop();
    }

    function drawTrail(body) {
        env.push();
        env.noFill();
        env.stroke(...body.color, 150);
        env.strokeWeight(1);

        env.beginShape();
        for (const point of body.trail) {
            const p = coorHandler.convertUnitPos2P5Pos(
                point[0], point[1]
            );
            env.vertex(p[0], p[1], 0);
        }
        env.endShape();

        env.pop();
    }

    env.preload = () => {
        const shader = env.loadShader(
            '/Simulator/Coordinate-Handler/default.vert',
            '/Simulator/Coordinate-Handler/default.frag'
        );
        coorHandler.load(shader);
    };

    env.setup = () => {
        cnv = env.createCanvas(
            env.windowWidth,
            env.windowHeight,
            env.WEBGL
        );
        cnv.parent('canvas-container');
        coorHandler.setup(cnv);

        env.pixelDensity(1);
        env.rectMode(env.CENTER);
        env.noStroke();

        // Kondisi awal (step 0), sebelum integrasi pertama.
        recordEnergy();
    };

    env.mouseWheel = (event) => {
        coorHandler.handleZoom(event);
    };

    env.draw = () => {
        for (let i = 0; i < STEPS_PER_FRAME; i++) {
            update(DT);
        }

        for (const body of bodies) {
            body.trail.push([body.x, body.y]);

            if (body.trail.length > MAX_TRAIL) {
                body.trail.shift();
            }
        }

        env.clear();
        env.background(0.18 * 255);

        coorHandler.update();
        coorHandler.drawGrid();

        for (const body of bodies) drawTrail(body);
        for (const body of bodies) drawBody(body);

        coorHandler.drawUnitNumbers();
    };
};

new p5(sketch);
