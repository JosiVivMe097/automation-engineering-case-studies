(function () {
    "use strict";

    var state = null;
    var renderedOperationId = "";
    var renderedIssueIds = {};
    var renderedIssueCount = 0;
    var apiBusy = false;
    var operationPending = false;
    var screenEpoch = 0;
    var preparedAnalysisId = "";
    var currentIssueId = "";
    var currentIndex = 0;
    var loadingMessageTimer = null;
    var loadingMessageIndex = 0;
    var loadingMode = "";
    var pendingAIReview = null;
    var aiReviewStartedAt = 0;
    var AI_REVIEW_DURATION_STORAGE_KEY = "revisor-editorial.ai-review-durations.v1";
    var AI_REVIEW_MESSAGE_INTERVAL_MS = 8000;

    function el(id) {
        return document.getElementById(id);
    }

    function evalHost(code, callback) {
        if (
            !window.__adobe_cep__ ||
            !window.__adobe_cep__.evalScript
        ) {
            if (callback) callback('{"ok":false,"error":"CEP no disponible"}');
            return;
        }

        window.__adobe_cep__.evalScript(code, function (result) {
            if (callback) callback(result);
        });
    }

    function getExtensionRoot() {
        try {
            if (
                window.__adobe_cep__ &&
                window.__adobe_cep__.getSystemPath
            ) {
                return String(
                    window.__adobe_cep__.getSystemPath("extension") || ""
                );
            }
        } catch (_) {}

        return "";
    }

    function getBackendCorePath() {
        var root = getExtensionRoot();

        if (!root) return "";

        // El host normaliza file:/// y decodeURI.
        if (
            root.charAt(root.length - 1) !== "/" &&
            root.charAt(root.length - 1) !== "\\"
        ) {
            root += "/";
        }

        return root + "host/RevisorBackendCore.jsx";
    }

    function apiCall(method, args, callback) {
        if (apiBusy) { toast("Hay una operación en curso. Espera a que termine."); return; }
        apiBusy = true;
        var callbackEpoch = screenEpoch;
        var delivered = false;
        args = args || [];

        var encoded = [];
        var i;

        for (i = 0; i < args.length; i++) {
            encoded.push(jsString(args[i]));
        }

        var script =
            "(function(){" +
            "try{" +
            "var api=$.global.RevisorEditorialCEPAPI;" +
            "if(!api) return 'ERROR|API CEP no disponible';" +
            "if(!api['" + method + "']) return 'ERROR|Método no disponible: " + method + "';" +
            "var r=api['" + method + "'](" + encoded.join(",") + ");" +
            "return 'OK|' + String(r);" +
            "}catch(e){" +
            "return 'ERROR|' + e.message + ' | linea ' + e.line;" +
            "}" +
            "}())";

        evalHost(script, function (result) {
            if (delivered) return;
            delivered = true;
            if (callbackEpoch !== screenEpoch) return;
            apiBusy = false;
            operationPending = false;
            result = String(result || "");

            if (result.indexOf("OK|") === 0) {
                if (callback) callback(null, result.substring(3));
                return;
            }

            if (result.indexOf("ERROR|") === 0) {
                if (callback) callback(result.substring(6), "");
                return;
            }

            if (callback) {
                callback(
                    "Respuesta inesperada de evalScript: " + result,
                    ""
                );
            }
        });
    }

    function directHostProbe(callback) {
        var script =
            "(function(){" +
            "try{" +
            "var api=$.global.RevisorEditorialCEPAPI;" +
            "if(api&&api.probe) return 'APIPROBE|' + api.probe();" +
            "var loaded=$.global.__REVISOR_CEP_HOST_LOADED__||'NO';" +
            "var n=app.documents.length;" +
            "var d=n?String(app.activeDocument.name||''):'';" +
            "return 'HOST|' + app.name + '|' + app.version + '|' + n + '|' + d + '|SCRIPT=' + loaded;" +
            "}catch(e){" +
            "return 'HOSTERROR|' + e.message + ' | linea ' + e.line;" +
            "}" +
            "}())";

        evalHost(script, function (result) {
            if (callback) callback(String(result || ""));
        });
    }

    function parseState(raw) {
        try {
            var value = JSON.parse(raw);
            if (!value || value.ok !== true) throw new Error("invalid_state");
            if (!(value.issues instanceof Array)) throw new Error("issues_missing");
            var counts = {corrections: 0, coherence: 0, attention: 0, production: 0};
            var pending = 0;
            var seen = {};
            for (var i = 0; i < value.issues.length; i++) {
                var it = value.issues[i];
                if (!it || typeof it.issueId !== "string" || !it.issueId || seen["$" + it.issueId]) throw new Error("invalid_issue_id");
                seen["$" + it.issueId] = true;
                if (!/^(pending|applied|manual|ignored)$/.test(it.status)) throw new Error("invalid_issue_status");
                var key = it.type === "correction" || it.type === "local" ? "corrections" : it.type;
                if (!Object.prototype.hasOwnProperty.call(counts, key)) throw new Error("invalid_issue_type");
                counts[key]++;
                if (it.status === "pending") pending++;
            }
            if (value.pending !== pending) throw new Error("pending_mismatch");
            for (var name in counts) {
                if (value.stats && value.stats[name] !== counts[name]) throw new Error("counter_mismatch");
            }
            var trace = value.reviewIntegrity;
            if (trace && (trace.rejectedIssues || trace.receivedIssues !== value.issues.length ||
                trace.validatedIssues !== value.issues.length || trace.normalizedIssues !== value.issues.length ||
                trace.renderableIssues !== value.issues.length)) throw new Error("integrity_mismatch");
            return value;
        } catch (_) {
            return {ok: false, error: "No se pudo completar correctamente la revisión. Intenta nuevamente."};
        }
    }

    function jsString(value) {
        return '"' + String(value || "")
            .replace(/\\/g, "\\\\")
            .replace(/"/g, '\\"')
            .replace(/\r/g, "\\r")
            .replace(/\n/g, "\\n") + '"';
    }

    function forceCepRepaint() {
        var root = el("cepRoot");
        var previousClass;
        var height;
        var width;

        if (!root) return;

        previousClass = root.className || "app";
        root.className = previousClass + " cep-force-repaint";

        /*
            CEF/CEP 5 puede actualizar display:none/block sin invalidar
            correctamente la textura del panel. Estas lecturas fuerzan el
            cálculo de layout; la clase crea una capa temporal sin movimiento.
        */
        height = root.offsetHeight;
        width = root.offsetWidth;

        root.className = previousClass;

        // Evita que optimizadores antiguos descarten ambas lecturas.
        if (height < 0 || width < 0) root.className = previousClass;
    }

    function setScreen(id) {
        var screens = document.querySelectorAll(".screen");
        var i;

        if (id !== "screenLoading") {
            stopLoadingMessages();
        }

        for (i = 0; i < screens.length; i++) {
            screens[i].className = "screen";
        }

        el(id).className = "screen active";
        hideMenu();
        forceCepRepaint();
    }

    function toast(text, duration) {
        var t = el("toast");
        t.textContent = text;
        t.className = "toast";

        window.setTimeout(function () {
            t.className = "toast hidden";
        }, duration || 1700);
    }

    function friendlyUserName() {
        var name = "";

        try {
            if (state && state.user && state.user.name) {
                name = String(state.user.name || "");
            }
        } catch (_) {}

        name = name.replace(/^\s+|\s+$/g, "");
        if (!name) return "";

        return name.split(/\s+/)[0];
    }

    function stopLoadingMessages() {
        if (loadingMessageTimer) {
            window.clearInterval(loadingMessageTimer);
            loadingMessageTimer = null;
        }

        loadingMessageIndex = 0;
        loadingMode = "";
        aiReviewStartedAt = 0;
    }

    function trimWaitingTitle(value) {
        var title = typeof value === "string" ? value.replace(/^\s+|\s+$/g, "") : "";
        return title.length > 80 ? title.slice(0, 77) + "…" : title;
    }

    function knownReviewTitle() {
        var candidate = "";
        try {
            if (state) candidate = state.detectedTitle || "";
        } catch (_) {}
        return trimWaitingTitle(candidate);
    }

    function reviewDurationHistory() {
        var raw, parsed, out = [], i, value;
        try {
            raw = window.localStorage ? window.localStorage.getItem(AI_REVIEW_DURATION_STORAGE_KEY) : "";
            parsed = raw ? JSON.parse(raw) : [];
            if (!(parsed instanceof Array)) return out;
            for (i = 0; i < parsed.length; i++) {
                value = Number(parsed[i]);
                if (isFinite(value) && value > 0) out.push(value);
            }
        } catch (_) {}
        return out.slice(-10);
    }

    function saveReviewDuration(duration) {
        var history = reviewDurationHistory();
        if (!isFinite(duration) || duration <= 0) return;
        history.push(Math.round(duration));
        history = history.slice(-10);
        try { if (window.localStorage) window.localStorage.setItem(AI_REVIEW_DURATION_STORAGE_KEY, JSON.stringify(history)); } catch (_) {}
    }

    function medianDuration(values) {
        var sorted = values.slice(0).sort(function (a, b) { return a - b; });
        var middle = Math.floor(sorted.length / 2);
        if (!sorted.length) return 0;
        return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }

    function secondsLabel(milliseconds) { return Math.max(5, Math.round(milliseconds / 5000) * 5) + " s"; }

    function waitingEstimate(elapsed) {
        var history = reviewDurationHistory();
        var median, low, high;
        if (history.length < 3) return "Puede tardar alrededor de un minuto según la extensión de la nota.";
        median = medianDuration(history);
        low = median * 0.8;
        high = median * 1.2;
        if (elapsed > high * 1.25) return "La revisión está tomando un poco más de lo habitual. Sigue procesándose.";
        return "Tiempo habitual: " + secondsLabel(low) + "–" + secondsLabel(high);
    }

    function resetWaitingPresentation() {
        var titleBlock = el("loadingDetectedTitleBlock");
        if (titleBlock) titleBlock.className = "loading-detected-title hidden";
        if (el("loadingDetectedTitle")) el("loadingDetectedTitle").textContent = "";
        if (el("loadingEstimate")) el("loadingEstimate").textContent = "";
    }

    function prepareAIReviewPresentation() {
        var title = knownReviewTitle();
        var titleBlock = el("loadingDetectedTitleBlock");
        resetWaitingPresentation();
        if (title && titleBlock && el("loadingDetectedTitle")) {
            el("loadingDetectedTitle").textContent = title;
            titleBlock.className = "loading-detected-title";
        }
        aiReviewStartedAt = (new Date()).getTime();
        if (el("loadingEstimate")) el("loadingEstimate").textContent = waitingEstimate(0);
    }

    function refreshAIReviewEstimate() {
        if (loadingMode !== "ai_review" || !aiReviewStartedAt || !el("loadingEstimate")) return;
        el("loadingEstimate").textContent = waitingEstimate((new Date()).getTime() - aiReviewStartedAt);
    }

    function completeAIReviewWait() {
        if (!aiReviewStartedAt) return;
        saveReviewDuration((new Date()).getTime() - aiReviewStartedAt);
    }

    function loadingFunPhrases() {
        return [
            "Es un buen momento para tomar un poco de agua.",
            "Puedes aprovechar estos segundos para descansar la vista.",
            "Los nombres propios siempre merecen una segunda mirada.",
            "Las cifras también cuentan una historia.",
            "Una buena revisión también necesita unos segundos.",
            "Cada tilde puede cambiar el sentido de una frase.",
            "Una pausa breve también ayuda a leer mejor.",
            "El contexto importa tanto como las palabras.",
            "La claridad se construye con pequeños detalles.",
            "Un titular preciso ayuda a entender la noticia.",
            "Aprovecha para relajar los hombros un momento.",
            "La última palabra editorial sigue siendo tuya.",
            "Fechas y nombres merecen una lectura atenta.",
            "Una coma bien puesta puede hacer la diferencia.",
            "Gracias por darle tiempo a la revisión.",
            "Los detalles también forman parte de la noticia."
        ];
    }

    function loadingStages(mode) {
        if (mode === "ai_review") {
            return [
                ["Revisando con IA…", "Revisando ortografía y redacción…"],
                ["Revisando con IA…", "Comparando el titular con la sumilla y el cuerpo…"],
                ["Revisando con IA…", "Revisando nombres, fechas y cifras…"],
                ["Revisando con IA…", "Comprobando la coherencia general…"],
                ["Revisando con IA…", "Preparando las observaciones editoriales…"]
            ];
        }

        if (mode === "finish") {
            return [
                ["Finalizando revisión…", "Guardando el estado final de la nota."],
                ["Preparando la entrega…", "Cerrando la revisión y dejando todo en orden."],
                ["Últimos detalles…", "Ya casi queda lista para continuar el flujo editorial."]
            ];
        }

        if (mode === "fact") {
            return [
                ["Buscando el dato…", "Consultando fuentes para esta afirmación."],
                ["Comparando fuentes…", "Intentando separar lo confirmado de lo dudoso."],
                ["Preparando el resultado…", "Ya casi termino esta comprobación."]
            ];
        }

        return [];
    }

    function startLoadingMessages(mode) {
        stopLoadingMessages();
        var stages = loadingStages(mode);
        var phrases = loadingFunPhrases();
        var phraseIndex = 0;

        if (!stages.length) return;

        loadingMode = mode;
        loadingMessageIndex = 0;

        el("loadingTitle").textContent = stages[0][0];
        el("loadingMeta").textContent = stages[0][1];

        if (mode === "ai_review") {
            el("loadingFun").textContent = phrases[0];
            refreshAIReviewEstimate();
        }

        loadingMessageTimer = window.setInterval(function () {
            var stageIndex;

            loadingMessageIndex = Math.min(loadingMessageIndex + 1, stages.length - 1);
            stageIndex = loadingMessageIndex;

            el("loadingTitle").textContent = stages[stageIndex][0];
            el("loadingMeta").textContent = stages[stageIndex][1];

            phraseIndex++;
            if (phraseIndex === phrases.length) {
                var lastPhrase = phrases[phrases.length - 1];
                for (var pi = phrases.length - 1; pi > 0; pi--) {
                    var pick = Math.floor(Math.random() * (pi + 1));
                    var swap = phrases[pi]; phrases[pi] = phrases[pick]; phrases[pick] = swap;
                }
                if (phrases[0] === lastPhrase) {
                    var firstPhrase = phrases[0]; phrases[0] = phrases[1]; phrases[1] = firstPhrase;
                }
                phraseIndex = 0;
            }
            el("loadingFun").textContent = phrases[phraseIndex];
            if (mode === "ai_review") refreshAIReviewEstimate();
            forceCepRepaint();
        }, AI_REVIEW_MESSAGE_INTERVAL_MS);
    }

    function resetLoadingVisual() {
        var loading = el("screenLoading").querySelector(".loading");
        if (loading) loading.className = "loading";
        if (el("loadingVisual")) el("loadingVisual").className = "loading-visual";
    }

    function showLoading(title, meta, mode) {
        stopLoadingMessages();
        resetLoadingVisual();
        resetWaitingPresentation();

        el("loadingTitle").textContent = title || "Procesando…";
        el("loadingMeta").textContent = meta || "";
        el("loadingFun").textContent = "Operación en curso · el panel sigue trabajando";
        if (mode === "ai_review") prepareAIReviewPresentation();
        setScreen("screenLoading");

        if (mode) startLoadingMessages(mode);
    }

    function showLoadingSuccess(title, meta, hint, delay, callback) {
        var successEpoch = screenEpoch;
        var loading = el("screenLoading").querySelector(".loading");

        stopLoadingMessages();
        resetWaitingPresentation();

        if (loading) loading.className = "loading is-success";
        if (el("loadingVisual")) el("loadingVisual").className = "loading-visual is-success";

        el("loadingTitle").textContent = title || "¡Listo!";
        el("loadingMeta").textContent = meta || "Operación completada.";
        el("loadingFun").textContent = hint || "Todo quedó en orden.";
        forceCepRepaint();

        window.setTimeout(function () {
            if (callback && successEpoch === screenEpoch) callback();
        }, delay || 520);
    }

    function parsedIssueResolved(raw, issueId) {
        var parsed;
        var issues;
        var i;

        if (!issueId) return false;

        parsed = parseState(raw);
        if (!parsed || parsed.ok !== true) return false;

        issues = parsed.issues || [];
        for (i = 0; i < issues.length; i++) {
            if (String(issues[i].issueId || "") === String(issueId)) {
                return String(issues[i].status || "pending") !== "pending";
            }
        }

        return false;
    }

    function applyState(raw, preferredIssueId) {
        state = parseState(raw);

        if (!state.ok) {
            el("documentStatusTitle").textContent = "No se pudo completar correctamente la revisión";
            el("documentStatusMeta").textContent = "Intenta nuevamente.";
            toast(state.error || "No se pudo leer el backend");
            setScreen("screenHome");
            return;
        }

        renderHeader();

        if (
            (
                state.reviewSource === "openai" ||
                state.reviewSource === "mock_ai"
            ) &&
            state.issues
        ) {
            selectIssue(preferredIssueId || currentIssueId);
            renderResults();
            setScreen("screenResults");
        } else {
            renderHome();
            setScreen("screenHome");
        }
    }

    function renderHeader() {
        var name = "";

        if (state && state.user) {
            name = state.user.name || "";
            if (!name && state.user.savedCode) {
                name = "Usuario guardado: " + state.user.savedCode;
            }
        }

        el("userName").textContent = name || "Usuario sin identificar";
    }

    function setScopeReviewButtonsDisabled(disabled) {
        var pageButton = el("btnReviewPage");
        var selectionButton = el("btnReviewSelection");
        if (pageButton) pageButton.disabled = !!disabled;
        if (selectionButton) selectionButton.disabled = !!disabled;
    }

    function renderHome() {
        if (!state) return;

        var stateBox = el("noteState");

        if (!state.hasDocument) {
            el("documentStatusTitle").textContent = "No hay documento abierto";
            el("documentStatusMeta").textContent = "Abre una maqueta de InDesign.";
            setScopeReviewButtonsDisabled(true);
            el("btnUpdateNote").disabled = false;
            el("noteStateText").textContent = "Esperando documento.";
            stateBox.className = "note-state";
            return;
        }

        setScopeReviewButtonsDisabled(state.analysisValid !== true);
        el("btnUpdateNote").disabled = false;

        var meta = state.document || "Documento activo";

        if (state.hasRead) {
            var reviewMeta =
                state.reviewMetadata || {};

            if (reviewMeta.status === "reviewed") {
                el("documentStatusTitle").textContent =
                    "Nota ya revisada";

                var reviewedBy =
                    reviewMeta.user ?
                    " · " + reviewMeta.user :
                    "";

                el("noteStateText").textContent =
                    "Sin cambios desde la última revisión" +
                    reviewedBy;

                stateBox.className =
                    "note-state reviewed";

            } else if (reviewMeta.status === "modified") {
                el("documentStatusTitle").textContent =
                    "Nota modificada después de revisión";

                el("noteStateText").textContent =
                    "Conviene ejecutar una nueva revisión.";

                stateBox.className =
                    "note-state modified";

            } else if (reviewMeta.status === "partial") {
                el("documentStatusTitle").textContent =
                    "Revisión parcial detectada";

                el("noteStateText").textContent =
                    "Parte del contenido no tiene la misma marca de revisión.";

                stateBox.className =
                    "note-state partial";

            } else {
                el("documentStatusTitle").textContent =
                    "Página analizada";

                var assignment =
                    state.assignmentFilter || null;

                if (assignment && assignment.active) {
                    var scopeText = "";

                    if (assignment.mode === "page") {
                        scopeText =
                            assignment.assignedCount +
                            " Story(s) de la página activa preparadas para revisar";
                    } else if (assignment.mode === "selection") {
                        scopeText =
                            assignment.assignedCount +
                            " Story(s) de la selección preparadas para revisar";
                    } else {
                        scopeText =
                            assignment.assignedCount +
                            " contenido(s) preparados para revisar";
                    }

                    el("noteStateText").textContent = scopeText;
                } else {
                    el("noteStateText").textContent =
                        "Contenido actualizado y preparado para revisión.";
                }

                stateBox.className =
                    "note-state ready";
            }

            if (state.words) {
                meta +=
                    " · " +
                    state.words +
                    " palabras";
            }
        } else {
            el("documentStatusTitle").textContent = "Documento detectado";
            meta += " · actualiza la nota";
            el("noteStateText").textContent =
                "Pulsa actualizar para leer el contenido actual.";
            stateBox.className = "note-state";
        }

        el("documentStatusMeta").textContent = meta;
    }

    function groupLocalIssues() {
        return [];
    }

    function renderLocal() {
        // Revisión local retirada del flujo visual principal.
    }

    function escapeHTML(s) {
        return String(s === undefined || s === null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function iconFileForType(type) {
        if (type === "correction" || type === "local") return "icons/correction.svg";
        if (type === "coherence") return "icons/coherence.svg";
        if (type === "attention") return "icons/attention.svg";
        if (type === "production") return "icons/production.svg";
        return "icons/attention.svg";
    }

    function iconImg(src, className) {
        return (
            '<img class="svg-img ' + (className || "") + '" src="' +
            src + '" alt="">'
        );
    }

    function typeLabel(type) {
        if (type === "correction") return "Corrección";
        if (type === "coherence") return "Coherencia";
        if (type === "attention") return "Atención editorial";
        if (type === "production") return "Producción";
        if (type === "local") return "Revisión local";
        return "Observación";
    }

    function subtypeLabel(issue) {
        if (!issue) return "Observación";
        if (issue.requiresVerification === true) return "Dato por verificar";

        var subtype = String(issue.subtype || "");
        if (subtype === "orthography") return "Ortografía";
        if (subtype === "accentuation") return "Tildes";
        if (subtype === "punctuation") return "Puntuación";
        if (subtype === "grammar") return "Gramática";
        if (subtype === "syntax") return "Sintaxis";
        if (subtype === "wording") return "Redacción";
        if (subtype === "coherence") return "Coherencia";
        if (subtype === "ambiguity") return "Ambigüedad";
        if (subtype === "factual_verification") return "Dato por verificar";
        if (subtype === "editorial_attention") return "Atención editorial";
        if (subtype === "production") return "Producción";
        return typeLabel(issue.type);
    }

    function typeSymbol(type) {
        if (type === "correction" || type === "local") return "abc";
        if (type === "coherence") return "≡";
        if (type === "attention") return "!";
        if (type === "production") return "▮";
        return "•";
    }

    function typeClass(type) {
        if (type === "correction" || type === "local") return "correction";
        if (type === "coherence") return "coherence";
        if (type === "attention") return "attention";
        if (type === "production") return "production";
        return "correction";
    }

    function subtypeClass(issue) {
        if (!issue) return "correction";

        if (issue.requiresVerification === true) return "fact";

        var subtype = String(issue.subtype || "");

        if (
            subtype === "orthography" ||
            subtype === "accentuation" ||
            subtype === "grammar"
        ) return "language-red";

        if (subtype === "punctuation") return "punctuation";

        if (
            subtype === "syntax" ||
            subtype === "wording"
        ) return "syntax-wording";

        if (subtype === "coherence") return "coherence-subtype";

        if (
            subtype === "ambiguity" ||
            subtype === "editorial_attention"
        ) return "attention-subtype";

        if (subtype === "factual_verification") return "fact";
        if (subtype === "production") return "production-subtype";

        /* Fallback por familia para observaciones legacy/locales. */
        if (issue.type === "coherence") return "coherence-subtype";
        if (issue.type === "attention") return "attention-subtype";
        if (issue.type === "production") return "production-subtype";
        return "language-red";
    }

    function pendingIssues() {
        var out = [];
        var issues = state && state.issues ? state.issues : [];
        var i;

        for (i = 0; i < issues.length; i++) {
            if (issues[i].status === "pending") out.push(issues[i]);
        }

        return out;
    }

    function selectIssue(issueId) {
        var issues = state && state.issues ? state.issues : [];
        var anchorIndex = -1;
        var i;
        var offset;
        var idx;

        if (!issues.length) {
            currentIssueId = "";
            currentIndex = -1;
            return;
        }

        /*
            La interfaz de trabajo muestra solo observaciones pendientes.
            Si la observación preferida acaba de resolverse, se usa como
            ancla para saltar a la siguiente pendiente en lugar de volver
            a mostrar una corrección ya aplicada.
        */
        if (issueId) {
            for (i = 0; i < issues.length; i++) {
                if (issues[i].issueId === issueId) {
                    anchorIndex = i;

                    if (issues[i].status === "pending") {
                        currentIndex = i;
                        currentIssueId = issueId;
                        return;
                    }

                    break;
                }
            }
        }

        if (anchorIndex >= 0) {
            for (offset = 1; offset <= issues.length; offset++) {
                idx = (anchorIndex + offset) % issues.length;

                if (issues[idx].status === "pending") {
                    currentIndex = idx;
                    currentIssueId = issues[idx].issueId;
                    return;
                }
            }
        }

        for (i = 0; i < issues.length; i++) {
            if (issues[i].status === "pending") {
                currentIndex = i;
                currentIssueId = issues[i].issueId;
                return;
            }
        }

        currentIssueId = "";
        currentIndex = -1;
    }

    function currentIssue() {
        if (
            !state ||
            !state.issues ||
            currentIndex < 0 ||
            currentIndex >= state.issues.length
        ) {
            return null;
        }

        return state.issues[currentIndex];
    }

    function renderSummaryChips() {
        var s = {corrections: 0, coherence: 0, attention: 0, production: 0};
        var pending = pendingIssues();
        for (var pi = 0; pi < pending.length; pi++) {
            var key = pending[pi].type === "correction" || pending[pi].type === "local" ? "corrections" : pending[pi].type;
            if (Object.prototype.hasOwnProperty.call(s, key)) s[key]++;
        }
        var chips = [];

        if (s.corrections) {
            chips.push(
                '<span class="summary-chip chip-correction">' +
                iconImg("icons/correction.svg", "chip-img") +
                '<span>Corrección</span><b>' + s.corrections + '</b></span>'
            );
        }

        if (s.coherence) {
            chips.push(
                '<span class="summary-chip chip-coherence">' +
                iconImg("icons/coherence.svg", "chip-img") +
                '<span>Coherencia</span><b>' + s.coherence + '</b></span>'
            );
        }

        if (s.attention) {
            chips.push(
                '<span class="summary-chip chip-attention">' +
                iconImg("icons/attention.svg", "chip-img") +
                '<span>Editorial</span><b>' + s.attention + '</b></span>'
            );
        }

        if (s.production) {
            chips.push(
                '<span class="summary-chip chip-production">' +
                iconImg("icons/production.svg", "chip-img") +
                '<span>Datos</span><b>' + s.production + '</b></span>'
            );
        }

        el("summaryChips").innerHTML = chips.join("");
    }

    function isVerificationIssue(issue) {
        return !!(issue && issue.requiresVerification === true);
    }

    function verificationPendingCount() {
        var issues = state && state.issues ? state.issues : [];
        var n = 0, i;
        for (i = 0; i < issues.length; i++) {
            if (issues[i].requiresVerification === true && issues[i].status === "pending") n++;
        }
        return n;
    }

    function parseVerificationResult(issue) {
        if (!issue || !issue.verificationResult) return null;

        if (typeof issue.verificationResult === "object") {
            return issue.verificationResult;
        }

        try {
            return JSON.parse(String(issue.verificationResult));
        } catch (_) {
            return null;
        }
    }

    function renderFactResult(issue) {
        var box = el("factResult");
        if (!box) return;
        var data = parseVerificationResult(issue);
        if (!data) {
            box.className = "fact-result hidden";
            return;
        }

        var verdict = String(data.verdict || data.status || "uncertain").toLowerCase();
        var label = verdict === "confirmed" ? "CONFIRMADO" :
                    verdict === "contradicted" ? "PARECE INCORRECTO" :
                    "NO CONCLUYENTE";
        el("factResultTitle").textContent = "Resultado: " + label;
        el("factResultSummary").textContent =
            data.summary || data.message || "No se recibió un resumen adicional.";
        el("factResultRecommendation").textContent =
            data.recommendation ? "Recomendación: " + data.recommendation : "";

        var sources = data.sources || [];
        var sourceLines = [], i, s, url, title;
        for (i = 0; i < sources.length; i++) {
            s = sources[i] || {};
            url = String(s.url || "");
            title = String(s.title || s.name || url || "Fuente");
            if (url) {
                sourceLines.push('<div class="fact-source"><span>' +
                    escapeHTML(title) + '</span><small>' + escapeHTML(url) + '</small></div>');
            }
        }
        el("factResultSources").innerHTML = sourceLines.join("");
        box.className = "fact-result";
    }

    function showFactSearchConfirm(onConfirm) {
        var overlay = el("factConfirmOverlay");
        if (!overlay) {
            if (onConfirm) onConfirm();
            return;
        }

        overlay.className = "cep-modal-overlay";

        el("btnFactCancel").onclick = function () {
            overlay.className = "cep-modal-overlay hidden";
        };

        el("btnFactConfirm").onclick = function () {
            overlay.className = "cep-modal-overlay hidden";
            if (onConfirm) onConfirm();
        };
    }

    function renderResults() {
        var issue = currentIssue();
        var total = state.issues ? state.issues.length : 0;
        var pending = state.pending || 0;

        el("resultTitle").textContent = "Revisión IA completada";
        var verificationPending = verificationPendingCount();
        var resultMetaText =
            total + " observación(es) encontradas" +
            (pending ? " · " + pending + " pendientes" : "") +
            (verificationPending ? " · " + verificationPending + " dato(s) por verificar" : "");

        if (
            state.aiUsage &&
            state.aiUsage.model
        ) {
            resultMetaText +=
                " · " +
                state.aiUsage.model;

            if (
                Number(state.aiUsage.cost) > 0
            ) {
                resultMetaText +=
                    " · $" +
                    Number(
                        state.aiUsage.cost
                    ).toFixed(4);
            }
        }

        if (
            state.assignmentFilter &&
            state.assignmentFilter.active &&
            state.assignmentFilter.excludedCount > 0
        ) {
            resultMetaText +=
                " · " +
                state.assignmentFilter.excludedCount +
                " elemento(s) no asignado(s) omitido(s)";
        }

        /*
            Registro de Sheets permanece interno.
            No se muestra en la interfaz del periodista.
        */
        el("resultMeta").textContent =
            resultMetaText;

        renderSummaryChips();

        if (!issue) {
            if (pending > 0) throw new Error("pending_without_card");
            el("issueCard").className = "issue-card hidden";
            el("nextList").innerHTML =
                '<div style="padding:12px;color:#8f8f8f;font-size:11px;">' +
                'No quedan observaciones pendientes.' +
                '</div>';
            el("btnFinish").className = "btn btn-finish";
            return;
        }

        el("issueCard").className = "issue-card";
        el("issueKind").className =
            "issue-kind issue-kind-subtype-" + subtypeClass(issue);
        el("issueType").textContent = subtypeLabel(issue);
        el("issueTypeIcon").src = iconFileForType(issue.type);
        el("issueCounter").textContent =
            (currentIndex + 1) + " de " + total;

        el("issueOriginal").textContent =
            issue.original || (
                issue.scope === "block" ?
                "(Bloque/campo)" :
                "(Sin texto original)"
            );

        var suggestion = issue.suggestion;

        if (!suggestion) {
            suggestion =
                (issue.type === "correction" || issue.type === "local") ?
                "(Eliminar / corregir)" :
                "Revisar manualmente";
        }

        el("issueSuggestion").textContent = suggestion;
        var explanationText = issue.message || issue.title || "Sin explicación adicional.";
        if (issue.applicabilityMessage) explanationText += "\n\n" + issue.applicabilityMessage;
        if (issue.anchorMessage) explanationText += "\n\n" + issue.anchorMessage;
        el("issueExplanation").textContent = explanationText;

        var factIssue = isVerificationIssue(issue);
        var manualAvailable = !factIssue && issue.status === "pending";
        el("factActions").className = factIssue ? "fact-actions" : "fact-actions hidden";
        el("btnApply").style.display = factIssue ? "none" : "";
        el("btnIgnore").style.display = factIssue ? "none" : "";
        el("btnManual").className = manualAvailable ?
            "btn btn-secondary action-secondary" :
            "btn btn-secondary action-secondary hidden";
        el("btnManual").disabled = !manualAvailable;
        el("btnVerified").disabled = !factIssue || issue.status !== "pending";
        el("btnCorrected").disabled = !factIssue || issue.status !== "pending";

        if (factIssue) {
            el("issueType").textContent = "Dato por verificar";
            el("issueSuggestion").textContent =
                issue.verificationClaim || issue.original || "Comprobar el dato antes de publicar.";
            if (issue.verificationSearched) {
                el("btnFactSearch").textContent = "Ver resultado";
            } else {
                el("btnFactSearch").textContent = "Buscar con IA";
            }
            renderFactResult(issue);
        } else {
            el("factResult").className = "fact-result hidden";
        }

        var canApply =
            issue.status === "pending";

        el("btnApply").disabled = !canApply || issue.applicable === false;
        el("btnIgnore").disabled = !canApply;

        el("applyText").textContent =
            (issue.type === "correction" || issue.type === "local") ?
            "Corregir" :
            "Resolver";

        el("applyIcon").src =
            (issue.type === "correction" || issue.type === "local") ?
            "icons/correction.svg" :
            "icons/status.svg";

        renderNextList();
        if (state.reviewIntegrity) {
            if (renderedOperationId !== state.reviewIntegrity.operationId) {
                renderedOperationId = state.reviewIntegrity.operationId;
                renderedIssueIds = {}; renderedIssueCount = 0;
            }
            if (!renderedIssueIds["$" + issue.issueId]) {
                renderedIssueIds["$" + issue.issueId] = true; renderedIssueCount++;
            }
            state.reviewIntegrity.renderedIssues = renderedIssueCount;
            state.reviewIntegrity.CLIENT_RENDERED_ISSUES = renderedIssueCount;
            for (var ti = 0; ti < state.reviewIntegrity.issues.length; ti++) {
                if (state.reviewIntegrity.issues[ti].issueId === issue.issueId) state.reviewIntegrity.issues[ti].stage = "rendered";
            }
            state.reviewIntegrity.accessibleIssues = pendingIssues().length;
            state.reviewIntegrity.visibleCards = 1;
            state.reviewIntegrity.lastRenderedIssueId = issue.issueId;
        }

        /*
            Finalizar debe estar disponible aunque existan pendientes.
            El backend ya pide confirmación antes de cerrar con pendientes.
        */
        el("btnFinish").className = "btn btn-finish";
    }

    function renderNextList() {
        var issues = state.issues || [];
        var html = "";
        var shown = 0;
        var offset;
        var idx;
        var it;

        for (offset = 1; offset < issues.length && shown < 3; offset++) {
            idx = (currentIndex + offset) % issues.length;
            it = issues[idx];

            if (it.status !== "pending") continue;

            html +=
                '<button class="next-item next-subtype-' + subtypeClass(it) + '" data-index="' + idx + '">' +
                    '<span class="next-icon chip-' + typeClass(it.type) + '">' +
                        iconImg(iconFileForType(it.type), "next-img") +
                    '</span>' +
                    '<span class="next-title">' +
                        escapeHTML(it.title || typeLabel(it.type)) +
                    '</span>' +
                    '<span class="next-position">' +
                        (idx + 1) + ' de ' + issues.length +
                    '</span>' +
                '</button>';

            shown++;
        }

        if (!html) {
            html =
                '<div style="padding:12px;color:#8f8f8f;font-size:11px;">' +
                'No quedan observaciones pendientes.' +
                '</div>';
        }

        el("nextList").innerHTML = html;

        var buttons = el("nextList").querySelectorAll("button[data-index]");
        var i;

        for (i = 0; i < buttons.length; i++) {
            buttons[i].onclick = function () {
                currentIndex = Number(this.getAttribute("data-index"));
                currentIssueId = state.issues[currentIndex].issueId;
                renderResults();
            };
        }
    }

    function moveIssue(delta) {
        var issues = state && state.issues ? state.issues : [];
        var pendingIndexes = [];
        var position = -1;
        var i;

        if (!issues.length) return;

        for (i = 0; i < issues.length; i++) {
            if (issues[i].status === "pending") {
                pendingIndexes.push(i);
            }
        }

        if (!pendingIndexes.length) {
            currentIndex = -1;
            currentIssueId = "";
            renderResults();
            return;
        }

        for (i = 0; i < pendingIndexes.length; i++) {
            if (pendingIndexes[i] === currentIndex) {
                position = i;
                break;
            }
        }

        if (position < 0) {
            position = delta < 0 ? 0 : -1;
        }

        position += delta;

        if (position < 0) position = pendingIndexes.length - 1;
        if (position >= pendingIndexes.length) position = 0;

        currentIndex = pendingIndexes[position];
        currentIssueId = issues[currentIndex].issueId;
        renderResults();
    }

    function invalidatePageState() {
        stopLoadingMessages();
        preparedAnalysisId = ""; pendingAIReview = null;
        currentIssueId = ""; currentIndex = 0;
        renderedOperationId = ""; renderedIssueIds = {}; renderedIssueCount = 0;
        if (state) {
            state.analysisValid = false; state.analysisStatus = "reading";
            state.hasRead = false; state.detectedTitle = "";
            state.reviewText = ""; state.aiReviewText = ""; state.editorialComponents = [];
            state.blocks = 0; state.words = 0; state.characters = 0;
            state.issues = []; state.reviewIntegrity = null; state.reviewSource = ""; state.reviewOverview = "";
            state.reviewMetadata = {status:"none"}; state.reviewStats = {};
            state.reviewId = ""; state.lastReadAt = ""; state.lastReviewAt = "";
        }
        setScopeReviewButtonsDisabled(true);
        el("loadingMeta").textContent = "";
        if (state) renderHome();
    }

    function cancelPageAnalysis() {
        screenEpoch++;
        apiBusy = false; operationPending = false;
        invalidatePageState();
        evalHost("(function(){var api=$.global.RevisorEditorialCEPAPI;if(api)api.invalidateAnalysis();}())", function () {});
    }

    function runHostState(method, args, loadingTitle, loadingMeta, preferredIssueId, loadingKind, successText) {
        if (apiBusy || operationPending) return;
        operationPending = true;
        var operationEpoch = ++screenEpoch;
        if (method === "refreshLocal" || method === "reviewAI") {
            invalidatePageState();
            args = ["analysis-" + operationEpoch + "-" + new Date().getTime()];
        }
        showLoading(loadingTitle, loadingMeta, loadingKind);

        window.setTimeout(function () {
            if (operationEpoch !== screenEpoch) return;
            apiCall(method, args || [], function (error, raw) {
                if (!error && (method === "refreshLocal" || method === "reviewAI")) {
                    var readResult = parseState(raw);
                    if (readResult.analysisOperationId !== args[0]) error = "La respuesta no pertenece a la lectura actual. Analiza la página nuevamente.";
                }
                if (error) {
                    setScreen("screenHome");
                    toast(error);

                    directHostProbe(function (probe) {
                        if (operationEpoch !== screenEpoch) return;
                        state = state || {ok: false};

                        el("documentStatusTitle").textContent =
                            "No se pudo completar la operación";

                        el("documentStatusMeta").textContent =
                            probe || error;
                    });

                    return;
                }

                if (
                    successText &&
                    preferredIssueId &&
                    parsedIssueResolved(raw, preferredIssueId)
                ) {
                    showLoadingSuccess(
                        "¡Hecho!",
                        successText,
                        "Vamos con la siguiente.",
                        460,
                        function () {
                            if (operationEpoch === screenEpoch) applyStateSafely(raw, preferredIssueId);
                        }
                    );
                    return;
                }

                if (loadingKind === "ai_review") {
                    var reviewedState = parseState(raw);
                    if (
                        reviewedState.ok === true &&
                        (reviewedState.reviewSource === "openai" || reviewedState.reviewSource === "mock_ai")
                    ) {
                        try {
                            state = reviewedState;
                            selectIssue(preferredIssueId || currentIssueId);
                            renderResults();
                        } catch (_) {
                            stopLoadingMessages();
                            setScreen("screenHome");
                            toast("No se pudo completar correctamente la revisión. Intenta nuevamente.");
                            return;
                        }
                        completeAIReviewWait();
                        showLoadingSuccess(
                            "Revisión completada",
                            "Los resultados ya están listos.",
                            "Puedes revisar cada observación.",
                            460,
                            function () {
                                if (operationEpoch === screenEpoch) applyStateSafely(raw, preferredIssueId);
                            }
                        );
                        return;
                    }
                }

                applyStateSafely(raw, preferredIssueId);
            });
        }, 40);
    }

    function applyStateSafely(raw, preferredIssueId) {
        try {
            applyState(raw, preferredIssueId);
            forceCepRepaint();
        } catch (error) {
            stopLoadingMessages();
            try { setScreen("screenHome"); } catch (_) {}
            toast("No se pudo mostrar la respuesta: " + String(error.message || error));
        }
    }

    function parseHostJSON(raw) {
        try {
            return JSON.parse(String(raw || ""));
        } catch (_) {
            return null;
        }
    }

    function closePrevalidation() {
        el("prevalidationOverlay").className = "cep-modal-overlay hidden";
    }

    function addPrevalidationGoto(button, componentId) {
        button.onclick = function () {
            apiCall("gotoPrevalidationComponent", [componentId], function (error) {
                if (error) toast(error);
            });
        };
    }

    function showPrevalidation(warnings, reviewAction) {
        var list = el("prevalidationList");
        var groups = [
            {key: "layout", label: "Composición"},
            {key: "content", label: "Contenido provisional"}
        ];
        var g;
        var i;

        pendingAIReview = reviewAction;
        while (list.firstChild) list.removeChild(list.firstChild);

        for (g = 0; g < groups.length; g++) {
            var groupItems = [];
            for (i = 0; i < warnings.length; i++) {
                if (String(warnings[i].group || "content") === groups[g].key) {
                    groupItems.push(warnings[i]);
                }
            }
            if (!groupItems.length) continue;

            var heading = document.createElement("div");
            heading.className = "prevalidation-group";
            heading.textContent = groups[g].label;
            list.appendChild(heading);

            for (i = 0; i < groupItems.length; i++) {
                var warning = groupItems[i];
                var item = document.createElement("div");
                var title = document.createElement("div");
                var message = document.createElement("div");
                item.className = "prevalidation-item";
                title.className = "prevalidation-item-title";
                message.className = "prevalidation-item-message";
                title.textContent = warning.label || "Componente editorial";
                message.textContent = warning.message || "Requiere atención.";
                item.appendChild(title);
                item.appendChild(message);

                if (warning.componentId) {
                    var go = document.createElement("button");
                    go.className = "btn btn-secondary prevalidation-goto";
                    go.textContent = "Ir al texto";
                    addPrevalidationGoto(go, warning.componentId);
                    item.appendChild(go);
                }
                list.appendChild(item);
            }
        }

        setScreen("screenHome");
        el("prevalidationOverlay").className = "cep-modal-overlay";
    }

    function continuePreparedAIReview() {
        var action = pendingAIReview;
        pendingAIReview = null;
        closePrevalidation();
        if (!action) return;
        runHostState(
            action.reviewMethod,
            [preparedAnalysisId],
            action.reviewTitle,
            action.reviewMeta,
            "",
            "ai_review"
        );
    }

    function prevalidateAndReview(action) {
        if (apiBusy || operationPending) return;
        operationPending = true;
        var operationEpoch = ++screenEpoch;
        invalidatePageState();
        var analysisId = "analysis-" + operationEpoch + "-" + new Date().getTime();
        showLoading("Leyendo página…", "Comprobando contenido antes de enviarlo");
        window.setTimeout(function () {
            if (operationEpoch !== screenEpoch) return;
            apiCall(action.prevalidateMethod, [analysisId], function (error, raw) {
                if (error) {
                    setScreen("screenHome");
                    toast(error);
                    return;
                }

                var result = parseHostJSON(raw);
                if (!result || result.ok !== true) {
                    setScreen("screenHome");
                    toast(result && result.error ? result.error : "No se pudo prevalidar la nota.");
                    return;
                }

                if (!result.state || result.state.analysisValid !== true || result.state.analysisOperationId !== analysisId) {
                    invalidatePageState(); setScreen("screenHome");
                    toast("No hay contenido analizado en la página actual. Analiza la página antes de revisar.");
                    return;
                }
                state = result.state;
                preparedAnalysisId = analysisId;
                if (result.warnings && result.warnings.length) {
                    showPrevalidation(result.warnings, action);
                    return;
                }

                pendingAIReview = action;
                continuePreparedAIReview();
            });
        }, 40);
    }

    function applyIssueSafely(issue) {
        if (apiBusy || operationPending) return;
        if (!issue) return;

        /*
            Solo Corregir modifica texto. Resolver/ignorar conserva exactamente
            el flujo que ya estaba probado.
        */
        if (issue.type !== "correction" && issue.type !== "local") {
            runHostState(
                "applyIssue",
                [issue.issueId],
                "Aplicando…",
                "Actualizando el documento",
                issue.issueId,
                "",
                "Corrección aplicada correctamente."
            );
            return;
        }

        apiCall("issueEditState", [issue.issueId], function (error, raw) {
            var editState;

            if (error) {
                toast(error);
                return;
            }

            editState = parseHostJSON(raw);

            if (!editState || editState.ok !== true) {
                toast(
                    editState && editState.message ?
                    editState.message :
                    "No pude comprobar si la nota está disponible para editar."
                );
                return;
            }

            if (editState.status === "locked") {
                toast(
                    editState.message ||
                    "La nota está bloqueada y no se puede corregir todavía.",
                    3200
                );
                return;
            }

            if (editState.needsCheckout === true) {
                var acceptCheckout = window.confirm(
                    "Esta nota está en Check In.\n\n" +
                    "Para aplicar esta corrección necesito hacer Check Out " +
                    "solo de este contenido.\n\n" +
                    "¿Quieres hacer Check Out y corregirla ahora?"
                );

                if (!acceptCheckout) {
                    toast("No se hizo Check Out. La corrección no se aplicó.", 2600);
                    return;
                }

                showLoading(
                    "Preparando la nota…",
                    "Haciendo Check Out antes de corregir"
                );

                window.setTimeout(function () {
                    apiCall("checkoutIssue", [issue.issueId], function (checkoutError, checkoutRaw) {
                        var checkoutResult;

                        if (checkoutError) {
                            setScreen("screenResults");
                            toast(checkoutError, 3200);
                            return;
                        }

                        checkoutResult = parseHostJSON(checkoutRaw);

                        if (!checkoutResult || checkoutResult.ok !== true) {
                            setScreen("screenResults");
                            toast(
                                checkoutResult && checkoutResult.message ?
                                checkoutResult.message :
                                "No se pudo hacer Check Out de la nota.",
                                3600
                            );
                            return;
                        }

                        runHostState(
                            "applyIssue",
                            [issue.issueId],
                            "Aplicando…",
                            "Actualizando el documento",
                            issue.issueId,
                            "",
                            "Corrección aplicada correctamente."
                        );
                    });
                }, 40);

                return;
            }

            runHostState(
                "applyIssue",
                [issue.issueId],
                "Aplicando…",
                "Actualizando el documento",
                issue.issueId,
                "",
                "Corrección aplicada correctamente."
            );
        });
    }

    function hideMenu() {
        el("menu").className = "popup-menu hidden";
    }

    function toggleMenu() {
        el("menu").className =
            el("menu").className.indexOf("hidden") >= 0 ?
            "popup-menu" :
            "popup-menu hidden";
    }

    function boot() {
        apiCall(
            "boot",
            [getBackendCorePath()],
            function (error, raw) {
            if (error) {
                state = {ok: false, error: error};

                directHostProbe(function (probe) {
                    el("userName").textContent = "Bridge no cargado";
                    el("documentStatusTitle").textContent =
                        "Error de conexión CEP ↔ InDesign";
                    el("documentStatusMeta").textContent =
                        probe || error;
                    el("btnUpdateNote").disabled = true;
                    setScopeReviewButtonsDisabled(true);
                    setScreen("screenHome");
                    toast(error);
                });
                return;
            }

            state = parseState(raw);

            if (!state.ok) {
                toast(state.error || "Backend no disponible");
                return;
            }

            renderHeader();
            renderHome();
            setScreen("screenHome");
        });
    }

    function refreshCurrentNote() {
        runHostState(
            "refreshLocal",
            [],
            "Leyendo página…",
            "Leyendo de nuevo el alcance actual"
        );
    }

    function bind() {
        el("btnMenu").onclick = toggleMenu;

        el("btnUpdateNote").onclick = function () {
            refreshCurrentNote();
        };

        el("btnReviewPage").onclick = function () {
            prevalidateAndReview({
                prevalidateMethod: "prevalidateAIPage",
                reviewMethod: "continueReviewAI",
                reviewTitle: "Revisando con IA…",
                reviewMeta: "Enviando la página activa y esperando respuesta de OpenAI"
            });
        };

        el("btnReviewSelection").onclick = function () {
            prevalidateAndReview({
                prevalidateMethod: "prevalidateAISelection",
                reviewMethod: "continueReviewAI",
                reviewTitle: "Revisando con IA…",
                reviewMeta: "Enviando la selección y esperando respuesta de OpenAI"
            });
        };

        el("btnPrevalidationCorrect").onclick = function () {
            cancelPageAnalysis();
            pendingAIReview = null;
            closePrevalidation();
            toast("Corrige el contenido y vuelve a revisar.");
        };

        el("btnPrevalidationContinue").onclick = continuePreparedAIReview;

        el("btnPrev").onclick = function () { moveIssue(-1); };
        el("btnNext").onclick = function () { moveIssue(1); };

        el("btnGoto").onclick = function () {
            var issue = currentIssue();
            if (!issue) return;

            apiCall("gotoIssue", [issue.issueId], function (error) {
                if (error) {
                    toast(error);
                    return;
                }
                toast("Texto localizado en InDesign");
            });
        };

        el("btnApply").onclick = function () {
            var issue = currentIssue();
            if (!issue) return;
            applyIssueSafely(issue);
        };

        el("btnIgnore").onclick = function () {
            var issue = currentIssue();
            if (!issue) return;

            runHostState(
                "ignoreIssue",
                [issue.issueId],
                "Actualizando revisión…",
                "Ignorando observación",
                issue.issueId
            );
        };

        el("btnManual").onclick = function () {
            var issue = currentIssue();
            if (!issue || issue.status !== "pending" || isVerificationIssue(issue)) return;
            runHostState(
                "manualIssue",
                [issue.issueId],
                "Actualizando revisión…",
                "Marcando corrección manual",
                issue.issueId,
                "",
                "Perfecto, lo marco como corregido manualmente."
            );
        };

        el("btnVerified").onclick = function () {
            var issue = currentIssue();
            if (!isVerificationIssue(issue) || issue.status !== "pending") return;
            runHostState(
                "markVerified",
                [issue.issueId],
                "Actualizando revisión…",
                "Dato marcado como verificado",
                issue.issueId,
                "",
                "Dato marcado como verificado."
            );
        };

        el("btnCorrected").onclick = function () {
            var issue = currentIssue();
            if (!isVerificationIssue(issue) || issue.status !== "pending") return;
            runHostState(
                "manualIssue",
                [issue.issueId],
                "Actualizando revisión…",
                "Dato corregido manualmente",
                issue.issueId,
                "",
                "Perfecto, lo marco como corregido."
            );
        };

        el("btnFactSearch").onclick = function () {
            var issue = currentIssue();
            if (!isVerificationIssue(issue)) return;

            if (issue.verificationSearched) {
                renderFactResult(issue);
                return;
            }

            showFactSearchConfirm(function () {
                runHostState(
                    "verifyFact",
                    [issue.issueId],
                    "Buscando el dato…",
                    "Consultando fuentes para esta afirmación",
                    issue.issueId,
                    "fact"
                );
            });
        };

        el("factConfirmOverlay").onclick = function (event) {
            if (event && event.target === el("factConfirmOverlay")) {
                el("factConfirmOverlay").className = "cep-modal-overlay hidden";
            }
        };

        el("btnFinish").onclick = function () {
            if (apiBusy || operationPending) return;
            operationPending = true;
            var finishEpoch = ++screenEpoch;
            var previousState = state;
            var userBeforeFinish = friendlyUserName();

            showLoading(
                "Finalizando revisión…",
                "Guardando el estado final y preparando el documento",
                "finish"
            );

            window.setTimeout(function () {
                if (finishEpoch !== screenEpoch) { operationPending = false; return; }
                apiCall("finish", [], function (error, raw) {
                    if (error) {
                        setScreen("screenResults");
                        toast(error);
                        return;
                    }

                    var parsed = parseState(raw);

                    if (!parsed || parsed.ok !== true) {
                        setScreen("screenResults");
                        toast(
                            parsed && parsed.error ?
                            parsed.error :
                            "No se pudo finalizar la revisión."
                        );
                        return;
                    }

                    /*
                        Si el usuario canceló la confirmación de pendientes o
                        Sheets no cerró la revisión, NO hacemos check-in ni
                        reseteamos la interfaz. Conserva el comportamiento seguro.
                    */
                    if (parsed.reviewRegistered !== true) {
                        state = parsed;
                        selectIssue(currentIssueId);
                        renderResults();
                        setScreen("screenResults");
                        toast("La revisión sigue abierta.", 2200);
                        return;
                    }

                    el("loadingTitle").textContent = "Guardando el documento…";
                    el("loadingMeta").textContent = "Guardando cambios en el documento";
                    el("loadingFun").textContent = "Un último clic menos para ti.";

                    apiCall("deliverNote", [], function (deliveryError, deliveryRaw) {
                        var delivery = null;
                        var deliveryMeta = "Revisión cerrada correctamente.";
                        var finalHint;

                        if (!deliveryError) {
                            try {
                                delivery = JSON.parse(String(deliveryRaw || ""));
                            } catch (_) {
                                delivery = null;
                            }
                        }

                        if (delivery && delivery.ok === true) {
                            if (delivery.saved) {
                                deliveryMeta = "Revisión cerrada y documento guardado.";
                            } else {
                                deliveryMeta = "Revisión cerrada. No pude confirmar el guardado automático.";
                            }
                        }

                        if (userBeforeFinish) {
                            finalHint = userBeforeFinish + ", misión cumplida. Las comas pueden descansar.";
                        } else {
                            finalHint = "Misión cumplida. Las comas pueden descansar.";
                        }

                        showLoadingSuccess(
                            "¡Revisión lista!",
                            deliveryMeta,
                            finalHint,
                            850,
                            function () {
                                state = {
                                    ok: true,
                                    hasDocument: false,
                                    hasRead: false,
                                    document: "",
                                    words: 0,
                                    blocks: 0,
                                    issues: [],
                                    pending: 0,
                                    user: parsed.user || (
                                        previousState && previousState.user ?
                                        previousState.user :
                                        {}
                                    )
                                };

                                currentIssueId = "";
                                currentIndex = 0;

                                el("documentStatusTitle").textContent =
                                    "Listo para otra revisión";

                                el("documentStatusMeta").textContent =
                                    "La revisión anterior quedó cerrada. Abre o cambia de documento y pulsa Actualizar contenido.";

                                el("noteStateText").textContent =
                                    "Esperando un documento.";

                                el("noteState").className = "note-state";
                                el("btnUpdateNote").disabled = false;
                                setScopeReviewButtonsDisabled(true);

                                setScreen("screenHome");
                                toast(finalHint, 3200);
                            }
                        );
                    });
                });
            }, 40);
        };

        el("menuHome").onclick = function () {
            if (apiBusy || operationPending || pendingAIReview) cancelPageAnalysis();
            else screenEpoch++;
            pendingAIReview = null;
            hideMenu();
            renderHome();
            setScreen("screenHome");
        };

        el("menuRefresh").onclick = function () {
            hideMenu();
            refreshCurrentNote();
        };

        el("menuStructure").onclick = function () {
            hideMenu();
            apiCall("structure", [], function (error, raw) {
                if (error) {
                    toast(error);
                    return;
                }

                el("structureText").value = String(raw || "");
                el("structureModal").className = "modal";
            });
        };

        el("menuUser").onclick = function () {
            if (apiBusy || operationPending) return;
            operationPending = true;
            var userEpoch = ++screenEpoch;
            hideMenu();
            showLoading("Identificando usuario…", "Consultando Google Sheets");

            window.setTimeout(function () {
                if (userEpoch !== screenEpoch) { operationPending = false; return; }
                apiCall("changeUser", [], function (error, raw) {
                    if (error) {
                        toast(error);
                        setScreen("screenHome");
                        return;
                    }

                    state = parseState(raw);
                    renderHeader();

                    if (
                        state.ok &&
                        (
                            state.reviewSource === "openai" ||
                            state.reviewSource === "mock_ai"
                        ) &&
                        state.issues &&
                        state.issues.length
                    ) {
                        renderResults();
                        setScreen("screenResults");
                    } else {
                        renderHome();
                        setScreen("screenHome");
                    }
                });
            }, 40);
        };


        el("btnCloseStructure").onclick = function () {
            el("structureModal").className = "modal hidden";
        };

        document.onclick = function (event) {
            var menu = el("menu");
            var target = event.target || event.srcElement;

            if (
                menu.className.indexOf("hidden") < 0 &&
                target !== el("btnMenu") &&
                !menu.contains(target)
            ) {
                hideMenu();
            }
        };

        if (window.addEventListener) {
            window.addEventListener("unload", stopLoadingMessages, false);
            window.addEventListener("focus", function () {
                forceCepRepaint();
                if (state && state.analysisValid === true && !apiBusy && !operationPending) {
                    apiCall("validateAnalysis", [], function (error, raw) {
                        var current = error ? null : parseHostJSON(raw);
                        if (!current || current.analysisValid !== true) {
                            invalidatePageState();
                            if (current) applyStateSafely(raw);
                        }
                    });
                }
            }, false);

            document.addEventListener("visibilitychange", function () {
                if (!document.hidden && !document.webkitHidden) {
                    forceCepRepaint();
                }
            }, false);
        }
    }

    function init() {
        bind();
        boot();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
