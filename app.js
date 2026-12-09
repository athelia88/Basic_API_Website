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
   3. FÜNF-TAGE-WETTER MIT HIGHCHARTS
   ========================================================= */

/* Greift auf den bestehenden Wetterbutton zu */
const weatherButton = document.querySelector("#weatherButton");

/* Greift auf den bestehenden Wetter-Frame zu */
const weatherOutput = document.querySelector("#weatherOutput");

/*
    Liefert für jeden WMO-Wettercode ein passendes Icon,
    eine deutsche Beschreibung und einen Animationstyp.
*/
function getWeatherInformation(code) {
    /* Klarer Himmel oder fast klar */
    if (code === 0 || code === 1) {
        return {
            icon: "☀️",
            description: "Sonnig",
            animation: "sun"
        };
    }

    /* Teilweise oder vollständig bewölkt sowie Nebel */
    if ([2, 3, 45, 48].includes(code)) {
        return {
            icon: code === 2 ? "🌤️" : "☁️",
            description: code === 2
                ? "Teilweise bewölkt"
                : "Bewölkt",
            animation: "cloud"
        };
    }

    /* Schneefall und Schneeschauer */
    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return {
            icon: "🌨️",
            description: "Schneefall",
            animation: "snow"
        };
    }

    /* Gewitter */
    if ([95, 96, 99].includes(code)) {
        return {
            icon: "⛈️",
            description: "Gewitter",
            animation: "rain"
        };
    }

    /* Nieselregen, Regen und Regenschauer */
    if (
        [
            51, 53, 55,
            56, 57,
            61, 63, 65,
            66, 67,
            80, 81, 82
        ].includes(code)
    ) {
        return {
            icon: "🌧️",
            description: "Regen",
            animation: "rain"
        };
    }

    /* Rückgabewert für einen unbekannten Wettercode */
    return {
        icon: "☁️",
        description: "Wechselhaft",
        animation: "cloud"
    };
}

/*
    Erzeugt die dezente Wetteranimation im Hintergrund.

    Der Animationstyp richtet sich nach dem aktuellen Wetter:
    sun, cloud, rain oder snow.
*/
function createWeatherBackground(animationType) {
    /* Erstellt die Ebene hinter Diagramm und Sidebar */
    const background = document.createElement("div");

    background.className = "weather-background";
    background.setAttribute("aria-hidden", "true");

    /* Sonniger Hintergrund */
    if (animationType === "sun") {
        const sun = document.createElement("span");

        sun.className = "weather-background-sun";
        background.append(sun);
    }

    /* Bewölkter oder regnerischer Hintergrund */
    if (
        animationType === "cloud" ||
        animationType === "rain"
    ) {
        /* Es werden zwei langsam wandernde Wolken erstellt */
        for (let index = 0; index < 2; index++) {
            const cloud = document.createElement("span");

            cloud.className = "weather-background-cloud";
            cloud.textContent = "☁";
            background.append(cloud);
        }
    }

    /* Regentropfen erzeugen */
    if (animationType === "rain") {
        for (let index = 0; index < 24; index++) {
            const drop = document.createElement("span");

            drop.className = "weather-rain-drop";

            /*
                Jeder Tropfen erhält eine zufällige Position,
                Geschwindigkeit und Verzögerung.
            */
            drop.style.setProperty(
                "--particle-x",
                `${Math.random() * 100}%`
            );

            drop.style.setProperty(
                "--particle-duration",
                `${0.8 + Math.random() * 0.9}s`
            );

            drop.style.setProperty(
                "--particle-delay",
                `${Math.random() * -2}s`
            );

            background.append(drop);
        }
    }

    /* Schneeflocken erzeugen */
    if (animationType === "snow") {
        for (let index = 0; index < 22; index++) {
            const snowflake = document.createElement("span");

            snowflake.className = "weather-snowflake";
            snowflake.textContent = "❄";

            snowflake.style.setProperty(
                "--particle-x",
                `${Math.random() * 100}%`
            );

            snowflake.style.setProperty(
                "--particle-duration",
                `${4 + Math.random() * 5}s`
            );

            snowflake.style.setProperty(
                "--particle-delay",
                `${Math.random() * -7}s`
            );

            snowflake.style.setProperty(
                "--particle-size",
                `${0.6 + Math.random() * 0.8}rem`
            );

            background.append(snowflake);
        }
    }

    return background;
}

/*
    Wandelt beispielsweise "2026-11-12T08:00"
    in einen kurzen deutschen Tagesnamen um.
*/
function formatWeatherDate(isoTime) {
    /* Nur der Datumsteil vor dem Buchstaben T wird verwendet */
    const datePart = isoTime.split("T")[0];

    /*
        12:00 verhindert seltene Datumsverschiebungen beim
        Erzeugen des Date-Objekts rund um Zeitzonenwechsel.
    */
    const date = new Date(`${datePart}T12:00:00`);

    return new Intl.DateTimeFormat("de-CH", {
        weekday: "short",
        day: "2-digit",
        month: "2-digit"
    }).format(date);
}

