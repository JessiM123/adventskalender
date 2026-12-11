const sbClient = window.supabase.createClient(
    "https://fpcwvnnwxglrsyjzbfym.supabase.co",
    "sb_publishable__ueS26CIlmjKQ2ywXfShPw_I4Z7whEU"
);

const DEADLINE = new Date("2026-12-25T00:00:00+01:00");
const MIN_DOOR = 5

let players = [];

async function init() {

    currentUser =
        await loadCurrentUser();

    if (!currentUser) {
        alert("UNKNOWN USER")
        return;
    }

    await loadPlayers();
    await loadMyDoor();
    await loadGuesses();
    await loadStats();
    await loadHints();

    renderUsername();

    createDoors();
    renderAllStats();
    updateProgress();

    if (isLocked()) {
        await loadSolutions();
        applyResultColors();
    }
}

function isAdmin() {
    return currentUser?.id === 1;
}

async function loadPlayers() {

    const { data } =
        await sbClient
            .from("players")
            .select("*")
            .order("name");

    players = data;
}

async function loadGuesses() {

    const { data } =
        await sbClient
            .from("guesses")
            .select("*")
            .eq(
                "player_id",
                currentUser.id
            );

    if (data)
        data.forEach(g => {
            userGuesses[g.door] =
                g.guessed_player_id;
        });
}

async function loadCurrentUser() {

    console.log("Suche User", token);

    const result =
        await sbClient
            .from("players")
            .select("*")
            .eq("token", token);

    return result.data?.[0];
}

async function saveGuess(
    playerId,
    door,
    guessedPlayerId
) {

    const { error } =
        await sbClient
            .from("guesses")
            .upsert({
                player_id: playerId,
                door: door,
                guessed_player_id:
                    guessedPlayerId
            },
                { onConflict: "player_id,door" }
            );

    if (error) {
        console.error(error);
    }
}

let doorStats = {};

async function loadStats() {

    const { data, error } =
        await sbClient
            .from("guesses")
            .select("door, guessed_player_id");

    if (error) {
        console.error(error);
        return;
    }

    const playerNames =
        Object.fromEntries(
            players.map(p => [p.id, p.name])
        );

    const counts = {};

    data.forEach(g => {
        counts[g.door] ??= {};
        counts[g.door][g.guessed_player_id] =
            (counts[g.door][g.guessed_player_id] || 0) + 1;
    });

    doorStats = {};

    for (const [door, perPlayer] of Object.entries(counts)) {
        doorStats[door] =
            Object.entries(perPlayer)
                .map(([id, votes]) => ({
                    name: playerNames[id] ?? "?",
                    votes
                }))
                .sort((a, b) =>
                    b.votes - a.votes ||
                    a.name.localeCompare(b.name)
                );
    }
}

let hints = {};

async function loadHints() {

    const { data, error } =
        await sbClient
            .from("hints")
            .select("door, description");

    if (error) {
        console.error(error);
        return;
    }

    hints = Object.fromEntries(
        data.map(h => [h.door, h.description])
    );
}

function renderStats(door) {

    const el = document.getElementById(`stats-${door}`);

    if (!el) return;

    const stats = doorStats[door] || [];

    el.innerHTML = stats.length
        ? stats.map(stat => `
            <div class="stat-row">
                <span class="stat-name">${stat.name}</span>
                <span class="stat-value">
                    ${stat.votes} ${stat.votes === 1 ? "Stimme" : "Stimmen"}
                </span>
            </div>
        `).join("")
        : `<div class="stat-row">Noch keine Tipps</div>`;
}

function renderAllStats() {
    for (let door = 5; door <= 24; door++) {
        renderStats(door);
    }
}

const token =
    new URLSearchParams(
        window.location.search
    ).get("token");

const userGuesses = {};

const container = document.getElementById("doorsContainer");

init();

function visibleUntilDoor() {

    const [y, m, d] =
        new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" })
            .format(new Date())          // z. B. "2026-12-10"
            .split("-")
            .map(Number);

    if (y > 2026) return 24;                 // nach dem Spieljahr: alles
    if (y < 2026 || m < 12) return 0;        // vor dem Dezember: nichts

    return Math.min(d, 24);
}

