alert("ICH BIN DIE RICHTIGE APPJS");

const supabase = window.supabase.createClient(
    "https://fpcwvnnwxglrsyjzbfym.supabase.co",
    "sb_publishable__ueS26CIlmjKQ2ywXfShPw_I4Z7whEU"
);

let currentUser = {
    id: 1,
    name: "Jessica"
};

let players = [];

async function init() {

    currentUser =
        await loadCurrentUser();

    if (!currentUser)
        return;

    await loadPlayers();

    await loadGuesses();

    document.getElementById(
        "username"
    ).innerText =
        `Hallo ${currentUser.name}`;

    createDoors();
    updateProgress();
}

async function loadPlayers() {

    const { data } =
        await supabase
            .from("players")
            .select("*")
            .order("name");

    players = data;
}

async function loadGuesses() {

    const { data } =
        await supabase
            .from("guesses")
            .select("*")
            .eq(
                "player_id",
                currentUser.id
            );

    data.forEach(g => {
        userGuesses[g.door] =
            g.guessed_player_id;
    });
}

async function loadCurrentUser() {

    console.log("Suche User", token);

    const { data, error } =
        await supabase
            .from("players")
            .select("*")
            .eq("token", token)
            .single();

    console.log(data);
    console.log(error);

    if (error) {
        alert("Ungültiger Link");
        return null;
    }

    return data;
}

async function saveGuess(
    playerId,
    door,
    guessedPlayerId
) {

    const { error } =
        await supabase
            .from("guesses")
            .upsert({
                player_id: playerId,
                door: door,
                guessed_player_id:
                    guessedPlayerId
            });

    if (error) {
        console.error(error);
    }
}

const doorStats = {
    5: [
        { name: "Max", votes: 5 },
        { name: "Tom", votes: 3 },
        { name: "Lisa", votes: 1 }
    ],
    6: [
        { name: "Anna", votes: 4 },
        { name: "Max", votes: 2 }
    ],
    7: [
        { name: "Lisa", votes: 6 },
        { name: "Tom", votes: 2 }
    ]
};

const token =
    new URLSearchParams(
        window.location.search
    ).get("token");

const userGuesses = {};

const container = document.getElementById("doorsContainer");

init();

function createDoors() {

    for (let door = 5; door <= 24; door++) {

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
            <h2>🎁 Türchen ${door}</h2>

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
}

async function handleGuessChanged(event) {

    const door =
        event.target.dataset.door;

    const value =
        event.target.value;

    if (value) {

        userGuesses[door] = value;

        await saveGuess(
            currentUser.id,
            Number(door),
            Number(value)
        );

    } else {

        delete userGuesses[door];
    }

    updateProgress();
    checkDuplicates();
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