/*
    Bereitet aus allen stündlichen API-Werten nur jene Punkte vor,
    die vier Stunden auseinanderliegen.
*/
function createFourHourWeatherPoints(hourlyData) {
    return hourlyData.time
        .map((time, index) => {
            /*
                Die Stunde wird direkt aus dem ISO-Text gelesen.
                Beispiel: Aus T08:00 wird die Zahl 8.
            */
            const hour = Number(time.slice(11, 13));

            return {
                time,
                hour,

                /* Temperatur zur entsprechenden Stunde */
                temperature:
                    hourlyData.temperature_2m[index],

                /* Niederschlagswahrscheinlichkeit in Prozent */
                precipitationProbability:
                    hourlyData.precipitation_probability[index],

                /* Erwartete Niederschlagsmenge in Millimetern */
                precipitation:
                    hourlyData.precipitation[index],

                /* Relative Luftfeuchtigkeit */
                humidity:
                    hourlyData.relative_humidity_2m[index],

                /* WMO-Wettercode für Icon und Beschreibung */
                weatherCode:
                    hourlyData.weather_code[index]
            };
        })

        /*
            Nur 00, 04, 08, 12, 16 und 20 Uhr werden behalten.
            00:00 des nächsten Tages folgt nach 20:00.
        */
        .filter((point) => point.hour % 4 === 0);
}

/*
    Sucht den stündlichen Datenpunkt, der zeitlich
    am nächsten beim aktuellen API-Zeitpunkt liegt.
*/
function findCurrentHourlyIndex(data) {
    const currentTime = new Date(data.current.time).getTime();

    let closestIndex = 0;
    let smallestDifference = Infinity;

    data.hourly.time.forEach((time, index) => {
        const difference = Math.abs(
            new Date(time).getTime() - currentTime
        );

        if (difference < smallestDifference) {
            smallestDifference = difference;
            closestIndex = index;
        }
    });

    return closestIndex;
}

/*
    Erstellt die feste linke Übersicht mit aktuellen Werten.
*/
function createWeatherSidebar(data) {
    const current = data.current;
    const units = data.current_units;

    /* Sucht die Niederschlagswahrscheinlichkeit für jetzt */
    const currentHourlyIndex = findCurrentHourlyIndex(data);

    const precipitationProbability =
        data.hourly.precipitation_probability[
            currentHourlyIndex
        ];

    const weatherInformation = getWeatherInformation(
        current.weather_code
    );

    const sidebar = document.createElement("aside");

    sidebar.className = "weather-sidebar";

    /*
        Die eingesetzten API-Werte sind Zahlen.
        Die Texte und Icons stammen aus unserem eigenen Code.
    */
    sidebar.innerHTML = `
        <p class="weather-location">
            Zürich · jetzt
        </p>

        <div
            class="weather-current-icon"
            aria-hidden="true"
        >
            ${weatherInformation.icon}
        </div>

        <p class="weather-current-temperature">
            ${Math.round(current.temperature_2m)}
            ${units.temperature_2m}
        </p>

        <p class="weather-current-description">
            ${weatherInformation.description}
        </p>

        <div class="weather-stat">
            <span>Gefühlt</span>

            <strong>
                ${Math.round(current.apparent_temperature)}
                ${units.apparent_temperature}
            </strong>
        </div>

        <div class="weather-stat">
            <span>Feuchtigkeit</span>

            <strong>
                ${current.relative_humidity_2m}
                ${units.relative_humidity_2m}
            </strong>
        </div>

        <div class="weather-stat">
            <span>Regenrisiko</span>

            <strong>
                ${precipitationProbability ?? 0} %
            </strong>
        </div>

        <div class="weather-stat">
            <span>Niederschlag</span>

            <strong>
                ${current.precipitation}
                ${units.precipitation}
            </strong>
        </div>

        <div class="weather-stat">
            <span>Wind</span>

            <strong>
                ${Math.round(current.wind_speed_10m)}
                ${units.wind_speed_10m}
            </strong>
        </div>

        <p class="weather-source">
            Prognose: MeteoSwiss ICON CH2 / Open-Meteo
        </p>
    `;

    return sidebar;
}

