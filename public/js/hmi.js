const $ = (id) => document.getElementById(id);
let socket = null;
let durationsFilled = false;

function login() {
    const password = $("password").value;
    $("loginError").textContent = "";

    socket = io("/admin", { auth: { password }, reconnection: true });

    socket.on("connect", () => {
        $("login").classList.add("hidden");
        $("panel").classList.remove("hidden");
        $("conn").textContent = "Terhubung";
        $("conn").classList.remove("bad");
    });

    socket.on("connect_error", (err) => {
        // Salah password: tampilkan pesan dan hentikan percobaan ulang.
        if (err.message === "Password salah") {
            $("loginError").textContent = "Password salah.";
            socket.close();
        } else {
            $("conn").textContent = "Terputus";
            $("conn").classList.add("bad");
        }
    });

    socket.on("disconnect", () => {
        $("conn").textContent = "Terputus";
        $("conn").classList.add("bad");
    });

    socket.on("state", render);
}

function send(cmd) {
    if (socket && socket.connected) socket.emit("command", cmd);
}

function render(s) {
    $("lampNS").className = "lamp " + s.signals.NS;
    $("lampEW").className = "lamp " + s.signals.EW;
    $("time").textContent = s.remaining === null ? "Ditahan" : s.remaining + " dtk";
    $("running").textContent = s.running ? "Berjalan" : "Berhenti";

    $("modeAuto").classList.toggle("active", s.mode === "auto");
    $("modeManual").classList.toggle("active", s.mode === "manual");

    document.querySelectorAll("[data-target]").forEach((b) => {
        b.classList.toggle("active", s.mode === "manual" && b.dataset.target === s.target);
    });

    // Isi kolom durasi hanya sekali agar tidak menimpa ketikan moderator.
    if (!durationsFilled) {
        $("dGreen").value = s.durations.green;
        $("dYellow").value = s.durations.yellow;
        $("dRed").value = s.durations.allRed;
        durationsFilled = true;
    }
}

$("loginBtn").addEventListener("click", login);
$("password").addEventListener("keydown", (e) => { if (e.key === "Enter") login(); });

document.querySelectorAll("[data-cmd]").forEach((b) => {
    b.addEventListener("click", () => {
        send({ action: b.dataset.cmd });
        if (b.dataset.cmd === "reset") durationsFilled = false;
    });
});
document.querySelectorAll("[data-mode]").forEach((b) => {
    b.addEventListener("click", () => send({ action: "mode", value: b.dataset.mode }));
});
document.querySelectorAll("[data-target]").forEach((b) => {
    b.addEventListener("click", () => send({ action: "target", value: b.dataset.target }));
});
$("saveDur").addEventListener("click", () => {
    send({
        action: "durations",
        green: $("dGreen").value,
        yellow: $("dYellow").value,
        allRed: $("dRed").value
    });
});
