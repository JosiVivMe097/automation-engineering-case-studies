(function (global) {
    "use strict";
    var cs = null;
    var initializationState = "idle";
    var initializationFailure = "";
    var initializationQueue = [];
    var initializationTimer = null;
    var initializationAttempt = null;
    var optimizarClientAttempt = null;
    var optimizarClientSequence = 0;

    function optimizarClientLog(event, attempt) {
        var now = new Date().getTime();
        var line = "at=" + now + " elapsedMs=" + (now - attempt.at) + " token=" + attempt.token + " event=" + event;
        try { if (global.console && global.console.log) global.console.log("[OASIS_OPTIMIZAR] " + line); } catch (errorConsole) {}
        try {
            if (!global.cep || !global.cep.fs || !global.SystemPath) return;
            var base = getCSInterface().getSystemPath(global.SystemPath.USER_DATA) + "/OasisPressTools";
            global.cep.fs.makedir(base);
            global.cep.fs.makedir(base + "/diagnostics");
            var file = base + "/diagnostics/optimizar-cep-pilot.log";
            var previous = global.cep.fs.readFile(file);
            var data = previous.err === 0 ? previous.data : "";
            // Limitar solo el registro CEP; el host conserva el historial completo.
            if (data.length > 131072) data = data.slice(data.indexOf("\n", data.length - 65536) + 1);
            global.cep.fs.writeFile(file, data + line + "\n");
        } catch (errorClientLog) {}
    }

    var optimizarPendingKey = "OasisPressTools.optimizar.pending";
    var optimizarRecovery = null;

    function readOptimizarPending() {
        try {
            var value = global.sessionStorage.getItem(optimizarPendingKey);
            if (/^cep_\d+_\d+_[a-z0-9]+$/.test(value || "")) return value;
        } catch (errorStorage) {}
        return optimizarRecovery;
    }

    function rememberOptimizar(token) {
        optimizarRecovery = token;
        try {
            if (token) global.sessionStorage.setItem(optimizarPendingKey, token);
            else global.sessionStorage.removeItem(optimizarPendingKey);
        } catch (errorStorage) {}
    }

    function startOptimizar(callback) {
        if (optimizarClientAttempt) { callback("OASIS_REJECTED|OPTIMIZAR_PREFLIGHT_BUSY"); return; }
        var now = new Date().getTime();
        var previous = readOptimizarPending();
        var token = previous || ("cep_" + now + "_" + (++optimizarClientSequence) + "_" +
            Math.random().toString(36).slice(2));
        var attempt = {token:token, at:now, invalid:0};
        optimizarClientAttempt = attempt;
        rememberOptimizar(token);

        function finish(raw, keep) {
            if (optimizarClientAttempt !== attempt) return;
            optimizarClientAttempt = null;
            if (!keep) rememberOptimizar(null);
            callback(raw);
        }

        function request(script, waitMs, receive, onMissing) {
            var settled = false;
            var timer = global.setTimeout(function () {
                if (settled || optimizarClientAttempt !== attempt) return;
                settled = true;
                onMissing();
            }, waitMs);
            evalScript(script, function (raw) {
                if (settled || optimizarClientAttempt !== attempt) return;
                settled = true;
                global.clearTimeout(timer);
                receive(raw);
            });
        }

        function poll() {
            if (optimizarClientAttempt !== attempt) return;
            var call = "$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('optimizarEstado','" +
                token + "') : 'OASIS_API_MISSING'";
            request(call, 120000, function (raw) {
                if (/^OASIS_OPTIMIZAR\|(queued|waiting|continuation_pending|probe_failed|processing)$/.test(raw)) {
                    attempt.invalid = 0;
                    global.setTimeout(poll, 150);
                    return;
                }
                var state = raw.indexOf("OASIS_OPTIMIZAR|") === 0 ? raw.split("|")[1] : "";
                var count = raw.split("|")[2], summary = /^\d+$/.test(count || "") ? " Procesadas por Photoshop: "+count+"." : "";
                if (state === "uncertain" && summary) summary = " Confirmadas: "+count+".";
                var errors = {
                    launch_requested:"Photoshop está iniciándose. Espera a que esté listo y vuelve a pulsar Optimizar.",
                    context_partial:"Cambió el contexto. Revisa los vínculos antes de continuar.",
                    dispatch_timeout:"InDesign no inició la comprobación",
                    continuation_timeout:"Photoshop respondió, pero InDesign no pudo continuar",
                    context_cancelled:"Cambió el documento o la selección",
                    busy_cancelled:"InDesign está ocupado con otra operación",
                    unavailable:"Venció el plazo de cola sin confirmar la respuesta de Photoshop. No se enviaron imágenes.",
                    uncertain:"Resultado incierto. Revisa el intento pendiente antes de repetir.",
                    dispatch_error:"InDesign no pudo programar la comprobación",
                    batch_error:"InDesign informó un error durante Optimizar",
                    no_work:"No hay imágenes pendientes aptas para optimizar.",
                    batch_partial:"Optimizar terminó con errores de imagen o vínculos",
                    not_executed:"Photoshop descartó la orden en cola. No se reenvió",
                    late_result:"Photoshop terminó fuera del plazo. El lote permaneció detenido",
                    error:"InDesign no pudo completar la comprobación",
                    unknown:"InDesign ya no conserva el estado consultado"
                };
                if (state === "completed" && /^OASIS_OPTIMIZAR\|completed\|[1-9]\d*$/.test(raw)) {
                    optimizarClientLog("CEP_END_" + state + (summary ? " processed="+count : ""), attempt);
                    finish("OASIS_RETURNED|optimizar", false);
                } else if (Object.prototype.hasOwnProperty.call(errors, state)) {
                    optimizarClientLog("CEP_END_" + state + (summary ? " processed="+count : ""), attempt);
                    finish("OASIS_API_ERROR|optimizar|" + errors[state] + summary, false);
                } else if (++attempt.invalid < 3) {
                    global.setTimeout(poll, 500);
                } else {
                    unresolved();
                }
            }, unresolved);
        }

        function unresolved() {
            optimizarClientLog("CEP_STATUS_UNCERTAIN", attempt);
            finish("OASIS_API_ERROR|optimizar|Estado incierto. El próximo clic solo consultará el intento.", true);
        }

        if (previous) {
            optimizarClientLog("CEP_RESUME", attempt);
            poll();
            return;
        }
        optimizarClientLog("CLICK", attempt);
        optimizarClientLog("CEP_REQUEST", attempt);
        var start = "$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('optimizar','" +
            token + "'," + now + ") : 'OASIS_API_MISSING'";
        function reconcile() {
            optimizarClientLog("CEP_DELIVERY_UNCERTAIN", attempt);
            global.setTimeout(poll, 500);
        }
        request(start, 6000, function (raw) {
            optimizarClientLog("CEP_RETURN", attempt);
            if (raw === "OASIS_DISPATCHED|optimizar") {
                global.setTimeout(poll, 150);
                callback(raw);
            } else if (/^OASIS_REJECTED\|optimizar\|PREVIOUS_STOPPED\|/.test(raw)) {
                var stopped=raw.split("|");
                finish("OASIS_REJECTED|optimizar|" + (stopped[3] === "uncertain" ?
                    "Resultado anterior incierto. No se reenvió." : "Intento anterior detenido. Revisa los vínculos.") +
                    " Procesadas por Photoshop: "+stopped[4]+".", false);
            } else if (/^OASIS_REJECTED\|optimizar\|PHOTOSHOP_PREVIOUS_RECONCILED\|/.test(raw)) {
                var result = raw.split("|")[3];
                finish("OASIS_REJECTED|optimizar|" + (result === "OK" ?
                    "Photoshop confirmó la foto pendiente. Revisa el vínculo. No se inició otro lote." :
                    result === "DISCARDED" ? "Orden anterior descartada. No se inició otro lote." :
                    "Photoshop informó un error anterior. Revisa la foto. No se inició otro lote."), false);
            } else if (raw === "OASIS_REJECTED|optimizar|PHOTOSHOP_RESULT_PENDING") {
                finish("OASIS_REJECTED|optimizar|Hay una orden pendiente de verificar. No se reenvió.", false);
            } else if (/^(OASIS_REJECTED\||OASIS_API_ERROR\|optimizar\|No se pudo programar)/.test(raw) ||
                raw === "OASIS_API_MISSING") {
                finish(raw, false);
            } else {
                reconcile();
            }
        }, reconcile);
    }

    function getCSInterface() {
        if (cs) return cs;
        if (global.CSInterface) cs = new global.CSInterface();
        return cs;
    }

    function evalScript(script, callback) {
        if (initializationState === "ready") { sendScript(script, callback); return; }
        if (initializationState === "failed" || initializationState === "timedout") { callback(initializationFailure); return; }
        initializationQueue.push({script: script, callback: callback});
        if (initializationState === "idle") initializeRuntime();
    }

    function sendScript(script, callback) {
        var callbackStarted = false;
        try {
            getCSInterface().evalScript(script, function (result) { callbackStarted = true; callback(String(result)); });
        } catch (errorScript) {
            if (callbackStarted) throw errorScript;
            callback("OASIS_CEP_EVAL_FAILED");
        }
    }

    function finishInitialization(result, attempt, timedOut) {
        var item;
        if (attempt && attempt !== initializationAttempt) return;
        if (initializationState === "timedout") {
            if (result === "OASIS_INITIALIZED" && !timedOut) {
                initializationFailure = "";
                initializationState = "ready";
            }
            return;
        }
        if (initializationState !== "pending") return;
        if (initializationTimer !== null) global.clearTimeout(initializationTimer);
        initializationTimer = null;
        initializationFailure = String(result);
        initializationState = result === "OASIS_INITIALIZED" ? "flushing" : (timedOut ? "timedout" : "failed");
        while (initializationQueue.length) {
            item = initializationQueue.shift();
            // A consumer exception must not strand the other pending callbacks.
            try {
                if (initializationState === "flushing") sendScript(item.script, item.callback);
                else item.callback(initializationFailure);
            } catch (errorConsumer) {}
        }
        if (initializationState === "flushing") initializationState = "ready";
    }

    function initializeRuntime() {
        var cep;
        var root;
        var script;
        var attempt = {};
        var callbackSettled = false;
        initializationAttempt = attempt;
        initializationState = "pending";
        try { cep = getCSInterface(); }
        catch (errorCEP) { finishInitialization("OASIS_CEP_UNAVAILABLE"); return; }
        if (!cep || typeof cep.evalScript !== "function") { finishInitialization("OASIS_CEP_UNAVAILABLE"); return; }
        try {
            if (!global.SystemPath || typeof cep.getSystemPath !== "function") throw new Error("Native extension path unavailable");
            root = cep.getSystemPath(global.SystemPath.EXTENSION);
            if (typeof root !== "string" || !root) { finishInitialization("OASIS_EXTENSION_ROOT_INVALID"); return; }
            // getSystemPath already decodes the native path. Encode only for transport.
            script = '#targetengine "OasisPressToolsCEPVNextRuntime"\n' +
                '(function () { try { return typeof $.global.OasisPressToolsInitializeRuntime === "function" ? ' +
                '$.global.OasisPressToolsInitializeRuntime("' + encodeURIComponent(root) + '") : "OASIS_INITIALIZER_MISSING"; ' +
                '} catch (e) { return "OASIS_INITIALIZER_FAILED"; } }())';
        } catch (errorRoot) { finishInitialization("OASIS_EXTENSION_ROOT_UNAVAILABLE"); return; }
        initializationTimer = global.setTimeout(function () { finishInitialization("OASIS_INITIALIZATION_TIMEOUT", attempt, true); }, 30000);
        try {
            cep.evalScript(script, function (result) {
                if (attempt !== initializationAttempt || callbackSettled) return;
                callbackSettled = true;
                result = String(result);
                finishInitialization(/^OASIS_/.test(result) ? result : "OASIS_INITIALIZATION_FAILED|" + result, attempt);
            });
        } catch (errorInitialize) { finishInitialization("OASIS_CEP_EVAL_FAILED"); }
    }

    function decodeTransport(value) {
        var key;
        var result;
        if (typeof value === "string") {
            try { return decodeURIComponent(value); } catch (errorDecode) { return value; }
        }
        if (!value || typeof value !== "object") return value;
        if (Object.prototype.toString.call(value) === "[object Array]") {
            result = [];
            for (key = 0; key < value.length; key += 1) result.push(decodeTransport(value[key]));
            return result;
        }
        result = {};
        for (key in value) if (value.hasOwnProperty(key)) result[key] = decodeTransport(value[key]);
        return result;
    }

    function parseTransport(result) {
        var text = String(result || "");
        var parsed;
        try { parsed = JSON.parse(text); }
        catch (errorRawJSON) {
            try { parsed = JSON.parse(decodeURIComponent(text)); }
            catch (errorEncodedJSON) { return null; }
        }
        return decodeTransport(parsed);
    }

    function jsonCallback(callback) {
        return function (result) {
            callback(/^OASIS_/.test(String(result)) ? {ok: false, error: String(result)} : parseTransport(result));
        };
    }

    function toolsQuery(kind, snapshot, callback, ticket) {
        snapshot = snapshot || {};
        var args = [kind, snapshot.workingDate || "", snapshot.medium || "", snapshot.selectedDestination || "Edición", ticket || ""];
        var i, quoted = [];
        for (i = 0; i < args.length; i += 1) quoted.push("'" + quoteScriptString(args[i]) + "'");
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.toolsQuery ? $.global.OasisPressToolsAPI.toolsQuery(" + quoted.join(",") + ") : '{}'", function (raw) {
            // Este contrato devuelve JSON literal; no decodificar '%' en rutas/nombres.
            var result = null;
            if (/^OASIS_/.test(raw)) { callback({ok: false, error: raw}); return; }
            try { result = JSON.parse(raw); } catch (errorToolsJSON) {}
            callback(result);
        });
    }

    function ping(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.ping ? $.global.OasisPressToolsAPI.ping() : 'OASIS_API_MISSING'", callback);
    }
    function getStatus(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getStatus ? $.global.OasisPressToolsAPI.getStatus() : 'OASIS_API_MISSING'", callback);
    }
    function startReview(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('revisarPagina') : 'OASIS_API_MISSING'", callback);
    }
    function startCommand(command, callback, assignmentMedium) {
        if (command === "optimizar") { startOptimizar(callback); return; }
        var mediumArgument = command === "asignaciones" && assignmentMedium !== undefined ? ",'" + quoteScriptString(assignmentMedium) + "'" : "";
        var resultCallback = callback;
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('" + quoteScriptString(command) + "'" + mediumArgument + ") : 'OASIS_API_MISSING'", resultCallback);
    }
    function startEdition(command, action, total, initials, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('" + command + "','" + quoteScriptString(action || "") + "'," + Number(total || 0) + ",'" + quoteScriptString(initials || "") + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function startCreateEdition(action, total, initials, callback) {
        if (typeof action === "function") { callback = action; action = ""; total = 0; initials = ""; }
        startEdition("crearEdicion", action, total, initials, callback);
    }
    function startAdjustEdition(action, total, initials, callback) {
        if (typeof action === "function") { callback = action; action = ""; total = 0; initials = ""; }
        startEdition("ajustarEdicion", action, total, initials, callback);
    }
    function getEditionDialogDefaults(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function startDispatchProbe(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function getEditionTask(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function requestCancelOperation(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.requestCancelOperation ? $.global.OasisPressToolsAPI.requestCancelOperation() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function releaseOperationState(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.releaseOperationState ? $.global.OasisPressToolsAPI.releaseOperationState() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function openPhotoAction(destination, medium, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoAction ? $.global.OasisPressToolsAPI.openPhotoAction('" + quoteScriptString(destination || "Edición") + "','" + quoteScriptString(medium || "ED") + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function getIdleSnapshot(series, medium, callback) {
        // Un cruce por ciclo. Separar también los errores de cada lectura.
        var script = "(function(api){var a='',b='',c='';" +
            "try{a=encodeURIComponent(api.toolsQuery('recovery','','','Edici\\u00f3n',''));}catch(e1){}" +
            "try{b=encodeURIComponent(api.getImageJobsState());}catch(e2){}" +
            "try{c=encodeURIComponent(api.getActiveEditionPage('" + quoteScriptString(series || "") + "','" + quoteScriptString(medium || "ED") + "'));}catch(e3){}" +
            "return [a,b,c].join('|');}($.global.OasisPressToolsAPI))";
        evalScript(script, function (raw) {
            var fields = String(raw || "").split("|");
            function field(i) {
                try { return decodeURIComponent(fields[i] || ""); } catch (error) { return ""; }
            }
            var recovery = null;
            try { recovery = JSON.parse(field(0)); } catch (error) {}
            callback(recovery, parseTransport(field(1)), parseTransport(field(2)));
        });
    }

    function getImageJobsState(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getImageJobsState ? $.global.OasisPressToolsAPI.getImageJobsState() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function recoverPhoto(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.recoverPhoto ? $.global.OasisPressToolsAPI.recoverPhoto() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function quoteScriptString(value) {
        return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    }
    function getContext(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getContext ? $.global.OasisPressToolsAPI.getContext() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function getActiveEditionPage(series, medium, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getActiveEditionPage ? $.global.OasisPressToolsAPI.getActiveEditionPage('" + quoteScriptString(series || "") + "','" + quoteScriptString(medium || "ED") + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function setContext(date, medium, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.setContext ? $.global.OasisPressToolsAPI.setContext('" + quoteScriptString(date) + "','" + quoteScriptString(medium || "ED") + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function getPhotoDestinations(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getPhotoDestinations ? $.global.OasisPressToolsAPI.getPhotoDestinations() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function createPhotoCategory(name, parentRelativePath, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.createPhotoCategory ? $.global.OasisPressToolsAPI.createPhotoCategory('" + quoteScriptString(name) + "','" + quoteScriptString(parentRelativePath || "Edición") + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function resolveEditionTemplate(date, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.resolveEditionTemplate ? $.global.OasisPressToolsAPI.resolveEditionTemplate('" + quoteScriptString(date) + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    function openEditionFolder(callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openEditionFolder ? $.global.OasisPressToolsAPI.openEditionFolder() : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", callback);
    }
    function openPhotoDestination(workingDate, medium, relativePath, callback) {
        evalScript("$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoDestination ? $.global.OasisPressToolsAPI.openPhotoDestination('" + quoteScriptString(workingDate) + "','" + quoteScriptString(medium) + "','" + quoteScriptString(relativePath || "Edición") + "') : '{\\\"error\\\":\\\"OASIS_API_MISSING\\\"}'", jsonCallback(callback));
    }
    global.OasisBridge = {ping: ping, getStatus: getStatus, startReview: startReview, startCommand: startCommand, startCreateEdition: startCreateEdition, startAdjustEdition: startAdjustEdition, getEditionDialogDefaults: getEditionDialogDefaults, startDispatchProbe: startDispatchProbe, getEditionTask: getEditionTask, requestCancelOperation: requestCancelOperation, releaseOperationState: releaseOperationState, openPhotoAction: openPhotoAction, getImageJobsState: getImageJobsState, recoverPhoto: recoverPhoto, getContext: getContext, getActiveEditionPage: getActiveEditionPage, setContext: setContext, getPhotoDestinations: getPhotoDestinations, createPhotoCategory: createPhotoCategory, resolveEditionTemplate: resolveEditionTemplate, openEditionFolder: openEditionFolder, openPhotoDestination: openPhotoDestination};
    global.OasisBridge.getIdleSnapshot = getIdleSnapshot;
    global.OasisBridge.toolsQuery = toolsQuery;
}(window));