/*
    Zeichnet Temperatur und Niederschlag mit Highcharts.
*/
function createWeatherChart(weatherPoints) {
    /*
        Für jeden Punkt wird eine X-Achsen-Beschriftung erzeugt.

        Bei 00:00 wird zusätzlich das neue Datum angezeigt.
    */
    const categories = weatherPoints.map((point) => {
        const timeText =
            `${String(point.hour).padStart(2, "0")}:00`;

        if (point.hour === 0) {
            return `
                <span class="weather-axis-date">
                    ${formatWeatherDate(point.time)}
                </span>
                <br>
                <strong>${timeText}</strong>
            `;
        }

        return `<strong>${timeText}</strong>`;
    });

    /*
        Die Tage erhalten abwechselnd einen sehr dezenten
        Hintergrund, damit sie leichter unterscheidbar sind.
    */
    const plotBands = [];

    for (
        let startIndex = 0;
        startIndex < weatherPoints.length;
        startIndex += 6
    ) {
        plotBands.push({
            from: startIndex - 0.5,
            to: startIndex + 5.5,

            color:
                Math.floor(startIndex / 6) % 2 === 0
                    ? "rgba(255, 255, 255, 0.055)"
                    : "rgba(18, 96, 91, 0.045)"
        });
    }

    Highcharts.chart("weatherChart", {
        chart: {
            backgroundColor: "transparent",

            /*
                Highcharts erzeugt eine native horizontale
                Scrollbar, sobald die sichtbare Breite kleiner
                als 1680 Pixel ist.
            */
            scrollablePlotArea: {
                minWidth: 1680,
                scrollPositionX: 0
            },

            /*
                Zusätzlicher Platz verhindert, dass die
                Scrollbar die Achsenbeschriftung überlagert.
            */
            spacingTop: 50,
            spacingRight: 28,
            spacingBottom: 30,
            spacingLeft: 18,

            style: {
                fontFamily: "Arial, sans-serif"
            }
        },

        title: {
            text: null
        },

        subtitle: {
            text: null
        },

        accessibility: {
            description:
                "Temperatur- und Niederschlagsprognose " +
                "für Zürich während der nächsten fünf Tage."
        },

        /*
            Die Legende befindet sich oben rechts.
        */
        legend: {
            align: "right",
            verticalAlign: "top",
            y: -10,

            itemStyle: {
                color: "#ffffff",
                fontWeight: "600"
            },

            itemHoverStyle: {
                color: "#e8fffa"
            }
        },

        xAxis: {
            categories,
            plotBands,

            tickLength: 0,
            lineColor: "rgba(255, 255, 255, 0.45)",

            labels: {
                useHTML: true,
                y: 22,

                style: {
                    color: "#ffffff",
                    fontSize: "11px",
                    textAlign: "center"
                }
            }
        },

        /*
            Erste Y-Achse: Temperatur in Grad Celsius.
        */
        yAxis: [
            {
                title: {
                    text: "Temperatur °C",

                    style: {
                        color: "rgba(255, 255, 255, 0.8)"
                    }
                },

                gridLineColor:
                    "rgba(255, 255, 255, 0.16)",

                labels: {
                    format: "{value}°",

                    style: {
                        color: "rgba(255, 255, 255, 0.82)"
                    }
                },

                /*
                    Oben wird mehr Platz für Icon und
                    Temperaturbeschriftung reserviert.
                */
                maxPadding: 0.3
            },

            /*
                Zweite Y-Achse: Niederschlagswahrscheinlichkeit.
            */
            {
                title: {
                    text: "Niederschlag %",

                    style: {
                        color: "rgba(255, 255, 255, 0.8)"
                    }
                },

                min: 0,
                max: 100,
                opposite: true,
                gridLineWidth: 0,

                labels: {
                    format: "{value}%",

                    style: {
                        color: "rgba(255, 255, 255, 0.82)"
                    }
                }
            }
        ],

        /*
            Der Tooltip zeigt alle zusätzlichen Werte
            des ausgewählten Zeitpunkts.
        */
        tooltip: {
            useHTML: true,
            shared: true,

            backgroundColor: "rgba(19, 74, 72, 0.94)",
            borderColor: "rgba(255, 255, 255, 0.35)",
            borderRadius: 10,

            style: {
                color: "#ffffff"
            },

            formatter: function () {
                const point = weatherPoints[this.x];

                if (!point) {
                    return "";
                }

                const information = getWeatherInformation(
                    point.weatherCode
                );

                return `
                    <strong>
                        ${information.icon}
                        ${formatWeatherDate(point.time)},
                        ${String(point.hour).padStart(2, "0")}:00
                    </strong>

                    <br>
                    Temperatur:
                    <strong>
                        ${point.temperature.toFixed(1)} °C
                    </strong>

                    <br>
                    Luftfeuchtigkeit:
                    <strong>
                        ${point.humidity} %
                    </strong>

                    <br>
                    Regenrisiko:
                    <strong>
                        ${point.precipitationProbability ?? 0} %
                    </strong>

                    <br>
                    Niederschlag:
                    <strong>
                        ${point.precipitation.toFixed(1)} mm
                    </strong>
                `;
            }
        },

        plotOptions: {
            series: {
                animation: {
                    duration: 850
                }
            },

            spline: {
                lineWidth: 3,

                marker: {
                    enabled: true,
                    radius: 4,

                    fillColor: "#ffffff",
                    lineColor: "#2e7367",
                    lineWidth: 2
                }
            },

            column: {
                borderWidth: 0,
                borderRadius: 5,
                pointPadding: 0.14,
                groupPadding: 0.08
            }
        },

        series: [
            {
                name: "Temperatur",
                type: "spline",
                yAxis: 0,

                color: "#ffffff",
                zIndex: 3,

                /*
                    Jeder Temperaturpunkt erhält zusätzlich
                    seinen Wettercode für das Icon.
                */
                data: weatherPoints.map((point) => ({
                    y: point.temperature,

                    custom: {
                        weatherCode: point.weatherCode
                    }
                })),

                dataLabels: {
                    enabled: true,

                    /*
                        Erlaubt Wetter-Icons und formatierten
                        Text innerhalb der Beschriftung.
                    */
                    useHTML: true,

                    crop: false,
                    overflow: "allow",
                    y: -12,

                    formatter: function () {
                        const information =
                            getWeatherInformation(
                                this.point.custom.weatherCode
                            );

                        return `
                            <span class="weather-chart-label">
                                <span
                                    class="weather-chart-icon"
                                    aria-hidden="true"
                                >
                                    ${information.icon}
                                </span>

                                <span
                                    class="weather-chart-temperature"
                                >
                                    ${Math.round(this.y)}°
                                </span>
                            </span>
                        `;
                    }
                },

                tooltip: {
                    valueSuffix: " °C"
                }
            },

            {
                name: "Niederschlag",
                type: "column",
                yAxis: 1,

                color: "rgba(30, 113, 150, 0.58)",

                data: weatherPoints.map(
                    (point) =>
                        point.precipitationProbability ?? 0
                ),

                tooltip: {
                    valueSuffix: " %"
                }
            }
        ],

        credits: {
            enabled: true,
            text: "Open-Meteo",
            href: "https://open-meteo.com/"
        }
    });
}