function createDoors() {
    const maxDoor = visibleUntilDoor();
    for (let door = MIN_DOOR; door <= maxDoor; door++) {

        const card = document.createElement("div");
        card.className = "card";

        const options = players
            .map(player =>
                `<option value="${player.id}">
                    ${player.name}
                </option>`
            )
            .join("");

        const statistics =
            (doorStats[door] || [])
                .map(stat => `
                    <div class="stat-row">
                        <span class="stat-name">${stat.name}</span>
                        <span class="stat-value">
                            ${stat.votes} Stimmen
                        </span>
                    </div>
                `)
                .join("");

        card.innerHTML = `
            <h2>
                <button type="button" class="gift-btn" data-door="${door}"
                        aria-label="Hinweis anzeigen">🎁</button>
                Türchen ${door}
            </h2>
            <div class="hint" id="hint-${door}">
            </div>

            <label>
                Mein Tipp
            </label>

            <select data-door="${door}">
                <option value="">
                    Bitte wählen...
                </option>
                ${options}
            </select>

            <div class="warning">
                ⚠️ Diese Person wurde bereits für ein anderes Türchen ausgewählt.
            </div>

            <div class="statistics">
                <button
                    class="toggle-btn"
                    data-door="${door}">
                    Aktuelle Verteilung anzeigen
                </button>

                <div
                    class="statistics-content"
                    id="stats-${door}">
                    ${statistics}
                </div>

            </div>
        `;

        container.appendChild(card);
    }

    document.querySelectorAll("select")
        .forEach(select => {

            select.addEventListener(
                "change",
                handleGuessChanged
            );

        });
    document
        .querySelectorAll(".toggle-btn")
        .forEach(button => {

            button.addEventListener("click", () => {

                const door =
                    button.dataset.door;

                const content =
                    document.getElementById(
                        `stats-${door}`
                    );

                const isVisible =
                    content.style.display === "block";

                content.style.display =
                    isVisible ? "none" : "block";

                button.textContent =
                    isVisible
                        ? "Aktuelle Verteilung anzeigen"
                        : "Aktuelle Verteilung ausblenden";
            });

        });
    document.querySelectorAll("select").forEach(select => {
        const saved = userGuesses[select.dataset.door];
        if (saved) {
            select.value = String(saved);
        }
    });
    document.querySelectorAll(".gift-btn").forEach(btn => {
        btn.addEventListener("click", () => {

            const door = btn.dataset.door;
            const el = document.getElementById(`hint-${door}`);

            const visible = el.style.display === "block";
            if (!visible) renderHint(door);
            el.style.display = visible ? "none" : "block";
        });
    });
    document.querySelectorAll(".hint-edit-btn").forEach(btn => {
        btn.addEventListener("click", () =>
            openHintModal(Number(btn.dataset.door)));
    });

    if (!isLocked()) checkDuplicates();

    if (isLocked()) {
        document.querySelectorAll("select").forEach(select => {
            select.disabled = true;
        });

        const banner = document.createElement("div");
        banner.className = "lock-banner";
        banner.textContent =
            "🔒 Die Tipprunde ist beendet, Tipps können nicht mehr geändert werden.";
        container.before(banner);

        const btn = document.createElement("button");
        btn.className = "results-btn";
        btn.textContent = "🏆 Auswertung anzeigen";
        btn.addEventListener("click", showResults);
        container.before(btn);
    }
}

function renderHint(door) {
    const el = document.getElementById(`hint-${door}`);
    if (!el) return;

    el.textContent = "";

    const text = document.createElement("span");
    text.textContent =
        `💡 ${hints[door] ?? "Für dieses Türchen gibt es noch keine Beschreibung."}`;
    el.appendChild(text);

    if (isAdmin()) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "hint-edit-btn";
        edit.setAttribute("aria-label", "Hinweis bearbeiten");
        edit.textContent = "✏️";
        edit.addEventListener("click", () => openHintModal(Number(door)));
        el.appendChild(edit);
    }
}

