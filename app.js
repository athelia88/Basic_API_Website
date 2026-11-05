"use strict";

/*
    FEST HINTERLEGTER ORT

    Alle standortbezogenen Funktionen verwenden Zürich.
    Du kannst später Name, Breitengrad und Längengrad ändern.
*/
const FIXED_LOCATION = {
    name: "Zürich",
    latitude: 47.3769,
    longitude: 8.5417
};

/*
    Wiederverwendbare Hilfsfunktion für Buttons.

    Während Daten geladen werden:
    1. wird der Button deaktiviert,
    2. wird ein Ladetext angezeigt,
    3. wird danach der ursprüngliche Zustand wiederhergestellt.
*/
async function runWithLoading(button, loadingText, action) {
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = loadingText;

    try {
        await action();
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
}

/*
    Prüft, ob eine HTTP-Anfrage erfolgreich war.

    Bei einem Fehler wird die Ausführung abgebrochen
    und zum catch-Block der jeweiligen Funktion gesprungen.
*/
function checkResponse(response) {
    if (!response.ok) {
        throw new Error(`HTTP-Fehler ${response.status}`);
    }

    return response;
}

/* Zeigt eine sichere Fehlermeldung in einer Ergebnisbox an */
function showError(container, message) {
    const errorText = document.createElement("p");

    errorText.className = "error-message";
    errorText.textContent = message;

    container.replaceChildren(errorText);
}

/* Erstellt ein einfaches Textelement für eine Datenkarte */
function createText(className, text) {
    const element = document.createElement("p");

    element.className = className;
    element.textContent = text;

    return element;
}

/* =========================================================
   1. ZUFÄLLIGES KATZENBILD
   ========================================================= */

const catButton = document.querySelector("#catButton");
const catImage = document.querySelector("#catImage");
const catStatus = document.querySelector("#catStatus");

catButton.addEventListener("click", async () => {
    await runWithLoading(catButton, "Bild wird geladen …", async () => {
        catImage.hidden = true;
        catStatus.hidden = false;
        catStatus.textContent = "Das Katzenbild wird geladen …";

        /*
            Date.now() erzeugt bei jedem Klick eine neue Zahl.
            Dadurch verwendet der Browser nicht das alte Bild aus dem Cache.
        */
        const imageUrl =
            `https://cataas.com/cat?width=900&height=560&time=${Date.now()}`;

        try {
            /*
                Eine Promise wartet, bis das Bild vollständig
                geladen wurde oder ein Fehler auftritt.
            */
            await new Promise((resolve, reject) => {
                catImage.onload = resolve;
                catImage.onerror = reject;
                catImage.src = imageUrl;
            });

            catStatus.hidden = true;
            catImage.hidden = false;
        } catch (error) {
            console.error("Katzenbild-Fehler:", error);

            catStatus.hidden = false;
            catStatus.textContent =
                "Das Katzenbild konnte nicht geladen werden.";
        }
    });
});

/* =========================================================
   2. BITCOIN-PREIS IN USD UND CHF
   ========================================================= */

const bitcoinButton = document.querySelector("#bitcoinButton");
const bitcoinOutput = document.querySelector("#bitcoinOutput");

bitcoinButton.addEventListener("click", async () => {
    await runWithLoading(
        bitcoinButton,
        "Preise werden geladen …",
        async () => {
            bitcoinOutput.textContent = "Bitcoin-Preise werden geladen …";

            try {
                /*
                    Kraken liefert öffentliche Marktdaten.
                    XBT ist Krakens Bezeichnung für Bitcoin.
                */
                const url =
                    "https://api.kraken.com/0/public/Ticker" +
                    "?pair=XBTUSD,XBTCHF";

                const response = checkResponse(await fetch(url));
                const data = await response.json();

                /* Kraken meldet API-Probleme in einem error-Array */
                if (data.error.length > 0) {
                    throw new Error(data.error.join(", "));
                }

                /*
                    Die Namen der Resultatfelder können variieren.
                    Deshalb suchen wir nach den Endungen USD und CHF.
                */
                const marketEntries = Object.entries(data.result);

                const usdMarket = marketEntries.find(([marketName]) =>
                    marketName.endsWith("USD")
                );

                const chfMarket = marketEntries.find(([marketName]) =>
                    marketName.endsWith("CHF")
                );

                if (!usdMarket || !chfMarket) {
                    throw new Error("Preisdaten fehlen.");
                }

                /*
                    c[0] enthält bei Kraken den letzten Handelspreis.
                    Number wandelt den gelieferten Text in eine Zahl um.
                */
                const usdPrice = Number(usdMarket[1].c[0]);
                const chfPrice = Number(chfMarket[1].c[0]);

                /* Formatiert Zahlen passend für die Schweiz */
                const usdFormatter = new Intl.NumberFormat("de-CH", {
                    style: "currency",
                    currency: "USD",
                    maximumFractionDigits: 2
                });

                const chfFormatter = new Intl.NumberFormat("de-CH", {
                    style: "currency",
                    currency: "CHF",
                    maximumFractionDigits: 2
                });

                const card = document.createElement("div");
                card.className = "data-card";

                card.append(
                    createText("mb-2", "1 Bitcoin entspricht ungefähr:"),
                    createText(
                        "data-value",
                        usdFormatter.format(usdPrice)
                    ),
                    createText(
                        "data-value",
                        chfFormatter.format(chfPrice)
                    ),
                    createText(
                        "text-secondary mb-0",
                        "Quelle: Kraken – letzter Handelspreis"
                    )
                );

                bitcoinOutput.replaceChildren(card);
            } catch (error) {
                console.error("Bitcoin-Fehler:", error);

                showError(
                    bitcoinOutput,
                    "Die Bitcoin-Preise konnten nicht geladen werden."
                );
            }
        }
    );
});

/* =========================================================
   3. AKTUELLES WETTER
   ========================================================= */

const weatherButton = document.querySelector("#weatherButton");
const weatherOutput = document.querySelector("#weatherOutput");

/*
    Übersetzt die Wettercodes von Open-Meteo
    in verständliche deutsche Beschreibungen.
*/
function describeWeatherCode(code) {
    const weatherDescriptions = {
        0: "Klarer Himmel",
        1: "Überwiegend klar",
        2: "Teilweise bewölkt",
        3: "Bewölkt",
        45: "Nebel",
        48: "Reifnebel",
        51: "Leichter Nieselregen",
        53: "Nieselregen",
        55: "Starker Nieselregen",
        61: "Leichter Regen",
        63: "Regen",
        65: "Starker Regen",
        71: "Leichter Schneefall",
        73: "Schneefall",
        75: "Starker Schneefall",
        80: "Leichte Regenschauer",
        81: "Regenschauer",
        82: "Starke Regenschauer",
        95: "Gewitter",
        96: "Gewitter mit Hagel",
        99: "Starkes Gewitter mit Hagel"
    };

    return weatherDescriptions[code] ?? "Unbekannte Wetterlage";
}

weatherButton.addEventListener("click", async () => {
    await runWithLoading(
        weatherButton,
        "Wetter wird geladen …",
        async () => {
            weatherOutput.textContent = "Wetterdaten werden geladen …";

            try {
                /*
                    URLSearchParams erstellt die Parameter sauber
                    und übernimmt die notwendige URL-Codierung.
                */
                const parameters = new URLSearchParams({
                    latitude: FIXED_LOCATION.latitude,
                    longitude: FIXED_LOCATION.longitude,
                    current:
                        "temperature_2m," +
                        "apparent_temperature," +
                        "relative_humidity_2m," +
                        "weather_code," +
                        "wind_speed_10m",
                    timezone: "Europe/Zurich"
                });

                const url =
                    `https://api.open-meteo.com/v1/forecast?${parameters}`;

                const response = checkResponse(await fetch(url));
                const data = await response.json();

                const weather = data.current;
                const units = data.current_units;

                if (!weather) {
                    throw new Error("Aktuelle Wetterdaten fehlen.");
                }

                const card = document.createElement("div");
                card.className = "data-card";

                card.append(
                    createText(
                        "data-value",
                        `${weather.temperature_2m} ${units.temperature_2m}`
                    ),
                    createText(
                        "fs-5",
                        describeWeatherCode(weather.weather_code)
                    ),
                    createText(
                        "mb-2",
                        `Gefühlt: ${weather.apparent_temperature} ` +
                        `${units.apparent_temperature}`
                    ),
                    createText(
                        "mb-2",
                        `Luftfeuchtigkeit: ${weather.relative_humidity_2m} ` +
                        `${units.relative_humidity_2m}`
                    ),
                    createText(
                        "mb-0",
                        `Wind: ${weather.wind_speed_10m} ` +
                        `${units.wind_speed_10m}`
                    )
                );

                weatherOutput.replaceChildren(card);
            } catch (error) {
                console.error("Wetter-Fehler:", error);

                showError(
                    weatherOutput,
                    "Die Wetterdaten konnten nicht geladen werden."
                );
            }
        }
    );
});

/* =========================================================
   4. FÜNF NÄCHSTGELEGENE STROM-TANKSTELLEN
   ========================================================= */

const chargingButton = document.querySelector("#chargingButton");
const chargingOutput = document.querySelector("#chargingOutput");

/* Wandelt Grad in Bogenmass um */
function degreesToRadians(degrees) {
    return degrees * Math.PI / 180;
}

/*
    Berechnet die Luftlinienentfernung zwischen zwei Koordinaten.

    Dafür wird die Haversine-Formel verwendet.
    Das Resultat wird in Kilometern zurückgegeben.
*/
function calculateDistance(lat1, lon1, lat2, lon2) {
    const earthRadius = 6371;

    const latitudeDifference = degreesToRadians(lat2 - lat1);
    const longitudeDifference = degreesToRadians(lon2 - lon1);

    const value =
        Math.sin(latitudeDifference / 2) ** 2 +
        Math.cos(degreesToRadians(lat1)) *
        Math.cos(degreesToRadians(lat2)) *
        Math.sin(longitudeDifference / 2) ** 2;

    const angle = 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));

    return earthRadius * angle;
}

