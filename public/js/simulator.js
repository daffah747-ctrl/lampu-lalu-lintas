const socket = io();
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const el = {
    conn: document.getElementById("conn"),
    run: document.getElementById("run"),
    ns: document.getElementById("ns"),
    ew: document.getElementById("ew"),
    time: document.getElementById("time"),
    mode: document.getElementById("mode"),
    count: document.getElementById("count")
};

const LABEL = { red: "Merah", yellow: "Kuning", green: "Hijau" };
const COLOR = { red: "#ff4d4d", yellow: "#ffc83d", green: "#35d07f" };

let state = {
    running: false, mode: "auto",
    signals: { NS: "red", EW: "red" }, remaining: null
};

// ---- Dimensi jalan ----
let W = 0, H = 0, cx = 0, cy = 0, RW = 120;
const CAR_L = 34, CAR_W = 18, SPEED = 95, GAP = 8;
const CAR_COLORS = ["#4cc9f0", "#f72585", "#ffd166", "#b5e48c", "#c77dff", "#f8f9fa", "#ff9f1c"];

let cars = [];
let passed = 0;
const spawnTimer = { E: 0, W: 0, S: 0, N: 0 };

function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = r.width; H = r.height;
    cx = W / 2; cy = H / 2;
    RW = Math.min(W, H) * 0.26;
    cars = [];
}

/*
 * Lalu lintas lajur kiri (seperti di Indonesia).
 * Setiap mobil bergerak di sepanjang satu sumbu; "pos" adalah posisi
 * searah gerak (selalu bertambah), sehingga logika berhenti sama untuk semua arah.
 */
const DIRS = {
    E: { axis: "EW", toPos: (c) => c.x, set: (c, p) => { c.x = p; } },
    W: { axis: "EW", toPos: (c) => -c.x, set: (c, p) => { c.x = -p; } },
    S: { axis: "NS", toPos: (c) => c.y, set: (c, p) => { c.y = p; } },
    N: { axis: "NS", toPos: (c) => -c.y, set: (c, p) => { c.y = -p; } }
};

function stopLine(dir) {
    const h = RW / 2 + 8;
    return { E: cx - h, W: -(cx + h), S: cy - h, N: -(cy + h) }[dir];
}

function spawnPoint(dir) {
    return {
        E: { x: -CAR_L, y: cy - RW / 4 },
        W: { x: W + CAR_L, y: cy + RW / 4 },
        S: { x: cx + RW / 4, y: -CAR_L },
        N: { x: cx - RW / 4, y: H + CAR_L }
    }[dir];
}

function trySpawn(dir) {
    const p = spawnPoint(dir);
    const car = { dir, x: p.x, y: p.y, counted: false,
        color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)] };
    const pos = DIRS[dir].toPos(car);
    const blocked = cars.some((o) => o.dir === dir && DIRS[dir].toPos(o) - CAR_L < pos + CAR_L + GAP);
    if (!blocked) cars.push(car);
}

function update(dt) {
    if (!state.running) return;

    for (const dir of Object.keys(DIRS)) {
        spawnTimer[dir] -= dt;
        if (spawnTimer[dir] <= 0) {
            trySpawn(dir);
            spawnTimer[dir] = 1.2 + Math.random() * 3;
        }
    }

    for (const dir of Object.keys(DIRS)) {
        const d = DIRS[dir];
        const group = cars.filter((c) => c.dir === dir).sort((a, b) => d.toPos(b) - d.toPos(a));
        const signal = state.signals[d.axis];

        group.forEach((car, i) => {
            const pos = d.toPos(car);
            const distToLine = stopLine(dir) - (pos + CAR_L / 2);

            let limit = SPEED * dt;

            const mustStop = signal !== "green"
                && distToLine >= -0.5
                && !(signal === "yellow" && distToLine < 40);
            if (mustStop) limit = Math.min(limit, Math.max(0, distToLine - 2));

            const leader = group[i - 1];
            if (leader) {
                const gap = (d.toPos(leader) - CAR_L / 2) - (pos + CAR_L / 2) - GAP;
                limit = Math.min(limit, Math.max(0, gap));
            }

            d.set(car, pos + limit);

            if (!car.counted && distToLine < 0) {
                car.counted = true;
                passed++;
                el.count.textContent = passed;
            }
        });
    }

    cars = cars.filter((c) => c.x > -80 && c.x < W + 80 && c.y > -80 && c.y < H + 80);
}