async function handleGuessChanged(event) {

    const door =
        event.target.dataset.door;

    const value =
        event.target.value;

    if (isLocked()) {
        event.target.disabled = true;
        return;
    }

    if (value) {

        userGuesses[door] = value;

        await saveGuess(
            currentUser.id,
            Number(door),
            Number(value)
        );

    } else {
        delete userGuesses[door];
        await sbClient
            .from("guesses")
            .delete()
            .eq("player_id", currentUser.id)
            .eq("door", Number(door));
    }

    updateProgress();
    checkDuplicates();
    await loadStats();
    renderAllStats();
}

function updateProgress() {

    const count =
        Object.keys(userGuesses).length;

    document.getElementById(
        "completedCount"
    ).textContent = count;

    const percent =
        (count / 20) * 100;

    document.getElementById(
        "progressFill"
    ).style.width =
        `${percent}%`;
}

function checkDuplicates() {

    document
        .querySelectorAll("select")
        .forEach(select => {

            select.classList.remove("duplicate");

            const warning =
                select.parentElement
                    .querySelector(".warning");

            warning.style.display = "none";
        });

    const counts = {};

    document
        .querySelectorAll("select")
        .forEach(select => {

            if (!select.value) {
                return;
            }

            counts[select.value] =
                (counts[select.value] || 0) + 1;
        });

    document
        .querySelectorAll("select")
        .forEach(select => {

            if (!select.value) {
                return;
            }

            if (counts[select.value] > 1) {

                select.classList.add("duplicate");

                const warning =
                    select.parentElement
                        .querySelector(".warning");

                warning.style.display = "block";
            }
        });
}

function isLocked() {
    return new Date() >= DEADLINE;
}

let solutions = {};

async function loadSolutions() {

    const { data, error } =
        await sbClient
            .from("solutions")
            .select("door, player_id");

    if (error) {
        console.error(error);
        return;
    }

    solutions = Object.fromEntries(
        data.map(s => [s.door, s.player_id])
    );
}

function applyResultColors() {

    const names = Object.fromEntries(
        players.map(p => [p.id, p.name])
    );

    document.querySelectorAll("select").forEach(select => {

        const door = Number(select.dataset.door);
        const actual = solutions[door];

        select.classList.remove("correct", "wrong", "duplicate");

        if (actual === undefined) return;

        const guessed = select.value ? Number(select.value) : null;
        const isCorrect = guessed === actual;

        select.classList.add(isCorrect ? "correct" : "wrong");

        let info = select.parentElement.querySelector(".result");
        if (!info) {
            info = document.createElement("div");
            info.className = "result";
            select.after(info);
        }

        info.className = `result ${isCorrect ? "correct" : "wrong"}`;
        info.textContent = isCorrect
            ? "✅ Richtig!"
            : guessed === null
                ? `❌ Kein Tipp, richtig war ${names[actual] ?? "?"}`
                : `❌ Richtig war ${names[actual] ?? "?"}`;
    });
}

async function loadResults() {

    const [solRes, guessRes] = await Promise.all([
        sbClient.from("solutions").select("door, player_id"),
        sbClient.from("guesses").select("player_id, door, guessed_player_id")
    ]);

    if (solRes.error || guessRes.error) {
        console.error(solRes.error || guessRes.error);
        return null;
    }

    const solutions = {};
    solRes.data.forEach(s => solutions[s.door] = s.player_id);

    const guesses = guessRes.data;
    const names = Object.fromEntries(players.map(p => [p.id, p.name]));

    // Treffer pro Spieler (auch 0)
    const scores = {};
    players.forEach(p => scores[p.id] = 0);

    guesses.forEach(g => {
        if (solutions[g.door] === g.guessed_player_id) {
            scores[g.player_id] = (scores[g.player_id] || 0) + 1;
        }
    });

    const ranking = Object.entries(scores)
        .map(([id, correct]) => ({ name: names[id] ?? "?", correct }))
        .sort((a, b) => b.correct - a.correct || a.name.localeCompare(b.name));

    // Meine Treffer
    const myCorrectDoors = guesses
        .filter(g =>
            g.player_id === currentUser.id &&
            solutions[g.door] === g.guessed_player_id)
        .map(g => g.door)
        .sort((a, b) => a - b);

    // Meine Türchen: wer hat mich erkannt?
    const myDoors = Object.entries(solutions)
        .filter(([, pid]) => pid === currentUser.id)
        .map(([door]) => {
            const door_n = Number(door);
            const guessers = guesses
                .filter(g => g.door === door_n && g.guessed_player_id === currentUser.id)
                .map(g => names[g.player_id] ?? "?");
            return { door: door_n, guessers };
        });

    // Türchen, bei denen ich getippt wurde, obwohl sie nicht von mir sind
    const pickCounts = {};
    guesses
        .filter(g =>
            g.guessed_player_id === currentUser.id &&
            solutions[g.door] !== currentUser.id)
        .forEach(g => {
            pickCounts[g.door] = (pickCounts[g.door] || 0) + 1;
        });

    const myOtherPicks = Object.entries(pickCounts)
        .map(([door, count]) => ({ door: Number(door), count }))
        .sort((a, b) => b.count - a.count || a.door - b.door);

    return {
        solved: Object.keys(solutions).length,
        myCorrectDoors,
        myDoors,
        myOtherPicks,   // neu
        ranking
    };
}