/* Baut eine lesbare Adresse aus OpenStreetMap-Feldern */
function getStationAddress(tags) {
    const street = [
        tags["addr:street"],
        tags["addr:housenumber"]
    ]
        .filter(Boolean)
        .join(" ");

    const city = [
        tags["addr:postcode"],
        tags["addr:city"]
    ]
        .filter(Boolean)
        .join(" ");

    return [street, city].filter(Boolean).join(", ") ||
        "Keine Adresse hinterlegt";
}

chargingButton.addEventListener("click", async () => {
    await runWithLoading(
        chargingButton,
        "Stationen werden gesucht …",
        async () => {
            chargingOutput.textContent =
                "Ladestationen werden gesucht …";

            try {
                /*
                    Overpass QL-Abfrage:

                    - nwr steht für Nodes, Ways und Relations.
                    - around sucht im Umkreis von 10 Kilometern.
                    - amenity=charging_station filtert Ladestationen.
                    - out center 50 liefert maximal 50 Resultate.
                */
                const query = `
                    [out:json][timeout:25];
                    nwr(
                        around:10000,
                        ${FIXED_LOCATION.latitude},
                        ${FIXED_LOCATION.longitude}
                    )
                    ["amenity"="charging_station"];
                    out center 50;
                `;

                const url =
                    "https://overpass-api.de/api/interpreter" +
                    `?data=${encodeURIComponent(query)}`;

                const response = checkResponse(await fetch(url));
                const data = await response.json();

                /*
                    Nodes besitzen lat/lon direkt.
                    Ways und Relations liefern ihre Koordinaten in center.
                */
                const stations = data.elements
                    .map((element) => {
                        const latitude =
                            element.lat ?? element.center?.lat;

                        const longitude =
                            element.lon ?? element.center?.lon;

                        if (latitude === undefined ||
                            longitude === undefined) {
                            return null;
                        }

                        return {
                            tags: element.tags ?? {},
                            latitude,
                            longitude,
                            distance: calculateDistance(
                                FIXED_LOCATION.latitude,
                                FIXED_LOCATION.longitude,
                                latitude,
                                longitude
                            )
                        };
                    })
                    /* Entfernt Elemente ohne brauchbare Koordinaten */
                    .filter(Boolean)
                    /* Sortiert von der kürzesten zur längsten Distanz */
                    .sort((first, second) =>
                        first.distance - second.distance
                    )
                    /* Behält nur die ersten fünf Stationen */
                    .slice(0, 5);

                if (stations.length === 0) {
                    throw new Error("Keine Ladestationen gefunden.");
                }

                const list = document.createElement("ol");
                list.className = "charging-list";

                stations.forEach((station) => {
                    const tags = station.tags;

                    const stationName =
                        tags.name ||
                        tags.operator ||
                        "Ladestation";

                    const item = document.createElement("li");
                    item.className = "charging-item";

                    const name = document.createElement("strong");
                    name.textContent = stationName;

                    const address = document.createElement("div");
                    address.textContent = getStationAddress(tags);

                    const distance = document.createElement("div");
                    distance.className = "text-secondary";
                    distance.textContent =
                        `${station.distance.toFixed(2)} km Luftlinie`;

                    item.append(name, address, distance);
                    list.append(item);
                });

                chargingOutput.replaceChildren(list);
            } catch (error) {
                console.error("Ladestationen-Fehler:", error);

                showError(
                    chargingOutput,
                    "Die Ladestationen konnten nicht geladen werden. " +
                    "Der öffentliche Kartendienst ist möglicherweise ausgelastet."
                );
            }
        }
    );
});

