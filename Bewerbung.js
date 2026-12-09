"use strict";

(() => {
    const form =
        document.querySelector("#internshipApplication");

    const birthDate =
        document.querySelector("#birthDate");

    const motivation =
        document.querySelector("#motivation");

    const motivationCounter =
        document.querySelector("#motivationCounter");

    const cvInput =
        document.querySelector("#cv");

    const successMessage =
        document.querySelector("#formSuccess");

    if (
        !form ||
        !birthDate ||
        !motivation ||
        !motivationCounter ||
        !cvInput ||
        !successMessage
    ) {
        console.error(
            "Das Bewerbungsformular konnte nicht initialisiert werden."
        );

        return;
    }

    /*
        Verhindert die Auswahl eines Datums in der Zukunft.
    */
    birthDate.max =
        new Date().toISOString().split("T")[0];

    /*
        Aktualisiert den Zeichenzähler des Motivationsschreibens.
    */
    function updateMotivationCounter() {
        motivationCounter.textContent =
            `${motivation.value.length} / 1500`;
    }

    motivation.addEventListener(
        "input",
        updateMotivationCounter
    );

    /*
        Prüft Dateityp und Dateigrösse des Lebenslaufs.
    */
    function validateCv() {
        const file = cvInput.files[0];

        /* required übernimmt die Prüfung bei leerem Feld */
        if (!file) {
            cvInput.setCustomValidity("");
            return;
        }

        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        const maximumSize = 5 * 1024 * 1024;
        const hasValidSize = file.size <= maximumSize;

        if (!isPdf) {
            cvInput.setCustomValidity(
                "Bitte wähle eine PDF-Datei."
            );

            return;
        }

        if (!hasValidSize) {
            cvInput.setCustomValidity(
                "Die PDF-Datei darf maximal 5 MB gross sein."
            );

            return;
        }

        cvInput.setCustomValidity("");
    }

    cvInput.addEventListener(
        "change",
        validateCv
    );

    /*
        Bootstrap-Validierung beim Absenden.
        Noch werden keine Daten übertragen, da der
        tatsächliche Endpoint erst später bekannt wird.
    */
    form.addEventListener("submit", (event) => {
        event.preventDefault();

        validateCv();
        form.classList.add("was-validated");

        if (!form.checkValidity()) {
            successMessage.hidden = true;

            const firstInvalidField =
                form.querySelector(":invalid");

            firstInvalidField?.focus();
            return;
        }

        successMessage.hidden = false;

        successMessage.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    });

    updateMotivationCounter();
})();