async function showResults() {

    const r = await loadResults();

    if (!r) {
        alert("Auswertung konnte nicht geladen werden.");
        return;
    }

    if (r.solved === 0) {
        alert("Die Auflösung ist noch nicht eingetragen. Schau später nochmal vorbei! 🎄");
        return;
    }

    const top = r.ranking[0].correct;
    const winners = r.ranking.filter(p => p.correct === top).map(p => p.name);

    const myDoorsHtml = r.myDoors.length
        ? r.myDoors.map(d => `
            <li>Türchen ${d.door}: ${d.guessers.length
                ? `${d.guessers.length} richtig (${d.guessers.join(", ")})`
                : "niemand hat dich erkannt"
            }</li>`).join("")
        : "<li>Du stehst hinter keinem aufgelösten Türchen.</li>";

    const rankingHtml = r.ranking.map(p => `
        <li class="${p.correct === top ? "winner" : ""}">
            ${p.name}: ${p.correct}
        </li>`).join("");

    const otherPicksHtml = r.myOtherPicks.length
        ? r.myOtherPicks.map(p => `
            <li>Türchen ${p.door} (${p.count}x)</li>`).join("")
        : "<li>Bei keinem anderen Türchen wurdest du getippt.</li>";

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
        <div class="modal">
            <button class="modal-close" aria-label="Schließen">✕</button>
            <h2>🏆 Auswertung</h2>
            <p class="muted">${r.solved} von 20 Türchen aufgelöst${r.solved < 20 ? " (vorläufig)" : ""}</p>

            <h3>Meine Statistik</h3>
            <p><strong>${r.myCorrectDoors.length}</strong> von ${r.solved} richtig
               ${r.myCorrectDoors.length
            ? `(Türchen ${r.myCorrectDoors.join(", ")})`
            : ""}</p>

            <h3>Wer hat mich erraten?</h3>
            <ul>${myDoorsHtml}</ul>

            <h3>Wo wurde ich sonst noch getippt?</h3>
            <ul>${otherPicksHtml}</ul>

            <h3>Rangliste</h3>
            <p>Beste${winners.length > 1 ? "n" : "r"}: <strong>${winners.join(", ")}</strong> mit ${top} Treffern</p>
            <ol class="ranking">${rankingHtml}</ol>
        </div>
    `;

    overlay.addEventListener("click", e => {
        if (e.target === overlay || e.target.classList.contains("modal-close")) {
            overlay.remove();
        }
    });

    document.body.appendChild(overlay);
}

let myDoor = null;

async function loadMyDoor() {
    const { data, error } =
        await sbClient
            .from("solutions")
            .select("door")
            .eq("player_id", currentUser.id);

    if (error) {
        console.error(error);
        return;
    }

    myDoor = data?.[0]?.door ?? null;
}

function renderUsername() {
    document.getElementById("username").innerText =
        myDoor !== null
            ? `Hallo ${currentUser.name} (Türchen ${myDoor})`
            : `Hallo ${currentUser.name} (Türchen ??)`;
}

async function saveMyDoor(door) {

    const query = myDoor === null
        ? sbClient.from("solutions")
            .insert({ door, player_id: currentUser.id })
        : sbClient.from("solutions")
            .update({ door })
            .eq("player_id", currentUser.id);

    const { error } = await query;
    return error;
}

function openDoorModal() {

    if (isLocked()) {
        alert("Die Tipprunde ist beendet, das Türchen kann nicht mehr geändert werden.");
        return;
    }

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
        <div class="modal">
            <button class="modal-close" aria-label="Schließen">✕</button>
            <h2>Mein Türchen</h2>
            <p class="muted">Welche Nummer (5 bis 24) hast du gestaltet?</p>

            <input type="number" id="myDoorInput" min="5" max="24" step="1"
                   value="${myDoor ?? ""}" class="door-input">

            <div class="door-error" id="myDoorError"></div>

            <div class="modal-actions">
                <button type="button" class="toggle-btn" id="myDoorCancel">Abbrechen</button>
                <button type="button" class="results-btn" id="myDoorSave">Speichern</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const input = overlay.querySelector("#myDoorInput");
    const errorEl = overlay.querySelector("#myDoorError");
    const saveBtn = overlay.querySelector("#myDoorSave");

    input.focus();

    const close = () => overlay.remove();

    overlay.addEventListener("click", e => {
        if (e.target === overlay || e.target.classList.contains("modal-close")) close();
    });
    overlay.querySelector("#myDoorCancel").addEventListener("click", close);

    async function save() {

        const door = Number(input.value);

        if (!Number.isInteger(door) || door < 5 || door > 24) {
            errorEl.textContent = "Bitte eine Zahl zwischen 5 und 24 eingeben.";
            return;
        }

        if (door === myDoor) {
            close();
            return;
        }

        saveBtn.disabled = true;
        errorEl.textContent = "";

        const error = await saveMyDoor(door);

        if (error) {
            saveBtn.disabled = false;

            if (error.code === "23505") {
                errorEl.textContent =
                    "Dieses Türchen wurde bereits jemand anderem zugeordnet.";
            } else {
                console.error(error);
                errorEl.textContent = "Speichern fehlgeschlagen.";
            }
            return;
        }

        myDoor = door;
        renderUsername();
        close();
    }

    saveBtn.addEventListener("click", save);
    input.addEventListener("keydown", e => {
        if (e.key === "Enter") save();
    });
}

document.getElementById("editDoorBtn")
    .addEventListener("click", openDoorModal);

async function saveHint(door, description) {

    if (description === "") {
        const { error } = await sbClient
            .from("hints")
            .delete()
            .eq("door", door);
        return error;
    }

    const { error } = await sbClient
        .from("hints")
        .upsert({ door, description }, { onConflict: "door" });

    return error;
}

function openHintModal(door) {
    if (!isAdmin()) return;

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
        <div class="modal">
            <button class="modal-close" aria-label="Schließen">✕</button>
            <h2>Hinweis zu Türchen ${door}</h2>

            <textarea id="hintInput" class="hint-input" rows="5"></textarea>

            <div class="door-error" id="hintError"></div>

            <div class="modal-actions">
                <button type="button" class="toggle-btn" id="hintCancel">Abbrechen</button>
                <button type="button" class="results-btn" id="hintSave">Speichern</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const input = overlay.querySelector("#hintInput");
    const errorEl = overlay.querySelector("#hintError");
    const saveBtn = overlay.querySelector("#hintSave");

    input.value = hints[door] ?? "";   // value statt innerHTML, damit Sonderzeichen sicher sind
    input.focus();

    const close = () => overlay.remove();

    overlay.addEventListener("click", e => {
        if (e.target === overlay || e.target.classList.contains("modal-close")) close();
    });
    overlay.querySelector("#hintCancel").addEventListener("click", close);

    saveBtn.addEventListener("click", async () => {

        const text = input.value.trim();

        saveBtn.disabled = true;
        errorEl.textContent = "";

        const error = await saveHint(door, text);

        if (error) {
            console.error(error);
            errorEl.textContent = "Speichern fehlgeschlagen.";
            saveBtn.disabled = false;
            return;
        }

        if (text === "") delete hints[door];
        else hints[door] = text;

        const el = document.getElementById(`hint-${door}`);
        if (el && el.style.display === "block") {
            renderHint(door);
        }

        close();
    });
}