/* =========================================================
   5. KARTENAUSSCHNITT
   ========================================================= */

const mapButton = document.querySelector("#mapButton");
const mapOutput = document.querySelector("#mapOutput");

mapButton.addEventListener("click", () => {
    const latitude = FIXED_LOCATION.latitude;
    const longitude = FIXED_LOCATION.longitude;

    /*
        Eine Bounding Box legt die sichtbaren Kartenränder fest.

        Bei OpenStreetMap lautet die Reihenfolge:
        westlicher Längengrad,
        südlicher Breitengrad,
        östlicher Längengrad,
        nördlicher Breitengrad.
    */
    const west = longitude - 0.035;
    const south = latitude - 0.022;
    const east = longitude + 0.035;
    const north = latitude + 0.022;

    const mapUrl =
        "https://www.openstreetmap.org/export/embed.html" +
        `?bbox=${west},${south},${east},${north}` +
        `&layer=mapnik` +
        `&marker=${latitude},${longitude}`;

    /* Das iframe wird erst nach dem Button-Klick erstellt */
    const mapFrame = document.createElement("iframe");

    mapFrame.className = "map-frame";
    mapFrame.title = `Karte von ${FIXED_LOCATION.name}`;
    mapFrame.src = mapUrl;
    mapFrame.loading = "lazy";

    mapOutput.replaceChildren(mapFrame);
});