/*
    Setzt Sidebar, Animation und Chart
    innerhalb des bestehenden Wetter-Frames zusammen.
*/
function renderWeatherDashboard(data) {
    const currentWeather = getWeatherInformation(
        data.current.weather_code
    );

    /* Äusserer Dashboard-Container */
    const dashboard = document.createElement("div");

    dashboard.className = "weather-dashboard";

    /* Hintergrundanimation gemäss aktuellem Wetter */
    const background = createWeatherBackground(
        currentWeather.animation
    );

    /* Fixierte linke Informationsspalte */
    const sidebar = createWeatherSidebar(data);

    /* Rechter Bereich für das scrollbarere Highcharts-Diagramm */
    const chartArea = document.createElement("div");

    chartArea.className = "weather-chart-area";

    /* Highcharts zeichnet später in dieses Element */
    const chartContainer = document.createElement("div");

    chartContainer.id = "weatherChart";

    chartArea.append(chartContainer);

    /*
        Reihenfolge:
        Hintergrund ganz hinten,
        Sidebar und Diagramm darüber.
    */
    dashboard.append(
        background,
        sidebar,
        chartArea
    );

    /* Ersetzt den bisherigen Platzhalter */
    weatherOutput.replaceChildren(dashboard);

    /* Reduziert 120 Stunden auf 4-Stunden-Schritte */
    const weatherPoints = createFourHourWeatherPoints(
        data.hourly
    );

    /* Zeichnet das Diagramm */
    createWeatherChart(weatherPoints);
}

/*
    Der bestehende Wetterbutton lädt beim Klick
    die aktuellen MeteoSwiss-Prognosedaten.
*/
weatherButton.addEventListener("click", async () => {
    await runWithLoading(
        weatherButton,
        "Wetter wird geladen …",
        async () => {
            weatherOutput.textContent =
                "Fünf-Tage-Prognose wird geladen …";

            try {
                /*
                    Prüft, ob die Highcharts-Datei korrekt
                    vor app.js eingebunden wurde.
                */
                if (typeof Highcharts === "undefined") {
                    throw new Error(
                        "Highcharts wurde nicht geladen."
                    );
                }

                /*
                    Baut die URL-Parameter übersichtlich auf.
                */
                const parameters = new URLSearchParams({
                    /* Fixe Zürcher Koordinaten aus dem Auftrag */
                    latitude:
                        FIXED_LOCATION.latitude.toString(),

                    longitude:
                        FIXED_LOCATION.longitude.toString(),

                    /*
                        Aktuelle Werte für die linke Sidebar.
                    */
                    current: [
                        "temperature_2m",
                        "apparent_temperature",
                        "relative_humidity_2m",
                        "precipitation",
                        "weather_code",
                        "wind_speed_10m"
                    ].join(","),

                    /*
                        Stündliche Werte für Diagramm,
                        Icons und Tooltips.
                    */
                    hourly: [
                        "temperature_2m",
                        "relative_humidity_2m",
                        "precipitation_probability",
                        "precipitation",
                        "weather_code"
                    ].join(","),

                    /* Genau fünf Prognosetage anfordern */
                    forecast_days: "5",

                    /*
                        Schweizer Lokalzeit verwenden.
                        Dadurch stimmen 00:00, 04:00 usw.
                    */
                    timezone: "Europe/Zurich",

                    /*
                        CH2 liefert 120 Stunden.
                        CH1 würde nach etwa 33 Stunden enden.
                    */
                    models: "meteoswiss_icon_ch2"
                });

                const url =
                    "https://api.open-meteo.com/v1/forecast" +
                    `?${parameters.toString()}`;

                /* Sendet die Anfrage an Open-Meteo */
                const response = checkResponse(
                    await fetch(url)
                );

                /* Wandelt die JSON-Antwort in JavaScript um */
                const data = await response.json();

                /*
                    Prüft, ob die erforderlichen Daten
                    wirklich vorhanden sind.
                */
                if (!data.current || !data.hourly) {
                    throw new Error(
                        "Unvollständige Wetterdaten."
                    );
                }

                /* Baut das vollständige Wetter-Dashboard */
                renderWeatherDashboard(data);
            } catch (error) {
                console.error(
                    "Highcharts-Wetterfehler:",
                    error
                );

                showError(
                    weatherOutput,
                    "Die Fünf-Tage-Prognose konnte nicht " +
                    "geladen werden. Bitte versuche es später erneut."
                );
            }
        }
    );
});