// ---- Gambar ----
function drawRoad() {
    ctx.fillStyle = "#2f5d3a";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#33393f";
    ctx.fillRect(0, cy - RW / 2, W, RW);
    ctx.fillRect(cx - RW / 2, 0, RW, H);

    // marka tengah (hanya di lengan jalan)
    ctx.strokeStyle = "#e7d27c";
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(0, cy); ctx.lineTo(cx - RW / 2, cy);
    ctx.moveTo(cx + RW / 2, cy); ctx.lineTo(W, cy);
    ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - RW / 2);
    ctx.moveTo(cx, cy + RW / 2); ctx.lineTo(cx, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // garis henti
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    const h = RW / 2 + 8;
    ctx.beginPath();
    ctx.moveTo(cx - h, cy - RW / 2); ctx.lineTo(cx - h, cy);
    ctx.moveTo(cx + h, cy); ctx.lineTo(cx + h, cy + RW / 2);
    ctx.moveTo(cx, cy - h); ctx.lineTo(cx + RW / 2, cy - h);
    ctx.moveTo(cx - RW / 2, cy + h); ctx.lineTo(cx, cy + h);
    ctx.stroke();
}

function drawLight(x, y, signal) {
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(x, y, 16, 44);
    ["red", "yellow", "green"].forEach((name, i) => {
        ctx.beginPath();
        ctx.arc(x + 8, y + 9 + i * 13, 5, 0, Math.PI * 2);
        ctx.fillStyle = signal === name ? COLOR[name] : "#2a323b";
        ctx.fill();
    });
}

function drawLights() {
    const h = RW / 2;
    drawLight(cx - h - 30, cy - h - 52, state.signals.EW);  // dari barat
    drawLight(cx + h + 14, cy + h + 8, state.signals.EW);   // dari timur
    drawLight(cx + h + 14, cy - h - 52, state.signals.NS);  // dari utara
    drawLight(cx - h - 30, cy + h + 8, state.signals.NS);   // dari selatan
}

function drawCar(c) {
    const horizontal = c.dir === "E" || c.dir === "W";
    const w = horizontal ? CAR_L : CAR_W;
    const h = horizontal ? CAR_W : CAR_L;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.roundRect(c.x - w / 2, c.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.35)"; // kaca depan
    const f = { E: [w / 2 - 12, -h / 2 + 3, 8, h - 6], W: [-w / 2 + 4, -h / 2 + 3, 8, h - 6],
                S: [-w / 2 + 3, h / 2 - 12, w - 6, 8], N: [-w / 2 + 3, -h / 2 + 4, w - 6, 8] }[c.dir];
    ctx.fillRect(c.x + f[0], c.y + f[1], f[2], f[3]);
}

function draw() {
    drawRoad();
    cars.forEach(drawCar);
    drawLights();
}

let last = performance.now();
function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
}

// ---- Panel info ----
function render() {
    const { NS, EW } = state.signals;
    el.ns.textContent = LABEL[NS]; el.ns.className = NS;
    el.ew.textContent = LABEL[EW]; el.ew.className = EW;
    el.time.textContent = state.remaining === null ? "Ditahan" : state.remaining + " dtk";
    el.mode.textContent = state.mode === "auto" ? "Otomatis" : "Manual";
    el.run.textContent = state.running ? "Berjalan" : "Berhenti";
    el.run.className = "badge " + (state.running ? "ok" : "");
}

socket.on("state", (s) => { state = s; render(); });
socket.on("connect", () => { el.conn.textContent = "Terhubung"; el.conn.className = "badge ok"; });
socket.on("disconnect", () => { el.conn.textContent = "Terputus"; el.conn.className = "badge bad"; });

window.addEventListener("resize", resize);
resize();
render();
requestAnimationFrame(loop);
