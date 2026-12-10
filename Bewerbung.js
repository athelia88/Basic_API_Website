"use strict";

/*
    Die anonyme Funktion verhindert, dass Variablen dieser Datei
    versehentlich mit Variablen aus anderen Dateien kollidieren.
*/
(() => {
    /*
        Wir holen die benötigten HTML-Elemente anhand ihrer IDs.
    */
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

    const errorMessage =
        document.querySelector("#formError");

    const submitButton =
        document.querySelector("#submitApplication");

    const submitButtonText =
        document.querySelector("#submitButtonText");

    /*
        Falls ein Element im HTML fehlt, wird die Initialisierung
        abgebrochen. So entstehen keine schwer verständlichen Fehler.
    */
    if (
        !form ||
        !birthDate ||
        !motivation ||
        !motivationCounter ||
        !cvInput ||
        !successMessage ||
        !errorMessage ||
        !submitButton ||
        !submitButtonText
    ) {
        console.error(
            "Das Bewerbungsformular konnte nicht initialisiert werden."
        );

        return;
    }

    /*
        Das späteste auswählbare Geburtsdatum ist heute.
        Daten in der Zukunft werden dadurch verhindert.
    */
    birthDate.max =
        new Date().toISOString().split("T")[0];

    /*
        Aktualisiert den Zeichenzähler beim Motivationsschreiben.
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
        Kontrolliert Dateityp und Dateigrösse des Lebenslaufs.
    */
    function validateCv() {
        const file = cvInput.files[0];

        /*
            Wenn keine Datei gewählt wurde, übernimmt das
            required-Attribut aus dem HTML die Prüfung.
        */
        if (!file) {
            cvInput.setCustomValidity("");
            return;
        }

        /*
            Wir prüfen sowohl den MIME-Type als auch die Dateiendung.
        */
        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        /*
            5 MB in Bytes.
        */
        const maximumSize =
            5 * 1024 * 1024;

        const hasValidSize =
            file.size <= maximumSize;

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

        /*
            Eine leere Meldung bedeutet, dass die Datei gültig ist.
        */
        cvInput.setCustomValidity("");
    }

    cvInput.addEventListener(
        "change",
        validateCv
    );

    /*
        Aktiviert oder deaktiviert den Ladezustand des Buttons.
    */
    function setSubmitting(isSubmitting) {
        submitButton.disabled =
            isSubmitting;

        submitButton.setAttribute(
            "aria-busy",
            String(isSubmitting)
        );

        submitButtonText.textContent =
            isSubmitting
                ? "Wird übermittelt..."
                : "Bewerbung absenden";
    }

    /*
        Wird ausgeführt, wenn das Formular abgesendet wird.
    */
    form.addEventListener("submit", async (event) => {
        /*
            Verhindert das normale Neuladen oder Verlassen der Seite.
            Das Senden wird stattdessen mit fetch durchgeführt.
        */
        event.preventDefault();

        /*
            Alte Statusmeldungen zunächst ausblenden.
        */
        successMessage.hidden = true;
        errorMessage.hidden = true;

        validateCv();

        /*
            Aktiviert die Bootstrap-Darstellung gültiger und
            ungültiger Formularfelder.
        */
        form.classList.add("was-validated");

        /*
            Wenn ein Feld ungültig ist, wird nichts übertragen.
        */
        if (!form.checkValidity()) {
            const firstInvalidField =
                form.querySelector(":invalid");

            firstInvalidField?.focus();
            return;
        }

        /*
            Der Button wird während der Übertragung deaktiviert,
            damit die Bewerbung nicht doppelt gesendet wird.
        */
        setSubmitting(true);

        try {
            /*
                FormData liest automatisch alle Formularfelder aus.
                Dazu gehört auch die ausgewählte PDF-Datei.
            */
            const formData =
                new FormData(form);

            /*
                Zusätzliche technische Angaben für das Backend.
            */
            formData.append(
                "formName",
                "Bewerbung Praktikum"
            );

            formData.append(
                "submittedAt",
                new Date().toISOString()
            );

            /*
                form.action enthält die Webhook-Adresse aus dem HTML.
                form.method enthält POST.

                Wichtig:
                Content-Type wird NICHT von Hand gesetzt.
                Der Browser ergänzt selbst die notwendige
                multipart/form-data-Grenze für den Dateiupload.
            */
            const response = await fetch(
                form.action,
                {
                    method: form.method.toUpperCase(),
                    body: formData,
                    headers: {
                        Accept: "application/json"
                    }
                }
            );

            /*
                HTTP-Statuscodes ausserhalb von 200–299
                gelten als Fehler.
            */
            if (!response.ok) {
                throw new Error(
                    `Webhook antwortete mit HTTP ${response.status}.`
                );
            }

            /*
                Erfolgsmeldung anzeigen.
            */
            successMessage.hidden = false;

            /*
                Formular erst nach erfolgreicher Übertragung leeren.
            */
            form.reset();

            /*
                Bootstrap-Validierungsfarben wieder entfernen.
            */
            form.classList.remove("was-validated");

            /*
                Dateiprüfung und Zeichenzähler zurücksetzen.
            */
            cvInput.setCustomValidity("");
            updateMotivationCounter();

            successMessage.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        } catch (error) {
            /*
                Technische Details erscheinen nur in der
                Entwicklerkonsole.
            */
            console.error(
                "Bewerbung konnte nicht übertragen werden:",
                error
            );

            /*
                Nutzerfreundliche Fehlermeldung anzeigen.
            */
            errorMessage.hidden = false;

            errorMessage.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        } finally {
            /*
                Der Button wird bei Erfolg und Fehler wieder aktiviert.
            */
            setSubmitting(false);
        }
    });

    /*
        Zeichenzähler beim Laden der Seite initialisieren.
    */
    updateMotivationCounter();
})();