/* =========================================================
   4. LADESTATIONEN NACH PLZ UND UMRKREIS
   ========================================================= */

/*
    Die Funktion ist vollständig abgeschlossen.

    Dadurch können die Variablennamen nicht mit Variablen
    aus anderen Teilen der Website kollidieren.
*/
(() => {
    /*
        Initialisiert die Funktion erst, wenn das HTML
        vollständig verfügbar ist.
    */
    function initialiseChargingFeature() {
        /* Aktueller offizieller BFE-Datensatz */
        const chargingDataUrl =
            "https://data.geo.admin.ch/" +
            "ch.bfe.ladestellen-elektromobilitaet/" +
            "data/oicp/" +
            "ch.bfe.ladestellen-elektromobilitaet.json";

        /* Offizielle GeoAdmin-Suche für Schweizer PLZ */
        const postalSearchUrl =
            "https://api3.geo.admin.ch/" +
            "rest/services/ech/SearchServer";

        /* Benötigte HTML-Elemente */
        const loadButton =
            document.querySelector("#chargingButton");

        const resetButton =
            document.querySelector(
                "#resetChargingButton"
            );

        const postalInput =
            document.querySelector("#postalCodeInput");

        const radiusInputs =
            document.querySelectorAll(
                ".radius-checkbox"
            );

/*
    Versucht zuerst die ID und danach die CSS-Klasse.
*/
        const resultContainer =
            document.querySelector("#chargingResults") ||
            document.querySelector(".charging-results");

        const resultCounter =
            document.querySelector(
                "#chargingResultCount"
            );


/*
    resultCounter wird absichtlich nicht geprüft,
    weil dein Design stattdessen "BFE-Daten" anzeigt.
*/
            if (
                !loadButton ||
                !resetButton ||
                !postalInput ||
                !resultContainer ||
                radiusInputs.length === 0
            ) {

            return;
        }

                    /*
                Aktualisiert den Resultatzähler nur dann,
                wenn er im aktuellen HTML tatsächlich existiert.
            */
            function updateChargingResultCount(value) {
                if (resultCounter) {
                    resultCounter.textContent = String(value);
                }
            }

        /*
            Der BFE-Datensatz wird pro Seitenaufruf
            nur einmal heruntergeladen.
        */
        let stationCache = null;

        /* =================================================
           BUTTON-ANIMATION
           ================================================= */

        /*
            Startet den bereits vorhandenen
            weichen Kissen-Effekt.
        */
        function animateChargingButton(button) {
            button.classList.remove("is-pressed");

            /*
                Erzwingt einen Neustart der CSS-Animation.
            */
            void button.offsetWidth;

            button.classList.add("is-pressed");

            /*
                Entfernt die Klasse auch dann wieder,
                wenn animationend nicht ausgelöst wird.
            */
            window.setTimeout(() => {
                button.classList.remove("is-pressed");
            }, 400);
        }

        /* =================================================
           ALLGEMEINE HILFSFUNKTIONEN
           ================================================= */

        function checkChargingResponse(response) {
            if (!response.ok) {
                throw new Error(
                    `HTTP-Fehler ${response.status}`
                );
            }

            return response;
        }

        function toRadians(degrees) {
            return degrees * Math.PI / 180;
        }

        /*
            Berechnet die Luftlinienentfernung
            zwischen zwei Koordinaten.
        */
        function calculateDistance(
            latitude1,
            longitude1,
            latitude2,
            longitude2
        ) {
            const earthRadius = 6371;

            const latitudeDifference =
                toRadians(latitude2 - latitude1);

            const longitudeDifference =
                toRadians(longitude2 - longitude1);

            const value =
                Math.sin(
                    latitudeDifference / 2
                ) ** 2 +
                Math.cos(toRadians(latitude1)) *
                Math.cos(toRadians(latitude2)) *
                Math.sin(
                    longitudeDifference / 2
                ) ** 2;

            const angle = 2 * Math.atan2(
                Math.sqrt(value),
                Math.sqrt(1 - value)
            );

            return earthRadius * angle;
        }

        /*
            Gibt den grössten ausgewählten Radius zurück.
        */
        function getSelectedRadius() {
            const selectedRadii =
                Array.from(radiusInputs)
                    .filter(
                        (checkbox) =>
                            checkbox.checked
                    )
                    .map(
                        (checkbox) =>
                            Number(checkbox.value)
                    );

            if (selectedRadii.length === 0) {
                return 0;
            }

            return Math.max(...selectedRadii);
        }

        /*
            Zeigt einen Hinweis oder Fehler
            im mittleren Abschnitt an.
        */
        function showChargingMessage(
            message,
            icon = "⚡"
        ) {
            const wrapper =
                document.createElement("div");

            wrapper.className =
                "charging-empty-state";

            const iconElement =
                document.createElement("span");

            iconElement.setAttribute(
                "aria-hidden",
                "true"
            );

            iconElement.textContent = icon;

            const text =
                document.createElement("p");

            text.textContent = message;

            wrapper.append(
                iconElement,
                text
            );

            resultContainer.replaceChildren(
                wrapper
            );

            updateChargingResultCount(0);        }

        /* =================================================
           PLZ SUCHEN
           ================================================= */
        /*
            Übersetzt eine Schweizer PLZ
            in Koordinaten.
        */
        async function findPostalLocation(
            postalCode
        ) {
            /*
                8401 ist eine Spezial-PLZ von Winterthur und besitzt
                bei GeoAdmin keine eigenen geografischen Koordinaten.

                Für die Entfernungsberechnung verwenden wir deshalb
                den Mittelpunkt der geografischen Winterthurer PLZ 8400.
            */
            const postalCodeForLocation =
                postalCode === "8401"
                    ? "8400"
                    : postalCode;

            const parameters =
                new URLSearchParams({
                    searchText: postalCodeForLocation,
                    type: "locations",
                    origins: "zipcode",
                    limit: "10",
                    sr: "4326"
                });

            const data = await response.json();

            const results =
                Array.isArray(data.results)
                    ? data.results
                    : [];

            /*
                Zuerst wird nach einem exakten
                PLZ-Treffer gesucht.
            */
            const result =
                results.find(
                    (entry) =>
            String(entry.attrs?.detail) ===
                postalCodeForLocation
                ) ?? results[0];

            if (!result?.attrs) {
                throw new Error(
                    `PLZ ${postalCode} wurde ` +
                    "nicht gefunden."
                );
            }

            const latitude =
                Number(result.attrs.lat);

            const longitude =
                Number(result.attrs.lon);

            if (
                !Number.isFinite(latitude) ||
                !Number.isFinite(longitude)
            ) {
                throw new Error(
                    "Für diese PLZ fehlen " +
                    "die Koordinaten."
                );
            }

            return {
                latitude,
                longitude
            };
        }

        /* =================================================
           BFE-DATENSATZ LADEN
           ================================================= */

        function getStationName(record) {
            const names = Array.isArray(
                record.ChargingStationNames
            )
                ? record.ChargingStationNames
                : [];

            return (
                names.find(
                    (name) => name.lang === "de"
                )?.value ||
                names.find(
                    (name) => name.lang === "en"
                )?.value ||
                names[0]?.value ||
                record.Address?.Street ||
                "Ladestation"
            );
        }

        function getCoordinates(record) {
            const coordinateText =
                record.GeoCoordinates?.Google;

            if (
                typeof coordinateText !== "string"
            ) {
                return null;
            }

            const parts =
                coordinateText
                    .trim()
                    .split(/\s+/);

            const latitude = Number(parts[0]);
            const longitude = Number(parts[1]);

            if (
                !Number.isFinite(latitude) ||
                !Number.isFinite(longitude)
            ) {
                return null;
            }

            return {
                latitude,
                longitude
            };
        }

        /*
            Lädt alle Stationen und fasst mehrere
            Ladepunkte derselben Station zusammen.
        */
        async function loadChargingData() {
            if (stationCache) {
                return stationCache;
            }

            const response =
                checkChargingResponse(
                    await fetch(
                        chargingDataUrl,
                        {
                            headers: {
                                Accept:
                                    "application/json"
                            }
                        }
                    )
                );

            const data = await response.json();

            /*
                Alle Anbietergruppen werden
                zu einer Liste zusammengeführt.
            */
            const records =
                Array.isArray(data.EVSEData)
                    ? data.EVSEData.flatMap(
                        (provider) =>
                            provider
                                .EVSEDataRecord ??
                            []
                    )
                    : [];

            if (records.length === 0) {
                throw new Error(
                    "Der BFE-Datensatz " +
                    "enthält keine Stationen."
                );
            }

            const groupedStations = new Map();

            records.forEach((record) => {
                const coordinates =
                    getCoordinates(record);

                if (!coordinates) {
                    return;
                }

                const address =
                    record.Address ?? {};

                /*
                    Ladestellen an derselben Position
                    werden gemeinsam dargestellt.
                */
                const stationKey = [
                    coordinates.latitude
                        .toFixed(5),

                    coordinates.longitude
                        .toFixed(5),

                    address.PostalCode ?? "",

                    address.Street ?? ""
                ].join("|");

                if (
                    !groupedStations.has(
                        stationKey
                    )
                ) {
                    groupedStations.set(
                        stationKey,
                        {
                            name:
                                getStationName(
                                    record
                                ),

                            street:
                                address.Street ||
                                "Strasse unbekannt",

                            postalCode:
                                address.PostalCode ||
                                "",

                            city:
                                address.City ||
                                "Ort unbekannt",

                            latitude:
                                coordinates.latitude,

                            longitude:
                                coordinates.longitude,

                            maximumPower: 0,
                            plugs: new Set(),

                            open24Hours: false
                        }
                    );
                }

                const station =
                    groupedStations.get(
                        stationKey
                    );

                /*
                    Steckertypen sammeln.
                */
                const plugs =
                    Array.isArray(record.Plugs)
                        ? record.Plugs
                        : [];

                plugs.forEach((plug) => {
                    if (plug) {
                        station.plugs.add(plug);
                    }
                });

                /*
                    Höchste verfügbare Leistung suchen.
                */
                const facilities =
                    Array.isArray(
                        record.ChargingFacilities
                    )
                        ? record
                            .ChargingFacilities
                        : [];

                facilities.forEach(
                    (facility) => {
                        const power = Number(
                            String(
                                facility.power ??
                                facility.Power ??
                                0
                            ).replace(",", ".")
                        );

                        if (
                            Number.isFinite(power) &&
                            power >
                            station.maximumPower
                        ) {
                            station.maximumPower =
                                power;
                        }
                    }
                );

                if (
                    record.IsOpen24Hours === true ||
                    record.IsOpen24Hours ===
                        "true"
                ) {
                    station.open24Hours = true;
                }
            });

            stationCache =
                Array.from(
                    groupedStations.values()
                ).map((station) => ({
                    ...station,
                    plugs:
                        Array.from(
                            station.plugs
                        )
                }));

            return stationCache;
        }

        /* =================================================
           KACHELN ERZEUGEN
           ================================================= */

        function createStationCard(station) {
            const card =
                document.createElement("article");

            card.className = "station-card";

            const header =
                document.createElement("header");

            header.className =
                "station-card-header";

            const title =
                document.createElement("h4");

            title.className =
                "station-card-title";

            title.textContent = station.name;

            const distance =
                document.createElement("span");

            distance.className =
                "station-distance";

            distance.textContent =
                `${station.distance.toFixed(2)} km`;

            header.append(title, distance);

            const address =
                document.createElement("p");

            address.className =
                "station-address";

            address.textContent = [
                station.street,

                [
                    station.postalCode,
                    station.city
                ]
                    .filter(Boolean)
                    .join(" ")
            ]
                .filter(Boolean)
                .join(", ");

            const details =
                document.createElement("div");

            details.className =
                "station-details";

            if (station.maximumPower > 0) {
                const powerBadge =
                    document.createElement(
                        "span"
                    );

                powerBadge.className =
                    "station-badge";

                powerBadge.textContent =
                    `⚡ ${station.maximumPower} kW`;

                details.append(powerBadge);
            }

            if (station.open24Hours) {
                const openBadge =
                    document.createElement(
                        "span"
                    );

                openBadge.className =
                    "station-badge";

                openBadge.textContent =
                    "24 h geöffnet";

                details.append(openBadge);
            }

            station.plugs
                .slice(0, 2)
                .forEach((plug) => {
                    const plugBadge =
                        document.createElement(
                            "span"
                        );

                    plugBadge.className =
                        "station-badge";

                    plugBadge.textContent =
                        plug;

                    details.append(plugBadge);
                });

            const mapLink =
                document.createElement("a");

            mapLink.className =
                "station-map-link";

            mapLink.target = "_blank";
            mapLink.rel =
                "noopener noreferrer";

            mapLink.textContent =
                "Auf Karte öffnen ↗";

            mapLink.href =
                "https://www.openstreetmap.org/" +
                `?mlat=${station.latitude}` +
                `&mlon=${station.longitude}` +
                `#map=17/` +
                `${station.latitude}/` +
                `${station.longitude}`;

            card.append(
                header,
                address,
                details,
                mapLink
            );

            return card;
        }

        /*
            Zeigt maximal die fünf nächsten Stationen.
        */
        function renderStations(stations) {
            resultContainer.replaceChildren();

            if (stations.length === 0) {
                showChargingMessage(
                    "Im gewählten Umkreis wurden " +
                    "keine Ladestationen gefunden.",
                    "🔎"
                );

                return;
            }

            const nearestStations =
                stations.slice(0, 5);

            nearestStations.forEach(
                (station) => {
                    resultContainer.append(
                        createStationCard(
                            station
                        )
                    );
                }
            );

            updateChargingResultCount(
                nearestStations.length
            );
        }

        /* =================================================
           RADIUS-CHECKBOXEN
           ================================================= */

        radiusInputs.forEach((checkbox) => {
            checkbox.addEventListener(
                "change",
                () => {
                    const changedRadius =
                        Number(
                            checkbox.value
                        );

                    radiusInputs.forEach(
                        (otherCheckbox) => {
                            const otherRadius =
                                Number(
                                    otherCheckbox
                                        .value
                                );

                            /*
                                10 km aktiviert automatisch
                                auch 3 km und 5 km.
                            */
                            if (
                                checkbox.checked &&
                                otherRadius <=
                                    changedRadius
                            ) {
                                otherCheckbox.checked =
                                    true;
                            }

                            /*
                                Wird beispielsweise 5 km
                                entfernt, werden auch 10
                                und 15 km entfernt.
                            */
                            if (
                                !checkbox.checked &&
                                otherRadius >=
                                    changedRadius
                            ) {
                                otherCheckbox.checked =
                                    false;
                            }
                        }
                    );
                }
            );
        });

        /* =================================================
           PLZ-EINGABE
           ================================================= */

        postalInput.addEventListener(
            "input",
            () => {
                postalInput.value =
                    postalInput.value
                        .replace(/\D/g, "")
                        .slice(0, 4);
            }
        );

        /* =================================================
           ZURÜCKSETZEN
           ================================================= */

        resetButton.addEventListener(
            "click",
            () => {
                animateChargingButton(
                    resetButton
                );

                postalInput.value = "";

                /*
                    Ausgangszustand:
                    3 km und 5 km sind ausgewählt.
                */
                radiusInputs.forEach(
                    (checkbox) => {
                        checkbox.checked =
                            Number(
                                checkbox.value
                            ) <= 5;
                    }
                );

                showChargingMessage(
                    "Gib links eine PLZ ein " +
                    "und klicke anschliessend " +
                    "auf „Ladestationen laden“."
                );

                postalInput.focus();
            }
        );

        /* =================================================
           LADESTATIONEN SUCHEN
           ================================================= */

        loadButton.addEventListener(
            "click",
            async () => {
                animateChargingButton(
                    loadButton
                );

                const postalCode =
                    postalInput.value.trim();

                const radius =
                    getSelectedRadius();

                if (!/^\d{4}$/.test(postalCode)) {
                    showChargingMessage(
                        "Bitte gib eine gültige " +
                        "vierstellige PLZ ein.",
                        "⌖"
                    );

                    postalInput.focus();
                    return;
                }

                if (radius === 0) {
                    showChargingMessage(
                        "Bitte wähle mindestens " +
                        "einen Umkreis aus.",
                        "◎"
                    );

                    return;
                }

                const originalButtonText =
                    loadButton.textContent;

                loadButton.disabled = true;

                loadButton.textContent =
                    "Stationen werden geladen …";

                showChargingMessage(
                    "PLZ und BFE-Daten " +
                    "werden geladen …",
                    "⏳"
                );

                try {
                    /*
                        PLZ und Stationsdaten werden
                        gleichzeitig geladen.
                    */
                    const [
                        location,
                        stations
                    ] = await Promise.all([
                        findPostalLocation(
                            postalCode
                        ),

                        loadChargingData()
                    ]);

                    /*
                        Entfernung berechnen,
                        Radius anwenden und sortieren.
                    */
                    const nearbyStations =
                        stations
                            .map((station) => ({
                                ...station,

                                distance:
                                    calculateDistance(
                                        location
                                            .latitude,

                                        location
                                            .longitude,

                                        station
                                            .latitude,

                                        station
                                            .longitude
                                    )
                            }))

                            .filter(
                                (station) =>
                                    station.distance <=
                                    radius
                            )

                            .sort(
                                (first, second) =>
                                    first.distance -
                                    second.distance
                            );

                    renderStations(
                        nearbyStations
                    );
                } catch (error) {
                    console.error(
                        "Tankstellen-Fehler:",
                        error
                    );

                    /*
                        Zeigt nun die tatsächliche Ursache
                        direkt im Frame an.
                    */
                    showChargingMessage(
                        "Die Ladestationen konnten " +
                        "nicht geladen werden: " +
                        error.message,
                        "⚠️"
                    );
                } finally {
                    loadButton.disabled = false;

                    loadButton.textContent =
                        originalButtonText;
                }
            }
        );
    }

    /*
        Funktioniert unabhängig davon, ob app.js
        im head oder am Ende des body eingebunden ist.
    */
    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialiseChargingFeature,
            { once: true }
        );
    } else {
        initialiseChargingFeature();
    }
})();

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
