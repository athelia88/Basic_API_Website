# API-Dashboard Zürich

Dieses Schulprojekt zeigt fünf Funktionen, die nach einem Button-Klick
Daten laden und auf der Webseite darstellen.

## Funktionen

1. Zufälliges Katzenbild
2. Bitcoin-Preis in USD und CHF
3. Aktuelles Wetter in Zürich
4. Fünf nahe Strom-Tankstellen
5. Kartenausschnitt von Zürich

## Verwendete Technologien

- HTML für Aufbau und Inhalt
- CSS für Design und Layout
- JavaScript für Button-Klicks und API-Anfragen
- Bootstrap 5 für Grunddesign und Komponenten

## Verwendete Dienste

- Cataas: Katzenbilder
- Kraken: Bitcoin-Preise
- Open-Meteo: Wetterdaten
- OpenStreetMap Overpass API: Ladestationen
- OpenStreetMap: Kartenausschnitt
## Projekt starten

Die Datei sollte über einen lokalen Webserver geöffnet werden.

In Visual Studio Code kann dafür die Erweiterung **Live Server**
verwendet werden:

1. Projektordner in Visual Studio Code öffnen.
2. Mit der rechten Maustaste auf `index.html` klicken.
3. `Open with Live Server` auswählen.

## Festen Standort ändern

Der feste Standort befindet sich oben in `app.js`:

```javascript
const FIXED_LOCATION = {
    name: "Zürich",
    latitude: 47.3769,
    longitude: 8.5417
};
