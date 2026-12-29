(function (global) {
    "use strict";

    var contextGeneration = 0;
    var pendingEditionFlow = null;
    var pendingCreateOpen = false;
    var editionWatchPending = false;
    var editionWatchTimer = null;
    var imageJobsWatchActive = false;
    var imageJobsWatchPending = false;
    var imageJobsWatchTimer = null;
    var IMAGE_JOBS_POLL_MS = 1000;

    function createDiagnostic() {}

    function captureVisualDiagnostic(event, detail) {
        if (global.OasisUI && global.OasisUI.captureVisualDiagnostic) global.OasisUI.captureVisualDiagnostic(event, detail);
    }

    function contextMatchesCurrent(snapshot) {
        return !!(snapshot && snapshot.context && snapshot.workingDate && snapshot.medium &&
            snapshot.context.date === snapshot.workingDate && snapshot.context.medium === snapshot.medium);
    }

    function contextResponseIsCurrent(context, expectedDate, expectedMedium, expectedGeneration) {
        var current = global.OasisState.get();
        if (!context || !context.date || !context.medium) return false;
        if (expectedGeneration !== undefined && expectedGeneration !== null && expectedGeneration !== contextGeneration) return false;
        if (expectedDate && expectedDate !== current.workingDate) return false;
        if (expectedMedium && expectedMedium !== current.medium) return false;
        return context.date === current.workingDate && context.medium === current.medium;
    }

    function editionOperationIsLocked(snapshot) {
        var operation = snapshot && snapshot.operation ? snapshot.operation : {};
        var kind = String(operation.operationType || operation.kind || "");
        var status = String(operation.status || "");
        return (kind === "crearEdicion" || kind === "ajustarEdicion") &&
            (status === "queued" || status === "busy" || status === "running" || status === "cancelling" || status === "post-closing" || status === "post-processing");
    }

    function commandResultStatus(result) {
        var value = String(result || "");
        if (value.indexOf("OASIS_API_ERROR") === 0) return "Error";
        if (value.indexOf("OASIS_REJECTED") === 0) return "Rechazado";
        if (value === "EvalScript error.") return "Error";
        return value.indexOf("OASIS_") === 0 ? "Listo" : "Respuesta recibida";
    }

    function commandResultCanRefresh(result) {
        var status = commandResultStatus(result);
        return status !== "Error" && status !== "Rechazado";
    }

    function createContextDiagnostic(snapshot) {
        var context = snapshot && snapshot.context ? snapshot.context : {};
        return "stateDate=" + String(snapshot && snapshot.workingDate || "") +
            " stateMedium=" + String(snapshot && snapshot.medium || "") +
            " contextDate=" + String(context.date || "") +
            " contextMedium=" + String(context.medium || "") +
            " contextValid=" + String(contextMatchesCurrent(snapshot)) +
            " generation=" + String(contextGeneration);
    }

    var labels = {
        crearEdicion: "Crear edicion",
        ajustarEdicion: "Ajustar paginas",
        compartirPagina: "Compartir pagina",
        traerPagina: "Traer pagina",
        resolverCarpeta: "Resolver carpeta",
        colocarFoto: "Colocar foto",
        quitarFondo: "Quitar fondo",
        asignaciones: "Asignar",
        eliminarAsignaciones: "Eliminar asignaciones",
        revisarPagina: "Revisar pagina",
        optimizar: "Optimizar",
        actualizarLinks: "Links",
        exportarPdfPorPaginas: "Exportar PDF por páginas",
        diagnosticoSistema: "Diagnóstico del sistema",
        desbloquearProceso: "Desbloquear proceso",
        masHerramientas: "Mas herramientas",
        configuracion: "Configuracion"
    };

    function todayValue() {
        var now = new Date();
        var month = String(now.getMonth() + 1);
        var day = String(now.getDate());

        if (month.length < 2) {
            month = "0" + month;
        }

        if (day.length < 2) {
            day = "0" + day;
        }

        return String(now.getFullYear()) + "-" + month + "-" + day;
    }

    function tomorrowValue() {
        var tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return String(tomorrow.getFullYear()) + "-" + (tomorrow.getMonth() + 1 < 10 ? "0" : "") + (tomorrow.getMonth() + 1) + "-" + (tomorrow.getDate() < 10 ? "0" : "") + tomorrow.getDate();
    }

    function isValidWorkingDate(value) {
        var parts = String(value || "").split("-");
        var date;
        if (parts.length !== 3 || !/^\d{4}$/.test(parts[0]) || !/^\d{2}$/.test(parts[1]) || !/^\d{2}$/.test(parts[2])) return false;
        date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return date.getFullYear() === Number(parts[0]) && date.getMonth() === Number(parts[1]) - 1 && date.getDate() === Number(parts[2]);
    }

    function formatDate(value) {
        var parts = String(value || "").split("-");
        return parts.length === 3 ? parts[2] + "/" + parts[1] + "/" + parts[0] : String(value || "");
    }

    function actionLabel(action) {
        return labels[action] || "Accion";
    }

    function setIntegrationMessage(action) {
        global.OasisState.set({
            statusMain: "Funcion en integracion",
            queue: "-",
            lastAction: actionLabel(action)
        });
    }

    function parseStatus(result) {
        var parts = result.split("|");
        var busy;
        var operation;

        if (parts.length >= 3 && parts[0] === "OASIS_STATUS") {
            busy = parts[1] === "true" || parts[1] === "1";
            operation = parts.slice(2).join("|");

            global.OasisState.set({
                statusMain: busy ? "Procesando" : "Listo",
                assignmentsMotorBusy: busy,
                queue: busy ? "Motor ocupado" : "-",
                lastAction: operation || global.OasisState.get().lastAction
            });
        }
    }

    function refreshStatus() {
        global.OasisBridge.getStatus(function (result) {
            parseStatus(result);
        });
    }

    // AUD-03. Un único temporizador para la espera o el próximo ciclo.
    var idleTimer = null, idleSequence = 0, idleMisses = 0, idleWaiting = false;
    function idleHidden() {
        return typeof document !== "undefined" && (document.hidden === true || document.webkitHidden === true);
    }
    function scheduleIdle(delay, callback) {
        if (idleTimer !== null) global.clearTimeout(idleTimer);
        idleTimer = global.setTimeout(function () {
            idleTimer = null;
            callback();
        }, delay);
    }
    function idleVisibilityChanged() {
        idleSequence++;
        idleWaiting = false;
        if (idleTimer !== null) global.clearTimeout(idleTimer);
        idleTimer = null;
        if (!idleHidden()) {
            idleMisses = 0;
            scheduleIdle(2000, refreshActiveEditionPage);
        }
    }
    function resumeIdle() {
        if (idleMisses >= 3 && idleTimer === null && !idleWaiting && !idleHidden()) {
            idleMisses = 0;
            scheduleIdle(2000, refreshActiveEditionPage);
        }
    }
    if (typeof document !== "undefined" && document.addEventListener) {
        document.addEventListener(typeof document.hidden === "undefined" ? "webkitvisibilitychange" : "visibilitychange", idleVisibilityChanged);
        document.addEventListener("click", resumeIdle, true);
    }
    function refreshActiveEditionPage() {
        if (idleWaiting || idleHidden()) return;
        var current = global.OasisState.get(), context = current.context || {};
        var sequence = ++idleSequence;
        idleWaiting = true;
        function expired() {
            if (sequence !== idleSequence) return;
            idleSequence++;
            idleWaiting = false;
            idleMisses++;
            // El timeout no altera el último estado del motor. Tras dos reintentos
            // solo la interacción o la visibilidad rearman el ciclo.
            if (idleMisses < 3 && !idleHidden()) scheduleIdle(idleMisses * 6000, refreshActiveEditionPage);
        }
        scheduleIdle(12000, expired);
        function renderSnapshot(recovery, jobs, page) {
            if (sequence !== idleSequence) return;
            idleSequence++;
            idleWaiting = false;
            idleMisses = 0;
            global.clearTimeout(idleTimer);
            idleTimer = null;
            if (idleHidden()) return;
            try {
                if (global.OasisTools && global.OasisTools.applyRecovery) global.OasisTools.applyRecovery(recovery);
                if (jobs) applyImageCancellationState(jobs);
                var latest = global.OasisState.get();
                if (latest.medium === current.medium && latest.workingDate === current.workingDate &&
                    (latest.context || {}).editionSeries === context.editionSeries)
                    global.OasisUI.renderActiveEditionPage(page && typeof page.activeEditionPage === "number" ? page.activeEditionPage : null, context.editionSeries, current.medium);
            } finally { scheduleIdle(2000, refreshActiveEditionPage); }
        }
        if (global.OasisBridge.getIdleSnapshot && global.OasisTools && global.OasisTools.applyRecovery) {
            global.OasisBridge.getIdleSnapshot(context.editionSeries || "", current.medium, renderSnapshot);
            return;
        }
        if (global.OasisTools) global.OasisTools.refreshRecovery();
        refreshImageCancellationState();
        global.OasisBridge.getActiveEditionPage(context.editionSeries || "", current.medium, function (page) {
            renderSnapshot(null, null, page);
        });
    }

    function ping() {
        global.OasisBridge.ping(function (result) {
            if (result.indexOf("OASIS_OK|") === 0) {
                global.OasisState.set({
                    connected: true,
                    connectionLabel: "Conectado",
                    connectionClass: "connection connection-ok"
                });
                refreshStatus();
                return;
            }

            global.OasisState.set({
                connected: false,
                connectionLabel: "Sin conexion",
                connectionClass: "connection connection-error",
                statusMain: "Bridge no disponible",
                queue: "-",
                lastAction: result
            });
        });
    }

    function revisarPagina() {
        startAssignmentsAction("revisarPagina");
    }

    function startAssignmentsAction(action) {
        var assignmentMedium = action === "asignaciones" ? global.OasisState.get().medium : undefined;
        global.OasisState.set({statusMain: "Enviando", queue: "-", lastAction: actionLabel(action), assignmentsInFlight: true, assignmentsFeedback: null});
        global.OasisBridge.startCommand(action, function (result) {
            var feedback = null;
            try { feedback = JSON.parse(String(result || "")); } catch (errorAssignmentsFeedback) {}
            if (feedback && feedback.level && feedback.message) {
                global.OasisState.set({statusMain: {success: "Listo", warning: "Advertencia", error: "Error", rejected: "Rechazado", cancelled: "Cancelado"}[feedback.level] || "Respuesta recibida",
                    queue: "-", lastAction: feedback.message, lastRawResult: result, assignmentsInFlight: false, assignmentsFeedback: feedback});
            } else {
                var rejected = String(result || "").indexOf("OASIS_REJECTED|BUSY|") === 0;
                global.OasisState.set({statusMain: rejected ? "Rechazado" : "Error", queue: "-",
                    lastAction: rejected ? "OasisPressTools está ocupado" : "No se pudo confirmar el resultado",
                    lastRawResult: result, assignmentsInFlight: false});
            }
        }, assignmentMedium);
    }

    function onAction(action) {
        captureVisualDiagnostic("command-start", action);
        var current = global.OasisState.get();
        global.OasisState.set({qfFeedbackActive: action === "quitarFondo"});
        if (global.OasisTools && global.OasisTools.handle(action)) return;
        if (action === "cancelarTrabajosImagen") {
            cancelImageJobs();
            return;
        }

        if (action === "verCarpetas" || action === "acercaDe") {
            global.OasisBridge.startCommand(action, function (result) {
                global.OasisState.set({
                    statusMain: commandResultStatus(result),
                    queue: "-",
                    lastAction: result
                });
                if (commandResultCanRefresh(result)) refreshStatus();
            });
            return;
        }

        if (action === "traerPagina" || action === "compartirPagina") {
            var startTransferWithCurrentContext = function () {
                var latest = global.OasisState.get();
                global.OasisBridge.setContext(latest.workingDate, latest.medium, function (context) {
                    var confirmed = global.OasisState.get();
                    if (confirmed.workingDate !== latest.workingDate || confirmed.medium !== latest.medium) {
                        startTransferWithCurrentContext();
                        return;
                    }
                    if (!context || context.error || context.date !== latest.workingDate || context.medium !== latest.medium) {
                        global.OasisState.set({
                            statusMain: "Error de contexto",
                            queue: "-",
                            lastAction: "No se pudo sincronizar la fecha seleccionada antes de " + labels[action] + "."
                        });
                        return;
                    }
                    global.OasisBridge.startCommand(action, function (result) {
                        var transferFeedback = null;
                        try { transferFeedback = JSON.parse(String(result || "")); } catch (errorTransferFeedback) {}
                        if (transferFeedback && transferFeedback.level && transferFeedback.message) {
                            global.OasisState.set({
                                statusMain: transferFeedback.level === "error" ? "Error" : (transferFeedback.level === "rejected" ? "Rechazado" : (transferFeedback.outcome === "cancelled" ? "Cancelado" : (transferFeedback.level === "warning" ? "Advertencia" : "Listo"))),
                                queue: "-", lastAction: transferFeedback.message, lastRawResult: result
                            });
                            return;
                        }
                        global.OasisState.set({
                            statusMain: commandResultStatus(result),
                            queue: "-",
                            lastAction: result
                        });
                        if (commandResultCanRefresh(result)) refreshStatus();
                    });
                });
            };
            startTransferWithCurrentContext();
            return;
        }

        if (action === "revisarPagina") {
            revisarPagina();
            return;
        }

        if (action === "actualizarLinks") {
            startAssignmentsAction(action);
            return;
        }

        if (action === "asignaciones" || action === "eliminarAsignaciones") {
            startAssignmentsAction(action);
            return;
        }

        if (action === "optimizar") {
            global.OasisBridge.startCommand("optimizar", function (result) {
                if (result === "OASIS_DISPATCHED|optimizar") {
                    global.OasisState.set({statusMain: "Procesando", queue: "-", lastAction: result});
                    return;
                }
                global.OasisState.set({
                    statusMain: commandResultStatus(result),
                    queue: "-",
                    lastAction: result
                });
                if (commandResultCanRefresh(result)) refreshStatus();
            });
            return;
        }

        if (action === "quitarFondo") {
            global.OasisState.set({statusMain: "Consultando", lastAction: "Quitar fondo"});
            global.OasisBridge.startCommand("quitarFondo", function (result) {
                global.OasisState.set({lastRawResult: result});
                // El retorno no indica que la fase de servidor haya terminado.
                refreshImageCancellationState(function (jobsResult) {
                    var qf = jobsResult && jobsResult.ok === true ? jobsResult.qf : null;
                    global.OasisState.set({
                        statusMain: qf ? commandResultStatus(result) : "Consultando",
                        queue: qf && Number(qf.count || 0) > 0 ? String(qf.ready || 0) + "/" + String(qf.count) : "-",
                        lastAction: qf ? result : "No se pudo consultar Quitar fondo"
                    });
                    if (commandResultCanRefresh(result)) refreshStatus();
                });
            });
            return;
        }

        if (action === "exportarPdfPorPaginas" || action === "diagnosticoSistema" || action === "desbloquearProceso") {
            global.OasisBridge.startCommand(action, function (result) {
                global.OasisState.set({
                    statusMain: commandResultStatus(result),
                    queue: "-",
                    lastAction: result
                });
                if (commandResultCanRefresh(result)) refreshStatus();
            });
            return;
        }

        if (action === "blancoNegro" || action === "configuracion" || action === "masHerramientas") {
            global.OasisBridge.startCommand(action, function (result) {
                global.OasisState.set({
                    statusMain: commandResultStatus(result),
                    queue: "-",
                    lastAction: result
                });
                if (action === "blancoNegro") {
                    refreshImageCancellationState(function (jobsResult) {
                        if (jobsResult && jobsResult.imageCancellation && jobsResult.imageCancellation.bnActive === true) {
                            global.OasisState.set({statusMain: "Procesando", lastAction: "B/N en curso"});
                            startImageJobsWatch();
                        } else if (commandResultCanRefresh(result)) {
                            refreshStatus();
                        }
                    });
                    return;
                }
                if (commandResultCanRefresh(result)) refreshStatus();
            });
            return;
        }

        if (action === "crearEdicion") {
            prepararCrearEdicion();
            return;
        }

        if (action === "ajustarEdicion") {
            prepararAjustarEdicion();
            return;
        }

        if (action === "dispatchProbe") {
            dispatchProbe();
            return;
        }

        if (action === "requestCancelOperation") {
            global.OasisBridge.requestCancelOperation(function (result) {
                var current = global.OasisState.get();
                var currentOperation = current.operation || {};
                var cancelledOperation = {};
                var key;
                for (key in currentOperation) {
                    if (currentOperation.hasOwnProperty(key)) cancelledOperation[key] = currentOperation[key];
                }
                if (result && result.ok) {
                    cancelledOperation.status = result.status || "cancelling";
                    cancelledOperation.cancelRequested = true;
                    global.OasisState.set({statusMain: result.status === "cancelled" ? "Cancelado" : "Cancelando", queue: result.status || "cancelling", lastAction: result.status === "cancelled" ? "Operación cancelada por el usuario" : "Cancelación solicitada", operation: cancelledOperation});
                    vigilarCrearEdicion();
                } else {
                    global.OasisState.set({statusMain: "Error", lastAction: result && result.reason ? result.reason : "No se pudo cancelar"});
                }
            });
            return;
        }

        if (action === "releaseOperationState") {
            global.OasisBridge.releaseOperationState(function (result) {
                global.OasisState.set({statusMain: result && result.ok ? "Listo" : "Error", queue: "-", lastAction: result && result.ok ? "Estado liberado" : (result && result.reason ? result.reason : "No se pudo liberar")});
                refreshContext();
            });
            return;
        }

        if (action === "colocarFoto") {
            colocarFoto();
            return;
        }

        if (action === "recuperarFoto") {
            global.OasisState.set({statusMain: "Recuperación", lastAction: "Selecciona una foto fallida"});
            global.OasisBridge.recoverPhoto(function (result) {
                global.OasisState.set({
                    statusMain: result && result.ok ? "Solicitud enviada" : "No disponible",
                    queue: "-",
                    lastAction: result && result.ok ? "Reintento de traslado enviado" : "No se inició una recuperación"
                });
            });
            return;
        }

        if (action === "nuevaCategoria") {
            nuevaCategoria();
            return;
        }

        if (action === "actualizarDestinos") {
            actualizarDestinos();
            return;
        }

        if (action === "abrirCarpeta") {
            abrirCarpeta();
            return;
        }

        if (action === "abrirDestinoFotografico") {
            abrirDestinoFotografico();
            return;
        }

        if (action === "diagnosticarPlantilla") {
            diagnosticarPlantilla();
            return;
        }

        setIntegrationMessage(action);
    }

    function crearEdicion() {
        var current = global.OasisState.get();
        if (current.contextRefreshing || !current.context || current.context.date !== current.workingDate || current.context.medium !== current.medium) {
            refreshContext(function () { crearEdicion(); });
            return;
        }
        global.OasisState.set({statusMain: "Preparando edición", queue: "-", lastAction: "Crear edición"});
        global.OasisState.set({queue: "queued", operation: {operationId: "", operationType: "crearEdicion", status: "queued", medium: current.medium, workingDate: current.workingDate}});
        global.OasisBridge.startCreateEdition(function (result) {
            var response = result || {};
            if (response.status === "failed") {
                global.OasisState.set({operation: {operationId: response.ticket || "", operationType: "crearEdicion", status: "failed", message: response.reason || "Error al iniciar Crear edicion"}});
                global.OasisState.set({
                    statusMain: "Error",
                    queue: "-",
                    lastAction: response.reason || response.ticket || "Error al iniciar Crear edición"
                });
                return;
            }
            global.OasisState.set({operation: {operationId: response.ticket || "", operationType: "crearEdicion", status: response.status || "queued", medium: current.medium, workingDate: current.workingDate}});
            global.OasisState.set({
                statusMain: response.status === "running" ? "Creando edición" : "Preparando edición",
                queue: response.status || "queued",
                lastAction: response.ticket || response.reason || "Crear edición"
            });
            vigilarCrearEdicion();
        });
    }

    function ajustarEdicion() {
        var current = global.OasisState.get();
        if (current.contextRefreshing || !current.context || current.context.date !== current.workingDate || current.context.medium !== current.medium) {
            refreshContext(function () { ajustarEdicion(); });
            return;
        }
        global.OasisState.set({statusMain: "Preparando ajuste", queue: "-", lastAction: "Ajustar paginas"});
        global.OasisBridge.startAdjustEdition(function (result) {
            var response = result || {};
            if (response.status === "failed") {
                global.OasisState.set({statusMain: "Error", queue: "-", lastAction: response.reason || response.ticket || "Error al iniciar Ajustar paginas"});
                return;
            }
            global.OasisState.set({
                statusMain: response.status === "running" ? "Ajustando paginas" : "Preparando ajuste",
                queue: response.status || "queued",
                lastAction: response.ticket || response.reason || "Ajustar paginas"
            });
            vigilarCrearEdicion();
        });
    }

    function iniciarEdicionDesdeCEP(kind, action, total, initials) {
        var current = global.OasisState.get();
        var isAdjust = kind === "ajustarEdicion";
        var operationType = isAdjust ? "ajustarEdicion" : "crearEdicion";
        var statusLabel = isAdjust ? "Ajustar paginas" : "Crear edici\u00F3n";
        var start = isAdjust ? global.OasisBridge.startAdjustEdition : global.OasisBridge.startCreateEdition;
        var operationDate = current.workingDate;
        var operationMedium = current.medium;
        pendingEditionFlow = null;
        pendingCreateOpen = false;
        global.OasisUI.closeModal();
        global.OasisState.set({statusMain: isAdjust ? "Preparando ajuste" : "Preparando edici\u00F3n", queue: "-", lastAction: statusLabel});
        global.OasisState.set({queue: "queued", operation: {operationId: "", operationType: operationType, status: "queued", medium: operationMedium, workingDate: operationDate}});
        global.OasisBridge.setContext(operationDate, operationMedium, function (confirmedContext) {
            if (!confirmedContext || confirmedContext.error || confirmedContext.date !== operationDate || confirmedContext.medium !== operationMedium) {
                global.OasisState.set({
                    statusMain: "Error",
                    queue: "-",
                    lastAction: "No se pudo sincronizar " + operationMedium + " / " + operationDate + " antes de " + statusLabel + ".",
                    operation: {operationId: "", operationType: operationType, status: "failed", medium: operationMedium, workingDate: operationDate, message: "Contexto de host no confirmado"}
                });
                return;
            }
            var dispatchEdition = function () {
                start(action, total, initials, function (result) {
                    var response = result || {};
                    if (response.status === "failed") {
                        global.OasisState.set({operation: {operationId: response.ticket || "", operationType: operationType, status: "failed", medium: operationMedium, workingDate: operationDate, message: response.reason || "Error al iniciar la operaci\u00F3n"}});
                        global.OasisState.set({statusMain: "Error", queue: "-", lastAction: response.reason || response.ticket || "Error al iniciar la operaci\u00F3n"});
                        return;
                    }
                    global.OasisState.set({operation: {operationId: response.ticket || "", operationType: operationType, status: response.status || "queued", medium: operationMedium, workingDate: operationDate}});
                    global.OasisState.set({statusMain: response.status === "running" ? (isAdjust ? "Ajustando paginas" : "Creando edici\u00F3n") : (isAdjust ? "Preparando ajuste" : "Preparando edici\u00F3n"), queue: response.status || "queued", lastAction: response.ticket || response.reason || statusLabel});
                    vigilarCrearEdicion();
                });
            };
            // Crear puede bloquear InDesign: dejar un turno de pintura con el aviso visible.
            // El contexto ya está confirmado y fecha/medio están bloqueados por la operación queued.
            if (isAdjust) dispatchEdition();
            else global.setTimeout(dispatchEdition, 50);
        });
    }

    function abrirTotalEdicionDesdeCEP(action) {
        var current = global.OasisState.get();
        var fallback = current.context && current.context.editionPageCount ? current.context.editionPageCount : 32;
        pendingEditionFlow.action = action;
        global.OasisBridge.getEditionDialogDefaults(function (result) {
            var response = result || {};
            var total = action === "NUEVA" ? Number(response.createTotal || 32) : Number(response.adjustTotal || fallback);
            global.OasisUI.openEditionTotal(action, total, action === "NUEVA" ? 0 : fallback);
        });
    }

    function prepararCrearEdicion() {
        var current = global.OasisState.get();
        createDiagnostic("createHandlerEntered", "pendingEditionIntent=" + String(!!pendingEditionFlow) + " contextRefreshing=" + String(current.contextRefreshing === true) + " editionCreated=" + String(current.editionCreated === true) + " workingDate=" + current.workingDate + " medium=" + current.medium + " " + createContextDiagnostic(current));
        createDiagnostic("createClick", "date=" + current.workingDate + " medium=" + current.medium);
        if (contextMatchesCurrent(current) && current.contextRefreshing !== true && current.contextStatus !== "consulting") {
            createDiagnostic("createContextValid", "true " + createContextDiagnostic(current));
            createDiagnostic("createEditionCreated", String(current.editionCreated === true));
            if (current.editionCreated === true) {
                createDiagnostic("createEarlyReturnReason", "editionCreated=true");
                return;
            }
            pendingCreateOpen = false;
            abrirCrearModalDesdeContext(current);
            return;
        }
        createDiagnostic("createContextValid", "false " + createContextDiagnostic(current));
        pendingCreateOpen = true;
        createDiagnostic("createNeedsRefresh", String(current.contextRefreshing !== true));
        if (current.contextRefreshing !== true) {
            refreshContext();
            return;
        }
        createDiagnostic("createEarlyReturnReason", "contextRefreshing=true; waiting-current-refresh");
    }

    function abrirCrearModalDesdeContext(snapshot) {
        var context = snapshot.context || {};
        var total = context.createTotalDefault !== undefined ? context.createTotalDefault : 32;
        var initials = context.initialsDefault !== undefined ? context.initialsDefault : "JV";
        pendingEditionFlow = {kind: "crearEdicion", action: "NUEVA"};
        createDiagnostic("createModalOpened", "total=" + total);
        global.OasisState.set({contextRefreshing: false, contextStatus: "idle", statusMain: "Listo", queue: "-"});
        global.OasisUI.openCreateStep(String(snapshot.medium || "ED") + " \u00B7 " + formatDate(snapshot.workingDate), total, initials);
    }

    function prepararAjustarEdicion() {
        var current = global.OasisState.get();
        if (current.contextRefreshing || !current.context || current.context.date !== current.workingDate || current.context.medium !== current.medium) {
            refreshContext(function () { prepararAjustarEdicion(); });
            return;
        }
        pendingEditionFlow = {kind: "ajustarEdicion", action: ""};
        global.OasisUI.openEditionChoice(current.context.editionPageCount || 0);
    }

    function cancelarModalEdicion() {
        createDiagnostic("modalCancel", "pendingEditionIntent=" + String(!!pendingEditionFlow) + " pendingCreateOpen=" + String(pendingCreateOpen));
        pendingEditionFlow = null;
        pendingCreateOpen = false;
        global.OasisUI.closeModal();
        global.OasisState.set({contextRefreshing: false, contextStatus: "idle"});
    }

    function elegirAccionEdicion(action) {
        if (!pendingEditionFlow) return;
        abrirTotalEdicionDesdeCEP(action);
    }

    function validarTotalEdicion(value) {
        var clean = String(value || "").replace(/^\s+|\s+$/g, "");
        var total = Number(clean);
        if (!clean || isNaN(total) || total < 1 || total !== Math.floor(total)) {
            global.OasisUI.setModalError("Indica un n\u00FAmero entero mayor que cero.");
            return null;
        }
        return total;
    }

    function normalizarInicialesEdicion(value) {
        var clean = String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "");
        clean = clean.replace(/[\\\/:\*\?"<>\|]/g, "-");
        return clean.replace(/\s+/g, " ");
    }

    function continuarCrearEdicion(totalValue, initialsValue) {
        var total = validarTotalEdicion(totalValue);
        var initials = normalizarInicialesEdicion(initialsValue);
        if (total === null) {
            global.OasisUI.setCreateError("Indica un n\u00FAmero entero mayor que cero.");
            return;
        }
        if (initials === "") {
            global.OasisUI.setCreateError("Las iniciales no pueden estar vac\u00EDas.");
            return;
        }
        pendingEditionFlow.total = total;
        pendingEditionFlow.initials = initials;
        global.OasisUI.openCreateConfirmation(
            String(global.OasisState.get().medium || "ED") + " \u00B7 " + formatDate(global.OasisState.get().workingDate) + "\n" +
            String(total) + " p\u00E1ginas \u00B7 " + initials
        );
    }

    function continuarModalEdicion(value) {
        var total;
        if (!pendingEditionFlow || !pendingEditionFlow.action) return;
        total = validarTotalEdicion(value);
        if (total === null) return;
        iniciarEdicionDesdeCEP(pendingEditionFlow.kind, pendingEditionFlow.action, total);
    }

    function volverModalEdicion() {
        if (!pendingEditionFlow || pendingEditionFlow.kind !== "ajustarEdicion") return;
        pendingEditionFlow.action = "";
        global.OasisUI.openEditionChoice((global.OasisState.get().context || {}).editionPageCount || 0);
    }

    function volverCrearEdicion() {
        if (!pendingEditionFlow || pendingEditionFlow.kind !== "crearEdicion") return;
        global.OasisUI.openCreateStep(
            String(global.OasisState.get().medium || "ED") + " \u00B7 " + formatDate(global.OasisState.get().workingDate),
            pendingEditionFlow.total,
            pendingEditionFlow.initials
        );
    }

    function confirmarCrearEdicion() {
        if (!pendingEditionFlow || pendingEditionFlow.kind !== "crearEdicion") return;
        iniciarEdicionDesdeCEP("crearEdicion", "NUEVA", pendingEditionFlow.total, pendingEditionFlow.initials);
    }

    function dispatchProbe() {
        global.OasisState.set({statusMain: "Preparando", queue: "Motor ocupado", lastAction: "Dispatch probe"});
        global.OasisBridge.startDispatchProbe(function (result) {
            var response = result || {};
            global.OasisState.set({
                statusMain: response.status === "failed" ? "No disponible" : "En cola",
                queue: response.status || "queued",
                lastAction: response.reason || response.ticket || "Dispatch probe"
            });
            vigilarCrearEdicion();
        });
    }

    function construirDiagnosticoPostTask(task) {
        var main = task && task.dispatchMain ? task.dispatchMain : {};
        var close = task && task.postTasks && task.postTasks.postClose ? task.postTasks.postClose : {};
        var cleanup = task && task.postTasks && task.postTasks.postCleanup ? task.postTasks.postCleanup : {};
        var contextState = global.OasisState.get();
        return "context: status=" + (contextState.contextStatus || (contextState.contextRefreshing ? "consulting" : "idle")) + " refreshing=" + contextState.contextRefreshing + " | operation: status=" + (task && task.status || "idle") + " error=" + (task && task.error || "") + " message=" + (task && task.message || "") + " failedBy=" + (task && task.failedBy || "") +
            " | dispatchMain: onIdleEntered=" + main.onIdleEntered + " dispatchCalled=" + main.dispatchCalled + " resultPostProcessing=" + main.resultPostProcessing + " statusAfterDispatch=" + main.statusAfterDispatch +
            " | postClose: scheduleAttempted=" + close.scheduleAttempted + " taskCreated=" + close.taskCreated + " taskName=" + close.taskName + " listenerAdded=" + close.listenerAdded + " onIdleEntered=" + close.onIdleEntered + " closeRequested=" + close.closeRequested + " closeException=" + close.closeException + " cleanupScheduled=" + close.cleanupScheduled +
            " | postCleanup: scheduleAttempted=" + cleanup.scheduleAttempted + " taskCreated=" + cleanup.taskCreated + " taskName=" + cleanup.taskName + " listenerAdded=" + cleanup.listenerAdded + " onIdleEntered=" + cleanup.onIdleEntered + " templateStillOpen=" + cleanup.templateStillOpen + " moveStarted=" + cleanup.moveStarted + " moveFinished=" + cleanup.moveFinished + " moveError=" + cleanup.moveError;
    }

    function vigilarCrearEdicion() {
        if (editionWatchPending) return;
        if (editionWatchTimer !== null) {
            global.clearTimeout(editionWatchTimer);
            editionWatchTimer = null;
        }
        editionWatchPending = true;
        global.OasisBridge.getEditionTask(function (task) {
            editionWatchPending = false;
            var dispatchDiagnostic = task ? construirDiagnosticoPostTask(task) : "";
            if (task && (task.status === "queued" || task.status === "running" || task.status === "cancelling")) {
                task.stale = task.lastHeartbeat > 0 && (new Date().getTime() - task.lastHeartbeat) > 30000;
                if (task.stale && !task.message) task.message = "La operación está tardando más de lo esperado.";
            }
            if (!task || task.status === "queued" || task.status === "running" || task.status === "cancelling" || task.status === "post-closing" || task.status === "post-processing") {
                global.OasisState.set({
                    statusMain: task && task.status === "cancelling" ? "Cancelando" : (task && (task.status === "post-closing" || task.status === "post-processing") ? "Finalizando edición" : (task && task.status === "running" ? "Creando edición" : "Preparando edición")),
                    queue: task && task.status ? task.status : "queued",
                    lastAction: task && task.progressTotal ? task.message + " · " + task.progressCurrent + " / " + task.progressTotal : (task && task.message ? task.message : global.OasisState.get().lastAction),
                    dispatchDiagnostic: dispatchDiagnostic,
                    operation: task
                });
                editionWatchTimer = global.setTimeout(function () {
                    editionWatchTimer = null;
                    vigilarCrearEdicion();
                }, 500);
                return;
            }

            if (task.status === "failed") {
                var taskResult = null;
                try { taskResult = JSON.parse(String(task.result || "")); } catch (errorConflictResult) {}
                if (taskResult && taskResult.ok === true) {
                    global.OasisState.set({statusMain: "Listo", queue: "-", lastAction: taskResult.mode === "EXISTING" ? "Edici\u00F3n actualizada" : "Edici\u00F3n creada", dispatchDiagnostic: dispatchDiagnostic, operation: {operationId: task.operationId || "", operationType: task.operationType || "crearEdicion", status: "completed", message: taskResult.mode === "EXISTING" ? "Edici\u00F3n actualizada" : "Edici\u00F3n creada"}});
                    refreshContext();
                    return;
                }
                if (taskResult && (taskResult.editionCreated === true || taskResult.editionCreated === false)) {
                    var taskReason = taskResult.reason == null ? "" : String(taskResult.reason);
                    var hasTaskReason = taskReason.replace(/^\s+|\s+$/g, "") !== "";
                    var currentContext = global.OasisState.get().context || {};
                    var failedAdjustForSeriesMismatch = (task.operationType === "ajustarEdicion" || task.kind === "ajustarEdicion") && !!currentContext.editionSeries && currentContext.editionSeriesMatchesContext === false;
                    global.OasisState.set({statusMain: failedAdjustForSeriesMismatch ? "Rechazado" : "Listo", queue: "-", lastAction: failedAdjustForSeriesMismatch ? "Serie no coincide" : (hasTaskReason ? taskReason : (taskResult.editionCreated ? "La edición ya existe" : "La edición aún no está creada")), dispatchDiagnostic: dispatchDiagnostic, operation: task});
                    refreshContext();
                    return;
                }
                global.OasisState.set({
                    statusMain: "Error",
                    queue: "-",
                    lastAction: task.error || task.result || task.status,
                    dispatchDiagnostic: dispatchDiagnostic,
                    operation: task
                });
                return;
            }

            if (task.status === "cancelled") {
                task.message = "Operaci\u00F3n cancelada por el usuario";
                task.message = "Operación cancelada por el usuario";
                global.OasisState.set({statusMain: "Cancelado", queue: "-", lastAction: task.message || "Operación cancelada", dispatchDiagnostic: dispatchDiagnostic, operation: task});
                refreshContext();
                return;
            }

            if (task.status === "completed" && task.kind !== "dispatchProbe") {
                var completedResult = null;
                try { completedResult = JSON.parse(String(task.result || "")); } catch (errorCompletedResult) {}
                global.OasisState.set({statusMain: "Listo", queue: "-", dispatchDiagnostic: dispatchDiagnostic, lastAction: completedResult && completedResult.mode === "EXISTING" ? "Edici\u00F3n actualizada" : "Edici\u00F3n creada", operation: {operationId: task.operationId || "", operationType: task.operationType || "crearEdicion", status: "completed", message: completedResult && completedResult.mode === "EXISTING" ? "Edici\u00F3n actualizada" : "Edici\u00F3n creada"}});
                refreshContext();
                return;
                global.OasisBridge.getContext(function (context) {
                    var result = null;
                    try { result = JSON.parse(String(task.result || "")); } catch (errorTaskResult) {}
                    applyContext(context);
                    global.OasisState.set({
                        statusMain: "Listo",
                        queue: "-",
                        dispatchDiagnostic: dispatchDiagnostic,
                    lastAction: result && result.mode === "EXISTING" ? "Edición actualizada" : "Edición creada",
                    operation: {status: "completed"}
                    });
                });
                return;
            }

            global.OasisState.set({
                statusMain: task.status === "completed" ? "Listo" : "Error",
                queue: "-",
                lastAction: task.error || task.result || task.status,
                    dispatchDiagnostic: dispatchDiagnostic,
                    operation: task
            });
        });
    }

    function onMedium(medium) {
        var current = global.OasisState.get();
        var requestGeneration;
        if (editionOperationIsLocked(current)) return;
        pendingCreateOpen = false;
        contextGeneration += 1;
        requestGeneration = contextGeneration;
        createDiagnostic("mediumChange", "to=" + medium + " generation=" + contextGeneration);
        global.OasisState.set({
            medium: medium,
            statusMain: "Consultando",
            context: null,
            contextRefreshing: true,
            contextStatus: "consulting",
            editionCreated: false,
            categories: [],
            selectedDestination: "Edición",
            lastAction: "Medio " + medium
        });
        global.OasisBridge.setContext(current.workingDate, medium, function (context) {
            var latest = global.OasisState.get();
            if (requestGeneration !== contextGeneration || latest.workingDate !== current.workingDate || latest.medium !== medium) return;
            refreshContext(function () { refreshStatus(); });
        });
    }

    function onDateChange(value) {
        var current = global.OasisState.get();
        var parts = String(value || "").replace(/^\s+|\s+$/g, "").split("/");
        var iso;
        var date;
        var requestGeneration;
        if (editionOperationIsLocked(current)) return;
        pendingCreateOpen = false;
        if (parts.length !== 3 || !/^\d{2}$/.test(parts[0]) || !/^\d{2}$/.test(parts[1]) || !/^\d{4}$/.test(parts[2])) {
            restoreWorkingDate("Fecha invalida");
            return;
        }
        iso = parts[2] + "-" + parts[1] + "-" + parts[0];
        date = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
        if (date.getFullYear() !== Number(parts[2]) || date.getMonth() !== Number(parts[1]) - 1 || date.getDate() !== Number(parts[0])) {
            restoreWorkingDate("Fecha invalida");
            return;
        }
        contextGeneration += 1;
        requestGeneration = contextGeneration;
        createDiagnostic("dateChange", "to=" + iso + " generation=" + contextGeneration);
        global.OasisState.set({
            workingDate: iso,
            statusMain: "Consultando",
            context: null,
            contextRefreshing: true,
            contextStatus: "consulting",
            editionCreated: false,
            categories: [],
            selectedDestination: "Edición"
        });
        global.OasisBridge.setContext(iso, global.OasisState.get().medium, function (context) {
            var latest = global.OasisState.get();
            if (requestGeneration !== contextGeneration || latest.workingDate !== iso || latest.medium !== current.medium) return;
            refreshContext(function () { refreshStatus(); });
        });
    }

    function restoreWorkingDate(message) {
        global.OasisState.set({lastAction: message, statusMain: "Listo"});
    }

    function refreshContext(callback) {
        var current = global.OasisState.get();
        var expected = current.workingDate;
        var expectedMedium = current.medium;
        var requestGeneration = ++contextGeneration;
        global.OasisState.set({contextRefreshing: true, contextStatus: "consulting"});
        global.OasisBridge.getContext(function (context) {
            var latest = global.OasisState.get();
            if (requestGeneration !== contextGeneration || latest.workingDate !== expected || latest.medium !== expectedMedium) {
                createDiagnostic("createRefreshReturned", "stale");
                return;
            }
            if (!context || context.date !== expected || context.medium !== expectedMedium) {
                global.OasisState.set({contextRefreshing: false, contextStatus: "idle", statusMain: "Error de contexto"});
                pendingCreateOpen = false;
                createDiagnostic("createRefreshReturned", "invalid");
                return;
            }
            if (!applyContext(context, true, requestGeneration)) return;
            createDiagnostic("createRefreshReturned", "current");
            createDiagnostic("createEditionCreated", String(context.editionCreated === true));
            if (callback) callback(context);
            if (pendingCreateOpen) {
                pendingCreateOpen = false;
                if (context.editionCreated !== true) abrirCrearModalDesdeContext(global.OasisState.get());
            }
        });
    }

    function abrirCarpeta() {
        global.OasisBridge.openEditionFolder(function (result) {
            var response = result;
            global.OasisState.set({
                statusMain: response && response.ok ? "Listo" : "No disponible",
                lastAction: response && response.message ? response.message : result
            });
        });
    }

    function diagnosticarPlantilla() {
        var current = global.OasisState.get();
        global.OasisBridge.resolveEditionTemplate(current.workingDate, function (result) {
            var response = result || {};
            global.OasisState.set({
                statusMain: response.ok ? "Plantilla localizada" : "Plantilla no resuelta",
                lastAction: response.ok ? response.source + ": " + response.path : response.reason || "Sin diagnóstico"
            });
        });
    }

    function applyContext(result, preserveStatus, requestGeneration) {
        var context = result;
        var current = global.OasisState.get();
        if (requestGeneration !== undefined && requestGeneration !== null && requestGeneration !== contextGeneration) {
            createDiagnostic("contextApplied", "stale");
            return false;
        }
        if (!context || !context.date) {
            global.OasisState.set({statusMain: "Error de contexto"});
            createDiagnostic("contextApplied", "invalid");
            return false;
        }
        if (!contextResponseIsCurrent(context, current.workingDate, current.medium, requestGeneration)) {
            createDiagnostic("contextApplied", "stale");
            return false;
        }
        global.OasisState.set({
            context: context,
            editionCreated: context.editionCreated === true,
            photosStatus: context.photosExists ? "Fotos encontradas" : "Fotos no encontradas",
            editionStatus: context.editionCreated === true ? "Edici\u00f3n creada" : "Edici\u00f3n sin crear",
            categories: context.categories instanceof Array ? context.categories : [],
            selectedDestination: "Edición",
            statusMain: preserveStatus ? current.statusMain : "Listo",
            contextRefreshing: false,
            contextStatus: "idle",
            activeEditionPage: context.activeEditionPage
        });
        createDiagnostic("contextApplied", "" + createContextDiagnostic(global.OasisState.get()) + " snapshotEditionCreated=" + String(context.editionCreated === true));
        return true;
    }

    function destinationExists(context, relativePath) {
        var categories;
        var i;

        if (relativePath === "Edición") return true;
        categories = context && context.categories instanceof Array ? context.categories : [];
        for (i = 0; i < categories.length; i += 1) {
            if (categories[i].relativePath === relativePath) return true;
        }
        return false;
    }

    function applyDestinationContext(context, preferredDestination, expectedDate, expectedMedium, requestGeneration, preservedStatusMain) {
        if (!contextResponseIsCurrent(context, expectedDate, expectedMedium, requestGeneration)) return false;
        var selectedDestination = destinationExists(context, preferredDestination) ? preferredDestination : "Edición";

        global.OasisState.set({
            context: context,
            editionCreated: context.editionCreated === true,
            photosStatus: context.photosExists ? "Fotos encontradas" : "Fotos no encontradas",
            editionStatus: context.editionCreated === true ? "Edición creada" : "Edición sin crear",
            categories: context.categories instanceof Array ? context.categories : [],
            selectedDestination: selectedDestination,
            statusMain: preservedStatusMain || "Listo",
            activeEditionPage: context.activeEditionPage
        });
        return true;
    }

    function actualizarDestinos(preferredDestination, preservedFeedback) {
        var current = global.OasisState.get();
        var destination = typeof preferredDestination === "string" ? preferredDestination : (current.selectedDestination || "Edición");
        var expectedDate = current.workingDate;
        var expectedMedium = current.medium;
        var requestGeneration = contextGeneration;

        if (!preservedFeedback) global.OasisState.set({statusMain: "Consultando", lastAction: "Actualizando carpetas"});
        global.OasisBridge.getPhotoDestinations(function (context) {
            var latest = global.OasisState.get();
            if (requestGeneration !== contextGeneration || latest.workingDate !== expectedDate || latest.medium !== expectedMedium) return;
            if (preservedFeedback && preservedFeedback.imageJobs &&
                latest.imageJobs && latest.imageJobs.hasPending === true &&
                preservedFeedback.imageJobs.hasPending !== true) return;
            if (!context || !context.date) {
                global.OasisState.set(preservedFeedback || {statusMain: "Error de contexto", lastAction: "No se pudieron actualizar las carpetas"});
                return;
            }
            if (!applyDestinationContext(context, destination, expectedDate, expectedMedium, requestGeneration, preservedFeedback && preservedFeedback.statusMain)) return;
            global.OasisState.set(preservedFeedback || {lastAction: "Carpetas actualizadas"});
        });
    }

    function nuevaCategoria() {
        var current;
        var name;
        var expectedDate;
        var expectedMedium;
        var requestGeneration;
        current = global.OasisState.get();
        expectedDate = current.workingDate;
        expectedMedium = current.medium;
        requestGeneration = contextGeneration;
        name = current.medium === "LM" ? "TRATADAS" : global.prompt("Nombre de la nueva carpeta:", "");
        if (name === null) return;
        global.OasisBridge.createPhotoCategory(name, current.selectedDestination, function (result) {
            var response = result;
            if (!response || response.ok !== true) {
                global.OasisState.set({statusMain: "No creada", lastAction: response && response.error ? response.error : result});
                return;
            }
            global.OasisBridge.getPhotoDestinations(function (context) {
                if (!context || !context.date) context = response.context;
                if (context && context.date) {
                    if (!applyDestinationContext(context, response.relativePath, expectedDate, expectedMedium, requestGeneration)) return;
                    global.OasisState.set({lastAction: current.medium === "LM" ? (response.alreadyExists ? "TRATADAS ya existe" : "TRATADAS creada") : "Categoría creada"});
                } else {
                    global.OasisState.set({statusMain: "Error de contexto", lastAction: current.medium === "LM" ? "TRATADAS resuelta, contexto no actualizado" : "Categoría creada, destinos no actualizados"});
                }
            });
        });
    }

    function onDestinationChange(value) {
        global.OasisState.set({selectedDestination: value, lastAction: "Destino " + value});
    }

    function relativePathIsValid(relativePath) {
        var segments;
        var i;
        var segment;

        if (relativePath === "Edición") return true;
        if (typeof relativePath !== "string" || !relativePath) return false;
        if (/^[\\\/]/.test(relativePath) || /^[A-Za-z]:/.test(relativePath) || /[\\]/.test(relativePath)) return false;
        segments = relativePath.split("/");
        for (i = 0; i < segments.length; i += 1) {
            segment = segments[i];
            if (!segment || segment === "." || segment === ".." || /[\\\/\:\*\?"<>\|\x00-\x1F]/.test(segment) || /[\. ]$/.test(segment)) return false;
        }
        return true;
    }

    function abrirDestinoFotografico() {
        var current = global.OasisState.get();
        var relativePath = current.selectedDestination || "Edición";
        var context = current.context || {};

        if (!current.workingDate || !/^\d{4}-\d{2}-\d{2}$/.test(current.workingDate)) {
            global.OasisState.set({statusMain: "No disponible", lastAction: "Fecha de trabajo no válida"});
            return;
        }
        if (context.photosExists !== true || !relativePathIsValid(relativePath) || !destinationExists(context, relativePath)) {
            var unavailableFeedback = {statusMain: "No disponible", lastAction: "Carpeta seleccionada no disponible"};
            global.OasisState.set(unavailableFeedback);
            actualizarDestinos(relativePath, unavailableFeedback);
            return;
        }
        global.OasisBridge.openPhotoDestination(current.workingDate, current.medium, relativePath, function (result) {
            if (result && result.ok) {
                global.OasisState.set({statusMain: "Listo", lastAction: "Carpeta seleccionada abierta"});
                return;
            }
            var openErrorFeedback = {statusMain: "No disponible", lastAction: result && result.error ? result.error : "Carpeta seleccionada no disponible"};
            global.OasisState.set(openErrorFeedback);
            actualizarDestinos(relativePath, openErrorFeedback);
        });
    }

    function applyImageCancellationState(result) {
        if (!result || result.ok !== true || !result.imageCancellation) return;
        var patch = {imageCancellation: result.imageCancellation, assignmentsMotorBusy: result.imageCancellation.busy === true};
        if (result.qf) {
            patch.qf = result.qf;
            if (global.OasisState.get().qfFeedbackActive === true && Number(result.qf.count || 0) > 0) {
                patch.queue = String(result.qf.ready || 0) + "/" + String(result.qf.count);
            }
        }
        var current = global.OasisState.get();
        var key;
        for (key in patch) {
            if (patch.hasOwnProperty(key) && JSON.stringify(patch[key]) !== JSON.stringify(current[key])) {
                global.OasisState.set(patch);
                break;
            }
        }
    }

    function refreshImageCancellationState(callback) {
        global.OasisBridge.getImageJobsState(function (result) {
            applyImageCancellationState(result);
            if (callback) callback(result);
        });
    }

    function getImageCancellationFeedback(outcome) {
        if (outcome === "cancelRequested") return {statusMain: "Cancelando…", lastAction: "Cancelando operación…"};
        if (outcome === "photoCancelled") return {statusMain: "Cancelado", lastAction: "Operación cancelada."};
        if (outcome === "qfCancelled") return {statusMain: "Cancelado", lastAction: "Quitar fondo cancelado"};
        if (outcome === "blockedBusy") return {statusMain: "Rechazado", lastAction: "OasisPressTools está ocupado"};
        if (outcome === "nothingToCancel") return {statusMain: "Listo", lastAction: "No hay una operación de fotografía activa."};
        return {statusMain: "Listo", lastAction: "Cancelación omitida"};
    }

    function cancelImageJobs() {
        var current = global.OasisState.get();
        if (current.imageCancellationInFlight === true) return;
        global.OasisState.set({imageCancellationInFlight: true, statusMain: "Cancelando…", lastAction: "Cancelando operación…"});
        global.OasisBridge.startCommand("cancelarTrabajosImagen", function (rawResult) {
            global.OasisState.set({lastRawResult: rawResult});
            var result = null;
            try { result = JSON.parse(String(rawResult || "")); } catch (errorCancelResult) {}
            if (result && result.after) global.OasisState.set({imageCancellation: result.after});
            refreshImageCancellationState(function (jobsResult) {
                var pending = !!(jobsResult && jobsResult.imageCancellation && Number(jobsResult.imageCancellation.cancelPending || 0) > 0);
                global.OasisState.set({imageCancellationInFlight: pending});
                if (jobsResult && jobsResult.ok === true && jobsResult.photos &&
                    (Number(jobsResult.photos.total || 0) > 0)) {
                    // Mantener APP.jobs como fuente de verdad tras cancelar.
                    global.OasisState.set(getImageJobsFeedback(jobsResult.photos, jobsResult.hasPending === true));
                }
                if (result && result.ok === true) {
                    global.OasisState.set(getImageCancellationFeedback(pending ? "cancelRequested" : (result.outcome === "cancelRequested" ? "photoCancelled" : result.outcome)));
                    if (pending) startImageJobsWatch();
                    else if (jobsResult && jobsResult.hasPending !== true && !(jobsResult.imageCancellation && jobsResult.imageCancellation.bnActive)) stopImageJobsWatch();
                } else {
                    global.OasisState.set({imageCancellationInFlight: false});
                    global.OasisState.set({statusMain: "Error", lastAction: "No se pudo cancelar el trabajo de imagen"});
                }
            });
        });
    }

    function getImageJobsFeedback(photos, hasPending) {
        var jobs = photos || {};
        var status = String(jobs.latestStatus || "IDLE").toUpperCase();
        var pending = hasPending === true || jobs.hasPending === true || Number(jobs.pending || 0) > 0;
        var total = Number(jobs.totalRelevant || jobs.total || 0);
        var current = Number(jobs.current || 0);
        var detail = String(jobs.latestMessage || "");
        var counter = "";
        var feedback = {
            statusMain: "Listo",
            queue: "-",
            lastAction: detail || "Sin trabajos fotográficos pendientes",
            imageJobs: jobs
        };

        jobs.hasPending = pending;
        if (total > 0 && current > 0) {
            counter = String(current) + "/" + String(total);
        }

        if (pending) {
            if (counter) feedback.queue = counter;
            if (status === "QUEUED") feedback.statusMain = "En cola";
            else if (status === "PREPARING") feedback.statusMain = "Preparando";
            else if (status === "RETOUCHING") feedback.statusMain = "Retocando";
            else feedback.statusMain = "Procesando";
            if (!detail) feedback.lastAction = status === "QUEUED" ? "Foto en cola" : (status === "PREPARING" ? "Preparando fotografía" : "Procesando fotografía");
            if (counter) feedback.lastAction += " · " + counter;
            return feedback;
        }

        if (status === "DONE") {
            feedback.statusMain = "Listo";
            feedback.lastAction = detail || "Foto colocada";
        } else if (status === "DONE_NO_FRAME") {
            feedback.statusMain = "Listo";
            feedback.lastAction = detail || "Foto procesada; no se pudo colocar en el marco";
        } else if (status === "ERROR") {
            feedback.statusMain = "Error";
            feedback.lastAction = detail || (jobs.recoveryAvailable ? "No se pudo copiar la foto; recuperación disponible" : "No se pudo completar la fotografía");
        } else if (status === "CANCELLED") {
            feedback.statusMain = "Cancelado";
            feedback.lastAction = detail || "Fotografía cancelada";
        }
        return feedback;
    }

    function stopImageJobsWatch() {
        imageJobsWatchActive = false;
        if (imageJobsWatchTimer !== null) {
            global.clearTimeout(imageJobsWatchTimer);
            imageJobsWatchTimer = null;
        }
    }

    function watchImageJobs() {
        if (!imageJobsWatchActive || imageJobsWatchPending) return;
        if (imageJobsWatchTimer !== null) {
            global.clearTimeout(imageJobsWatchTimer);
            imageJobsWatchTimer = null;
        }
        imageJobsWatchPending = true;
        global.OasisBridge.getImageJobsState(function (result) {
            var jobs;
            var feedback;
            imageJobsWatchPending = false;
            if (!imageJobsWatchActive) return;
            if (!result || result.ok !== true || !result.photos) {
                stopImageJobsWatch();
                global.OasisState.set({statusMain: "Error", queue: "-", lastAction: "No se pudo consultar el estado de Colocar foto"});
                captureVisualDiagnostic("photo-watch-error");
                return;
            }

            applyImageCancellationState(result);

            jobs = result.photos;
            jobs.hasPending = result.hasPending === true;
            feedback = getImageJobsFeedback(jobs, result.hasPending === true);
            var cancellation = result.imageCancellation || {};
            var wasCancelling = global.OasisState.get().imageCancellationInFlight === true;
            if (Number(cancellation.cancelPending || 0) > 0) {
                feedback = getImageCancellationFeedback("cancelRequested");
            } else if (wasCancelling) {
                feedback = getImageCancellationFeedback("photoCancelled");
                feedback.imageCancellationInFlight = false;
            } else if (cancellation.bnActive === true) {
                feedback = {statusMain: "Procesando", lastAction: "B/N en curso"};
            } else if (global.OasisState.get().lastAction === "B/N en curso") {
                feedback = {statusMain: "Listo", lastAction: "B/N terminado"};
            }
            global.OasisState.set(feedback);

            if (result.hasPending === true || cancellation.bnActive === true) {
                imageJobsWatchTimer = global.setTimeout(function () {
                    imageJobsWatchTimer = null;
                    watchImageJobs();
                }, IMAGE_JOBS_POLL_MS);
                return;
            }
            stopImageJobsWatch();
            actualizarDestinos(global.OasisState.get().selectedDestination, feedback);
            captureVisualDiagnostic("photo-watch-complete", jobs.latestStatus);
        });
    }

    function startImageJobsWatch() {
        stopImageJobsWatch();
        imageJobsWatchActive = true;
        watchImageJobs();
    }

    function colocarFoto() {
        var current = global.OasisState.get();
        global.OasisState.set({statusMain: "Preparando", lastAction: "Colocar foto"});
        global.OasisBridge.openPhotoAction(current.selectedDestination, current.medium, function (result) {
            captureVisualDiagnostic("photo-command-returned", result && result.ok ? "ok" : "unavailable");
            if (result && result.ok && (result.launched === true || result.hasPending === true)) {
                global.OasisState.set({
                    statusMain: "En cola",
                    queue: "-",
                    lastAction: "Trabajo fotográfico iniciado",
                    imageJobs: {hasPending: true, latestStatus: "QUEUED", pending: 1}
                });
                startImageJobsWatch();
                return;
            }
            if (result && result.ok) {
                global.OasisState.set({statusMain: "Listo", queue: "-", lastAction: "No se añadió ninguna foto"});
                return;
            }
            global.OasisState.set({
                statusMain: "No disponible",
                queue: "-",
                lastAction: result && result.error ? result.error : "No se pudo resolver el destino fotográfico"
            });
        });
    }

    function boot() {
        global.OasisUI.init({
            action: onAction,
            dateChange: onDateChange,
            mediumChange: onMedium,
            nuevaCategoria: nuevaCategoria,
            destinationChange: onDestinationChange,
            modalChoice: elegirAccionEdicion,
            modalContinue: continuarModalEdicion,
            modalCreateContinue: continuarCrearEdicion,
            modalBack: volverModalEdicion,
            modalConfirmBack: volverCrearEdicion,
            modalConfirmCreate: confirmarCrearEdicion,
            modalCancel: cancelarModalEdicion
        });

        var initialDate;
        global.OasisState.subscribe(global.OasisUI.render);
        if (global.OasisTools) global.OasisTools.init();
        initialDate = global.OasisState.get().workingDate;
        if (!isValidWorkingDate(initialDate)) initialDate = tomorrowValue();
        onDateChange(formatDate(initialDate));
        ping();
        if (!idleHidden()) scheduleIdle(2000, refreshActiveEditionPage);
    }

    boot();
}(window));
