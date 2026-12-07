const express = require("express");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 3000;
const HMI_PASSWORD = process.env.HMI_PASSWORD;

if (!HMI_PASSWORD) {
    console.error("Atur dulu password: HMI_PASSWORD=rahasia npm start");
    process.exit(1);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public"), { index: false }));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/hmi", (req, res) => res.sendFile(path.join(__dirname, "public", "hmi.html")));

/*
 * Siklus 6 fase:
 * 0 NS hijau | 1 NS kuning | 2 semua merah
 * 3 EW hijau | 4 EW kuning | 5 semua merah
 */
const SIGNALS = [
    { NS: "green",  EW: "red" },
    { NS: "yellow", EW: "red" },
    { NS: "red",    EW: "red" },
    { NS: "red",    EW: "green" },
    { NS: "red",    EW: "yellow" },
    { NS: "red",    EW: "red" }
];

const defaultDurations = { green: 10, yellow: 3, allRed: 2 };

const state = {
    running: false,
    mode: "auto",          // "auto" | "manual"
    target: "NS",          // dipakai saat manual: "NS" | "EW" | "RED"
    phase: 5,
    remaining: defaultDurations.allRed,
    durations: { ...defaultDurations }
};

function phaseDuration(phase) {
    if (phase === 0 || phase === 3) return state.durations.green;
    if (phase === 1 || phase === 4) return state.durations.yellow;
    return state.durations.allRed;
}

function isHolding() {
    if (state.mode !== "manual") return false;
    return (state.phase === 0 && state.target === "NS")
        || (state.phase === 3 && state.target === "EW")
        || ((state.phase === 2 || state.phase === 5) && state.target === "RED");
}

// Jika target manual berubah saat hijau lain menyala, lewati kuning dulu.
function applyTarget() {
    if (state.mode !== "manual") return;
    const greenNS = state.phase === 0, greenEW = state.phase === 3;
    if ((greenNS && state.target !== "NS") || (greenEW && state.target !== "EW")) {
        state.phase += 1;
        state.remaining = phaseDuration(state.phase);
    }
}

function advance() {
    if (state.mode === "manual" && (state.phase === 2 || state.phase === 5)) {
        if (state.target === "NS") state.phase = 0;
        else if (state.target === "EW") state.phase = 3;
        // target RED: tetap di fase semua merah
    } else {
        state.phase = (state.phase + 1) % 6;
    }
    state.remaining = phaseDuration(state.phase);
}

function tick() {
    if (!state.running) return;

    if (isHolding()) {
        state.remaining = null;
    } else {
        if (state.remaining === null) state.remaining = phaseDuration(state.phase);
        state.remaining -= 1;
        if (state.remaining <= 0) advance();
    }
    broadcast();
}

function publicState() {
    return {
        running: state.running,
        mode: state.mode,
        target: state.target,
        phase: state.phase,
        signals: SIGNALS[state.phase],
        remaining: state.remaining,
        durations: state.durations
    };
}

function broadcast() {
    const data = publicState();
    io.emit("state", data);
    admin.emit("state", data);
}

setInterval(tick, 1000);

io.on("connection", (socket) => socket.emit("state", publicState()));

// Namespace khusus moderator, dilindungi password
const admin = io.of("/admin");

admin.use((socket, next) => {
    const given = Buffer.from(String(socket.handshake.auth?.password ?? ""));
    const real = Buffer.from(HMI_PASSWORD);
    const ok = given.length === real.length && crypto.timingSafeEqual(given, real);
    next(ok ? undefined : new Error("Password salah"));
});

function clamp(n, min, max, fallback) {
    n = Number(n);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

admin.on("connection", (socket) => {
    socket.emit("state", publicState());

    socket.on("command", (cmd, ack) => {
        if (!cmd || typeof cmd !== "object") return;

        switch (cmd.action) {
            case "start":
                state.running = true;
                break;
            case "pause":
                state.running = false;
                break;
            case "reset":
                state.running = false;
                state.mode = "auto";
                state.target = "NS";
                state.phase = 5;
                state.durations = { ...defaultDurations };
                state.remaining = state.durations.allRed;
                break;
            case "mode":
                if (!["auto", "manual"].includes(cmd.value)) return;
                state.mode = cmd.value;
                applyTarget();
                break;
            case "target":
                if (!["NS", "EW", "RED"].includes(cmd.value)) return;
                state.target = cmd.value;
                state.mode = "manual";
                applyTarget();
                break;
            case "durations":
                state.durations = {
                    green:  clamp(cmd.green,  5, 60, state.durations.green),
                    yellow: clamp(cmd.yellow, 2, 10, state.durations.yellow),
                    allRed: clamp(cmd.allRed, 1, 10, state.durations.allRed)
                };
                state.remaining = phaseDuration(state.phase);
                break;
            default:
                return;
        }

        broadcast();
        if (typeof ack === "function") ack({ ok: true });
    });
});

server.listen(PORT, "0.0.0.0", () => console.log(`Berjalan di http://localhost:${PORT}  (HMI: /hmi)`));