/* =========================================================
   BUTTON- UND EMOJI-ANIMATIONEN
   ========================================================= */

/*
    Prüft die Systemeinstellung der Person.

    Bei aktivierter Einstellung "Bewegung reduzieren"
    werden keine Animationen ausgeführt.
*/
const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

/*
    Für jeden Funktionsbutton wird festgelegt,
    welche Emojis herausspringen sollen.

    Die Namen catButton, bitcoinButton usw. entsprechen
    den IDs aus index.html.
*/
const buttonEmojis = {
    catButton: ["🐱", "🐾"],
    bitcoinButton: ["₿", "💵", "💰"],
    weatherButton: ["☁️", "🌥️"],
    chargingButton: ["⛽", "🔌", "⚡"],
    mapButton: ["🗺️", "📍"]
};

/*
    Spielt den weichen Kissen-Druckeffekt ab.
*/
function playButtonPressAnimation(button) {
    if (prefersReducedMotion.matches) {
        return;
    }

    /*
        Die Klasse wird zuerst entfernt.

        Dadurch kann die Animation auch bei einem späteren
        Klick wieder von vorne beginnen.
    */
    button.classList.remove("is-pressed");

    /*
        offsetWidth zwingt den Browser dazu, die Entfernung
        der Klasse sofort zu verarbeiten.

        Ohne diese Zeile würde ein schneller erneuter Start
        der Animation teilweise nicht erkannt.
    */
    void button.offsetWidth;

    /* Startet die CSS-Animation */
    button.classList.add("is-pressed");

    /*
        Nach dem Ende wird die Klasse wieder entfernt,
        damit der Button für den nächsten Klick bereit ist.
    */
    button.addEventListener(
        "animationend",
        () => {
            button.classList.remove("is-pressed");
        },
        { once: true }
    );
}

