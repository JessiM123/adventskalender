const players = [
    "Anna",
    "Max",
    "Lisa",
    "Tom",
    "Paul",
    "Marie",
    "Finn",
    "Jan"
];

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

const userGuesses = {};

const container = document.getElementById("doorsContainer");

createDoors();
updateProgress();

function createDoors() {

    for (let door = 5; door <= 24; door++) {

        const card = document.createElement("div");
        card.className = "card";

        const options = players
            .map(player =>
                `<option value="${player}">${player}</option>`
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

            <div class="statistics">
                <h4>Aktuelle Verteilung</h4>
                ${statistics}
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
}

function handleGuessChanged(event) {

    const door =
        event.target.dataset.door;

    const value =
        event.target.value;

    if (value) {
        userGuesses[door] = value;
    } else {
        delete userGuesses[door];
    }

    updateProgress();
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