/*
    Gibt eine zufällige Zahl zwischen minimum und maximum zurück.
*/
function randomNumber(minimum, maximum) {
    return Math.random() * (maximum - minimum) + minimum;
}

/*
    Erzeugt rund um einen Button mehrere Emoji-Partikel.
*/
function createEmojiBurst(button, emojis) {
    if (prefersReducedMotion.matches) {
        return;
    }

    /*
        getBoundingClientRect liefert die aktuelle Position
        und Grösse des Buttons im Browserfenster.
    */
    const buttonPosition = button.getBoundingClientRect();

    const centerX =
        buttonPosition.left + buttonPosition.width / 2;

    const centerY =
        buttonPosition.top + buttonPosition.height / 2;

    /* Pro Klick springen zehn Emojis heraus */
    const numberOfParticles = 10;

    for (let index = 0; index < numberOfParticles; index++) {
        const particle = document.createElement("span");

        particle.className = "emoji-particle";

        /*
            Wählt zufällig eines der zum Button passenden
            Emojis aus dem übergebenen Array.
        */
        const randomEmojiIndex = Math.floor(
            Math.random() * emojis.length
        );

        particle.textContent = emojis[randomEmojiIndex];

        /*
            Die Startposition liegt ungefähr in der Mitte
            des angeklickten Buttons.
        */
        particle.style.left =
            `${centerX + randomNumber(-18, 18)}px`;

        particle.style.top =
            `${centerY + randomNumber(-8, 8)}px`;

        /*
            Der Winkel liegt zwischen 200 und 340 Grad.
            Dadurch fliegen die Emojis hauptsächlich nach oben
            und gleichzeitig nach links oder rechts.
        */
        const angleInDegrees = randomNumber(200, 340);
        const angleInRadians =
            angleInDegrees * Math.PI / 180;

        /* Zufällige Flugweite der Emojis */
        const distance = randomNumber(85, 165);

        const endX =
            Math.cos(angleInRadians) * distance;

        /*
            -35 verschiebt die Flugbahn zusätzlich nach oben.
        */
        const endY =
            Math.sin(angleInRadians) * distance - 35;

        /* Zufällige Drehung während des Fluges */
        const rotation = randomNumber(-160, 160);

        /*
            Die Werte werden als CSS-Variablen direkt
            am erzeugten Emoji gespeichert.
        */
        particle.style.setProperty(
            "--end-x",
            `${endX}px`
        );

        particle.style.setProperty(
            "--end-y",
            `${endY}px`
        );

        particle.style.setProperty(
            "--rotation",
            `${rotation}deg`
        );

        /*
            Kleine Unterschiede bei Dauer und Startzeit
            lassen die Explosion natürlicher wirken.
        */
        particle.style.animationDuration =
            `${randomNumber(720, 1050)}ms`;

        particle.style.animationDelay =
            `${index * 12}ms`;

        /* Fügt das Emoji sichtbar zur Seite hinzu */
        document.body.append(particle);

        /*
            Nach der Animation wird das Element wieder entfernt.
            So sammeln sich keine unsichtbaren Emojis im HTML an.
        */
        window.setTimeout(() => {
            particle.remove();
        }, 1300);
    }
}

/*
    Der Druckeffekt gilt sowohl für:
    - die normalen Funktionsbuttons
    - die Buttons in der Navigation
*/
const animatedControls = document.querySelectorAll(
    ".btn-brand, .nav-button"
);

animatedControls.forEach((control) => {
    control.addEventListener("click", () => {
        /* Spielt bei jedem Button den Kissen-Effekt ab */
        playButtonPressAnimation(control);

        /*
            Navigationsbuttons besitzen keine ID aus buttonEmojis.
            Deshalb erzeugen nur die fünf Funktionsbuttons Emojis.
        */
        const emojis = buttonEmojis[control.id];

        if (emojis) {
            createEmojiBurst(control, emojis);
        }
    });
});