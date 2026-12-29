export const projects = [
  {
    "id": "revisor",
    "title": "Revisor Editorial IA",
    "version": "InCopy · Beta Glasses / BETA Release",
    "repo": "revisor-editorial-ia",
    "pre": "source:",
    "root": "clients/incopy/",
    "ui": "index.html",
    "css": [
      "css/style.css",
      "css/style-cep5.css",
      "css/arcade.css",
      "css/arcade-loading-integration.css"
    ],
    "shape": "Panel CEP original",
    "description": "Interfaz original de la beta Glasses: preparación y avisos, extracción editorial, revisión IA por áreas, corrección y conciliación, verificación factual, propuestas de redacción, asistente y Arcade.",
    "actions": [
      {
        "key": "btnReviewAI",
        "title": "Revisar con IA",
        "stage": "home",
        "mode": "normal",
        "flow": "Evento CEP → preparación y alcance → extracción por unidades/roles → normalización → petición HTTP al backend BETA Release.",
        "steps": [
          {
            "label": "Disparador CEP",
            "path": "clients/incopy/js/main.js",
            "start": 3467,
            "end": 3498,
            "code": "        };\n\n        el(\"btnReviewAI\").onclick = function () {\n            traceReviewFlow(\"click Revisar de nuevo\", {});\n            prevalidateAndReview({\n                prevalidateMethod: \"prevalidateAI\",\n                reviewMethod: \"continueReviewAI\",\n                reviewTitle: \"Revisando con IA…\",\n                reviewMeta: \"Enviando contenido editorial y esperando respuesta de OpenAI\"\n            });\n        };\n\n        el(\"btnPrevalidationCorrect\").onclick = function () {\n            preparationOverlayMode = false;\n            pendingAIReview = null;\n            closePrevalidation();\n            renderHome(); setScreen(\"screenHome\");\n        };\n\n        el(\"btnPrevalidationContinue\").onclick = preparationContinuation;\n        el(\"btnCancelContinueReview\").onclick = cancelPreparationConfirmation;\n        el(\"btnConfirmContinueReview\").onclick = function () {\n            if (apiBusy || preparationLocalPending || !state || !state.reviewPreparation || !preparationConfirmationSnapshot) return;\n            var accepted = preparationConfirmationSnapshot;\n            if (accepted !== state.reviewPreparation.snapshotId) { cancelPreparationConfirmation(); toast(\"La preparación cambió. Comprueba los avisos antes de continuar.\"); return; }\n            el(\"btnConfirmContinueReview\").disabled = true;\n            el(\"btnCancelContinueReview\").disabled = true;\n            prevalidateAndReview(preparationReviewAction(), accepted);\n        };\n\n        el(\"btnPrev\").onclick = function () { moveIssue(-1); };\n        el(\"btnNext\").onclick = function () { moveIssue(1); };",
            "link": "excerpts/revisor/beta-glasses/main-js-3467.txt",
            "removed": 0
          },
          {
            "label": "Prevalidación",
            "path": "clients/incopy/js/main.js",
            "start": 3066,
            "end": 3107,
            "code": "    }\n\n    function prevalidateAndReview(action, acceptedSnapshot) {\n        traceReviewFlow(\"prevalidateAndReview enter\", {apiBusy: apiBusy, operationPending: operationPending, action: action && action.reviewMethod || \"\"});\n        if (apiBusy || operationPending) { traceReviewFlow(\"prevalidateAndReview early return\", {reason: apiBusy ? \"apiBusy\" : \"operationPending\"}); return; }\n        if (!state || state.analysisValid !== true || !state.reviewPreparation || state.reviewPreparation.ready !== true || state.reviewPreparation.areaDecision === \"pending\") {\n            traceReviewFlow(\"prevalidateAndReview early return\", {reason: \"analysis_or_preparation_not_ready\"});\n            maybeShowReviewPreparation();\n            toast(\"Completa la preparación de revisión antes de usar la IA.\");\n            return;\n        }\n        operationPending = true;\n        var operationEpoch = ++screenEpoch;\n        var analysisId = state.analysisOperationId;\n        traceReviewFlow(\"prevalidateAndReview operation created\", {operationId: analysisId, epoch: operationEpoch});\n        startClientPerformanceTrace(analysisId);\n        apiCall(\"analysisFresh\", [], function (freshError, freshRaw) {\n            if (operationEpoch !== screenEpoch) { traceReviewFlow(\"preparation callback discarded\", {reason: \"analysisFresh_epoch_changed\", operationId: analysisId, operationEpoch: operationEpoch}); return; }\n            if (freshError) {\n                traceReviewFlow(\"preparation failed\", {reason: \"analysisFresh_error\", message: freshError, operationId: analysisId});\n                operationPending = false;\n                setScreen(\"screenHome\");\n                toast(freshError);\n                return;\n            }\n            var freshness = parseHostJSON(freshRaw);\n            if (!freshness || freshness.ok !== true) {\n                traceReviewFlow(\"preparation failed\", {reason: \"analysisFresh_invalid_response\", operationId: analysisId});\n                operationPending = false;\n                setScreen(\"screenHome\");\n                toast(\"No se pudo comprobar el snapshot actual.\");\n                return;\n            }\n            if (freshness.fresh !== true) {\n                traceReviewFlow(\"preparation failed\", {reason: \"analysis_snapshot_stale\", operationId: analysisId});\n                operationPending = false;\n                if (holdReviewResults(state, \"stale\")) return;\n                if (state) {\n                    state.analysisValid = false;\n                    if (state.reviewPreparation) {\n                        state.reviewPreparation.ready = false;\n                        state.reviewPreparation.status = \"stale\";",
            "link": "excerpts/revisor/beta-glasses/main-js-3066.txt",
            "removed": 0
          },
          {
            "label": "Extracción de unidades",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 3490,
            "end": 3526,
            "code": "    }\n\n    function collectUnits(doc, allowedStoryMap) {\n        // 1) Camino estable, limitado al alcance asignado cuando exista.\n        var metadataUnits = collectMetadataUnits(\n            doc,\n            allowedStoryMap\n        );\n\n        // 2) Fallback solo dentro de Stories asignadas.\n        var fallbackUnits = collectFallbackUnits(\n            doc,\n            metadataUnits,\n            allowedStoryMap\n        );\n        var units = metadataUnits.slice(0);\n\n        for (var i = 0; i < fallbackUnits.length; i++) {\n            units.push(fallbackUnits[i]);\n        }\n\n        return units;\n    }\n\n    // ------------------------------------------------------------\n    // Clasificación editorial\n    // ------------------------------------------------------------\n\n    function fontHas(c, token) {\n        return lower(c.font).indexOf(lower(token)) >= 0;\n    }\n\n    function fontStyleHas(c, token) {\n        return lower(c.fontStyle).indexOf(lower(token)) >= 0;\n    }\n\n    function numericLikeWhitespace(ch) {",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-3490.txt",
            "removed": 0
          },
          {
            "label": "Clasificación editorial",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 4467,
            "end": 4503,
            "code": "    }\n\n    function classifyUnit(unit) {\n        if (unit.cls === \"BRIEFS_GROUP\" || unit.role === \"BREVES\") {\n            classifyBriefsUnit(unit);\n        } else {\n            classifyNormalUnit(unit);\n        }\n    }\n\n    // ------------------------------------------------------------\n    // Orden / reconstrucción\n    // ------------------------------------------------------------\n\n    var NORMAL_ORDER = {\n        LOCATOR: 10,\n        TITLE: 20,\n        DECK: 30,\n        LEAD: 40,\n        BODY: 50,\n        PLACEHOLDER: 55,\n        CAPTION: 60,\n        CREDIT: 65,\n        DATA_HEADER: 70,\n        DATA_VALUE: 70,\n        DATA_TEXT: 70,\n        POINT_HEADER: 73,\n        POINT_LABEL: 74,\n        POINT_TEXT: 75,\n        OTHER: 80,\n        AUTHOR: 90,\n        EMAIL: 91,\n        DROPCAP: 5\n    };\n\n    function spatialCompare(a, b) {\n        if (a.page !== b.page) return a.page - b.page;",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-4467.txt",
            "removed": 0
          },
          {
            "label": "Normalización",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 8396,
            "end": 8432,
            "code": "        }\n\n        function normalizeAnalysis(analysis) {\n            if (!analysis || !analysis.hasMetadata) {\n                return {\n                    hasMetadata: false,\n                    units: [],\n                    warnings: [],\n                    aiReviewText: \"\"\n                };\n            }\n\n            var outUnits = [];\n            var warnings = [];\n            var aiParts = [];\n\n            for (var u = 0; u < analysis.units.length; u++) {\n                var unit = analysis.units[u];\n                var comps = [];\n\n                for (var c = 0; c < unit.components.length; c++) {\n                    comps.push(cloneComponent(unit.components[c]));\n                }\n\n                /*\n                    v0.6.6:\n                    Las unidades virtuales SIN_METADATA no pasan por reglas de\n                    titulares/datos/breves. Se conservan tal cual para revisión.\n                */\n                if (\n                    unit.isFallback ||\n                    String(unit.role || \"\") === \"FALLBACK\" ||\n                    String(unit.type || \"\") === \"SIN_METADATA\"\n                ) {\n                    var fallbackUnit = {\n                        id: unit.id,\n                        name: unit.name,",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-8396.txt",
            "removed": 0
          },
          {
            "label": "Transporte y revisión IA",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 12038,
            "end": 12084,
            "code": "    };\n\n    EA.runRealAIReview = function () {\n        if (!EA.requireCurrentAnalysis()) return false;\n        if (EA.state.registrationStartPhase === \"uncertain\") {\n            alert(\"El registro de esta revisión sigue sin confirmar.\");\n            return false;\n        }\n        if (EA.state.reviewPreparation && EA.state.reviewPreparation.snapshotId && EA.state.reviewPreparation.ready !== true) return false;\n        if (!EA.hasReviewableEditorialContent()) {\n            alert(\"No hay contenido para revisar todavía. La unidad solo contiene texto de plantilla o campos vacíos.\", \"Revisor Editorial IA\");\n            return false;\n        }\n        var analysisId = EA.state.analysisOperationId;\n        EA.state.reviewSource = \"\";\n        EA.state.reviewIntegrity = null;\n        EA.operationSequence = (EA.operationSequence || 0) + 1;\n        EA.state.operationId = \"review-\" + new Date().getTime() + \"-\" + EA.operationSequence;\n        EA.ensurePerformanceTrace().reviewOperationId = EA.state.operationId;\n        if (\n            !EA.state.blocks ||\n            !EA.state.blocks.length\n        ) {\n            alert(\n                \"Primero actualiza la nota.\",\n                \"Revisor Editorial IA\"\n            );\n            return false;\n        }\n\n        /*\n            La llamada es pagada:\n            siempre revalidamos el usuario inmediatamente antes.\n        */\n        if (!EA.validateUser(false)) {\n            return false;\n        }\n\n        if (EA.reviewPreparationIsCurrent && !EA.reviewPreparationIsCurrent()) return false;\n        EA.refreshAllBlockTextsFromDocument();\n        EA.refreshEditorialStructure();\n        if (!EA.requireCurrentAnalysis(analysisId)) return false;\n        if (!EA.hasReviewableEditorialContent()) return false;\n        if (!EA.state.editorialAnalysis || EA.state.editorialAnalysis.hasMetadata !== true) EA.buildCombinedTexts(true);\n\n        var reviewText =\n            String(EA.state.reviewText || \"\");",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-12038.txt",
            "removed": 0
          },
          {
            "label": "Entrada HTTP",
            "path": "backend/beta-release/Code.gs",
            "start": 175,
            "end": 208,
            "code": "   ============================================================ */\n\nfunction doPost(e) {\n  try {\n    var data = leerBodyJSON_(e);\n    var action = normalizar_(data.action || \"\");\n\n    if (action === \"ping\") {\n      return responderJSON_({\n        ok: true,\n        service: REVISOR_BACKEND.service,\n        version: REVISOR_BACKEND.version,\n        timestamp: new Date().toISOString()\n      });\n    }\n\n    if (action === \"review\") {\n      return responderJSON_(revisarConIA_(data));\n    }\n\n    /*\n      Verificación factual BAJO DEMANDA.\n      Se mantiene únicamente por POST para no enviar el dato en la URL.\n      No forma parte de la revisión automática.\n    */\n    if (action === \"verifyfact\") {\n      return responderJSON_(verificarDatoConIA_(data));\n    }\n\n    if (action === \"recommendrewrite\") {\n      return responderJSON_(recomendarRedaccion_(data));\n    }\n\n    if (action === \"startreview\") {",
            "link": "excerpts/revisor/beta-glasses/Code-gs-175.txt",
            "removed": 0
          }
        ],
        "group": "Inicio"
      },
      {
        "key": "btnUpdateNote",
        "title": "Actualizar nota",
        "stage": "home",
        "mode": "normal",
        "flow": "Lee el documento y recupera el estado editorial para mantener vigente el análisis.",
        "steps": [
          {
            "label": "Actualizar desde CEP",
            "path": "clients/incopy/js/main.js",
            "start": 3435,
            "end": 3463,
            "code": "        el(\"btnChangeUser\").onclick = beginUserChange;\n\n        el(\"btnUpdateNote\").onclick = function () {\n            traceReviewFlow(\"click Actualizar nota\", {});\n            refreshCurrentNote();\n        };\n\n        if (el(\"pageProfileSelect\")) el(\"pageProfileSelect\").onchange = function () {\n            if (!state || !state.analysisOperationId) return;\n            var requestedProfile = String(el(\"pageProfileSelect\").value || \"NORMAL\");\n            var review = state;\n            var previousProfile = state.pageProfile || \"NORMAL\";\n            el(\"pageProfileSelect\").disabled = true;\n            apiCall(\"setPageProfile\", [state.analysisOperationId, requestedProfile], function (error, raw) {\n                if (error) {\n                    el(\"pageProfileSelect\").value = previousProfile;\n                    el(\"pageProfileSelect\").disabled = state.analysisValid !== true;\n                    toast(error);\n                    return;\n                }\n                var next = parseState(raw);\n                var accepted = confirmReviewUpdate(review, next);\n                if (accepted && hasReviewResults(review)) {\n                    review.pageProfile = next.pageProfile;\n                    review.pageProfileOptions = next.pageProfileOptions;\n                    accepted = applyStateSafely(JSON.stringify(review));\n                } else if (accepted) accepted = applyStateSafely(raw);\n                if (!accepted) {\n                    el(\"pageProfileSelect\").value = previousProfile;",
            "link": "excerpts/revisor/beta-glasses/main-js-3435.txt",
            "removed": 0
          },
          {
            "label": "Análisis del documento",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 6451,
            "end": 6494,
            "code": "        }\n\n        function analyzeDocument(docArg, allowedStoryMap) {\n            doc = docArg;\n\n            /* Recuperación virtual previa desde los TextFrames. */\n            buildEffectiveStoryMetaCache(docArg);\n\n            var units = collectUnits(docArg, allowedStoryMap);\n            var nearbyStoryCache = buildNearbyUntaggedStoryCache(docArg);\n            var outUnits = [];\n            var allComponents = [];\n            var reviewParts = [];\n            var diagnostics = [];\n            var warnings = [];\n\n            for (var i = 0; i < units.length; i++) {\n                var unit = units[i];\n                var result = reconstructUnit(unit);\n                var structured = unitStructuredText(unit, result);\n                var nearby = findNearbyUntaggedStories(unit, nearbyStoryCache);\n\n                var unitRec = {\n                    id: String(unit.id),\n                    name: String(unit.name || unit.id),\n                    cls: String(unit.cls || \"\"),\n                    role: String(unit.role || \"\"),\n                    type: String(result.type || \"NOTA\"),\n                    briefCount: Number(result.briefCount || 0),\n                    reconstructedText: String(result.text || \"\"),\n                    components: structured.components,\n                    nearbyUntagged: nearby,\n                    isFallback: !!unit.isFallback\n                };\n\n                outUnits.push(unitRec);\n                reviewParts.push(structured.text);\n\n                for (var c = 0; c < structured.components.length; c++) {\n                    allComponents.push(structured.components[c]);\n                }\n\n                diagnostics.push(\n                    \"===== \" + String(unit.name || unit.id).toUpperCase() + \" =====\\r\\r\" +",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-6451.txt",
            "removed": 0
          },
          {
            "label": "Vigencia editorial",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 1796,
            "end": 1835,
            "code": "    };\n\n    EA.refreshReviewMetadataStatus = function () {\n        var result = {\n            status: \"none\",\n            reviewedCount: 0,\n            currentCount: 0,\n            modifiedCount: 0,\n            missingCount: 0,\n            reviewId: \"\",\n            user: \"\",\n            date: \"\",\n            message: \"\"\n        };\n\n        if (!EA.state.blocks || !EA.state.blocks.length) {\n            result.message = \"Sin contenido cargado.\";\n            EA.state.reviewMetadata = result;\n            return result;\n        }\n\n        var K = EA.REVIEW_META;\n        var firstReviewId = \"\";\n        var firstUser = \"\";\n        var firstDate = \"\";\n\n        for (var i = 0; i < EA.state.blocks.length; i++) {\n            var story = EA.getStoryById(\n                EA.state.blocks[i].storyId\n            );\n\n            if (!story) {\n                result.missingCount++;\n                continue;\n            }\n\n            var storedHash =\n                EA.getReviewLabel(story, K.hash);\n\n            var status =",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-1796.txt",
            "removed": 0
          }
        ],
        "group": "Inicio"
      },
      {
        "key": "btnReadNotices",
        "title": "Preparar revisión / avisos",
        "stage": "preparation",
        "mode": "normal",
        "flow": "Prevalidación local → preparación persistente → identificación y navegación de desbordamientos → comprobación antes del envío.",
        "steps": [
          {
            "label": "Abrir avisos",
            "path": "clients/incopy/js/main.js",
            "start": 1020,
            "end": 1054,
            "code": "        if (count.overset) add(count.overset + (count.overset === 1 ? \" texto que no cabe en un cuadro.\" : \" textos que no caben en sus cuadros.\"));\n        if (count.provisional) add(count.provisional + (count.provisional === 1 ? \" texto por confirmar.\" : \" textos por confirmar.\"));\n        el(\"btnReadNotices\").onclick = function () {\n            if (!state || state.analysisValid !== true) { toast(\"El texto cambió. Actualiza la página para continuar.\"); return; }\n            var preparation = state.reviewPreparation || {};\n            if (preparation.ready !== true) showReviewPreparation();\n            else showPrevalidation(preparation.notices || [], null, preparation.hasReviewableContent);\n        };\n    }\n\n    function renderHome() {\n        if (!state) return;\n\n        renderHomeAssistant();\n        renderPageProfileSelector();\n        renderLocalNotices();\n\n        var stateBox = el(\"noteState\");\n\n        if (!state.hasDocument) {\n            el(\"documentStatusIconBox\").className = \"status-check neutral\";\n            el(\"documentStatusIcon\").src = \"icons/document-neutral.svg\";\n            el(\"documentStatusTitle\").textContent = \"No hay documento abierto\";\n            el(\"documentStatusMeta\").textContent = \"Abre una nota de InCopy.\";\n            el(\"btnReviewAI\").disabled = true;\n            el(\"btnUpdateNote\").disabled = false;\n            el(\"noteStateText\").textContent = \"Esperando documento.\";\n            stateBox.className = \"note-state\";\n            captureRenderSnapshot();\n            return;\n        }\n\n        el(\"documentStatusIconBox\").className = \"status-check ready\";\n        el(\"documentStatusIcon\").src = \"icons/document-check.svg\";\n        el(\"btnReviewAI\").disabled = state.analysisValid !== true ||",
            "link": "excerpts/revisor/beta-glasses/main-js-1020.txt",
            "removed": 0
          },
          {
            "label": "Pantalla de preparación",
            "path": "clients/incopy/js/main.js",
            "start": 1198,
            "end": 1233,
            "code": "    }\n\n    function showPreparationList(message, fromAreaConfirmation) {\n        if (!state || !state.reviewPreparation) return;\n        var preparation = state.reviewPreparation;\n        if (!state.editorialArea || preparation.areaDecision === \"pending\") { showReviewPreparation(); return; }\n        var openingView = !preparationPanelOpen || fromAreaConfirmation === true;\n        if (fromAreaConfirmation === true) { preparationScrollTop = 0; preparationSelectedKey = \"\"; }\n        var list = el(\"prevalidationList\"), rows = preparationRows(), pending = 0, oversets = 0, i;\n        var otherCount = 0, firstPending = \"\";\n        var readyMessage = preparation.refreshRequired ? \"Falta comprobar los textos actualizados\" : preparation.hasReviewableContent === false ? \"No hay texto para revisar\" : \"Todo listo para revisar\";\n        for (i = 0; i < rows.length; i++) {\n            if (rows[i].pending) { pending++; if (!firstPending) firstPending = rows[i].key; }\n            else otherCount++;\n            if (rows[i].warning && rows[i].warning.code === \"overset\") oversets++;\n        }\n        var selectedExists = false;\n        for (i = 0; i < rows.length; i++) if (rows[i].key === preparationSelectedKey) selectedExists = true;\n        if (!selectedExists) preparationSelectedKey = firstPending || (rows.length ? rows[0].key : \"\");\n        if (preparationPanelOpen && !fromAreaConfirmation && list.style.display !== \"none\") preparationScrollTop = Number(list.scrollTop || 0);\n        preparationPanelOpen = true; preparationOverlayMode = false; prevalidationGeneration++;\n        preparedAnalysisId = state.analysisOperationId;\n        preparationConfirmationSnapshot = \"\";\n        el(\"preparationContinueConfirmation\").className = \"hidden\";\n        el(\"btnConfirmContinueReview\").disabled = false;\n        el(\"btnCancelContinueReview\").disabled = false;\n        list.style.display = \"\";\n        while (list.firstChild) list.removeChild(list.firstChild);\n        var pendingGroup = document.createElement(\"section\"), otherGroup = document.createElement(\"section\");\n        pendingGroup.className = \"preparation-pending\"; otherGroup.className = \"preparation-other\";\n        var groupTitle = document.createElement(\"h2\"); groupTitle.className = \"preparation-group-title\";\n        groupTitle.textContent = pending ? \"Pendientes de corregir\" : readyMessage; pendingGroup.appendChild(groupTitle);\n        groupTitle.style.display = pending ? \"\" : \"none\";\n        list.appendChild(pendingGroup);\n        if (otherCount) {\n            var textsButton = document.createElement(\"button\"); textsButton.type = \"button\";",
            "link": "excerpts/revisor/beta-glasses/main-js-1198.txt",
            "removed": 0
          },
          {
            "label": "Preparar alcance",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 1020,
            "end": 1065,
            "code": "    };\n\n    EA.prepareReviewScope = function () {\n        var components = EA.state.editorialComponents || [];\n        var candidates = [];\n        var filenameMatches = [];\n        var filename = \"\";\n        var page = null, localEvidence = [], masterEvidence = [];\n        var localSections = [], masterSections = [], evidenceParts = [];\n        var i, component, text, code, filenameEvidence = [];\n        var preparation;\n\n        // Unit decisions use the existing preparation contract. Repetition/noise\n        // is evidence for a question, never proof that journalism is disposable.\n        var units = EA.state.editorialAnalysis && EA.state.editorialAnalysis.units || [];\n        var excludedTemplates = {};\n        var oversetOnlyPreparation = EA.preparationMode === \"overset_only\";\n        for (i = 0; i < units.length; i++) {\n            var unit = units[i];\n            var unitComponents = unit.components || [];\n            var labelComponentsOnly = unitComponents.length > 0;\n            for (var lc = 0; lc < unitComponents.length; lc++) if (!EA.isFixedBriefsHeader(unitComponents[lc])) labelComponentsOnly = false;\n            if (labelComponentsOnly) continue;\n            if (!EA.editorialUnitHasRealContent(unitComponents)) {\n                excludedTemplates[String(unit.id)] = true;\n                continue;\n            }\n            if (oversetOnlyPreparation) {\n                // Ordinary unclassified journalism is included, not a hidden\n                // decision. Preserve all structural/placeholder omissions.\n                for (var oc = 0; oc < unitComponents.length; oc++) {\n                    var ordinary = unitComponents[oc];\n                    if (!ordinary || ordinary.omitFromEditorial || ordinary.role === \"PLACEHOLDER\" || EA.isFixedBriefsHeader(ordinary)) continue;\n                    ordinary.ignoredForReview = false; ordinary.explicitReview = true; ordinary.ignoreReason = \"\";\n                }\n                continue;\n            }\n            var signal = EA.editorialUnitTemplateSignal(unitComponents, units, unit.id);\n            // OTHER is an existing role, not evidence of a template. When the\n            // existing serializer has no place for it, ask for a decision instead\n            // of claiming that the content will be reviewed while omitting it.\n            if (!signal && EA.state.editorialAnalysis.hasMetadata) {\n                var normalizedUnits = EA.state.normalizedUnits || [];\n                for (var nu = 0; nu < normalizedUnits.length; nu++) if (String(normalizedUnits[nu].id) === String(unit.id)) {\n                    var normalizedComponents = normalizedUnits[nu].components || [];\n                    for (var nc = 0; nc < normalizedComponents.length; nc++) {",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-1020.txt",
            "removed": 0
          },
          {
            "label": "Localizar texto desbordado",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 9101,
            "end": 9147,
            "code": "    };\n\n    EA.gotoOversetComponent = function (componentId, details) {\n        details = details || {};\n        details.selected = false; details.mode = \"overset_tail\"; details.code = \"NAV_COMPONENT_MISSING\";\n        var component = EA.getComponentById(String(componentId || \"\"));\n        var doc = EA.getDoc(false);\n        if (!component || !doc || String(doc.id) !== String(EA.state.docId)) return false;\n        var story = EA.getStoryById(component.storyId);\n        details.storyId = component.storyId; details.componentId = component.componentId;\n        details.code = \"NAV_STORY_MISSING\";\n        if (!story || story.isValid === false) return false;\n        details.code = \"NAV_NOT_OVERSET\";\n        if (story.overflows !== true) return false;\n        if (!EA.navigationSelectionResult) { details.code = \"NAV_CONFIRMATION_UNAVAILABLE\"; return false; }\n        function selectConfirmed(target) {\n            if (!target || target.isValid === false) return false;\n            details.stage = \"select\";\n            try { app.select(target); } catch (e) {\n                details.code = \"NAV_SELECT_EXCEPTION\"; details.errorNumber = Number(e.number || 0); return false;\n            }\n            var result = EA.navigationSelectionResult(target, app.selection);\n            details.selectionMode = result.mode; details.selectionCount = result.count;\n            if (!result.matched) { details.code = \"NAV_SELECTION_UNCONFIRMED\"; return false; }\n            details.stage = \"zoom\"; details.zoomed = false;\n            try { app.activeWindow.zoom(ZoomOptions.SELECTION); details.zoomed = true; } catch (_) {}\n            result = EA.navigationSelectionResult(target, app.selection);\n            details.selectionMode = result.mode; details.selectionCount = result.count;\n            if (!result.matched) { details.code = \"NAV_SELECTION_UNCONFIRMED\"; return false; }\n            details.stage = \"confirmed\"; return true;\n        }\n        details.code = \"NAV_TAIL_UNAVAILABLE\";\n        var tail = null, tailComposed = null;\n        try {\n            tail = story.insertionPoints.lastItem();\n            if (tail.parentTextFrames) tailComposed = tail.parentTextFrames.length > 0;\n        } catch (_) {}\n        if (selectConfirmed(tail) && tailComposed !== false) {\n            details.selected = true; details.code = \"NAV_SELECTED\"; return true;\n        }\n        // A selected overset position can still be outside layout. Stay inside\n        // this Story and use its last accessible composed frame/text position.\n        details.tailCode = tailComposed === false ? \"NAV_TAIL_UNCOMPOSED\" : details.code;\n        var containers = story.textContainers || [];\n        for (var i = containers.length - 1; i >= 0; i--) {\n            var frame = containers[i], page = null, frameStory = null;\n            try { page = frame.parentPage; frameStory = frame.parentStory; } catch (_) { continue; }",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-9101.txt",
            "removed": 0
          }
        ],
        "group": "Preparación"
      },
      {
        "key": "btnPrevalidationContinue",
        "title": "Continuar revisión",
        "stage": "preparation",
        "mode": "normal",
        "flow": "La decisión humana permite continuar; la interfaz vuelve a comprobar la preparación y su vigencia.",
        "steps": [
          {
            "label": "Continuación",
            "path": "clients/incopy/js/main.js",
            "start": 1331,
            "end": 1387,
            "code": "    }\n\n    function preparationContinuation() {\n        if (apiBusy || preparationLocalPending || !state || !state.reviewPreparation || state.analysisValid !== true) return;\n        if (!preparationDecisionsComplete()) { toast(\"Decide qué textos quieres revisar antes de continuar.\"); return; }\n        if (state.reviewPreparation.refreshRequired) {\n            recheckPrevalidation(\"\", function () { preparationContinuation(); });\n            return;\n        }\n        if (state.reviewPreparation.ready !== true) { toast(\"Decide qué textos quieres revisar antes de continuar.\"); return; }\n        var rows = preparationRows(), oversets = 0;\n        for (var i = 0; i < rows.length; i++) if (rows[i].warning && rows[i].warning.code === \"overset\") oversets++;\n        if (!oversets) { prevalidateAndReview(preparationReviewAction()); return; }\n        preparationScrollTop = Number(el(\"prevalidationList\").scrollTop || 0);\n        preparationConfirmationSnapshot = String(state.reviewPreparation.snapshotId || \"\");\n        el(\"prevalidationList\").style.display = \"none\";\n        var actions = document.querySelector(\"#prevalidationOverlay .cep-modal-actions\"); if (actions) actions.style.display = \"none\";\n        el(\"preparationStatus\").textContent = \"\";\n        el(\"preparationContinueConfirmation\").className = \"\";\n    }\n\n    function cancelPreparationConfirmation() {\n        preparationConfirmationSnapshot = \"\";\n        el(\"preparationContinueConfirmation\").className = \"hidden\";\n        el(\"prevalidationList\").style.display = \"\";\n        var actions = document.querySelector(\"#prevalidationOverlay .cep-modal-actions\"); if (actions) actions.style.display = \"\";\n        el(\"prevalidationList\").scrollTop = preparationScrollTop;\n    }\n\n    function renderPageProfileSelector() {\n        var container = el(\"pageProfileControl\");\n        var selector = el(\"pageProfileSelect\");\n        var options = state && state.pageProfileOptions ? state.pageProfileOptions : [];\n        var i;\n        if (!container || !selector || !selector.options) return;\n        container.style.display = state && state.hasDocument && options.length ? \"block\" : \"none\";\n        while (selector.options.length) selector.remove(0);\n        for (i = 0; i < options.length; i++) {\n            var option = document.createElement(\"option\");\n            option.value = options[i].value;\n            option.textContent = options[i].label;\n            selector.appendChild(option);\n        }\n        selector.value = state && state.pageProfile ? state.pageProfile : \"NORMAL\";\n        selector.disabled = !state || state.analysisValid !== true;\n    }\n\n    function groupLocalIssues() {\n        return [];\n    }\n\n    function renderLocal() {\n        // Revisión local retirada del flujo visual principal.\n    }\n\n    function escapeHTML(s) {\n        return String(s === undefined || s === null ? \"\" : s)",
            "link": "excerpts/revisor/beta-glasses/main-js-1331.txt",
            "removed": 0
          },
          {
            "label": "Comprobación de preparación",
            "path": "clients/incopy/js/main.js",
            "start": 3053,
            "end": 3091,
            "code": "    }\n\n    function finishPreparationCheck(checked, action, acceptedSnapshot) {\n        state.reviewPreparation.notices = checked.warnings || [];\n        var oversets = false;\n        for (var i = 0; i < state.reviewPreparation.notices.length; i++) if (state.reviewPreparation.notices[i].code === \"overset\") oversets = true;\n        if (checked.reviewable === false || state.reviewPreparation.ready !== true || !state.editorialArea || state.reviewPreparation.areaDecision === \"pending\" ||\n            (oversets && (!acceptedSnapshot || acceptedSnapshot !== state.reviewPreparation.snapshotId))) {\n            pendingAIReview = action; showPreparationList(); return;\n        }\n        preparationOverlayMode = false;\n        pendingAIReview = action;\n        continuePreparedAIReview();\n    }\n\n    function prevalidateAndReview(action, acceptedSnapshot) {\n        traceReviewFlow(\"prevalidateAndReview enter\", {apiBusy: apiBusy, operationPending: operationPending, action: action && action.reviewMethod || \"\"});\n        if (apiBusy || operationPending) { traceReviewFlow(\"prevalidateAndReview early return\", {reason: apiBusy ? \"apiBusy\" : \"operationPending\"}); return; }\n        if (!state || state.analysisValid !== true || !state.reviewPreparation || state.reviewPreparation.ready !== true || state.reviewPreparation.areaDecision === \"pending\") {\n            traceReviewFlow(\"prevalidateAndReview early return\", {reason: \"analysis_or_preparation_not_ready\"});\n            maybeShowReviewPreparation();\n            toast(\"Completa la preparación de revisión antes de usar la IA.\");\n            return;\n        }\n        operationPending = true;\n        var operationEpoch = ++screenEpoch;\n        var analysisId = state.analysisOperationId;\n        traceReviewFlow(\"prevalidateAndReview operation created\", {operationId: analysisId, epoch: operationEpoch});\n        startClientPerformanceTrace(analysisId);\n        apiCall(\"analysisFresh\", [], function (freshError, freshRaw) {\n            if (operationEpoch !== screenEpoch) { traceReviewFlow(\"preparation callback discarded\", {reason: \"analysisFresh_epoch_changed\", operationId: analysisId, operationEpoch: operationEpoch}); return; }\n            if (freshError) {\n                traceReviewFlow(\"preparation failed\", {reason: \"analysisFresh_error\", message: freshError, operationId: analysisId});\n                operationPending = false;\n                setScreen(\"screenHome\");\n                toast(freshError);\n                return;\n            }\n            var freshness = parseHostJSON(freshRaw);",
            "link": "excerpts/revisor/beta-glasses/main-js-3053.txt",
            "removed": 0
          },
          {
            "label": "Vigencia del snapshot",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 931,
            "end": 960,
            "code": "    };\n\n    EA.reviewPreparationIsCurrent = function () {\n        var preparation = EA.state.reviewPreparation || {};\n        try { endpointReviewFlowLog(\"reviewPreparationIsCurrent enter\", \"snapshotId=\" + String(preparation.snapshotId || \"\") + \" | currentSnapshotId=\" + EA.reviewPreparationSnapshotId()); } catch (_) {}\n        var current = !!preparation.snapshotId &&\n            preparation.snapshotId === EA.reviewPreparationSnapshotId() &&\n            (!preparation.metadataSignature || !EA.reviewPreparationMetadataSignature || preparation.metadataSignature === EA.reviewPreparationMetadataSignature()) &&\n            EA.analysisIsFresh();\n        try { endpointReviewFlowLog(\"reviewPreparationIsCurrent exit\", \"current=\" + String(current)); } catch (_) {}\n        return current;\n    };\n\n    EA.reviewPreparationMetadataSignature = function () {\n        var ids = EA.state.analysisStoryIds || [], rows = [];\n        var keys = [\"REVISOR_UNIT_ID\", \"REVISOR_UNIT_ROLE\", \"REVISOR_UNIT_CLASS\", \"REVISOR_UNIT_NAME\", \"REVISOR_SOURCE_TYPE\", \"REVISOR_CLUSTER_ID\"];\n        function labels(object, identity) {\n            var row = [identity];\n            for (var k = 0; k < keys.length; k++) {\n                var value = \"\";\n                try { if (object.extractLabel) value = String(object.extractLabel(keys[k]) || \"\"); } catch (_) {}\n                row.push(keys[k] + \"=\" + encodeURIComponent(value));\n            }\n            rows.push(row.join(\"|\"));\n        }\n        for (var i = 0; i < ids.length; i++) {\n            var story = EA.getStoryById(ids[i]);\n            if (!story || story.isValid === false) return \"\";\n            labels(story, \"S:\" + story.id);\n            var frames = story.textContainers || [];",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-931.txt",
            "removed": 0
          }
        ],
        "group": "Preparación"
      },
      {
        "key": "arcade",
        "title": "Carga y Arcade",
        "stage": "loading",
        "mode": "normal",
        "flow": "La revisión espera al backend mientras el panel mantiene un estado de carga y un controlador de juego local.",
        "steps": [
          {
            "label": "Integración visual",
            "path": "clients/incopy/js/main.js",
            "start": 486,
            "end": 537,
            "code": "    }\n\n    function startReviewLoadingArcade(mode) {\n        if (!reviewLoadingArcade && typeof window.ArcadeLoadingLifecycle === \"function\" && window.ArcadeController) {\n            reviewLoadingArcade = new window.ArcadeLoadingLifecycle(window.ArcadeController);\n        }\n        if (reviewLoadingArcade) reviewLoadingArcade.enter(mode, el(\"loadingArcadeMount\"));\n    }\n\n    function setScreen(id) {\n        var screens = document.querySelectorAll(\".screen\");\n        var i;\n\n        if (id !== \"screenLoading\") stopReviewLoadingArcade();\n\n        if (id === \"screenResults\") traceReviewFlow(\"showResults\", {});\n        else if (id === \"screenHome\" && el(\"screenLoading\").className.indexOf(\"active\") >= 0) traceReviewFlow(\"leaveLoading\", {destination: id});\n\n        if (id !== \"screenLoading\") {\n            stopLoadingMessages();\n        }\n\n        for (i = 0; i < screens.length; i++) {\n            screens[i].className = \"screen\";\n        }\n\n        el(id).className = \"screen active\";\n        hideMenu();\n        forceCepRepaint();\n        captureRenderSnapshot();\n    }\n\n    function toast(text, duration) {\n        var t = el(\"toast\");\n        t.textContent = text;\n        t.className = \"toast\";\n        window.setTimeout(function () {\n            t.className = \"toast hidden\";\n        }, duration || 1700);\n    }\n\n    function friendlyUserName() {\n        var name = \"\";\n\n        try {\n            if (state && state.user && state.user.name) {\n                name = String(state.user.name || \"\");\n            }\n        } catch (_) {}\n\n        name = name.replace(/^\\s+|\\s+$/g, \"\");\n        if (!name) return \"\";",
            "link": "excerpts/revisor/beta-glasses/main-js-486.txt",
            "removed": 0
          },
          {
            "label": "Controlador local",
            "path": "clients/incopy/js/arcade-controller.js",
            "start": 184,
            "end": 220,
            "code": "        }\n    }\n    function ArcadeController(options) {\n        options = options || {};\n        this.win = options.window || (typeof window !== \"undefined\" ? window : null);\n        this.doc = options.document || (this.win && this.win.document);\n        this.request = options.requestAnimationFrame || (this.win && function (fn) { return this.win.requestAnimationFrame(fn); }.bind(this));\n        this.cancel = options.cancelAnimationFrame || (this.win && function (id) { this.win.cancelAnimationFrame(id); }.bind(this));\n        this.now = options.now || function () { return new Date().getTime(); };\n        this.rand = options.random || Math.random;\n        this.onError = options.onError || function () {};\n        this.state = \"unmounted\"; this.active = \"brick\"; this.games = {}; this.pausedForGameOver = false;\n        this.resumeOnFocus = false; this.focusLost = false;\n        this.input = {x: 170, y: 130}; this.raf = null; this.generation = 0;\n        this.listeners = []; this.frames = 0; this.fps = 0; this.fpsFrames = 0; this.fpsAt = 0;\n        this.accumulator = 0; this.lastTime = null; this.error = \"\"; this.development = options.development === true;\n    }\n    ArcadeController.prototype._assert = function () { if (this.state === \"destroyed\") throw new Error(\"Arcade destroyed; create a new controller\"); };\n    ArcadeController.prototype._listen = function (target, type, fn) {\n        target.addEventListener(type, fn, false); this.listeners.push({target: target, type: type, fn: fn});\n    };\n    ArcadeController.prototype.mount = function (container) {\n        this._assert();\n        if (this.container) { if (this.container !== container) throw new Error(\"Destroy before mounting elsewhere\"); return this; }\n        if (owner && owner !== this) throw new Error(\"One mounted ArcadeController per module\");\n        if (!container || !this.doc || !this.request || !this.cancel) throw new Error(\"Canvas document and RAF/cancelRAF required\");\n        var canvas = this.doc.createElement(\"canvas\"), ctx = canvas.getContext(\"2d\");\n        if (!ctx) throw new Error(\"Canvas 2D unavailable\");\n        this.container = container; this.canvas = canvas; this.ctx = ctx; owner = this;\n        try {\n        var self = this, shell = this.doc.createElement(\"div\"), selector = this.doc.createElement(\"div\"), i, button;\n        shell.className = \"arcade-module\"; selector.className = \"arcade-selector\";\n        selector.setAttribute(\"role\", \"group\"); selector.setAttribute(\"aria-label\", \"Juego de espera\");\n        this.buttons = {}; this.shell = shell;\n        for (i = 0; i < IDS.length; i++) {\n            button = this.doc.createElement(\"button\"); button.type = \"button\"; button.textContent = LABELS[IDS[i]];\n            button.setAttribute(\"data-game\", IDS[i]); this.buttons[IDS[i]] = button; selector.appendChild(button);",
            "link": "excerpts/revisor/beta-glasses/arcade-controller-js-184.txt",
            "removed": 0
          }
        ],
        "group": "Carga y Arcade"
      },
      {
        "key": "mascot",
        "title": "Asistente Glasses",
        "stage": "home",
        "mode": "normal",
        "flow": "Sprites reales del asistente; el controlador visual responde a movimiento y clics sin alterar el documento.",
        "steps": [
          {
            "label": "Dirección de la mirada",
            "path": "clients/incopy/js/glasses.js",
            "start": 31,
            "end": 60,
            "code": "    }\n\n    function setDirection(name) {\n        var index = directions.indexOf(name);\n        if (index < 0) index = 4;\n        eachMascot(function (mascot) {\n            if (!isVisible(mascot)) return;\n            var layer = mascot.querySelector(\".mascot-directions\");\n            cell(layer, index);\n        });\n    }\n\n    function pointMascots(event) {\n        if (!running || reactionTimer || document.hidden || document.webkitHidden) return;\n        if (pointerFrame) return;\n        pointerFrame = window.setTimeout(function () {\n            pointerFrame = 0;\n            eachMascot(function (mascot) {\n                if (!isVisible(mascot)) return;\n                var box = mascot.getBoundingClientRect();\n                var dx = event.clientX - (box.left + box.width / 2);\n                var dy = event.clientY - (box.top + box.height / 2);\n                var distance = Math.sqrt(dx * dx + dy * dy);\n                var name = \"center\";\n                if (distance >= 60) {\n                    name = clockwise[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];\n                }\n                setDirection(name);\n            });\n        }, 0);",
            "link": "excerpts/revisor/beta-glasses/glasses-js-31.txt",
            "removed": 0
          },
          {
            "label": "Reacciones",
            "path": "clients/incopy/js/glasses.js",
            "start": 71,
            "end": 109,
            "code": "    }\n\n    function react(mascot) {\n        var chosen;\n        var direction;\n        var reaction;\n        if (!running || !isVisible(mascot)) return;\n        chosen = reactions[reactionIndex % reactions.length];\n        reactionIndex += 1;\n        reactionTimer = true;\n        mascot.className = mascot.className.replace(/\\s*boop\\b/g, \"\");\n        void mascot.offsetWidth;\n        mascot.className += \" boop\";\n        eachMascot(function (item) {\n            direction = item.querySelector(\".mascot-directions\");\n            reaction = item.querySelector(\".mascot-reactions\");\n            if (direction) direction.style.opacity = \"0\";\n            if (reaction) {\n                cell(reaction, reactionNames.indexOf(chosen));\n                reaction.style.opacity = \"1\";\n            }\n        });\n        window.clearTimeout(reactionTimer);\n        reactionTimer = window.setTimeout(restoreDirections, 650);\n    }\n\n    function bind() {\n        eachMascot(function (mascot) {\n            mascot.onclick = function () { react(mascot); };\n        });\n        document.addEventListener(\"mousemove\", pointMascots, false);\n        setDirection(\"center\");\n    }\n\n    function stop() {\n        running = false;\n        if (pointerFrame) window.clearTimeout(pointerFrame);\n        pointerFrame = 0;\n        window.clearTimeout(reactionTimer);",
            "link": "excerpts/revisor/beta-glasses/glasses-js-71.txt",
            "removed": 0
          }
        ],
        "group": "Inicio"
      },
      {
        "key": "btnApply",
        "title": "Corregir (AUTO)",
        "stage": "results",
        "mode": "auto",
        "flow": "Acción explícita del usuario → guardas de contexto y escritura → localización y aplicación en Adobe.",
        "steps": [
          {
            "label": "Acción del panel",
            "path": "clients/incopy/js/main.js",
            "start": 3511,
            "end": 3542,
            "code": "        };\n\n        el(\"btnApply\").onclick = function () {\n            var issue = currentIssue();\n            var actionType;\n            if (!issue) return;\n            actionType = issueActionType(issue);\n            if (actionType === \"verify\") {\n                if (canMarkFactVerified(issue)) {\n                    el(\"btnVerified\").onclick();\n                } else if (issue.factCorrectionReady === true) {\n                    applyIssueSafely(issue, \"\", \"applyVerifiedFactCorrection\");\n                }\n                return;\n            }\n            if (actionType === \"review\") {\n                runHostState(\n                    \"manualIssue\",\n                    [issue.issueId],\n                    \"Actualizando…\",\n                    \"Marcando revisión editorial\",\n                    issue.issueId,\n                    \"\",\n                    \"Perfecto, lo marco como revisado.\"\n                );\n                return;\n            }\n            if (actionType !== \"auto\") return;\n            applyIssueSafely(issue);\n        };\n\n        el(\"btnReviewHelp\").onclick = requestRewriteProposal;",
            "link": "excerpts/revisor/beta-glasses/main-js-3511.txt",
            "removed": 0
          },
          {
            "label": "Aplicación protegida",
            "path": "clients/incopy/js/main.js",
            "start": 3171,
            "end": 3217,
            "code": "    }\n\n    function applyIssueSafely(issue, rewriteToken, actionOverride) {\n        if (apiBusy || operationPending) return;\n        if (!issue) return;\n        if (issue.applicabilityReason === \"apply_result_uncertain\") {\n            toast(issue.applicabilityMessage, 6000);\n            return;\n        }\n        var factCorrection = actionOverride === \"applyVerifiedFactCorrection\";\n        var applyMethod = factCorrection ? actionOverride : rewriteToken ? \"applyRewrite\" : \"applyIssue\";\n        var applyArgs = rewriteToken ? [issue.issueId, rewriteToken] : [issue.issueId];\n\n        /*\n            Solo Corregir modifica texto. Resolver/ignorar conserva exactamente\n            el flujo que ya estaba probado.\n        */\n        if (!rewriteToken && !factCorrection && issue.type !== \"correction\" && issue.type !== \"local\") {\n            runHostState(\n                applyMethod,\n                applyArgs,\n                \"Aplicando…\",\n                \"Actualizando el documento\",\n                issue.issueId,\n                \"\",\n                \"Corrección aplicada correctamente.\"\n            );\n            return;\n        }\n\n        var review = state;\n        var preflightArgs = [issue.issueId, rewriteToken || \"\", review.analysisOperationId,\n            review.analysisIdentity, review.reviewId || \"\"];\n        apiCall(\"issueEditState\", preflightArgs, function (error, raw) {\n            var editState;\n\n            if (error) {\n                toast(error);\n                return;\n            }\n\n            editState = parseHostJSON(raw);\n\n            if (!editState || editState.ok !== true) {\n                toast(\n                    editState && editState.message ?\n                    editState.message :",
            "link": "excerpts/revisor/beta-glasses/main-js-3171.txt",
            "removed": 0
          },
          {
            "label": "Puente ExtendScript",
            "path": "clients/incopy/host/RevisorCEPHost.jsx",
            "start": 1712,
            "end": 1733,
            "code": "        },\n\n        applyIssue: function (issueId, unused, ticket) {\n            var EA = requireCore();\n            var guard = textWriteGuard(EA, String(issueId || \"\"), \"\", String(ticket || \"\"));\n            if (guard) EA.applyIssueById(String(issueId || \"\"), guard);\n            return stateJSON(false);\n        },\n\n        applyVerifiedFactCorrection: function (issueId, unused, ticket) {\n            var EA = requireCore();\n            var guard = textWriteGuard(EA, String(issueId || \"\"), \"\", String(ticket || \"\"));\n            if (!guard || EA.applyVerifiedFactCorrectionById(String(issueId || \"\"), guard) !== true) {\n                throw new Error(\"La corrección no se aplicó. No se confirmó el permiso o el anclaje.\");\n            }\n            return stateJSON(false);\n        },\n\n        recommendRewrite: function (issueId) {\n            var EA = requireCore();\n            EA.recommendRewriteById(String(issueId || \"\"));\n            return stateJSON(false);",
            "link": "excerpts/revisor/beta-glasses/RevisorCEPHost-jsx-1712.txt",
            "removed": 0
          },
          {
            "label": "Aplicación por ID",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 12427,
            "end": 12456,
            "code": "    };\n\n    EA.applyIssueById = function (issueId, writeGuard) {\n        var index = EA.getIssueIndexById(issueId);\n        if (index < 0) return false;\n\n        EA.state.currentIssueIndex = index;\n        EA.applyCurrent(writeGuard);\n        return true;\n    };\n\n    EA.resolveIssueManuallyById = function (issueId) {\n        var index = EA.getIssueIndexById(issueId);\n        if (index < 0) return false;\n\n        EA.state.currentIssueIndex = index;\n        EA.resolveCurrentManually();\n        return true;\n    };\n\n    EA.ignoreIssueById = function (issueId) {\n        var index = EA.getIssueIndexById(issueId);\n        if (index < 0) return false;\n\n        EA.state.currentIssueIndex = index;\n        EA.ignoreCurrent();\n        return true;\n    };\n\n    /*",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-12427.txt",
            "removed": 0
          },
          {
            "label": "Motor de escritura",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 12949,
            "end": 13005,
            "code": "    };\n\n    EA.applyCurrent = function (writeGuard) {\n        var issue = EA.currentIssue();\n        if (!issue || issue.status !== \"pending\") return;\n        if (issue.writeUnconfirmed) throw new Error(\"La escritura anterior sigue sin confirmar. Comprueba el documento.\");\n\n        if (issue.scope === \"block\") {\n            alert(\n                \"Esta observación corresponde a un bloque/campo y no tiene una corrección automática.\\n\\n\" +\n                \"Completa o corrige el contenido directamente en InCopy y luego pulsa RESUELTO MANUAL.\",\n                \"Revisor Editorial IA\"\n            );\n            return;\n        }\n\n        if (issue.type === \"attention\" || issue.type === \"production\" || issue.type === \"coherence\") {\n            issue.status = \"ignored\";\n            EA.recalculateStats();\n            EA.refreshIssues();\n            EA.refreshIssueDetail();\n            EA.refreshReviewSummary();\n            EA.setStatus(\"Observación marcada como revisada.\");\n            return;\n        }\n\n        if (issue.requiresVerification || issue.applicabilityReason === \"suggestion_missing\" ||\n            issue.applicabilityReason === \"unknown_category\" || issue.applicabilityReason === \"unchanged_suggestion\") {\n            alert(issue.applicabilityMessage || \"Verifica esta observación manualmente.\", \"Revisor Editorial IA\");\n            return;\n        }\n        var story = EA.getStoryById(issue.storyId);\n        if (!story) {\n            EA.setIssueApplicability(issue, \"story_missing\");\n            alert(\"No se pudo localizar esta observación.\", \"Revisor Editorial IA\");\n            return;\n        }\n\n        try {\n            var edit = EA.computeMinimalTextEdit(\n                issue.original,\n                issue.suggestion\n            );\n\n            if (edit.unchanged) {\n                issue.status = \"applied\";\n                EA.recalculateStats();\n                EA.refreshAll();\n                EA.refreshReviewSummary();\n                EA.setStatus(\"La corrección ya estaba aplicada.\");\n                return;\n            }\n\n            var target = EA.locateMinimalEditTarget(issue, edit);\n            if (!target) {\n                EA.recalculateStats();\n                EA.refreshAll();",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-12949.txt",
            "removed": 0
          }
        ],
        "group": "Resultados"
      },
      {
        "key": "btnGoto",
        "title": "Ir al texto",
        "stage": "results",
        "mode": "auto",
        "flow": "Referencia de la observación → puente CEP → navegación y selección del texto nativo.",
        "steps": [
          {
            "label": "Disparador",
            "path": "clients/incopy/js/main.js",
            "start": 3498,
            "end": 3524,
            "code": "        el(\"btnNext\").onclick = function () { moveIssue(1); };\n\n        el(\"btnGoto\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n\n            apiCall(\"gotoIssue\", [issue.issueId], function (error) {\n                if (error) {\n                    toast(error);\n                    return;\n                }\n                toast(\"Texto localizado en InCopy\");\n            });\n        };\n\n        el(\"btnApply\").onclick = function () {\n            var issue = currentIssue();\n            var actionType;\n            if (!issue) return;\n            actionType = issueActionType(issue);\n            if (actionType === \"verify\") {\n                if (canMarkFactVerified(issue)) {\n                    el(\"btnVerified\").onclick();\n                } else if (issue.factCorrectionReady === true) {\n                    applyIssueSafely(issue, \"\", \"applyVerifiedFactCorrection\");\n                }\n                return;",
            "link": "excerpts/revisor/beta-glasses/main-js-3498.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "clients/incopy/host/RevisorCEPHost.jsx",
            "start": 1696,
            "end": 1715,
            "code": "        },\n\n        gotoIssue: function (issueId) {\n            var EA = requireCore();\n            if (EA.gotoIssueById(String(issueId || \"\")) !== true) {\n                throw new Error(\"No se pudo confirmar la selección de esta observación en InCopy.\");\n            }\n            return \"located\";\n        },\n\n        issueEditState: function (issueId, rewriteToken, operation, identity, review) {\n            return issueEditStateJSON(String(issueId || \"\"), String(rewriteToken || \"\"), operation, identity, review);\n        },\n\n        checkoutIssue: function (issueId, rewriteToken, ticket) {\n            return checkoutIssueJSON(String(issueId || \"\"), String(rewriteToken || \"\"), String(ticket || \"\"));\n        },\n\n        applyIssue: function (issueId, unused, ticket) {\n            var EA = requireCore();",
            "link": "excerpts/revisor/beta-glasses/RevisorCEPHost-jsx-1696.txt",
            "removed": 0
          },
          {
            "label": "Navegación",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 12741,
            "end": 12792,
            "code": "    };\n\n    EA.gotoIssue = function (index) {\n        var issue = index >= 0 && index < EA.state.issues.length ? EA.state.issues[index] : null;\n        try { if (issue && EA.logIssueAnchorDiagnostic) EA.logIssueAnchorDiagnostic(\"goto.enter\", issue, null, null); } catch (_) {}\n        if (EA.state.analysisOperationId && EA.requireCurrentAnalysis && !EA.requireCurrentAnalysis()) {\n            try { if (issue && EA.logIssueAnchorDiagnostic) EA.logIssueAnchorDiagnostic(\"goto.analysis_rejected\", issue, null, {reason: \"analysis_not_current\"}); } catch (_) {}\n            return false;\n        }\n        if (index < 0 || index >= EA.state.issues.length) return false;\n        EA.state.currentIssueIndex = index;\n\n        issue = EA.state.issues[index];\n        var story = EA.getStoryById(issue.storyId);\n\n        if (!story) {\n            try { if (EA.logIssueAnchorDiagnostic) EA.logIssueAnchorDiagnostic(\"goto.story_missing\", issue, {reason: \"story_missing\"}, null); } catch (_) {}\n            alert(\"No se pudo localizar el bloque de esta observación.\", \"Revisor Editorial IA\");\n            return false;\n        }\n\n        // ------------------------------------------------------------\n        // OBSERVACIÓN DE BLOQUE / CAMPO\n        // ------------------------------------------------------------\n        if (issue.scope === \"block\" && !issue.componentId) {\n            var target = null;\n\n            try {\n                if (story.characters.length > 0) {\n                    target = story.characters[0];\n                } else if (story.insertionPoints.length > 0) {\n                    target = story.insertionPoints[0];\n                }\n            } catch (_) {}\n\n            if (!target) {\n                alert(\n                    \"El bloque existe, pero InCopy no permitió posicionar el cursor en él.\",\n                    \"Revisor Editorial IA\"\n                );\n                return false;\n            }\n\n            try { app.select(target); } catch (_) {}\n            var blockSelectionResult = EA.navigationSelectionResult ? EA.navigationSelectionResult(target, app.selection) : {matched: false, mode: \"diagnostic_unavailable\", count: 0};\n            try { if (EA.logNavigationSelectionDiagnostic) EA.logNavigationSelectionDiagnostic(\"block\", issue, blockSelectionResult); } catch (_) {}\n            if (!blockSelectionResult.matched) {\n                alert(\"InCopy no confirmó la selección del bloque de esta observación.\", \"Revisor Editorial IA\");\n                return false;\n            }\n\n            // Mantener los fallbacks visuales que ya funcionaron en Layout.",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-12741.txt",
            "removed": 0
          }
        ],
        "group": "Resultados"
      },
      {
        "key": "btnManual",
        "title": "Ya corregí (manual)",
        "stage": "results",
        "mode": "manual",
        "flow": "El periodista confirma una edición manual; se mantiene el estado de la observación y su trazabilidad.",
        "steps": [
          {
            "label": "Confirmación manual",
            "path": "clients/incopy/js/main.js",
            "start": 3561,
            "end": 3590,
            "code": "        };\n\n        el(\"btnManual\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue || issue.status !== \"pending\") return;\n            runHostState(\n                \"manualIssue\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Marcando corrección manual\",\n                issue.issueId,\n                \"\",\n                \"Perfecto, lo marco como corregido manualmente.\"\n            );\n        };\n\n        el(\"btnVerified\").onclick = function () {\n            var issue = currentIssue();\n            if (!canMarkFactVerified(issue)) return;\n            runHostState(\n                \"markVerified\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Dato marcado como verificado\",\n                issue.issueId,\n                \"\",\n                \"Dato marcado como verificado.\"\n            );\n        };\n",
            "link": "excerpts/revisor/beta-glasses/main-js-3561.txt",
            "removed": 0
          },
          {
            "label": "Estado de edición",
            "path": "clients/incopy/host/RevisorCEPHost.jsx",
            "start": 1704,
            "end": 1728,
            "code": "        },\n\n        issueEditState: function (issueId, rewriteToken, operation, identity, review) {\n            return issueEditStateJSON(String(issueId || \"\"), String(rewriteToken || \"\"), operation, identity, review);\n        },\n\n        checkoutIssue: function (issueId, rewriteToken, ticket) {\n            return checkoutIssueJSON(String(issueId || \"\"), String(rewriteToken || \"\"), String(ticket || \"\"));\n        },\n\n        applyIssue: function (issueId, unused, ticket) {\n            var EA = requireCore();\n            var guard = textWriteGuard(EA, String(issueId || \"\"), \"\", String(ticket || \"\"));\n            if (guard) EA.applyIssueById(String(issueId || \"\"), guard);\n            return stateJSON(false);\n        },\n\n        applyVerifiedFactCorrection: function (issueId, unused, ticket) {\n            var EA = requireCore();\n            var guard = textWriteGuard(EA, String(issueId || \"\"), \"\", String(ticket || \"\"));\n            if (!guard || EA.applyVerifiedFactCorrectionById(String(issueId || \"\"), guard) !== true) {\n                throw new Error(\"La corrección no se aplicó. No se confirmó el permiso o el anclaje.\");\n            }\n            return stateJSON(false);\n        },",
            "link": "excerpts/revisor/beta-glasses/RevisorCEPHost-jsx-1704.txt",
            "removed": 0
          }
        ],
        "group": "Resultados"
      },
      {
        "key": "btnReviewHelp",
        "title": "Ayudarme a revisar",
        "stage": "results",
        "mode": "rewrite",
        "flow": "La beta solicita una propuesta contextual de redacción, valida su elegibilidad y la presenta para aprobación.",
        "steps": [
          {
            "label": "Solicitud de propuesta",
            "path": "clients/incopy/js/main.js",
            "start": 1677,
            "end": 1716,
            "code": "    }\n\n    function requestRewriteProposal() {\n        var issue = currentIssue();\n        if (!canRecommendRewrite(issue) || apiBusy || operationPending) return;\n        var issueId = issue.issueId;\n        var review = state;\n        var generation = ++rewriteRequestGeneration;\n        issue.rewriteProposal = null;\n        rewriteRequestIssueId = issueId;\n        apiCall(\"recommendRewrite\", [issueId], function (error, raw) {\n            var response, proposal = null, i;\n            rewriteRequestIssueId = \"\";\n            if (!error) {\n                response = parseState(raw);\n                if (!response.ok) error = response.error || \"No se pudo obtener la propuesta.\";\n                else if (!confirmRewriteUpdate(review, response, issueId)) return;\n                if (response.issues) for (i = 0; i < response.issues.length; i++) {\n                    if (response.issues[i].issueId === issueId) proposal = response.issues[i].rewriteProposal;\n                }\n            }\n            if (generation !== rewriteRequestGeneration) {\n                renderRewriteProposal(currentIssue());\n                if (proposal) apiCall(\"discardRewrite\", [issueId, proposal.token], function () {\n                    renderRewriteProposal(currentIssue());\n                });\n                return;\n            }\n            if (error) { renderRewriteProposal(currentIssue()); toast(error, 4000); return; }\n            applyRewriteProposalUpdate(review, response, issueId);\n        });\n        renderRewriteProposal(issue);\n    }\n\n    function closeRewriteProposal() {\n        var issue = currentIssue();\n        if (!issue) return;\n        ++rewriteRequestGeneration;\n        if (rewriteRequestIssueId) {\n            rewriteRequestIssueId = \"\";",
            "link": "excerpts/revisor/beta-glasses/main-js-1677.txt",
            "removed": 0
          },
          {
            "label": "Puente de propuesta",
            "path": "clients/incopy/host/RevisorCEPHost.jsx",
            "start": 1728,
            "end": 1744,
            "code": "        },\n\n        recommendRewrite: function (issueId) {\n            var EA = requireCore();\n            EA.recommendRewriteById(String(issueId || \"\"));\n            return stateJSON(false);\n        },\n\n        discardRewrite: function (issueId, token) {\n            var EA = requireCore();\n            EA.discardRewriteById(String(issueId || \"\"), String(token || \"\"));\n            return stateJSON(false);\n        },\n\n        applyRewrite: function (issueId, token, ticket) {\n            var EA = requireCore();\n            var guard = textWriteGuard(EA, String(issueId || \"\"), String(token || \"\"), String(ticket || \"\"));",
            "link": "excerpts/revisor/beta-glasses/RevisorCEPHost-jsx-1728.txt",
            "removed": 0
          },
          {
            "label": "Petición contextual",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13485,
            "end": 13525,
            "code": "    };\n\n    EA.recommendRewriteById = function (issueId) {\n        var issue = EA.getIssueById(String(issueId || \"\"));\n        if (!EA.state.user && !EA.validateUser(false)) throw new Error(\"Usuario no identificado.\");\n        if (!EA.rewriteAvailable() || !EA.rewriteEligibility(issue)) throw new Error(\"Recomendar redacción no está disponible para esta observación.\");\n        var target = EA.rewriteTarget(issue, true);\n        var doc = EA.getDoc(true);\n        if (!doc || String(doc.id) !== String(EA.state.docId)) throw new Error(EA.rewriteStaleMessage);\n        var proposal = {docId: String(doc.id), storyId: target.storyId, actual: target.actual,\n            expectedStoryText: target.text, analysisOperationId: String(EA.state.analysisOperationId || \"\"),\n            reviewId: String(EA.state.reviewId || \"\"), userCode: String(EA.state.user.code),\n            endpoint: String(EA.config.endpoint || \"\"), canApply: target.safe};\n        issue.rewriteProposal = null;\n        var verifiedFact = EA.rewriteFactualEvidence(issue, target.actual);\n        proposal.factualEvidence = verifiedFact;\n        var data = EA.sheetPost({action: \"recommendRewrite\", clientEnvironment: \"BETA_GLASSES\",\n            codigo: EA.state.user.code, equipo: EA.state.machine, original: target.actual,\n            problem: String(issue.message || issue.title || \"\"), context: target.context,\n            issueId: issue.issueId, componentId: issue.componentId || \"\", reviewId: proposal.reviewId, verifiedFact: verifiedFact});\n        if (!data || data.ok !== true || typeof data.proposal !== \"string\" ||\n            !EA.trim(data.proposal) || data.proposal === target.actual) {\n            throw new Error(data && (data.mensaje || data.message) || \"No se pudo obtener una propuesta de redacción.\");\n        }\n        if (EA.getIssueById(issueId) !== issue) throw new Error(EA.rewriteStaleMessage);\n        EA.assertRewriteCurrent(issue, proposal);\n        EA.rewriteSequence = (EA.rewriteSequence || 0) + 1;\n        proposal.token = \"rewrite-\" + new Date().getTime() + \"-\" + EA.rewriteSequence;\n        proposal.proposed = data.proposal;\n        proposal.explanation = String(data.explanation || \"\");\n        if (!target.safe) proposal.blockedReason = \"El anclaje no es único y vigente. Usa Ir al texto y resuelve manualmente.\";\n        var safety = EA.rewriteFactualSafety(target.actual, data.proposal, verifiedFact);\n        proposal.safetyStatus = safety.status;\n        if (!safety.canApply || data.canApply === false) {\n            proposal.canApply = false;\n            proposal.blockedReason = safety.reason || String(data.blockedReason || \"Propuesta insegura. Resuelve manualmente.\");\n        }\n        issue.rewriteProposal = proposal;\n        return proposal;\n    };\n",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13485.txt",
            "removed": 0
          },
          {
            "label": "Capacidades del backend",
            "path": "backend/beta-release/Rewrite.gs",
            "start": 1,
            "end": 27,
            "code": "/* Isolated beta operation. Recovered from weekend rewrite; no LAB runtime. */\nfunction rewriteCapabilities_() {\n  var props = PropertiesService.getScriptProperties();\n  return {recommendRewrite: props.getProperty(\"BETA_REWRITE_ENABLED\") === \"true\" &&\n    !!props.getProperty(\"OPENAI_API_KEY\") && !!props.getProperty(\"OPENAI_MODEL\"),\n    recommendRewriteVersion: 1};\n}\n\nfunction buscarUsuarioConCapacidades_(codigo, equipo) {\n  var result = buscarUsuario_(codigo, equipo);\n  if (result && result.ok === true && result.encontrado === true && result.autorizado === true) {\n    result.capabilities = rewriteCapabilities_();\n  }\n  return result;\n}\n\nfunction recomendarRedaccion_(data) {\n  if (data.clientEnvironment !== \"BETA_GLASSES\" || !rewriteCapabilities_().recommendRewrite) {\n    throw new Error(\"La recomendación de redacción no está habilitada en este backend beta.\");\n  }\n  var original = data.original, problem = data.problem, context = data.context;\n  if (typeof original !== \"string\" || !limpiar_(original) || original.length > 6000 ||\n      typeof problem !== \"string\" || !limpiar_(problem) || problem.length > 2400 ||\n      typeof context !== \"string\" || !limpiar_(context) || context.length > 10000 ||\n      !limpiar_(data.codigo || \"\") || !limpiar_(data.issueId || \"\") || !limpiar_(data.componentId || \"\")) {\n    throw new Error(\"Falta el fragmento, la observación, el contexto o su identidad; o exceden el límite beta.\");\n  }",
            "link": "excerpts/revisor/beta-glasses/Rewrite-gs-1.txt",
            "removed": 0
          },
          {
            "label": "Protección de hechos",
            "path": "backend/beta-release/RewriteSafety.gs",
            "start": 1,
            "end": 24,
            "code": "/* ES5, deterministic. This binds an existing verification to an exact edit;\n * it does not infer the requested attribute from prose or verify new facts. */\nfunction rewriteFactualSafety_(original, proposed, evidence) {\n  if (!evidence) return {status: \"linguistic\", canApply: true, reason: \"\"};\n  var target = evidence.correctionTarget;\n  var reason = \"La evidencia no identifica una corrección exacta del atributo solicitado. Conserva la observación pendiente y resuélvela manualmente.\";\n  if (evidence.verdict !== \"contradicted\" || !target || target.kind !== \"exact_verified_claim\" ||\n      typeof target.original !== \"string\" || target.original !== original || target.original !== evidence.claim ||\n      typeof target.replacement !== \"string\" || target.replacement !== evidence.suggestedCorrection ||\n      !/\\S/.test(target.replacement) || target.replacement === original ||\n      /^\\s*\\((eliminar|corregir|revisar|verificar)/i.test(target.replacement) ||\n      !evidence.sources || !evidence.sources.length) {\n    return {status: \"uncertain\", canApply: false, reason: reason};\n  }\n  var hasSource = false;\n  for (var i = 0; i < evidence.sources.length; i++) {\n    if (evidence.sources[i] && /^https?:\\/\\//i.test(String(evidence.sources[i].url || \"\"))) hasSource = true;\n  }\n  if (!hasSource) return {status: \"uncertain\", canApply: false, reason: reason};\n  if (proposed !== target.replacement) return {status: \"unsafe\", canApply: false,\n    reason: \"Propuesta insegura: cambia contenido fuera de la corrección factual exacta respaldada. Usa Ir al texto y resuelve manualmente.\"};\n  return {status: \"exact_verified_edit\", canApply: true, reason: \"\"};\n}\n",
            "link": "excerpts/revisor/beta-glasses/RewriteSafety-gs-1.txt",
            "removed": 0
          }
        ],
        "group": "Redacción"
      },
      {
        "key": "btnApplyRewrite",
        "title": "Aplicar propuesta de redacción",
        "stage": "results",
        "mode": "rewrite",
        "flow": "La sugerencia no se aplica automáticamente: se comprueba que el texto siga vigente y que la propuesta sea segura.",
        "steps": [
          {
            "label": "Aprobación explícita",
            "path": "clients/incopy/js/main.js",
            "start": 3542,
            "end": 3565,
            "code": "        el(\"btnReviewHelp\").onclick = requestRewriteProposal;\n        el(\"btnCloseRewrite\").onclick = closeRewriteProposal;\n        el(\"btnApplyRewrite\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue || !issue.rewriteProposal || issue.rewriteProposal.canApply !== true || apiBusy || operationPending) return;\n            applyIssueSafely(issue, issue.rewriteProposal.token);\n        };\n\n        el(\"btnIgnore\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n\n            runHostState(\n                \"ignoreIssue\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Ignorando observación\",\n                issue.issueId\n            );\n        };\n\n        el(\"btnManual\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue || issue.status !== \"pending\") return;",
            "link": "excerpts/revisor/beta-glasses/main-js-3542.txt",
            "removed": 0
          },
          {
            "label": "Vigencia",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13471,
            "end": 13500,
            "code": "    };\n\n    EA.assertRewriteCurrent = function (issue, proposal) {\n        var doc = EA.getDoc(true);\n        var story = proposal ? EA.getStoryById(proposal.storyId) : null;\n        if (!proposal || !issue || issue.status !== \"pending\" || !doc ||\n            String(doc.id) !== String(proposal.docId) || !story || story.isValid === false ||\n            String(EA.state.analysisOperationId || \"\") !== proposal.analysisOperationId ||\n            String(EA.state.reviewId || \"\") !== proposal.reviewId ||\n            String(EA.state.user && EA.state.user.code || \"\") !== proposal.userCode ||\n            String(EA.config && EA.config.endpoint || \"\") !== proposal.endpoint ||\n            String(story.contents) !== proposal.expectedStoryText) {\n            throw new Error(EA.rewriteStaleMessage);\n        }\n    };\n\n    EA.recommendRewriteById = function (issueId) {\n        var issue = EA.getIssueById(String(issueId || \"\"));\n        if (!EA.state.user && !EA.validateUser(false)) throw new Error(\"Usuario no identificado.\");\n        if (!EA.rewriteAvailable() || !EA.rewriteEligibility(issue)) throw new Error(\"Recomendar redacción no está disponible para esta observación.\");\n        var target = EA.rewriteTarget(issue, true);\n        var doc = EA.getDoc(true);\n        if (!doc || String(doc.id) !== String(EA.state.docId)) throw new Error(EA.rewriteStaleMessage);\n        var proposal = {docId: String(doc.id), storyId: target.storyId, actual: target.actual,\n            expectedStoryText: target.text, analysisOperationId: String(EA.state.analysisOperationId || \"\"),\n            reviewId: String(EA.state.reviewId || \"\"), userCode: String(EA.state.user.code),\n            endpoint: String(EA.config.endpoint || \"\"), canApply: target.safe};\n        issue.rewriteProposal = null;\n        var verifiedFact = EA.rewriteFactualEvidence(issue, target.actual);\n        proposal.factualEvidence = verifiedFact;",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13471.txt",
            "removed": 0
          },
          {
            "label": "Aplicación de propuesta",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13530,
            "end": 13571,
            "code": "    };\n\n    EA.applyRewriteById = function (issueId, token, writeGuard) {\n        var issue = EA.getIssueById(String(issueId || \"\"));\n        var proposal = issue && issue.rewriteProposal;\n        if (!proposal || proposal.token !== String(token || \"\")) throw new Error(\"La propuesta ya no está disponible.\");\n        EA.assertRewriteCurrent(issue, proposal);\n        EA.assertRewriteFactualSafe(issue, proposal);\n        if (proposal.canApply !== true) throw new Error(proposal.blockedReason || EA.rewriteStaleMessage);\n        var target = EA.rewriteTarget(issue);\n        if (target.actual !== proposal.actual) throw new Error(EA.rewriteStaleMessage);\n        var expectedAfter = target.text.substring(0, target.start) + proposal.proposed + target.text.substring(target.end + 1);\n        var saved = {type: issue.type, original: issue.original, suggestion: issue.suggestion,\n            applicable: issue.applicable, applicabilityReason: issue.applicabilityReason,\n            applicabilityMessage: issue.applicabilityMessage, requiresVerification: issue.requiresVerification,\n            strictComponent: issue.factCorrectionStrictComponent};\n        try {\n            issue.type = \"correction\"; issue.original = proposal.actual; issue.suggestion = proposal.proposed;\n            issue.requiresVerification = false;\n            issue.factCorrectionStrictComponent = true;\n            issue.applicable = true; issue.applicabilityReason = \"\"; issue.applicabilityMessage = \"\";\n            issue.rewriteExpectedStoryText = proposal.expectedStoryText;\n            EA.state.currentIssueIndex = EA.getIssueIndexById(issue.issueId);\n            EA.applyCurrent(writeGuard);\n            var afterStory = EA.getStoryById(proposal.storyId);\n            var afterText = afterStory && afterStory.isValid !== false ? String(afterStory.contents) : null;\n            if (afterText !== expectedAfter && afterText !== proposal.expectedStoryText) {\n                issue.status = \"pending\";\n                issue.autoApplyConflict = true;\n                proposal.canApply = false;\n                proposal.blockedReason = \"No se pudo confirmar la sustitución completa. Actualiza la nota y revisa de nuevo.\";\n                throw new Error(proposal.blockedReason);\n            }\n            if (afterText !== expectedAfter) issue.status = \"pending\";\n            if (issue.status !== \"applied\") throw new Error(\"La propuesta no se aplicó; vuelve a revisar el fragmento.\");\n            issue.rewriteProposal = null;\n        } finally {\n            delete issue.rewriteExpectedStoryText;\n            issue.type = saved.type;\n            issue.requiresVerification = saved.requiresVerification;\n            issue.factCorrectionStrictComponent = saved.strictComponent;\n            if (issue.status !== \"applied\") {",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13530.txt",
            "removed": 0
          }
        ],
        "group": "Redacción"
      },
      {
        "key": "btnFactSearch",
        "title": "Comprobar con IA",
        "stage": "results",
        "mode": "fact",
        "flow": "Confirma la búsqueda de un dato individual → consulta específica → evaluación y visualización de la evidencia, sin modificar texto.",
        "steps": [
          {
            "label": "Verificación solicitada",
            "path": "clients/incopy/js/main.js",
            "start": 3603,
            "end": 3637,
            "code": "        };\n\n        el(\"btnFactSearch\").onclick = function () {\n            var issue = currentIssue();\n            if (!isVerificationIssue(issue)) return;\n\n            if (issue.verificationSearched) {\n                renderFactResult(issue);\n                return;\n            }\n\n            var review = state;\n            var context = [issue.issueId, review.analysisOperationId, review.analysisIdentity, review.reviewId || \"\"];\n            showFactSearchConfirm(function () {\n                if (state !== review || review.resultsHold || review.analysisValid !== true) return;\n                runHostState(\n                    \"verifyFact\",\n                    context,\n                    \"Buscando el dato…\",\n                    \"Consultando fuentes para esta afirmación\",\n                    issue.issueId,\n                    \"fact\"\n                );\n            });\n        };\n\n        el(\"factConfirmOverlay\").onclick = function (event) {\n            if (event && event.target === el(\"factConfirmOverlay\")) {\n                el(\"factConfirmOverlay\").className = \"cep-modal-overlay hidden\";\n            }\n        };\n\n        el(\"btnFinish\").onclick = function () {\n            if (apiBusy || operationPending || !hasReviewResults(state) ||\n                (state.resultsHold && state.resultsHold !== \"delivery\")) return;",
            "link": "excerpts/revisor/beta-glasses/main-js-3603.txt",
            "removed": 0
          },
          {
            "label": "Puente de verificación",
            "path": "clients/incopy/host/RevisorCEPHost.jsx",
            "start": 1764,
            "end": 1787,
            "code": "        },\n\n        verifyFact: function (issueId, operation, identity, review) {\n            var EA = requireCore(), state = EA.state;\n            var issue = EA.getIssueById(String(issueId || \"\"));\n            var owner = state.user && state.user.code;\n            if (operation === undefined) {\n                operation = state.analysisOperationId;\n                identity = state.analysisIdentity;\n                review = String(state.reviewId || \"\");\n            }\n            var doc = finishContextDocument(EA, operation, identity, review);\n            function stillCurrent() {\n                return !!(doc && owner && EA.state.user && EA.state.user.code === owner &&\n                    sameNativeObject(doc, finishContextDocument(EA, operation, identity, review)) &&\n                    EA.getIssueById(issueId) === issue);\n            }\n            if (!issue || issue.status !== \"pending\" || !stillCurrent()) return finishContextError();\n            EA.verifyFactById(String(issueId || \"\"), stillCurrent);\n            return stateJSON(false);\n        },\n\n        markVerified: function (issueId) {\n            var EA = requireCore();",
            "link": "excerpts/revisor/beta-glasses/RevisorCEPHost-jsx-1764.txt",
            "removed": 0
          },
          {
            "label": "Consulta factual",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13578,
            "end": 13622,
            "code": "    };\n\n    EA.verifyFactById = function (issueId, stillCurrent) {\n        var issue = EA.getIssueById(String(issueId || \"\"));\n        if (!issue) throw new Error(\"Observación no encontrada.\");\n        if (issue.requiresVerification !== true) throw new Error(\"Esta observación no requiere verificación.\");\n\n        if (stillCurrent && !stillCurrent()) throw new Error(\"La búsqueda ya no corresponde a la revisión.\");\n        if (issue.verificationSearched === true && issue.verificationResult) {\n            return issue.verificationResult;\n        }\n\n        if (!EA.state.user) {\n            if (!EA.validateUser(false)) throw new Error(\"Usuario no identificado.\");\n        }\n\n        var claim = EA.trim(issue.verificationClaim || issue.original || \"\");\n        if (!claim) throw new Error(\"No hay un dato concreto para verificar.\");\n\n        var context = \"\";\n        try {\n            var block = EA.state.blockMap[issue.blockId];\n            if (block) context = String(block.text || \"\");\n        } catch (_) {}\n\n        if ((stillCurrent && !stillCurrent()) ||\n            EA.trim(issue.verificationClaim || issue.original || \"\") !== claim)\n            throw new Error(\"La búsqueda ya no corresponde a la revisión.\");\n        var data = EA.sheetPost({\n            action: \"verifyFact\",\n            codigo: EA.state.user.code,\n            equipo: EA.state.machine,\n            claim: claim,\n            context: context,\n            reviewId: EA.state.reviewId || \"\"\n        });\n\n        if (!data || data.ok !== true) {\n            throw new Error(\n                data && (data.message || data.mensaje || data.error) ?\n                String(data.message || data.mensaje || data.error) :\n                \"No se pudo verificar el dato con IA.\"\n            );\n        }\n",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13578.txt",
            "removed": 0
          }
        ],
        "group": "Verificación factual"
      },
      {
        "key": "btnVerified",
        "title": "Marcar como verificado",
        "stage": "results",
        "mode": "fact",
        "flow": "Resolución explícita de un dato verificado, separada de la corrección automática.",
        "steps": [
          {
            "label": "Confirmación factual",
            "path": "clients/incopy/js/main.js",
            "start": 3518,
            "end": 3545,
            "code": "            if (actionType === \"verify\") {\n                if (canMarkFactVerified(issue)) {\n                    el(\"btnVerified\").onclick();\n                } else if (issue.factCorrectionReady === true) {\n                    applyIssueSafely(issue, \"\", \"applyVerifiedFactCorrection\");\n                }\n                return;\n            }\n            if (actionType === \"review\") {\n                runHostState(\n                    \"manualIssue\",\n                    [issue.issueId],\n                    \"Actualizando…\",\n                    \"Marcando revisión editorial\",\n                    issue.issueId,\n                    \"\",\n                    \"Perfecto, lo marco como revisado.\"\n                );\n                return;\n            }\n            if (actionType !== \"auto\") return;\n            applyIssueSafely(issue);\n        };\n\n        el(\"btnReviewHelp\").onclick = requestRewriteProposal;\n        el(\"btnCloseRewrite\").onclick = closeRewriteProposal;\n        el(\"btnApplyRewrite\").onclick = function () {\n            var issue = currentIssue();",
            "link": "excerpts/revisor/beta-glasses/main-js-3518.txt",
            "removed": 0
          },
          {
            "label": "Elegibilidad de corrección",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13223,
            "end": 13254,
            "code": "    };\n\n    EA.factCorrectionEligibility = function (issue) {\n        var result = issue && issue.verificationResult;\n        var correction = result && result.suggestedCorrection !== undefined ?\n            String(result.suggestedCorrection) : \"\";\n        var claim = issue ? EA.trim(issue.verificationClaim || issue.original || \"\") : \"\";\n        var componentId = String(issue && issue.componentId || \"\");\n        var storyId = issue && issue.storyId;\n        var location = null;\n\n        function blocked(reason) { return {ready: false, reason: reason || \"unsafe\"}; }\n\n        if (!issue || issue.status !== \"pending\" || issue.requiresVerification !== true) return blocked(\"not_pending_verification\");\n        if (issue.verificationStatus === \"apply_uncertain\") return blocked(\"apply_result_uncertain\");\n        if (issue.verificationSearched !== true || !result || result.ok !== true ||\n            String(result.verdict || \"\").toLowerCase() !== \"contradicted\") return blocked(\"not_contradicted\");\n        if (!claim || String(issue.original || \"\") !== claim || String(result.claim || \"\") !== claim) return blocked(\"claim_mismatch\");\n        var correctionLabel = EA.trim(correction).toLowerCase();\n        if (!correctionLabel || correction === String(issue.original || \"\") ||\n            correctionLabel.indexOf(\"(eliminar\") === 0 || correctionLabel.indexOf(\"(corregir\") === 0 ||\n            correctionLabel.indexOf(\"(revisar\") === 0 || correctionLabel.indexOf(\"(verificar\") === 0) {\n            return blocked(\"replacement_not_concrete\");\n        }\n        if (!EA.verificationEvidencePresent(result)) return blocked(\"evidence_missing\");\n        if (issue.scope === \"block\" || !componentId || storyId === undefined || storyId === null ||\n            String(issue.snapshotComponentId || \"\") !== componentId ||\n            String(issue.snapshotStoryId) !== String(storyId)) return blocked(\"snapshot_identity_mismatch\");\n        if (EA.state.analysisValid !== true) return blocked(\"analysis_invalid\");\n\n        try { location = EA.issueLocation(issue, true); } catch (_) { location = null; }\n        if (!location || location.reason || location.resolved || !location.trace ||",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13223.txt",
            "removed": 0
          }
        ],
        "group": "Verificación factual"
      },
      {
        "key": "btnCorrected",
        "title": "Ya corregí (dato)",
        "stage": "results",
        "mode": "fact",
        "flow": "Confirma la edición manual de una observación factual.",
        "steps": [
          {
            "label": "Confirmación del periodista",
            "path": "clients/incopy/js/main.js",
            "start": 3589,
            "end": 3614,
            "code": "        };\n\n        el(\"btnCorrected\").onclick = function () {\n            var issue = currentIssue();\n            if (!isVerificationIssue(issue) || issue.status !== \"pending\") return;\n            runHostState(\n                \"manualIssue\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Dato corregido manualmente\",\n                issue.issueId,\n                \"\",\n                \"Perfecto, lo marco como corregido.\"\n            );\n        };\n\n        el(\"btnFactSearch\").onclick = function () {\n            var issue = currentIssue();\n            if (!isVerificationIssue(issue)) return;\n\n            if (issue.verificationSearched) {\n                renderFactResult(issue);\n                return;\n            }\n\n            var review = state;",
            "link": "excerpts/revisor/beta-glasses/main-js-3589.txt",
            "removed": 0
          },
          {
            "label": "Flujo factual relacionado",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13282,
            "end": 13318,
            "code": "    };\n\n    EA.applyVerifiedFactCorrectionById = function (issueId, writeGuard) {\n        var index = EA.getIssueIndexById(String(issueId || \"\"));\n        var issue = index >= 0 ? EA.state.issues[index] : null;\n        var eligibility = issue ? EA.factCorrectionEligibility(issue) : null;\n        if (!issue) throw new Error(\"Observación no encontrada.\");\n        if (!eligibility || eligibility.ready !== true) {\n            throw new Error(\"No se puede aplicar esta corrección de forma segura. Revisa el dato manualmente.\");\n        }\n        var story = EA.getStoryById(issue.storyId);\n        if (!story || story.isValid === false) throw new Error(\"El contenido ya no está disponible.\");\n        var storyBefore = String(story.contents);\n        var storyAfter = storyBefore;\n\n        var saved = {\n            type: issue.type,\n            requiresVerification: issue.requiresVerification,\n            applicable: issue.applicable,\n            applicabilityReason: issue.applicabilityReason,\n            applicabilityMessage: issue.applicabilityMessage,\n            suggestion: issue.suggestion,\n            original: issue.original,\n            end: issue.end\n        };\n        var applied = false;\n        EA.state.currentIssueIndex = index;\n        issue.type = \"correction\";\n        issue.requiresVerification = false;\n        issue.factCorrectionStrictComponent = true;\n        issue.original = String(issue.verificationClaim || issue.original || \"\");\n        issue.suggestion = eligibility.replacement;\n        issue.applicable = true;\n        issue.applicabilityReason = \"\";\n        issue.applicabilityMessage = \"\";\n        try {\n            try { EA.applyCurrent(writeGuard); }",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13282.txt",
            "removed": 0
          }
        ],
        "group": "Verificación factual"
      },
      {
        "key": "btnIgnore",
        "title": "Ignorar observación",
        "stage": "results",
        "mode": "auto",
        "flow": "Decisión editorial explícita; el estado se actualiza sin aplicar una modificación al texto.",
        "steps": [
          {
            "label": "Acción de descarte",
            "path": "clients/incopy/js/main.js",
            "start": 3548,
            "end": 3576,
            "code": "        };\n\n        el(\"btnIgnore\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n\n            runHostState(\n                \"ignoreIssue\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Ignorando observación\",\n                issue.issueId\n            );\n        };\n\n        el(\"btnManual\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue || issue.status !== \"pending\") return;\n            runHostState(\n                \"manualIssue\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Marcando corrección manual\",\n                issue.issueId,\n                \"\",\n                \"Perfecto, lo marco como corregido manualmente.\"\n            );\n        };\n",
            "link": "excerpts/revisor/beta-glasses/main-js-3548.txt",
            "removed": 0
          }
        ],
        "group": "Resultados"
      },
      {
        "key": "btnNext",
        "title": "Navegar observaciones",
        "stage": "results",
        "mode": "auto",
        "flow": "El panel recorre las observaciones y actualiza la tarjeta activa.",
        "steps": [
          {
            "label": "Evento de navegación",
            "path": "clients/incopy/js/main.js",
            "start": 3496,
            "end": 3512,
            "code": "\n        el(\"btnPrev\").onclick = function () { moveIssue(-1); };\n        el(\"btnNext\").onclick = function () { moveIssue(1); };\n\n        el(\"btnGoto\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n\n            apiCall(\"gotoIssue\", [issue.issueId], function (error) {\n                if (error) {\n                    toast(error);\n                    return;\n                }\n                toast(\"Texto localizado en InCopy\");\n            });\n        };\n",
            "link": "excerpts/revisor/beta-glasses/main-js-3496.txt",
            "removed": 0
          },
          {
            "label": "Navegación y estado",
            "path": "clients/incopy/js/main.js",
            "start": 2151,
            "end": 2187,
            "code": "    }\n\n    function moveIssue(delta) {\n        var issues = state && state.issues ? state.issues : [];\n        var pendingIndexes = [];\n        var position = -1;\n        var i;\n\n        if (!issues.length) return;\n\n        for (i = 0; i < issues.length; i++) {\n            if (issues[i].status === \"pending\") {\n                pendingIndexes.push(i);\n            }\n        }\n\n        if (!pendingIndexes.length) {\n            currentIndex = -1;\n            currentIssueId = \"\";\n            renderResults();\n            return;\n        }\n\n        for (i = 0; i < pendingIndexes.length; i++) {\n            if (pendingIndexes[i] === currentIndex) {\n                position = i;\n                break;\n            }\n        }\n\n        if (position < 0) {\n            position = delta < 0 ? 0 : -1;\n        }\n\n        position += delta;\n\n        if (position < 0) position = pendingIndexes.length - 1;",
            "link": "excerpts/revisor/beta-glasses/main-js-2151.txt",
            "removed": 0
          }
        ],
        "group": "Resultados"
      },
      {
        "key": "btnFinish",
        "title": "Finalizar y entregar nota",
        "stage": "results",
        "mode": "auto",
        "flow": "Cierre con identidad y revisión vigentes → registro de resultado y entrega controlada.",
        "steps": [
          {
            "label": "Cierre desde CEP",
            "path": "clients/incopy/js/main.js",
            "start": 3633,
            "end": 3674,
            "code": "        };\n\n        el(\"btnFinish\").onclick = function () {\n            if (apiBusy || operationPending || !hasReviewResults(state) ||\n                (state.resultsHold && state.resultsHold !== \"delivery\")) return;\n            operationPending = true;\n            var finishEpoch = ++screenEpoch;\n            var previousState = state;\n            var userBeforeFinish = friendlyUserName();\n            var context = [previousState.analysisOperationId, previousState.analysisIdentity, previousState.reviewId];\n\n            function finalizationCall(method, callback) {\n                var callbackEpoch = screenEpoch;\n                apiCall(method, context, callback);\n                var request = activeApiCall;\n                if (!request || request.method !== method) return;\n                window.setTimeout(function () {\n                    if (screenEpoch !== callbackEpoch || activeApiCall !== request) return;\n                    activeApiCall = null;\n                    apiBusy = false;\n                    operationPending = false;\n                    ++screenEpoch;\n                    callback(\"La confirmación del puente no llegó.\", \"\");\n                }, 45000);\n            }\n\n            function deliveryMatches(delivery) {\n                return delivery && delivery.analysisOperationId === context[0] &&\n                    delivery.analysisIdentity === context[1] && delivery.reviewId === context[2];\n            }\n\n            function rememberRegistration(parsed) {\n                previousState.reviewRegistered = true;\n                previousState.reviewId = parsed.reviewId;\n                context[2] = parsed.reviewId;\n            }\n\n            function verifyRegistration() {\n                finalizationCall(\"finishStatus\", function (error, raw) {\n                    if (error) {\n                        holdReviewResults(previousState, \"stale\", \"No se confirmó el registro de la revisión.\");\n                        return;",
            "link": "excerpts/revisor/beta-glasses/main-js-3633.txt",
            "removed": 0
          },
          {
            "label": "Puente de finalización",
            "path": "clients/incopy/host/RevisorCEPHost.jsx",
            "start": 1790,
            "end": 1821,
            "code": "        },\n\n        finish: function (operationId, identity, reviewId) {\n            var EA = requireCore();\n            if (!finishContextDocument(EA, operationId, identity, reviewId)) return finishContextError();\n            var progress = beginFinalization(EA, operationId, identity, reviewId);\n            if (!progress) return finishContextError();\n            function stillCurrent(registered) {\n                return EA.state.user && EA.state.user.code === progress.userCode &&\n                    finishContextDocument(EA, operationId, identity, registered ? EA.state.reviewId : reviewId);\n            }\n            if (EA.state.reviewRegistered !== true && !progress.registrationStarted &&\n                EA.state.registrationStartPhase !== \"uncertain\" && EA.state.finishRegistrationUncertain !== true) {\n                EA.finishAndRegisterReview(true, stillCurrent, function () { progress.registrationStarted = true; });\n            }\n            if (EA.state.reviewRegistered === true && EA.state.analysisOperationId === operationId &&\n                EA.state.analysisIdentity === identity && EA.state.user && EA.state.user.code === progress.userCode)\n                progress.reviewId = String(EA.state.reviewId || \"\");\n            if (!stillCurrent(EA.state.reviewRegistered === true)) return finishContextError();\n            return finishReceipt(EA, reviewId, progress);\n        },\n\n        finishStatus: function (operationId, identity, reviewId) {\n            var EA = requireCore();\n            var progress = currentFinalization(EA, operationId, identity, reviewId);\n            if (!progress || !finishContextDocument(EA, operationId, identity, progress.reviewId)) {\n                return finishContextError();\n            }\n            return finishReceipt(EA, reviewId, progress);\n        },\n\n        deliverNote: function (operationId, identity, reviewId) {",
            "link": "excerpts/revisor/beta-glasses/RevisorCEPHost-jsx-1790.txt",
            "removed": 0
          },
          {
            "label": "Cierre y registro",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 13654,
            "end": 13710,
            "code": "    };\n\n    EA.finishAndRegisterReview = function (silentSuccess, stillCurrent, registering) {\n        if (EA.state.reviewRegistered === true) return;\n        if (EA.state.registrationStartPhase === \"uncertain\" || EA.state.finishRegistrationUncertain === true) {\n            alert(\"El registro sigue sin confirmar. No se volverá a enviar.\");\n            return;\n        }\n        if (!EA.state.user) {\n            if (!EA.validateUser(false)) return;\n        }\n\n        if (\n            !EA.state.blocks ||\n            !EA.state.blocks.length ||\n            !EA.state.issues.length\n        ) {\n            alert(\n                \"No hay una revisión para finalizar.\",\n                \"Revisor Editorial IA\"\n            );\n            return;\n        }\n\n        var pending = EA.pendingCount();\n\n        if (pending > 0) {\n            var verificationPending = EA.verificationPendingCount ?\n                EA.verificationPendingCount() : 0;\n            var warning =\n                \"Todavía quedan \" + pending + \" observación(es) pendientes.\";\n\n            if (verificationPending > 0) {\n                warning +=\n                    \"\\n\\nAdemás quedan \" + verificationPending +\n                    \" dato(s) que todavía no han sido marcados como verificados o corregidos.\" +\n                    \"\\nSe recomienda comprobarlos antes de publicar.\";\n            }\n\n            var ok = confirm(\n                warning + \"\\n\\n¿Deseas finalizar de todas formas?\"\n            );\n            if (!ok) return;\n        }\n\n        if (stillCurrent && !stillCurrent(false)) return;\n        EA.refreshAllBlockTextsFromDocument();\n\n        try {\n            EA.setBusy(\n                true,\n                \"Completando revisión en Google Sheets…\"\n            );\n\n            EA.recalculateStats();\n\n            var completed = false;",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-13654.txt",
            "removed": 0
          },
          {
            "label": "Registro final",
            "path": "clients/incopy/host/RevisorBackendCore.jsx",
            "start": 11993,
            "end": 12038,
            "code": "    };\n\n    EA.finishReviewRegistration = function () {\n        if (!EA.state.user) return false;\n        if (!EA.state.reviewId) return false;\n\n        EA.recalculateStats();\n\n        var pending = EA.pendingCount();\n\n        var data = EA.sheetRequest({\n            action: \"finishReview\",\n            idRevision: EA.state.reviewId,\n            codigo: EA.state.user.code,\n            equipo: EA.state.machine,\n            aplicadas:\n                EA.state.reviewStats.applied,\n            resueltasManual:\n                EA.state.reviewStats.manual,\n            ignoradas:\n                EA.state.reviewStats.ignored,\n            pendientes: pending,\n            estado: \"OK\"\n        });\n\n        if (\n            !data ||\n            data.ok !== true ||\n            String(data.idRevision || data.reviewId || \"\") !== String(EA.state.reviewId)\n        ) {\n            throw new Error(\n                data && (\n                    data.message ||\n                    data.mensaje\n                ) ?\n                String(\n                    data.message ||\n                    data.mensaje\n                ) :\n                \"Sheets no aceptó finishReview.\"\n            );\n        }\n\n        EA.state.reviewRegistered = true;\n        return true;\n    };",
            "link": "excerpts/revisor/beta-glasses/RevisorBackendCore-jsx-11993.txt",
            "removed": 0
          }
        ],
        "group": "Resultados"
      }
    ]
  },
  {
    "id": "press",
    "title": "OasisPressTools",
    "version": "CEP · beta 9.2.4.3",
    "repo": "OasisPressTools",
    "pre": "actual:",
    "root": "cep/client/",
    "ui": "index.html",
    "css": [
      "css/base.css",
      "css/layout.css",
      "css/components.css",
      "css/tools.css",
      "css/onboarding.css"
    ],
    "shape": "Panel CEP original",
    "description": "Automatización de ediciones, asignaciones InCopy, vínculos, imágenes y exportación desde InDesign. Adaptadores y recuperación de trabajos.",
    "actions": [
      {
        "key": "crearEdicion",
        "title": "Crear edición",
        "flow": "CEP → adaptador de comandos → motor ExtendScript → preparación de la edición.",
        "steps": [
          {
            "label": "Puente CEP",
            "path": "cep/client/js/bridge.js",
            "start": 316,
            "end": 347,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + command + \"','\" + quoteScriptString(action || \"\") + \"',\" + Number(total || 0) + \",'\" + quoteScriptString(initials || \"\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startCreateEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getEditionTask(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function requestCancelOperation(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.requestCancelOperation ? $.global.OasisPressToolsAPI.requestCancelOperation() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function releaseOperationState(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.releaseOperationState ? $.global.OasisPressToolsAPI.releaseOperationState() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function openPhotoAction(destination, medium, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoAction ? $.global.OasisPressToolsAPI.openPhotoAction('\" + quoteScriptString(destination || \"Edición\") + \"','\" + quoteScriptString(medium || \"ED\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getIdleSnapshot(series, medium, callback) {\n        // Un cruce por ciclo. Separar también los errores de cada lectura.\n        var script = \"(function(api){var a='',b='',c='';\" +\n            \"try{a=encodeURIComponent(api.toolsQuery('recovery','','','Edici\\\\u00f3n',''));}catch(e1){}\" +",
            "link": "excerpts/press/bridge-js-316.txt",
            "removed": 0
          },
          {
            "label": "Motor de edición",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 5104,
            "end": 5170,
            "code": "    }\n\n    function jvCEPCrearEdicion(job) {\n        var dateText = jvCEPCurrentDate();\n        var medium = jvCEPCurrentMedium();\n        var context = jvCEPFolderContext(dateText, medium);\n        var editionCreatedBefore = context.editionCreated === true;\n        var resolved;\n        var edition;\n        var operationalFile;\n        var documento = null;\n        var created;\n        var copiedTemplate = false;\n        var fallbackDestination;\n        var fallbackDestinationExisted = false;\n\n        jvCEPCheckpoint(job, \"Preparando edición...\");\n        if (context.editionCreated) return '{\"ok\":false,\"editionCreated\":true,\"reason\":\"La edición ya está creada; usa Ajustar páginas\"}';\n\n        resolved = jvCEPResolverPlantillaData(dateText, medium, true);\n        if (!resolved.ok) {\n            alert(resolved.reason);\n            return '{\"ok\":false,\"editionCreated\":false,\"reason\":\"' + jvCEPJsonString(resolved.reason) + '\"}';\n        }\n        try {\n            edition = jvCEPEnsureEditionFolder(context);\n            jvCEPCheckpoint(job, \"Preparando plantilla...\");\n            fallbackDestination = new File(edition.fsName + \"/\" + resolved.file.name);\n            fallbackDestinationExisted = fallbackDestination.exists;\n            operationalFile = jvCEPCopiarPlantillaOperativa(resolved, edition);\n            copiedTemplate = !fallbackDestinationExisted;\n            documento = buscarDocumentoAbierto(operationalFile);\n            if (!documento) documento = app.open(operationalFile);\n            if (!documento || !documento.isValid) throw new Error(\"No se pudo abrir la plantilla operativa.\");\n            try { if (documento.layoutWindows.length > 0) documento.layoutWindows[0].bringToFront(); } catch (errorTraerPlantilla) {}\n            $.global.JV_CEP_CREAR_EDICION_FECHA = jvCEPFechaCrearEdicion(dateText);\n            $.global.JV_CEP_CREAR_EDICION_MEDIO = medium;\n            $.global.JV_CEP_AJUSTE_PRESELECCION = $.global.JVPressToolsSession.cepEditionPreselection || null;\n            try {\n                job.userCancelled = false;\n                jvEjecutarSincrono(\"Crear edicion\", ejecutarCrearEdicion);\n                if (job && job.userCancelled === true) return '{\"ok\":false,\"cancelled\":true,\"reason\":\"USER_CANCELLED\"}';\n                if (job && job.cancelRequested === true) return '{\"ok\":false,\"cancelled\":true,\"reason\":\"USER_CANCELLED\"}';\n                jvCEPCheckpoint(job, \"Edición creada\");\n            } finally {\n                delete $.global.JV_CEP_CREAR_EDICION_FECHA;\n                delete $.global.JV_CEP_CREAR_EDICION_MEDIO;\n                delete $.global.JV_CEP_AJUSTE_PRESELECCION;\n            }\n            context = jvCEPFolderContext(dateText, medium);\n            created = context.editionCreated === true;\n            if (!created) {\n                if (copiedTemplate && operationalFile.exists) {\n                    try { operationalFile.remove(); } catch (errorLimpiarCopiaCancelada) {}\n                }\n                alert(\"La operacion no creo paginas válidas para \" + medium + \". No se movieron archivos auxiliares.\");\n                return '{\"ok\":false,\"editionCreated\":false,\"reason\":\"La operacion no dejo paginas válidas para ' + medium + '\"}';\n            }\n            if (editionCreatedBefore === false && created === true && job) {\n                job.editionCreatedBefore = editionCreatedBefore;\n                job.editionCreatedAfter = created;\n                return '{\"ok\":true,\"editionCreated\":true,\"source\":\"' + resolved.source + '\"}';\n            }\n            return '{\"ok\":true,\"editionCreated\":true,\"source\":\"' + resolved.source + '\",\"warnings\":0}';\n        } catch (errorCrearCEP) {\n            if (created !== true) {\n                jvCEPCerrarPlantillaOperativa(documento, operationalFile, SaveOptions.NO);",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-5104.txt",
            "removed": 0
          },
          {
            "label": "Flujo Adobe",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 17757,
            "end": 17808,
            "code": "    // ============================================================\n\n    function ejecutarCrearEdicion() {\n\n        var ajusteCep = null;\n        var documentoCep = null;\n        try {\n            ajusteCep = $.global.JV_CEP_AJUSTE_PRESELECCION || null;\n            documentoCep = $.global.JV_CEP_AJUSTE_DOCUMENTO || null;\n        } catch (errorContextoAjusteCEP) {\n            ajusteCep = null;\n            documentoCep = null;\n        }\n\n        if (app.documents.length === 0) {\n            alert(\"Debes tener abierto el documento que usarás como plantilla o una página de la edición.\");\n            return;\n        }\n\n        var documentoOriginal = documentoCep || app.activeDocument;\n\n        if (!documentoOriginal.saved) {\n            alert(\"Primero guarda el documento antes de crear o ajustar la edición.\");\n            return;\n        }\n\n        var carpeta = documentoOriginal.filePath;\n        var archivoOriginal = documentoOriginal.fullName;\n\n        /*\n            PRIMERO detectar si la página abierta ya pertenece a una edición.\n            Solo una plantilla real debe preguntar ED / CN / LM.\n        */\n        var edicionDetectada = jvDetectarEdicionDesdeDocumento(\n            documentoOriginal,\n            null\n        );\n\n        var medio = null;\n        var fechaCepOverride = null;\n        try {\n            fechaCepOverride = $.global.JV_CEP_CREAR_EDICION_FECHA;\n        } catch (errorFechaCEPInicial) {\n            fechaCepOverride = null;\n        }\n\n        var medioCepOverride = null;\n        try {\n            medioCepOverride = $.global.JV_CEP_CREAR_EDICION_MEDIO;\n        } catch (errorMedioCEPInicial) {\n            medioCepOverride = null;\n        }",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-17757.txt",
            "removed": 0
          }
        ],
        "group": "Edición"
      },
      {
        "key": "compartirPagina",
        "title": "Compartir página",
        "flow": "CEP → motor de intercambio de páginas.",
        "steps": [
          {
            "label": "Preparación",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 8341,
            "end": 8382,
            "code": "    // ============================================================\n\n    function prepararCompartirPagina() {\n\n        if (app.documents.length === 0) {\n            alert(\n                \"Abre la página que deseas compartir.\"\n            );\n            return;\n        }\n\n        var documento = app.activeDocument;\n\n        if (!documento.saved) {\n            alert(\n                \"Primero guarda el documento actual.\"\n            );\n            return;\n        }\n\n        var config = obtenerCarpetasConfiguradas();\n\n        if (!carpetasCompletas(config)) {\n\n            var configurar = confirm(\n                \"Faltan las carpetas ED, CN o LM.\\r\\r\" +\n                \"¿Configurarlas ahora?\"\n            );\n\n            if (!configurar) {\n                return;\n            }\n\n            if (!configurarCarpetasEdiciones()) {\n                return;\n            }\n\n            config = obtenerCarpetasConfiguradas();\n        }\n\n        var datosOrigen = analizarNombrePagina(\n            documento.name",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-8341.txt",
            "removed": 0
          },
          {
            "label": "Ejecución",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 8415,
            "end": 8466,
            "code": "    }\n\n    function compartirPaginaEnDestinos(\n        documentoOrigen,\n        datosOrigen,\n        destinos,\n        configuracion\n    ) {\n\n        var paginaOrigen =\n            obtenerPaginaActivaDocumento(\n                documentoOrigen,\n                datosOrigen.pagina\n            );\n\n        if (\n            paginaOrigen === null ||\n            !paginaOrigen.isValid\n        ) {\n            alert(\n                \"No se pudo determinar la página activa del documento origen.\"\n            );\n            return;\n        }\n\n        var capaOrigen =\n            obtenerCapaTrabajo(\n                documentoOrigen\n            );\n\n        if (\n            capaOrigen === null ||\n            !capaOrigen.isValid\n        ) {\n            alert(\n                \"No se encontró una capa editable para copiar.\\\\r\\\\r\" +\n                \"OasisPressTools busca primero Capa 1 y evita capas de avisos.\"\n            );\n            return;\n        }\n\n        var objetosOrigen =\n            obtenerObjetosDentroPagina(\n                paginaOrigen,\n                capaOrigen\n            );\n\n        var posicionRelativaOrigen =\n            obtenerPosicionRelativaContenido(\n                objetosOrigen,\n                paginaOrigen\n            );",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-8415.txt",
            "removed": 0
          }
        ],
        "group": "Edición"
      },
      {
        "key": "traerPagina",
        "title": "Traer página",
        "flow": "Motor de recuperación entre ediciones.",
        "steps": [
          {
            "label": "Motor",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 16211,
            "end": 16282,
            "code": "    }\n\n    function jvTraerPaginaAvanzado(configOpcional, feedback) {\n        if (app.documents.length === 0) {\n            jvTransferNotificar(feedback, \"No hay documento destino abierto.\", \"No hay documento abierto\", \"error\");\n            return;\n        }\n\n        var destinoDoc = app.activeDocument;\n        if (!destinoDoc.saved) {\n            jvTransferNotificar(feedback, \"Primero guarda el documento destino.\", \"Guarda el documento destino\", \"warning\");\n            return;\n        }\n\n        var config = configOpcional || obtenerCarpetasConfiguradas();\n        var mediosFuente = [\"ED\",\"CN\",\"LM\"];\n        if (configOpcional) {\n            mediosFuente = [];\n            if (config.ED && config.ED.exists) mediosFuente.push(\"ED\");\n            if (config.CN && config.CN.exists) mediosFuente.push(\"CN\");\n            if (config.LM && config.LM.exists) mediosFuente.push(\"LM\");\n            if (mediosFuente.length === 0) {\n                jvTransferNotificar(feedback, \"No hay carpetas de edición disponibles para la fecha CEP seleccionada.\", \"Origen no disponible\", \"error\");\n                return;\n            }\n        } else if (!carpetasCompletas(config)) {\n            jvTransferNotificar(feedback, \"Configura primero las carpetas ED, CN y LM.\", \"Carpetas no configuradas\", \"warning\");\n            return;\n        }\n\n        var medioFuente = jvElegirMedioUno(\n            mediosFuente,\n            \"Traer desde\"\n        );\n        if (medioFuente === null) {\n            return;\n        }\n\n        var paginaFuenteInfo = jvElegirPaginaMedio(\n            medioFuente,\n            config[medioFuente],\n            \"Página que deseas traer\",\n            feedback\n        );\n        if (paginaFuenteInfo === null) {\n            return;\n        }\n\n        var fuenteDoc = buscarDocumentoAbierto(\n            paginaFuenteInfo.archivo\n        );\n        var abiertoFuente = false;\n\n        if (fuenteDoc === null) {\n            fuenteDoc = app.open(\n                paginaFuenteInfo.archivo\n            );\n            abiertoFuente = true;\n        }\n\n        var paginaFuente = obtenerPaginaPorNumero(\n            fuenteDoc,\n            paginaFuenteInfo.pagina\n        );\n\n        if (!paginaFuente) {\n            if (abiertoFuente) {\n                fuenteDoc.close(SaveOptions.NO);\n            }\n            jvTransferNotificar(feedback, \"No se encontró la página dentro del archivo origen.\", \"Página no encontrada\", \"error\");\n            return;\n        }",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-16211.txt",
            "removed": 0
          }
        ],
        "group": "Edición"
      },
      {
        "key": "ajustarEdicion",
        "title": "Ajustar páginas",
        "group": "Edición",
        "flow": "Preparación y validación de la edición → ajuste contextual del número de páginas.",
        "steps": [
          {
            "label": "Preparación CEP",
            "path": "cep/client/js/app.js",
            "start": 649,
            "end": 695,
            "code": "    }\n\n    function prepararAjustarEdicion() {\n        var current = global.OasisState.get();\n        if (current.contextRefreshing || !current.context || current.context.date !== current.workingDate || current.context.medium !== current.medium) {\n            refreshContext(function () { prepararAjustarEdicion(); });\n            return;\n        }\n        pendingEditionFlow = {kind: \"ajustarEdicion\", action: \"\"};\n        global.OasisUI.openEditionChoice(current.context.editionPageCount || 0);\n    }\n\n    function cancelarModalEdicion() {\n        createDiagnostic(\"modalCancel\", \"pendingEditionIntent=\" + String(!!pendingEditionFlow) + \" pendingCreateOpen=\" + String(pendingCreateOpen));\n        pendingEditionFlow = null;\n        pendingCreateOpen = false;\n        global.OasisUI.closeModal();\n        global.OasisState.set({contextRefreshing: false, contextStatus: \"idle\"});\n    }\n\n    function elegirAccionEdicion(action) {\n        if (!pendingEditionFlow) return;\n        abrirTotalEdicionDesdeCEP(action);\n    }\n\n    function validarTotalEdicion(value) {\n        var clean = String(value || \"\").replace(/^\\s+|\\s+$/g, \"\");\n        var total = Number(clean);\n        if (!clean || isNaN(total) || total < 1 || total !== Math.floor(total)) {\n            global.OasisUI.setModalError(\"Indica un n\\u00FAmero entero mayor que cero.\");\n            return null;\n        }\n        return total;\n    }\n\n    function normalizarInicialesEdicion(value) {\n        var clean = String(value === undefined || value === null ? \"\" : value).replace(/^\\s+|\\s+$/g, \"\");\n        clean = clean.replace(/[\\\\\\/:\\*\\?\"<>\\|]/g, \"-\");\n        return clean.replace(/\\s+/g, \" \");\n    }\n\n    function continuarCrearEdicion(totalValue, initialsValue) {\n        var total = validarTotalEdicion(totalValue);\n        var initials = normalizarInicialesEdicion(initialsValue);\n        if (total === null) {\n            global.OasisUI.setCreateError(\"Indica un n\\u00FAmero entero mayor que cero.\");\n            return;",
            "link": "excerpts/press/expanded/app-js-649.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 320,
            "end": 337,
            "code": "        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getEditionTask(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function requestCancelOperation(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.requestCancelOperation ? $.global.OasisPressToolsAPI.requestCancelOperation() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }",
            "link": "excerpts/press/expanded/bridge-js-320.txt",
            "removed": 0
          },
          {
            "label": "Motor de ajuste",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 5086,
            "end": 5111,
            "code": "    }\n\n    function jvCEPAjustarEdicion(job) {\n        var dateText = jvCEPCurrentDate();\n        var medium = jvCEPCurrentMedium();\n        var context = jvCEPFolderContext(dateText, medium);\n        if (context.editionSeries && context.editionSeriesMatchesContext === false) {\n            var mismatchMessage = \"No se puede ajustar la edición.\\r\\rLa serie encontrada \" +\n                context.editionSeries +\n                \" no corresponde a la fecha seleccionada.\\r\\rSe esperaba una serie \" +\n                context.editionExpectedSeriesPrefix + \"*.\";\n            return '{\"ok\":false,\"editionCreated\":true,\"reason\":\"' +\n                jvCEPJsonString(mismatchMessage) + '\"}';\n        }\n        jvCEPCheckpoint(job, \"Preparando edición...\");\n        if (!context.editionCreated) return '{\"ok\":false,\"editionCreated\":false,\"reason\":\"La edición aún no está creada\"}';\n        jvCEPCheckpoint(job, \"Ajustando páginas...\", 0, context.editionPageCount);\n        return jvCEPEjecutarAjusteContextual(job, context, medium, $.global.JVPressToolsSession.cepEditionPreselection || null);\n    }\n\n    function jvCEPCrearEdicion(job) {\n        var dateText = jvCEPCurrentDate();\n        var medium = jvCEPCurrentMedium();\n        var context = jvCEPFolderContext(dateText, medium);\n        var editionCreatedBefore = context.editionCreated === true;\n        var resolved;",
            "link": "excerpts/press/expanded/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-5086.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "abrirCarpeta",
        "title": "Abrir carpeta de edición",
        "group": "Edición",
        "flow": "Consulta de contexto y solicitud al host para abrir la carpeta de edición.",
        "steps": [
          {
            "label": "Disparador y validación",
            "path": "cep/client/js/app.js",
            "start": 951,
            "end": 984,
            "code": "    }\n\n    function abrirCarpeta() {\n        global.OasisBridge.openEditionFolder(function (result) {\n            var response = result;\n            global.OasisState.set({\n                statusMain: response && response.ok ? \"Listo\" : \"No disponible\",\n                lastAction: response && response.message ? response.message : result\n            });\n        });\n    }\n\n    function diagnosticarPlantilla() {\n        var current = global.OasisState.get();\n        global.OasisBridge.resolveEditionTemplate(current.workingDate, function (result) {\n            var response = result || {};\n            global.OasisState.set({\n                statusMain: response.ok ? \"Plantilla localizada\" : \"Plantilla no resuelta\",\n                lastAction: response.ok ? response.source + \": \" + response.path : response.reason || \"Sin diagnóstico\"\n            });\n        });\n    }\n\n    function applyContext(result, preserveStatus, requestGeneration) {\n        var context = result;\n        var current = global.OasisState.get();\n        if (requestGeneration !== undefined && requestGeneration !== null && requestGeneration !== contextGeneration) {\n            createDiagnostic(\"contextApplied\", \"stale\");\n            return false;\n        }\n        if (!context || !context.date) {\n            global.OasisState.set({statusMain: \"Error de contexto\"});\n            createDiagnostic(\"contextApplied\", \"invalid\");\n            return false;",
            "link": "excerpts/press/expanded/app-js-951.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 387,
            "end": 399,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.resolveEditionTemplate ? $.global.OasisPressToolsAPI.resolveEditionTemplate('\" + quoteScriptString(date) + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function openEditionFolder(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openEditionFolder ? $.global.OasisPressToolsAPI.openEditionFolder() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", callback);\n    }\n    function openPhotoDestination(workingDate, medium, relativePath, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoDestination ? $.global.OasisPressToolsAPI.openPhotoDestination('\" + quoteScriptString(workingDate) + \"','\" + quoteScriptString(medium) + \"','\" + quoteScriptString(relativePath || \"Edición\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    global.OasisBridge = {ping: ping, getStatus: getStatus, startReview: startReview, startCommand: startCommand, startCreateEdition: startCreateEdition, startAdjustEdition: startAdjustEdition, getEditionDialogDefaults: getEditionDialogDefaults, startDispatchProbe: startDispatchProbe, getEditionTask: getEditionTask, requestCancelOperation: requestCancelOperation, releaseOperationState: releaseOperationState, openPhotoAction: openPhotoAction, getImageJobsState: getImageJobsState, recoverPhoto: recoverPhoto, getContext: getContext, getActiveEditionPage: getActiveEditionPage, setContext: setContext, getPhotoDestinations: getPhotoDestinations, createPhotoCategory: createPhotoCategory, resolveEditionTemplate: resolveEditionTemplate, openEditionFolder: openEditionFolder, openPhotoDestination: openPhotoDestination};\n    global.OasisBridge.getIdleSnapshot = getIdleSnapshot;\n    global.OasisBridge.toolsQuery = toolsQuery;\n}(window));\n",
            "link": "excerpts/press/expanded/bridge-js-387.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "requestCancelOperation",
        "title": "Cancelar operación",
        "group": "Edición",
        "flow": "Solicitud de cancelación y seguimiento del estado de la edición.",
        "steps": [
          {
            "label": "Control de cancelación",
            "path": "cep/client/js/app.js",
            "start": 435,
            "end": 469,
            "code": "        }\n\n        if (action === \"requestCancelOperation\") {\n            global.OasisBridge.requestCancelOperation(function (result) {\n                var current = global.OasisState.get();\n                var currentOperation = current.operation || {};\n                var cancelledOperation = {};\n                var key;\n                for (key in currentOperation) {\n                    if (currentOperation.hasOwnProperty(key)) cancelledOperation[key] = currentOperation[key];\n                }\n                if (result && result.ok) {\n                    cancelledOperation.status = result.status || \"cancelling\";\n                    cancelledOperation.cancelRequested = true;\n                    global.OasisState.set({statusMain: result.status === \"cancelled\" ? \"Cancelado\" : \"Cancelando\", queue: result.status || \"cancelling\", lastAction: result.status === \"cancelled\" ? \"Operación cancelada por el usuario\" : \"Cancelación solicitada\", operation: cancelledOperation});\n                    vigilarCrearEdicion();\n                } else {\n                    global.OasisState.set({statusMain: \"Error\", lastAction: result && result.reason ? result.reason : \"No se pudo cancelar\"});\n                }\n            });\n            return;\n        }\n\n        if (action === \"releaseOperationState\") {\n            global.OasisBridge.releaseOperationState(function (result) {\n                global.OasisState.set({statusMain: result && result.ok ? \"Listo\" : \"Error\", queue: \"-\", lastAction: result && result.ok ? \"Estado liberado\" : (result && result.reason ? result.reason : \"No se pudo liberar\")});\n                refreshContext();\n            });\n            return;\n        }\n\n        if (action === \"colocarFoto\") {\n            colocarFoto();\n            return;\n        }",
            "link": "excerpts/press/expanded/app-js-435.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 333,
            "end": 347,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function requestCancelOperation(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.requestCancelOperation ? $.global.OasisPressToolsAPI.requestCancelOperation() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function releaseOperationState(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.releaseOperationState ? $.global.OasisPressToolsAPI.releaseOperationState() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function openPhotoAction(destination, medium, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoAction ? $.global.OasisPressToolsAPI.openPhotoAction('\" + quoteScriptString(destination || \"Edición\") + \"','\" + quoteScriptString(medium || \"ED\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getIdleSnapshot(series, medium, callback) {\n        // Un cruce por ciclo. Separar también los errores de cada lectura.\n        var script = \"(function(api){var a='',b='',c='';\" +\n            \"try{a=encodeURIComponent(api.toolsQuery('recovery','','','Edici\\\\u00f3n',''));}catch(e1){}\" +",
            "link": "excerpts/press/expanded/bridge-js-333.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "releaseOperationState",
        "title": "Liberar estado",
        "group": "Edición",
        "flow": "Solicitud de liberación y actualización del contexto de edición.",
        "steps": [
          {
            "label": "Liberación de estado",
            "path": "cep/client/js/app.js",
            "start": 456,
            "end": 474,
            "code": "        }\n\n        if (action === \"releaseOperationState\") {\n            global.OasisBridge.releaseOperationState(function (result) {\n                global.OasisState.set({statusMain: result && result.ok ? \"Listo\" : \"Error\", queue: \"-\", lastAction: result && result.ok ? \"Estado liberado\" : (result && result.reason ? result.reason : \"No se pudo liberar\")});\n                refreshContext();\n            });\n            return;\n        }\n\n        if (action === \"colocarFoto\") {\n            colocarFoto();\n            return;\n        }\n\n        if (action === \"recuperarFoto\") {\n            global.OasisState.set({statusMain: \"Recuperación\", lastAction: \"Selecciona una foto fallida\"});\n            global.OasisBridge.recoverPhoto(function (result) {\n                global.OasisState.set({",
            "link": "excerpts/press/expanded/app-js-456.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 336,
            "end": 350,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.requestCancelOperation ? $.global.OasisPressToolsAPI.requestCancelOperation() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function releaseOperationState(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.releaseOperationState ? $.global.OasisPressToolsAPI.releaseOperationState() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function openPhotoAction(destination, medium, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoAction ? $.global.OasisPressToolsAPI.openPhotoAction('\" + quoteScriptString(destination || \"Edición\") + \"','\" + quoteScriptString(medium || \"ED\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getIdleSnapshot(series, medium, callback) {\n        // Un cruce por ciclo. Separar también los errores de cada lectura.\n        var script = \"(function(api){var a='',b='',c='';\" +\n            \"try{a=encodeURIComponent(api.toolsQuery('recovery','','','Edici\\\\u00f3n',''));}catch(e1){}\" +\n            \"try{b=encodeURIComponent(api.getImageJobsState());}catch(e2){}\" +\n            \"try{c=encodeURIComponent(api.getActiveEditionPage('\" + quoteScriptString(series || \"\") + \"','\" + quoteScriptString(medium || \"ED\") + \"'));}catch(e3){}\" +\n            \"return [a,b,c].join('|');}($.global.OasisPressToolsAPI))\";",
            "link": "excerpts/press/expanded/bridge-js-336.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "asignaciones",
        "title": "Asignar",
        "flow": "CEP → acción de asignaciones → motor InDesign/InCopy.",
        "steps": [
          {
            "label": "Control de interfaz",
            "path": "cep/client/js/app.js",
            "start": 256,
            "end": 293,
            "code": "    }\n\n    function startAssignmentsAction(action) {\n        var assignmentMedium = action === \"asignaciones\" ? global.OasisState.get().medium : undefined;\n        global.OasisState.set({statusMain: \"Enviando\", queue: \"-\", lastAction: actionLabel(action), assignmentsInFlight: true, assignmentsFeedback: null});\n        global.OasisBridge.startCommand(action, function (result) {\n            var feedback = null;\n            try { feedback = JSON.parse(String(result || \"\")); } catch (errorAssignmentsFeedback) {}\n            if (feedback && feedback.level && feedback.message) {\n                global.OasisState.set({statusMain: {success: \"Listo\", warning: \"Advertencia\", error: \"Error\", rejected: \"Rechazado\", cancelled: \"Cancelado\"}[feedback.level] || \"Respuesta recibida\",\n                    queue: \"-\", lastAction: feedback.message, lastRawResult: result, assignmentsInFlight: false, assignmentsFeedback: feedback});\n            } else {\n                var rejected = String(result || \"\").indexOf(\"OASIS_REJECTED|BUSY|\") === 0;\n                global.OasisState.set({statusMain: rejected ? \"Rechazado\" : \"Error\", queue: \"-\",\n                    lastAction: rejected ? \"OasisPressTools está ocupado\" : \"No se pudo confirmar el resultado\",\n                    lastRawResult: result, assignmentsInFlight: false});\n            }\n        }, assignmentMedium);\n    }\n\n    function onAction(action) {\n        captureVisualDiagnostic(\"command-start\", action);\n        var current = global.OasisState.get();\n        global.OasisState.set({qfFeedbackActive: action === \"quitarFondo\"});\n        if (global.OasisTools && global.OasisTools.handle(action)) return;\n        if (action === \"cancelarTrabajosImagen\") {\n            cancelImageJobs();\n            return;\n        }\n\n        if (action === \"verCarpetas\" || action === \"acercaDe\") {\n            global.OasisBridge.startCommand(action, function (result) {\n                global.OasisState.set({\n                    statusMain: commandResultStatus(result),\n                    queue: \"-\",\n                    lastAction: result\n                });\n                if (commandResultCanRefresh(result)) refreshStatus();",
            "link": "excerpts/press/app-js-256.txt",
            "removed": 0
          },
          {
            "label": "Puente de comandos",
            "path": "cep/client/js/bridge.js",
            "start": 307,
            "end": 333,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('revisarPagina') : 'OASIS_API_MISSING'\", callback);\n    }\n    function startCommand(command, callback, assignmentMedium) {\n        if (command === \"optimizar\") { startOptimizar(callback); return; }\n        var mediumArgument = command === \"asignaciones\" && assignmentMedium !== undefined ? \",'\" + quoteScriptString(assignmentMedium) + \"'\" : \"\";\n        var resultCallback = callback;\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + quoteScriptString(command) + \"'\" + mediumArgument + \") : 'OASIS_API_MISSING'\", resultCallback);\n    }\n    function startEdition(command, action, total, initials, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + command + \"','\" + quoteScriptString(action || \"\") + \"',\" + Number(total || 0) + \",'\" + quoteScriptString(initials || \"\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startCreateEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getEditionTask(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));",
            "link": "excerpts/press/bridge-js-307.txt",
            "removed": 0
          },
          {
            "label": "Motor de asignaciones",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 19905,
            "end": 19972,
            "code": "    // ============================================================\n\n    function ejecutarAsignaciones(feedback, medioCEP) {\n\n        var redibujadoOriginal =\n            app.scriptPreferences.enableRedraw;\n\n        app.scriptPreferences.enableRedraw =\n            false;\n\n        if (app.documents.length === 0) {\n            app.scriptPreferences.enableRedraw =\n                redibujadoOriginal;\n            jvAssignmentsNotificar(feedback, \"error\", \"No hay documento abierto\", \"No hay documentos abiertos en InDesign.\");\n            app.scriptPreferences.enableRedraw =\n                redibujadoOriginal;\n            return;\n        }\n\n        var configuracion = null;\n        var medio = medioCEP === \"ED\" ? \"EDIASA\" : medioCEP;\n        // El flujo clásico conoce el medio al cerrar su selector histórico.\n        if (medioCEP === undefined) {\n            configuracion = seleccionarConfiguracionAsignacion(medioCEP);\n            if (configuracion === null) {\n                if (feedback) jvAssignmentsNotificar(feedback, \"cancelled\", \"Operación cancelada\");\n                app.scriptPreferences.enableRedraw = redibujadoOriginal;\n                return false;\n            }\n            medio = configuracion.medio;\n        }\n\n        var crearCarpetasAutorizado = false;\n        var documentoActivo = app.activeDocument;\n        var rutasPrevias;\n        var rutasCreadas;\n        // En CEP, comprobar el activo antes de pedir contenido o nombre.\n        if (documentoActivo.saved) {\n            rutasPrevias = obtenerRutas(documentoActivo, medio, true);\n            if (rutasPrevias.correcto && (!rutasPrevias.carpetaICMA.exists || !rutasPrevias.carpetaICML.exists)) {\n                crearCarpetasAutorizado = confirmarCarpetasAsignaciones(medio);\n                if (!crearCarpetasAutorizado) {\n                    app.scriptPreferences.enableRedraw = redibujadoOriginal;\n                    if (feedback) jvAssignmentsNotificar(feedback, \"cancelled\", \"Operación cancelada\");\n                    return false;\n                }\n                rutasCreadas = obtenerRutas(documentoActivo, medio);\n                if (!rutasCreadas.correcto) {\n                    app.scriptPreferences.enableRedraw = redibujadoOriginal;\n                    jvAssignmentsNotificar(feedback, \"error\", rutasCreadas.mensaje);\n                    return;\n                }\n            }\n        }\n\n        if (configuracion === null) {\n            configuracion = seleccionarConfiguracionAsignacion(medioCEP);\n            if (configuracion === null) {\n                if (feedback) jvAssignmentsNotificar(feedback, \"cancelled\", \"Operación cancelada\");\n                app.scriptPreferences.enableRedraw = redibujadoOriginal;\n                return false;\n            }\n        }\n\n        var modo =\n            configuracion.modo;\n\n        var documentos = [];",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-19905.txt",
            "removed": 0
          }
        ],
        "group": "Asignaciones"
      },
      {
        "key": "revisarPagina",
        "title": "Revisar página",
        "flow": "CEP → revisión de página en el documento activo.",
        "steps": [
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 304,
            "end": 330,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getStatus ? $.global.OasisPressToolsAPI.getStatus() : 'OASIS_API_MISSING'\", callback);\n    }\n    function startReview(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('revisarPagina') : 'OASIS_API_MISSING'\", callback);\n    }\n    function startCommand(command, callback, assignmentMedium) {\n        if (command === \"optimizar\") { startOptimizar(callback); return; }\n        var mediumArgument = command === \"asignaciones\" && assignmentMedium !== undefined ? \",'\" + quoteScriptString(assignmentMedium) + \"'\" : \"\";\n        var resultCallback = callback;\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + quoteScriptString(command) + \"'\" + mediumArgument + \") : 'OASIS_API_MISSING'\", resultCallback);\n    }\n    function startEdition(command, action, total, initials, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + command + \"','\" + quoteScriptString(action || \"\") + \"',\" + Number(total || 0) + \",'\" + quoteScriptString(initials || \"\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startCreateEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));",
            "link": "excerpts/press/bridge-js-304.txt",
            "removed": 0
          },
          {
            "label": "Motor de revisión",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 14204,
            "end": 14275,
            "code": "    // ============================================================\n\n    function jvRevisarPaginaActiva(feedback) {\n        var resultado = jvAnalizarPaginaActiva();\n        jvMostrarResultadoRevision(resultado, feedback);\n        return resultado;\n    }\n\n    function jvAnalizarPaginaActiva() {\n        var resultado = {\n            criticos: [],\n            advertencias: [],\n            informacion: []\n        };\n\n        if (app.documents.length === 0) {\n            resultado.criticos.push(\"No hay documento abierto.\");\n            return resultado;\n        }\n\n        var doc = app.activeDocument;\n        var paginas = jvPaginasPliegoActivo(doc);\n        if (paginas.length === 0) {\n            resultado.criticos.push(\"No se pudo determinar la página o pliego activo.\");\n            return resultado;\n        }\n\n        resultado.informacion.push(\n            paginas.length === 1\n                ? (\"Página revisada: \" + paginas[0].name)\n                : (\"Páginas revisadas: \" + paginas[0].name + \"–\" + paginas[paginas.length - 1].name)\n        );\n\n        var fuentesVistas = {};\n        var p;\n        for (p = 0; p < paginas.length; p++) {\n            var pagina = paginas[p];\n            var etiquetaPagina = \"pág. \" + pagina.name;\n\n            var graficos = [];\n            try { graficos = pagina.allGraphics; } catch (eGraphics) {}\n            var i;\n            for (i = 0; i < graficos.length; i++) {\n                var g = graficos[i];\n                var nombre = \"Imagen\";\n                try { nombre = g.itemLink.name; } catch (eName) {}\n                try {\n                    if (g.itemLink.status === LinkStatus.LINK_MISSING) {\n                        resultado.criticos.push(\"Vínculo faltante (\" + etiquetaPagina + \"): \" + nombre);\n                    } else if (g.itemLink.status === LinkStatus.LINK_OUT_OF_DATE) {\n                        resultado.advertencias.push(\"Vínculo modificado (\" + etiquetaPagina + \"): \" + nombre);\n                    }\n                } catch (eStatus) {}\n\n                try {\n                    var ppi = g.effectivePpi;\n                    var minimo = Math.min(Number(ppi[0]),Number(ppi[1]));\n                    var maximo = Math.max(Number(ppi[0]),Number(ppi[1]));\n                    if (minimo < 100) {\n                        resultado.criticos.push(\n                            \"Resolución baja \" + minimo.toFixed(0) + \" ppp (\" + etiquetaPagina + \"): \" + nombre\n                        );\n                    } else if (maximo > 220) {\n                        resultado.advertencias.push(\n                            \"Resolución superior a 220 ppp (\" + maximo.toFixed(0) + \", \" + etiquetaPagina + \"): \" + nombre\n                        );\n                    }\n                } catch (ePPI) {}\n            }\n\n            var marcosTexto = [];\n            try { marcosTexto = pagina.textFrames; } catch (eFrames) {}",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-14204.txt",
            "removed": 0
          }
        ],
        "group": "Asignaciones"
      },
      {
        "key": "eliminarAsignaciones",
        "title": "Eliminar asignaciones",
        "flow": "Validación y retirada de asignaciones del documento.",
        "steps": [
          {
            "label": "Motor",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 13667,
            "end": 13733,
            "code": "    }\n\n    function jvEliminarAsignacionesDocumento(feedback) {\n\n        if (app.documents.length === 0) {\n            jvAssignmentsNotificar(feedback, \"error\", \"No hay documento abierto\", \"No hay ningún documento abierto.\");\n            return;\n        }\n\n        var doc = app.activeDocument;\n\n        var confirmar = confirm(\n            \"Se eliminarán las asignaciones y todos los vínculos \" +\n            \"de InCopy del documento activo.\\r\\r\" +\n            \"Los archivos ICMA de la carpeta se eliminarán.\\r\" +\n            \"Los archivos ICML se conservarán físicamente como respaldo, \" +\n            \"pero quedarán desvinculados de InDesign.\\r\\r\" +\n            \"El contenido visual del diseño se conservará.\\r\\r\" +\n            \"¿Continuar?\"\n        );\n\n        if (!confirmar) {\n            if (feedback) jvAssignmentsNotificar(feedback, \"cancelled\", \"Operación cancelada\");\n            return;\n        }\n\n        var archivosICMA = [];\n        var archivosICML = [];\n        var i;\n        var s;\n\n        /*\n            PASO 1\n            Registrar las rutas ANTES de modificar el documento.\n\n            - ICMA: se eliminarán físicamente después de que el\n              documento haya quedado limpio y se haya guardado.\n            - ICML: se conservarán físicamente como respaldo.\n        */\n\n        for (\n            i = 0;\n            i < doc.assignments.length;\n            i++\n        ) {\n\n            try {\n                var asignacion =\n                    doc.assignments[i];\n\n                try {\n                    if (\n                        asignacion.filePath\n                    ) {\n                        var archivoAsignacion = new File(\n                            asignacion.filePath\n                        );\n\n                        if (/\\.icma$/i.test(String(archivoAsignacion.name))) {\n                            archivosICMA.push(\n                                archivoAsignacion\n                            );\n                        }\n                    }\n                } catch (errorRutaAsignacion) {\n                }\n",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-13667.txt",
            "removed": 0
          }
        ],
        "group": "Asignaciones"
      },
      {
        "key": "actualizarLinks",
        "title": "Links · Actualizar vínculos",
        "group": "Asignaciones",
        "flow": "CEP → comando de asignaciones → comprobación de vínculos de InDesign, actualización de los desactualizados y conteo de faltantes. No guarda el documento.",
        "steps": [
          {
            "label": "Disparador CEP",
            "path": "cep/client/js/app.js",
            "start": 341,
            "end": 359,
            "code": "        }\n\n        if (action === \"actualizarLinks\") {\n            startAssignmentsAction(action);\n            return;\n        }\n\n        if (action === \"asignaciones\" || action === \"eliminarAsignaciones\") {\n            startAssignmentsAction(action);\n            return;\n        }\n\n        if (action === \"optimizar\") {\n            global.OasisBridge.startCommand(\"optimizar\", function (result) {\n                if (result === \"OASIS_DISPATCHED|optimizar\") {\n                    global.OasisState.set({statusMain: \"Procesando\", queue: \"-\", lastAction: result});\n                    return;\n                }\n                global.OasisState.set({",
            "link": "excerpts/press/expanded/app-js-341.txt",
            "removed": 0
          },
          {
            "label": "Gestión de estado",
            "path": "cep/client/js/app.js",
            "start": 256,
            "end": 290,
            "code": "    }\n\n    function startAssignmentsAction(action) {\n        var assignmentMedium = action === \"asignaciones\" ? global.OasisState.get().medium : undefined;\n        global.OasisState.set({statusMain: \"Enviando\", queue: \"-\", lastAction: actionLabel(action), assignmentsInFlight: true, assignmentsFeedback: null});\n        global.OasisBridge.startCommand(action, function (result) {\n            var feedback = null;\n            try { feedback = JSON.parse(String(result || \"\")); } catch (errorAssignmentsFeedback) {}\n            if (feedback && feedback.level && feedback.message) {\n                global.OasisState.set({statusMain: {success: \"Listo\", warning: \"Advertencia\", error: \"Error\", rejected: \"Rechazado\", cancelled: \"Cancelado\"}[feedback.level] || \"Respuesta recibida\",\n                    queue: \"-\", lastAction: feedback.message, lastRawResult: result, assignmentsInFlight: false, assignmentsFeedback: feedback});\n            } else {\n                var rejected = String(result || \"\").indexOf(\"OASIS_REJECTED|BUSY|\") === 0;\n                global.OasisState.set({statusMain: rejected ? \"Rechazado\" : \"Error\", queue: \"-\",\n                    lastAction: rejected ? \"OasisPressTools está ocupado\" : \"No se pudo confirmar el resultado\",\n                    lastRawResult: result, assignmentsInFlight: false});\n            }\n        }, assignmentMedium);\n    }\n\n    function onAction(action) {\n        captureVisualDiagnostic(\"command-start\", action);\n        var current = global.OasisState.get();\n        global.OasisState.set({qfFeedbackActive: action === \"quitarFondo\"});\n        if (global.OasisTools && global.OasisTools.handle(action)) return;\n        if (action === \"cancelarTrabajosImagen\") {\n            cancelImageJobs();\n            return;\n        }\n\n        if (action === \"verCarpetas\" || action === \"acercaDe\") {\n            global.OasisBridge.startCommand(action, function (result) {\n                global.OasisState.set({\n                    statusMain: commandResultStatus(result),\n                    queue: \"-\",",
            "link": "excerpts/press/expanded/app-js-256.txt",
            "removed": 0
          },
          {
            "label": "Motor de actualización",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 13628,
            "end": 13663,
            "code": "    }\n\n    function jvActualizarTodosLosVinculos(feedback) {\n        if (app.documents.length === 0) {\n            jvAssignmentsNotificar(feedback, \"error\", \"No hay documento abierto\", \"No hay ningún documento abierto.\");\n            return;\n        }\n        var doc = app.activeDocument;\n        var actualizados = 0;\n        var faltantes = 0;\n        var errores = 0;\n        var i;\n        for (i = 0; i < doc.links.length; i++) {\n            var link = doc.links[i];\n            try {\n                if (link.status === LinkStatus.LINK_MISSING) {\n                    faltantes++;\n                } else if (\n                    link.status === LinkStatus.LINK_OUT_OF_DATE ||\n                    link.status === LinkStatus.LINK_EMBEDDED\n                ) {\n                    if (link.status === LinkStatus.LINK_OUT_OF_DATE) {\n                        link.update();\n                        actualizados++;\n                    }\n                }\n            } catch (errorLink) {\n                errores++;\n            }\n        }\n        /*\n            Actualizar vínculos NO debe guardar el documento.\n        */\n        jvAssignmentsNotificar(feedback, errores > 0 ? \"error\" : (faltantes > 0 ? \"warning\" : \"success\"),\n            errores > 0 ? \"Links con errores\" : (faltantes > 0 ? \"Links con faltantes\" : \"Links actualizados\"),\n            \"Vínculos actualizados: \" + actualizados + \"\\r\" +",
            "link": "excerpts/press/expanded/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-13628.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "optimizar",
        "title": "Optimizar",
        "flow": "CEP → trabajo con token y consulta de estado → motor de procesamiento → Photoshop.",
        "steps": [
          {
            "label": "Inicio y reintentos",
            "path": "cep/client/js/bridge.js",
            "start": 47,
            "end": 143,
            "code": "    }\n\n    function startOptimizar(callback) {\n        if (optimizarClientAttempt) { callback(\"OASIS_REJECTED|OPTIMIZAR_PREFLIGHT_BUSY\"); return; }\n        var now = new Date().getTime();\n        var previous = readOptimizarPending();\n        var token = previous || (\"cep_\" + now + \"_\" + (++optimizarClientSequence) + \"_\" +\n            Math.random().toString(36).slice(2));\n        var attempt = {token:token, at:now, invalid:0};\n        optimizarClientAttempt = attempt;\n        rememberOptimizar(token);\n\n        function finish(raw, keep) {\n            if (optimizarClientAttempt !== attempt) return;\n            optimizarClientAttempt = null;\n            if (!keep) rememberOptimizar(null);\n            callback(raw);\n        }\n\n        function request(script, waitMs, receive, onMissing) {\n            var settled = false;\n            var timer = global.setTimeout(function () {\n                if (settled || optimizarClientAttempt !== attempt) return;\n                settled = true;\n                onMissing();\n            }, waitMs);\n            evalScript(script, function (raw) {\n                if (settled || optimizarClientAttempt !== attempt) return;\n                settled = true;\n                global.clearTimeout(timer);\n                receive(raw);\n            });\n        }\n\n        function poll() {\n            if (optimizarClientAttempt !== attempt) return;\n            var call = \"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('optimizarEstado','\" +\n                token + \"') : 'OASIS_API_MISSING'\";\n            request(call, 120000, function (raw) {\n                if (/^OASIS_OPTIMIZAR\\|(queued|waiting|continuation_pending|probe_failed|processing)$/.test(raw)) {\n                    attempt.invalid = 0;\n                    global.setTimeout(poll, 150);\n                    return;\n                }\n                var state = raw.indexOf(\"OASIS_OPTIMIZAR|\") === 0 ? raw.split(\"|\")[1] : \"\";\n                var count = raw.split(\"|\")[2], summary = /^\\d+$/.test(count || \"\") ? \" Procesadas por Photoshop: \"+count+\".\" : \"\";\n                if (state === \"uncertain\" && summary) summary = \" Confirmadas: \"+count+\".\";\n                var errors = {\n                    launch_requested:\"Photoshop está iniciándose. Espera a que esté listo y vuelve a pulsar Optimizar.\",\n                    context_partial:\"Cambió el contexto. Revisa los vínculos antes de continuar.\",\n                    dispatch_timeout:\"InDesign no inició la comprobación\",\n                    continuation_timeout:\"Photoshop respondió, pero InDesign no pudo continuar\",\n                    context_cancelled:\"Cambió el documento o la selección\",\n                    busy_cancelled:\"InDesign está ocupado con otra operación\",\n                    unavailable:\"Venció el plazo de cola sin confirmar la respuesta de Photoshop. No se enviaron imágenes.\",\n                    uncertain:\"Resultado incierto. Revisa el intento pendiente antes de repetir.\",\n                    dispatch_error:\"InDesign no pudo programar la comprobación\",\n                    batch_error:\"InDesign informó un error durante Optimizar\",\n                    no_work:\"No hay imágenes pendientes aptas para optimizar.\",\n                    batch_partial:\"Optimizar terminó con errores de imagen o vínculos\",\n                    not_executed:\"Photoshop descartó la orden en cola. No se reenvió\",\n                    late_result:\"Photoshop terminó fuera del plazo. El lote permaneció detenido\",\n                    error:\"InDesign no pudo completar la comprobación\",\n                    unknown:\"InDesign ya no conserva el estado consultado\"\n                };\n                if (state === \"completed\" && /^OASIS_OPTIMIZAR\\|completed\\|[1-9]\\d*$/.test(raw)) {\n                    optimizarClientLog(\"CEP_END_\" + state + (summary ? \" processed=\"+count : \"\"), attempt);\n                    finish(\"OASIS_RETURNED|optimizar\", false);\n                } else if (Object.prototype.hasOwnProperty.call(errors, state)) {\n                    optimizarClientLog(\"CEP_END_\" + state + (summary ? \" processed=\"+count : \"\"), attempt);\n                    finish(\"OASIS_API_ERROR|optimizar|\" + errors[state] + summary, false);\n                } else if (++attempt.invalid < 3) {\n                    global.setTimeout(poll, 500);\n                } else {\n                    unresolved();\n                }\n            }, unresolved);\n        }\n\n        function unresolved() {\n            optimizarClientLog(\"CEP_STATUS_UNCERTAIN\", attempt);\n            finish(\"OASIS_API_ERROR|optimizar|Estado incierto. El próximo clic solo consultará el intento.\", true);\n        }\n\n        if (previous) {\n            optimizarClientLog(\"CEP_RESUME\", attempt);\n            poll();\n            return;\n        }\n        optimizarClientLog(\"CLICK\", attempt);\n        optimizarClientLog(\"CEP_REQUEST\", attempt);\n        var start = \"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('optimizar','\" +\n            token + \"',\" + now + \") : 'OASIS_API_MISSING'\";\n        function reconcile() {\n            optimizarClientLog(\"CEP_DELIVERY_UNCERTAIN\", attempt);\n            global.setTimeout(poll, 500);\n        }",
            "link": "excerpts/press/bridge-js-47.txt",
            "removed": 0
          },
          {
            "label": "Estado de la operación",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 5974,
            "end": 6030,
            "code": "    }\n\n    function jvCEPOptimizarEstado(token) {\n        var job = jvCEPOptimizarIntento;\n        if (!job || job.token !== String(token)) return \"OASIS_OPTIMIZAR|unknown\";\n        // CEP avanza un único paso de Optimizar; la orden Photoshop vuelve por recibo.\n        if (jvCEPOptimizarVigente(job) && !job.avanzando) {\n            var queryAt=new Date().getTime();\n            if (job.estado===\"processing\" && queryAt-job.lastQueryAt>=jvOptQueryLimit) job.abandoned=true;\n            job.lastQueryAt=queryAt;\n            if (job.ultimaConsulta !== job.estado) {\n                job.ultimaConsulta = job.estado;\n                jvCEPOptimizarLog(\"CEP_QUERY\", \"state=\" + job.estado);\n            }\n            jvCEPContinuarOptimizar(job.contexto,job);\n        }\n        return \"OASIS_OPTIMIZAR|\" + job.estado + (job.terminado && job.processed !== undefined ? \"|\"+job.processed : \"\");\n    }\n\n    function jvCEPPhotoshopResponde(job) {\n        var bt = new BridgeTalk();\n        job.bt = bt;\n        bt.target = \"photoshop\";\n        bt.timeout = jvCEPOptimizarPlazoSonda / 1000;\n        bt.body = \"(function(){return 'OASIS_PS_READY';}());\";\n        function recibir(tipo, resultado) {\n            if (!jvCEPOptimizarVigente(job) || job.estado !== \"waiting\") return;\n            var ahora = new Date().getTime();\n            if (ahora >= job.limiteSonda) {\n                job.respuesta = \"late\";\n                job.estado = \"probe_failed\";\n            } else if (tipo === \"result\" && resultado &&\n                String(resultado.body).replace(/^\\s+|\\s+$/g, \"\") === \"OASIS_PS_READY\") {\n                job.respuesta = \"ready\";\n                job.limiteContinuacion = ahora + jvCEPOptimizarPlazoContinuacion;\n                job.estado = \"continuation_pending\";\n            } else {\n                job.respuesta = tipo;\n                job.estado = \"probe_failed\";\n            }\n            jvCEPOptimizarLog(\"PROBE_RESPONSE\", \"status=\" + job.respuesta);\n        }\n        bt.onResult = function (r) { recibir(\"result\", r); };\n        bt.onError = function () { recibir(\"error\", null); };\n        bt.onTimeout = function () { recibir(\"queue_timeout\", null); };\n        bt.onReceived = function () {\n            if (jvCEPOptimizarVigente(job) && !job.acuse && job.estado === \"waiting\") {\n                job.acuse = true;\n                jvCEPOptimizarLog(\"PROBE_RECEIVED\", \"\");\n            }\n        };\n        jvCEPOptimizarLog(\"PROBE_SEND\", \"deadlineMs=\" + jvCEPOptimizarPlazoSonda);\n        job.limiteSonda = new Date().getTime() + jvCEPOptimizarPlazoSonda;\n        job.estado = \"waiting\";\n        try {\n            var enviado = bt.send();\n            jvCEPOptimizarLog(\"PROBE_SENT\", \"accepted=\" + enviado);",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-5974.txt",
            "removed": 0
          },
          {
            "label": "Procesamiento",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 6134,
            "end": 6200,
            "code": "    }\n\n    function jvCEPContinuarOptimizar(contexto,job) {\n        if (!jvCEPOptimizarVigente(job) || job.avanzando) return;\n        job.avanzando=true;\n        try {\n            if (job.estado===\"processing\") { jvOptBatchStep(job); return; }\n            if (jvCEPOptimizarVencer(job,new Date().getTime(),\"cep\")) return;\n            if (!jvCEPOptimizarContextoVigente(contexto)) {\n                jvCEPOptimizarFinalizar(job,\"context_cancelled\",\"\");\n                return;\n            }\n            if ($.global.JVPressToolsSession.busy ||\n                jvCEPEditionTaskIsActive($.global.JVPressToolsSession.cepEditionTask)) {\n                jvCEPOptimizarFinalizar(job,\"busy_cancelled\",\"\");\n                return;\n            }\n            if (job.estado===\"queued\") {\n                jvCEPOptimizarLog(\"PREFLIGHT_START\",\"\");\n                var running=BridgeTalk.isRunning(\"photoshop\");\n                jvCEPOptimizarLog(\"PHOTOSHOP_STATE\",\"running=\"+running);\n                if (jvCEPOptimizarVencer(job,new Date().getTime(),\"cep\")) return;\n                if (!running) {\n                    BridgeTalk.launch(\"photoshop\");\n                    jvCEPOptimizarFinalizar(job,\"launch_requested\",\"\");\n                    return;\n                }\n                jvCEPPhotoshopResponde(job);\n                return;\n            }\n            if (job.estado===\"continuation_pending\") {\n                if (jvCEPOptimizarVencer(job,new Date().getTime(),\"cep\")) return;\n                job.bt=null;\n                jvOptBatchPrepare(job);\n            }\n        } catch (err) {\n            if (job.estado===\"processing\") {\n                var kind=String(err.message || \"\");\n                if (!/^journal (read|release|mismatch|conflict|verify|write|busy|owner|collision)$/.test(kind) && kind!==\"callback mismatch\") kind=\"other\";\n                jvCEPOptimizarLog(\"STEP_ERROR\",\"phase=\"+job.phase+\" kind=\"+kind+\" line=\"+(err.line||0));\n                jvOptBatchEnd(job,job.image?\"uncertain\":\"batch_error\");\n            }\n            else {\n                jvCEPOptimizarLog(\"PREFLIGHT_ERROR\",\"\");\n                jvCEPOptimizarFinalizar(job,\"error\",\"\");\n            }\n        } finally { job.avanzando=false; }\n    }\n\n\n    // Transporte exclusivamente para Optimizar desde CEP. Un avance por consulta.\n    function jvOptJournal() {\n        var base = Folder(Folder.userData.fsName + \"/OasisPressTools\");\n        if (!base.exists && !base.create()) throw Error(\"journal\");\n        var dir = Folder(base.fsName + \"/optimizar-async\");\n        if (!dir.exists && !dir.create()) throw Error(\"journal\");\n        return dir;\n    }\n\n    function jvOptRead(file) {\n        if (!file.exists) return \"\";\n        file.encoding = \"UTF-8\";\n        if (!file.open(\"r\")) throw Error(\"journal read\");\n        try { return file.read(); } finally { file.close(); }\n    }\n\n    function jvOptWrite(file, value) {",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-6134.txt",
            "removed": 0
          }
        ],
        "group": "Fotografía"
      },
      {
        "key": "quitarFondo",
        "title": "Quitar fondo",
        "flow": "CEP → comando de herramienta → cola/helper de procesamiento de imágenes.",
        "steps": [
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 307,
            "end": 333,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('revisarPagina') : 'OASIS_API_MISSING'\", callback);\n    }\n    function startCommand(command, callback, assignmentMedium) {\n        if (command === \"optimizar\") { startOptimizar(callback); return; }\n        var mediumArgument = command === \"asignaciones\" && assignmentMedium !== undefined ? \",'\" + quoteScriptString(assignmentMedium) + \"'\" : \"\";\n        var resultCallback = callback;\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + quoteScriptString(command) + \"'\" + mediumArgument + \") : 'OASIS_API_MISSING'\", resultCallback);\n    }\n    function startEdition(command, action, total, initials, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + command + \"','\" + quoteScriptString(action || \"\") + \"',\" + Number(total || 0) + \",'\" + quoteScriptString(initials || \"\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startCreateEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getEditionTask(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));",
            "link": "excerpts/press/bridge-js-307.txt",
            "removed": 0
          },
          {
            "label": "Motor de quitar fondo",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 11201,
            "end": 11267,
            "code": "    }\n\n    function jvQuitarFondoAPI() {\n\n        jvActualizarEstadoOasis(\n            \"comprobando quitar fondo\"\n        );\n\n        var loteActual =\n            $.global.JVPressToolsSession.qfJobs || [];\n\n        /*\n            Si ya existe un lote:\n            - selección contiene fotos NUEVAS -> añadirlas a la cola;\n            - no hay ninguna foto nueva -> actuar como segundo clic.\n        */\n        if (loteActual.length > 0) {\n\n            var seleccionActual =\n                jvQFPrepararSeleccionActual();\n\n            var nuevas = [];\n            var n;\n\n            for (\n                n = 0;\n                n < seleccionActual.length;\n                n++\n            ) {\n                if (\n                    !jvQFSeleccionYaEstaEnLote(\n                        seleccionActual[n],\n                        loteActual\n                    )\n                ) {\n                    nuevas.push(\n                        seleccionActual[n]\n                    );\n                }\n            }\n\n            if (nuevas.length === 0) {\n                return jvQFAtenderLotePendiente();\n            }\n\n            var entornoAgregar =\n                jvQFDetectarEntorno();\n\n            if (!entornoAgregar.correcto) {\n                alert(\n                    \"Quitar fondo no está disponible.\\r\\r\" +\n                    entornoAgregar.mensaje\n                );\n                return;\n            }\n\n            var agregado =\n                jvQFAgregarPreparadosAlLote(\n                    nuevas,\n                    entornoAgregar\n                );\n\n            if (agregado.enviados.length > 0) {\n                jvQFIniciarMonitor();\n                jvActualizarBotonCancelar(true);\n                jvQFActualizarEstadoLote();\n",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-11201.txt",
            "removed": 0
          }
        ],
        "group": "Fotografía"
      },
      {
        "key": "colocarFoto",
        "title": "Colocar foto",
        "flow": "CEP → módulo de fotografías y flujo de preparación.",
        "steps": [
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 307,
            "end": 333,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('revisarPagina') : 'OASIS_API_MISSING'\", callback);\n    }\n    function startCommand(command, callback, assignmentMedium) {\n        if (command === \"optimizar\") { startOptimizar(callback); return; }\n        var mediumArgument = command === \"asignaciones\" && assignmentMedium !== undefined ? \",'\" + quoteScriptString(assignmentMedium) + \"'\" : \"\";\n        var resultCallback = callback;\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + quoteScriptString(command) + \"'\" + mediumArgument + \") : 'OASIS_API_MISSING'\", resultCallback);\n    }\n    function startEdition(command, action, total, initials, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + command + \"','\" + quoteScriptString(action || \"\") + \"',\" + Number(total || 0) + \",'\" + quoteScriptString(initials || \"\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startCreateEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getEditionTask(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));",
            "link": "excerpts/press/bridge-js-307.txt",
            "removed": 0
          },
          {
            "label": "Módulo de fotos",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 172,
            "end": 228,
            "code": "    // COLOCAR FOTO - FIX5 ESTABLE INTEGRADO\n    // ============================================================\n    function jvCrearModuloColocarFotoFIX5() {\n// [línea omitida: revisión de seguridad]\n\n    function writeSessionLease(fileObj, value) {\n        try {\n            fileObj.encoding = \"UTF-8\";\n            if (!fileObj.open(\"w\")) return false;\n            fileObj.write(String(value));\n            fileObj.close();\n            return true;\n        } catch (_) {\n            try { if (fileObj.opened) fileObj.close(); } catch (__) {}\n            return false;\n        }\n    }\n\n    function createSessionShort() {\n        var value = Math.floor(Math.random() * 4294967296);\n        var hex = value.toString(16).toUpperCase();\n        while (hex.length < 8) hex = \"0\" + hex;\n        return hex;\n    }\n\n    /*\n        Al recargar una build durante pruebas, cancelar los monitores\n        pertenecientes al módulo anterior antes de reemplazar el objeto global.\n        Sin esto un scheduleTask antiguo podía quedar huérfano en la sesión.\n    */\n    try {\n        var APP_ANTERIOR = $.global[GLOBAL_KEY];\n\n        if (APP_ANTERIOR) {\n            if (APP_ANTERIOR.sessionLease) {\n                writeSessionLease(File(APP_ANTERIOR.sessionLease.fsName), \"SESSION_ENDED|\" + nowMs());\n            }\n            try {\n                if (\n                    APP_ANTERIOR.idleTask &&\n                    APP_ANTERIOR.idleTask.isValid\n                ) {\n                    APP_ANTERIOR.idleTask.remove();\n                }\n            } catch (eIdleAnterior) {\n            }\n\n            try {\n                if (APP_ANTERIOR.watchdogTaskId) {\n                    app.cancelTask(\n                        APP_ANTERIOR.watchdogTaskId\n                    );\n                }\n            } catch (eWatchdogAnterior) {\n            }\n\n            try {",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-172.txt",
            "removed": 1
          }
        ],
        "group": "Fotografía"
      },
      {
        "key": "blancoNegro",
        "title": "B/N · Blanco y negro",
        "group": "Fotografía",
        "flow": "CEP → selección contextual de gráficos → trabajos de imagen → código generado para Photoshop → actualización y resumen.",
        "steps": [
          {
            "label": "Disparador y estado",
            "path": "cep/client/js/app.js",
            "start": 397,
            "end": 430,
            "code": "        }\n\n        if (action === \"blancoNegro\" || action === \"configuracion\" || action === \"masHerramientas\") {\n            global.OasisBridge.startCommand(action, function (result) {\n                global.OasisState.set({\n                    statusMain: commandResultStatus(result),\n                    queue: \"-\",\n                    lastAction: result\n                });\n                if (action === \"blancoNegro\") {\n                    refreshImageCancellationState(function (jobsResult) {\n                        if (jobsResult && jobsResult.imageCancellation && jobsResult.imageCancellation.bnActive === true) {\n                            global.OasisState.set({statusMain: \"Procesando\", lastAction: \"B/N en curso\"});\n                            startImageJobsWatch();\n                        } else if (commandResultCanRefresh(result)) {\n                            refreshStatus();\n                        }\n                    });\n                    return;\n                }\n                if (commandResultCanRefresh(result)) refreshStatus();\n            });\n            return;\n        }\n\n        if (action === \"crearEdicion\") {\n            prepararCrearEdicion();\n            return;\n        }\n\n        if (action === \"ajustarEdicion\") {\n            prepararAjustarEdicion();\n            return;\n        }",
            "link": "excerpts/press/expanded/app-js-397.txt",
            "removed": 0
          },
          {
            "label": "Procesamiento contextual",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 10311,
            "end": 10376,
            "code": "    }\n\n    function jvGrisesContextual() {\n\n        if (!jvIniciarProceso(\"Blanco y negro\")) {\n            return false;\n        }\n\n        var tokenProceso =\n            jvObtenerTokenProceso();\n\n        var grisesFinalizadoPorError = false;\n\n        function terminarGrises() {\n            var session = $.global.JVPressToolsSession;\n            if (session.cancelImageOperationToken === tokenProceso) {\n                session.cancelImageOperation = null;\n                session.cancelImageOperationToken = null;\n                session.cancelRequested = false;\n            }\n            jvTerminarProceso(tokenProceso);\n        }\n\n        try {\n\n        if (app.documents.length === 0) {\n            alert(\"No hay ningún documento abierto.\");\n            terminarGrises();\n            return;\n        }\n\n        var documento = app.activeDocument;\n        var graficos = jvObtenerGraficosContextuales(\n            documento\n        );\n\n        var recopilacion =\n            jvConstruirTrabajosDesdeGraficos(\n                documento,\n                graficos,\n                false\n            );\n\n        if (recopilacion.trabajos.length === 0) {\n            terminarGrises();\n            jvMostrarResumenImagen(\n                \"Blanco y negro\",\n                recopilacion,\n                0,\n                0,\n                0,\n                []\n            );\n            return;\n        }\n\n        var confirmar = confirm(\n            \"Se convertirán a escala de grises \" +\n            recopilacion.trabajos.length +\n            \" archivo(s) único(s).\\r\\r¿Continuar?\"\n        );\n\n        if (!confirmar) {\n            terminarGrises();\n            return;\n        }",
            "link": "excerpts/press/expanded/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-10311.txt",
            "removed": 0
          },
          {
            "label": "Automatización Photoshop",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 13326,
            "end": 13442,
            "code": "    }\n\n    function jvCrearCodigoPhotoshopGrises(\n        rutaArchivoURI\n    ) {\n\n        var codigo = \"\";\n\n        codigo +=\n            \"(function () {\\n\";\n\n        codigo +=\n            \"var dialogos = app.displayDialogs;\\n\";\n\n        codigo +=\n            \"var doc = null;\\n\";\n\n        codigo +=\n            \"app.displayDialogs = DialogModes.NO;\\n\";\n\n        codigo +=\n            \"try {\\n\";\n\n        codigo +=\n            \"var archivo = new File(\" +\n            rutaArchivoURI.toSource() +\n            \");\\n\";\n\n        codigo +=\n            \"if (!archivo.exists) throw new Error('No se encontró el archivo.');\\n\";\n\n        codigo +=\n            \"doc = app.open(archivo);\\n\";\n\n        codigo +=\n            \"if (doc.mode == DocumentMode.GRAYSCALE) {\\n\";\n\n        codigo +=\n            \"doc.close(SaveOptions.DONOTSAVECHANGES);\\n\";\n\n        codigo +=\n            \"doc = null;\\n\";\n\n        codigo +=\n            \"app.displayDialogs = dialogos;\\n\";\n\n        codigo +=\n            \"return 'YA_GRIS';\\n\";\n\n        codigo +=\n            \"}\\n\";\n\n        codigo +=\n            \"doc.changeMode(ChangeMode.GRAYSCALE);\\n\";\n\n        codigo +=\n            \"try { if (doc.activeLayer && doc.activeLayer.adjustLevels) doc.activeLayer.adjustLevels(0,255,1.0,5,255); } catch (eNiveles) {}\\n\";\n\n        codigo +=\n            \"doc.save();\\n\";\n\n        codigo +=\n            \"doc.close(SaveOptions.DONOTSAVECHANGES);\\n\";\n\n        codigo +=\n            \"doc = null;\\n\";\n\n        codigo +=\n            \"app.displayDialogs = dialogos;\\n\";\n\n        codigo +=\n            \"return 'OK';\\n\";\n\n        codigo +=\n            \"} catch (e) {\\n\";\n\n        codigo +=\n            \"try { if (doc !== null) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (c) {}\\n\";\n\n        codigo +=\n            \"app.displayDialogs = dialogos;\\n\";\n\n        codigo +=\n            \"return 'ERROR\\\\t' + e.message;\\n\";\n\n        codigo +=\n            \"}\\n\";\n\n        codigo +=\n            \"}());\";\n\n        return codigo;\n    }\n\n    function jvMostrarResumenImagen(\n        titulo,\n        recopilacion,\n        correctas,\n        erroresPS,\n        erroresActualizar,\n        detalles\n    ) {\n\n        var texto =\n            titulo +\n            \" finalizada.\\r\\r\";\n\n        texto +=\n            \"Imágenes encontradas: \" +\n            recopilacion.total +\n            \"\\r\";\n\n        texto +=\n            \"Archivos únicos procesables: \" +\n            recopilacion\n                .trabajos\n                .length +",
            "link": "excerpts/press/expanded/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-13326.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "recuperarFoto",
        "title": "Recuperar foto fallida",
        "group": "Fotografía",
        "flow": "Solicitud de recuperación de un trabajo de fotografía con confirmación de estado.",
        "steps": [
          {
            "label": "Estado del reintento",
            "path": "cep/client/js/app.js",
            "start": 469,
            "end": 488,
            "code": "        }\n\n        if (action === \"recuperarFoto\") {\n            global.OasisState.set({statusMain: \"Recuperación\", lastAction: \"Selecciona una foto fallida\"});\n            global.OasisBridge.recoverPhoto(function (result) {\n                global.OasisState.set({\n                    statusMain: result && result.ok ? \"Solicitud enviada\" : \"No disponible\",\n                    queue: \"-\",\n                    lastAction: result && result.ok ? \"Reintento de traslado enviado\" : \"No se inició una recuperación\"\n                });\n            });\n            return;\n        }\n\n        if (action === \"nuevaCategoria\") {\n            nuevaCategoria();\n            return;\n        }\n\n        if (action === \"actualizarDestinos\") {",
            "link": "excerpts/press/expanded/app-js-469.txt",
            "removed": 0
          },
          {
            "label": "Puente de recuperación",
            "path": "cep/client/js/bridge.js",
            "start": 363,
            "end": 384,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getImageJobsState ? $.global.OasisPressToolsAPI.getImageJobsState() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function recoverPhoto(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.recoverPhoto ? $.global.OasisPressToolsAPI.recoverPhoto() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function quoteScriptString(value) {\n        return String(value).replace(/\\\\/g, \"\\\\\\\\\").replace(/'/g, \"\\\\'\");\n    }\n    function getContext(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getContext ? $.global.OasisPressToolsAPI.getContext() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getActiveEditionPage(series, medium, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getActiveEditionPage ? $.global.OasisPressToolsAPI.getActiveEditionPage('\" + quoteScriptString(series || \"\") + \"','\" + quoteScriptString(medium || \"ED\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function setContext(date, medium, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.setContext ? $.global.OasisPressToolsAPI.setContext('\" + quoteScriptString(date) + \"','\" + quoteScriptString(medium || \"ED\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getPhotoDestinations(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getPhotoDestinations ? $.global.OasisPressToolsAPI.getPhotoDestinations() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function createPhotoCategory(name, parentRelativePath, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.createPhotoCategory ? $.global.OasisPressToolsAPI.createPhotoCategory('\" + quoteScriptString(name) + \"','\" + quoteScriptString(parentRelativePath || \"Edición\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));",
            "link": "excerpts/press/expanded/bridge-js-363.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "abrirDestinoFotografico",
        "title": "Abrir destino de fotografía",
        "group": "Fotografía",
        "flow": "Resuelve el destino seleccionado y solicita su apertura por medio del host.",
        "steps": [
          {
            "label": "Contexto",
            "path": "cep/client/js/app.js",
            "start": 1106,
            "end": 1137,
            "code": "    }\n\n    function abrirDestinoFotografico() {\n        var current = global.OasisState.get();\n        var relativePath = current.selectedDestination || \"Edición\";\n        var context = current.context || {};\n\n        if (!current.workingDate || !/^\\d{4}-\\d{2}-\\d{2}$/.test(current.workingDate)) {\n            global.OasisState.set({statusMain: \"No disponible\", lastAction: \"Fecha de trabajo no válida\"});\n            return;\n        }\n        if (context.photosExists !== true || !relativePathIsValid(relativePath) || !destinationExists(context, relativePath)) {\n            var unavailableFeedback = {statusMain: \"No disponible\", lastAction: \"Carpeta seleccionada no disponible\"};\n            global.OasisState.set(unavailableFeedback);\n            actualizarDestinos(relativePath, unavailableFeedback);\n            return;\n        }\n        global.OasisBridge.openPhotoDestination(current.workingDate, current.medium, relativePath, function (result) {\n            if (result && result.ok) {\n                global.OasisState.set({statusMain: \"Listo\", lastAction: \"Carpeta seleccionada abierta\"});\n                return;\n            }\n            var openErrorFeedback = {statusMain: \"No disponible\", lastAction: result && result.error ? result.error : \"Carpeta seleccionada no disponible\"};\n            global.OasisState.set(openErrorFeedback);\n            actualizarDestinos(relativePath, openErrorFeedback);\n        });\n    }\n\n    function applyImageCancellationState(result) {\n        if (!result || result.ok !== true || !result.imageCancellation) return;\n        var patch = {imageCancellation: result.imageCancellation, assignmentsMotorBusy: result.imageCancellation.busy === true};\n        if (result.qf) {",
            "link": "excerpts/press/expanded/app-js-1106.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 390,
            "end": 399,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openEditionFolder ? $.global.OasisPressToolsAPI.openEditionFolder() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", callback);\n    }\n    function openPhotoDestination(workingDate, medium, relativePath, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoDestination ? $.global.OasisPressToolsAPI.openPhotoDestination('\" + quoteScriptString(workingDate) + \"','\" + quoteScriptString(medium) + \"','\" + quoteScriptString(relativePath || \"Edición\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    global.OasisBridge = {ping: ping, getStatus: getStatus, startReview: startReview, startCommand: startCommand, startCreateEdition: startCreateEdition, startAdjustEdition: startAdjustEdition, getEditionDialogDefaults: getEditionDialogDefaults, startDispatchProbe: startDispatchProbe, getEditionTask: getEditionTask, requestCancelOperation: requestCancelOperation, releaseOperationState: releaseOperationState, openPhotoAction: openPhotoAction, getImageJobsState: getImageJobsState, recoverPhoto: recoverPhoto, getContext: getContext, getActiveEditionPage: getActiveEditionPage, setContext: setContext, getPhotoDestinations: getPhotoDestinations, createPhotoCategory: createPhotoCategory, resolveEditionTemplate: resolveEditionTemplate, openEditionFolder: openEditionFolder, openPhotoDestination: openPhotoDestination};\n    global.OasisBridge.getIdleSnapshot = getIdleSnapshot;\n    global.OasisBridge.toolsQuery = toolsQuery;\n}(window));\n",
            "link": "excerpts/press/expanded/bridge-js-390.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "actualizarDestinos",
        "title": "Actualizar carpetas de fotos",
        "group": "Fotografía",
        "flow": "Solicita destinos y aplica la respuesta solo al contexto vigente.",
        "steps": [
          {
            "label": "Actualización",
            "path": "cep/client/js/app.js",
            "start": 1033,
            "end": 1061,
            "code": "    }\n\n    function actualizarDestinos(preferredDestination, preservedFeedback) {\n        var current = global.OasisState.get();\n        var destination = typeof preferredDestination === \"string\" ? preferredDestination : (current.selectedDestination || \"Edición\");\n        var expectedDate = current.workingDate;\n        var expectedMedium = current.medium;\n        var requestGeneration = contextGeneration;\n\n        if (!preservedFeedback) global.OasisState.set({statusMain: \"Consultando\", lastAction: \"Actualizando carpetas\"});\n        global.OasisBridge.getPhotoDestinations(function (context) {\n            var latest = global.OasisState.get();\n            if (requestGeneration !== contextGeneration || latest.workingDate !== expectedDate || latest.medium !== expectedMedium) return;\n            if (preservedFeedback && preservedFeedback.imageJobs &&\n                latest.imageJobs && latest.imageJobs.hasPending === true &&\n                preservedFeedback.imageJobs.hasPending !== true) return;\n            if (!context || !context.date) {\n                global.OasisState.set(preservedFeedback || {statusMain: \"Error de contexto\", lastAction: \"No se pudieron actualizar las carpetas\"});\n                return;\n            }\n            if (!applyDestinationContext(context, destination, expectedDate, expectedMedium, requestGeneration, preservedFeedback && preservedFeedback.statusMain)) return;\n            global.OasisState.set(preservedFeedback || {lastAction: \"Carpetas actualizadas\"});\n        });\n    }\n\n    function nuevaCategoria() {\n        var current;\n        var name;\n        var expectedDate;",
            "link": "excerpts/press/expanded/app-js-1033.txt",
            "removed": 0
          },
          {
            "label": "Contexto y selección",
            "path": "cep/client/js/app.js",
            "start": 1016,
            "end": 1042,
            "code": "    }\n\n    function applyDestinationContext(context, preferredDestination, expectedDate, expectedMedium, requestGeneration, preservedStatusMain) {\n        if (!contextResponseIsCurrent(context, expectedDate, expectedMedium, requestGeneration)) return false;\n        var selectedDestination = destinationExists(context, preferredDestination) ? preferredDestination : \"Edición\";\n\n        global.OasisState.set({\n            context: context,\n            editionCreated: context.editionCreated === true,\n            photosStatus: context.photosExists ? \"Fotos encontradas\" : \"Fotos no encontradas\",\n            editionStatus: context.editionCreated === true ? \"Edición creada\" : \"Edición sin crear\",\n            categories: context.categories instanceof Array ? context.categories : [],\n            selectedDestination: selectedDestination,\n            statusMain: preservedStatusMain || \"Listo\",\n            activeEditionPage: context.activeEditionPage\n        });\n        return true;\n    }\n\n    function actualizarDestinos(preferredDestination, preservedFeedback) {\n        var current = global.OasisState.get();\n        var destination = typeof preferredDestination === \"string\" ? preferredDestination : (current.selectedDestination || \"Edición\");\n        var expectedDate = current.workingDate;\n        var expectedMedium = current.medium;\n        var requestGeneration = contextGeneration;\n\n        if (!preservedFeedback) global.OasisState.set({statusMain: \"Consultando\", lastAction: \"Actualizando carpetas\"});",
            "link": "excerpts/press/expanded/app-js-1016.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 378,
            "end": 392,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.setContext ? $.global.OasisPressToolsAPI.setContext('\" + quoteScriptString(date) + \"','\" + quoteScriptString(medium || \"ED\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getPhotoDestinations(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getPhotoDestinations ? $.global.OasisPressToolsAPI.getPhotoDestinations() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function createPhotoCategory(name, parentRelativePath, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.createPhotoCategory ? $.global.OasisPressToolsAPI.createPhotoCategory('\" + quoteScriptString(name) + \"','\" + quoteScriptString(parentRelativePath || \"Edición\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function resolveEditionTemplate(date, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.resolveEditionTemplate ? $.global.OasisPressToolsAPI.resolveEditionTemplate('\" + quoteScriptString(date) + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function openEditionFolder(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openEditionFolder ? $.global.OasisPressToolsAPI.openEditionFolder() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", callback);\n    }\n    function openPhotoDestination(workingDate, medium, relativePath, callback) {",
            "link": "excerpts/press/expanded/bridge-js-378.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "nuevaCategoria",
        "title": "Nueva carpeta de fotos",
        "group": "Fotografía",
        "flow": "Validación y creación de la categoría fotográfica mediante el host.",
        "steps": [
          {
            "label": "Validación CEP",
            "path": "cep/client/js/app.js",
            "start": 1056,
            "end": 1099,
            "code": "    }\n\n    function nuevaCategoria() {\n        var current;\n        var name;\n        var expectedDate;\n        var expectedMedium;\n        var requestGeneration;\n        current = global.OasisState.get();\n        expectedDate = current.workingDate;\n        expectedMedium = current.medium;\n        requestGeneration = contextGeneration;\n        name = current.medium === \"LM\" ? \"TRATADAS\" : global.prompt(\"Nombre de la nueva carpeta:\", \"\");\n        if (name === null) return;\n        global.OasisBridge.createPhotoCategory(name, current.selectedDestination, function (result) {\n            var response = result;\n            if (!response || response.ok !== true) {\n                global.OasisState.set({statusMain: \"No creada\", lastAction: response && response.error ? response.error : result});\n                return;\n            }\n            global.OasisBridge.getPhotoDestinations(function (context) {\n                if (!context || !context.date) context = response.context;\n                if (context && context.date) {\n                    if (!applyDestinationContext(context, response.relativePath, expectedDate, expectedMedium, requestGeneration)) return;\n                    global.OasisState.set({lastAction: current.medium === \"LM\" ? (response.alreadyExists ? \"TRATADAS ya existe\" : \"TRATADAS creada\") : \"Categoría creada\"});\n                } else {\n                    global.OasisState.set({statusMain: \"Error de contexto\", lastAction: current.medium === \"LM\" ? \"TRATADAS resuelta, contexto no actualizado\" : \"Categoría creada, destinos no actualizados\"});\n                }\n            });\n        });\n    }\n\n    function onDestinationChange(value) {\n        global.OasisState.set({selectedDestination: value, lastAction: \"Destino \" + value});\n    }\n\n    function relativePathIsValid(relativePath) {\n        var segments;\n        var i;\n        var segment;\n\n        if (relativePath === \"Edición\") return true;\n        if (typeof relativePath !== \"string\" || !relativePath) return false;\n        if (/^[\\\\\\/]/.test(relativePath) || /^[A-Za-z]:/.test(relativePath) || /[\\\\]/.test(relativePath)) return false;",
            "link": "excerpts/press/expanded/app-js-1056.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 381,
            "end": 397,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getPhotoDestinations ? $.global.OasisPressToolsAPI.getPhotoDestinations() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function createPhotoCategory(name, parentRelativePath, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.createPhotoCategory ? $.global.OasisPressToolsAPI.createPhotoCategory('\" + quoteScriptString(name) + \"','\" + quoteScriptString(parentRelativePath || \"Edición\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function resolveEditionTemplate(date, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.resolveEditionTemplate ? $.global.OasisPressToolsAPI.resolveEditionTemplate('\" + quoteScriptString(date) + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function openEditionFolder(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openEditionFolder ? $.global.OasisPressToolsAPI.openEditionFolder() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", callback);\n    }\n    function openPhotoDestination(workingDate, medium, relativePath, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.openPhotoDestination ? $.global.OasisPressToolsAPI.openPhotoDestination('\" + quoteScriptString(workingDate) + \"','\" + quoteScriptString(medium) + \"','\" + quoteScriptString(relativePath || \"Edición\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    global.OasisBridge = {ping: ping, getStatus: getStatus, startReview: startReview, startCommand: startCommand, startCreateEdition: startCreateEdition, startAdjustEdition: startAdjustEdition, getEditionDialogDefaults: getEditionDialogDefaults, startDispatchProbe: startDispatchProbe, getEditionTask: getEditionTask, requestCancelOperation: requestCancelOperation, releaseOperationState: releaseOperationState, openPhotoAction: openPhotoAction, getImageJobsState: getImageJobsState, recoverPhoto: recoverPhoto, getContext: getContext, getActiveEditionPage: getActiveEditionPage, setContext: setContext, getPhotoDestinations: getPhotoDestinations, createPhotoCategory: createPhotoCategory, resolveEditionTemplate: resolveEditionTemplate, openEditionFolder: openEditionFolder, openPhotoDestination: openPhotoDestination};\n    global.OasisBridge.getIdleSnapshot = getIdleSnapshot;\n    global.OasisBridge.toolsQuery = toolsQuery;",
            "link": "excerpts/press/expanded/bridge-js-381.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "cancelarTrabajosImagen",
        "title": "Cancelar trabajos imagen",
        "group": "Fotografía",
        "flow": "Control de cancelación y actualización de estados de operaciones de imagen.",
        "steps": [
          {
            "label": "Solicitud de cancelación",
            "path": "cep/client/js/app.js",
            "start": 1167,
            "end": 1210,
            "code": "    }\n\n    function cancelImageJobs() {\n        var current = global.OasisState.get();\n        if (current.imageCancellationInFlight === true) return;\n        global.OasisState.set({imageCancellationInFlight: true, statusMain: \"Cancelando…\", lastAction: \"Cancelando operación…\"});\n        global.OasisBridge.startCommand(\"cancelarTrabajosImagen\", function (rawResult) {\n            global.OasisState.set({lastRawResult: rawResult});\n            var result = null;\n            try { result = JSON.parse(String(rawResult || \"\")); } catch (errorCancelResult) {}\n            if (result && result.after) global.OasisState.set({imageCancellation: result.after});\n            refreshImageCancellationState(function (jobsResult) {\n                var pending = !!(jobsResult && jobsResult.imageCancellation && Number(jobsResult.imageCancellation.cancelPending || 0) > 0);\n                global.OasisState.set({imageCancellationInFlight: pending});\n                if (jobsResult && jobsResult.ok === true && jobsResult.photos &&\n                    (Number(jobsResult.photos.total || 0) > 0)) {\n                    // Mantener APP.jobs como fuente de verdad tras cancelar.\n                    global.OasisState.set(getImageJobsFeedback(jobsResult.photos, jobsResult.hasPending === true));\n                }\n                if (result && result.ok === true) {\n                    global.OasisState.set(getImageCancellationFeedback(pending ? \"cancelRequested\" : (result.outcome === \"cancelRequested\" ? \"photoCancelled\" : result.outcome)));\n                    if (pending) startImageJobsWatch();\n                    else if (jobsResult && jobsResult.hasPending !== true && !(jobsResult.imageCancellation && jobsResult.imageCancellation.bnActive)) stopImageJobsWatch();\n                } else {\n                    global.OasisState.set({imageCancellationInFlight: false});\n                    global.OasisState.set({statusMain: \"Error\", lastAction: \"No se pudo cancelar el trabajo de imagen\"});\n                }\n            });\n        });\n    }\n\n    function getImageJobsFeedback(photos, hasPending) {\n        var jobs = photos || {};\n        var status = String(jobs.latestStatus || \"IDLE\").toUpperCase();\n        var pending = hasPending === true || jobs.hasPending === true || Number(jobs.pending || 0) > 0;\n        var total = Number(jobs.totalRelevant || jobs.total || 0);\n        var current = Number(jobs.current || 0);\n        var detail = String(jobs.latestMessage || \"\");\n        var counter = \"\";\n        var feedback = {\n            statusMain: \"Listo\",\n            queue: \"-\",\n            lastAction: detail || \"Sin trabajos fotográficos pendientes\",\n            imageJobs: jobs",
            "link": "excerpts/press/expanded/app-js-1167.txt",
            "removed": 0
          },
          {
            "label": "Estado de trabajos",
            "path": "cep/client/js/app.js",
            "start": 1151,
            "end": 1172,
            "code": "    }\n\n    function refreshImageCancellationState(callback) {\n        global.OasisBridge.getImageJobsState(function (result) {\n            applyImageCancellationState(result);\n            if (callback) callback(result);\n        });\n    }\n\n    function getImageCancellationFeedback(outcome) {\n        if (outcome === \"cancelRequested\") return {statusMain: \"Cancelando…\", lastAction: \"Cancelando operación…\"};\n        if (outcome === \"photoCancelled\") return {statusMain: \"Cancelado\", lastAction: \"Operación cancelada.\"};\n        if (outcome === \"qfCancelled\") return {statusMain: \"Cancelado\", lastAction: \"Quitar fondo cancelado\"};\n        if (outcome === \"blockedBusy\") return {statusMain: \"Rechazado\", lastAction: \"OasisPressTools está ocupado\"};\n        if (outcome === \"nothingToCancel\") return {statusMain: \"Listo\", lastAction: \"No hay una operación de fotografía activa.\"};\n        return {statusMain: \"Listo\", lastAction: \"Cancelación omitida\"};\n    }\n\n    function cancelImageJobs() {\n        var current = global.OasisState.get();\n        if (current.imageCancellationInFlight === true) return;\n        global.OasisState.set({imageCancellationInFlight: true, statusMain: \"Cancelando…\", lastAction: \"Cancelando operación…\"});",
            "link": "excerpts/press/expanded/app-js-1151.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "exportarPdfPorPaginas",
        "title": "Exportar PDF por páginas",
        "flow": "CEP → comando de exportación → API de InDesign.",
        "steps": [
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 307,
            "end": 333,
            "code": "        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('revisarPagina') : 'OASIS_API_MISSING'\", callback);\n    }\n    function startCommand(command, callback, assignmentMedium) {\n        if (command === \"optimizar\") { startOptimizar(callback); return; }\n        var mediumArgument = command === \"asignaciones\" && assignmentMedium !== undefined ? \",'\" + quoteScriptString(assignmentMedium) + \"'\" : \"\";\n        var resultCallback = callback;\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + quoteScriptString(command) + \"'\" + mediumArgument + \") : 'OASIS_API_MISSING'\", resultCallback);\n    }\n    function startEdition(command, action, total, initials, callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.start ? $.global.OasisPressToolsAPI.start('\" + command + \"','\" + quoteScriptString(action || \"\") + \"',\" + Number(total || 0) + \",'\" + quoteScriptString(initials || \"\") + \"') : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startCreateEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"crearEdicion\", action, total, initials, callback);\n    }\n    function startAdjustEdition(action, total, initials, callback) {\n        if (typeof action === \"function\") { callback = action; action = \"\"; total = 0; initials = \"\"; }\n        startEdition(\"ajustarEdicion\", action, total, initials, callback);\n    }\n    function getEditionDialogDefaults(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionDialogDefaults ? $.global.OasisPressToolsAPI.getEditionDialogDefaults() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function startDispatchProbe(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.startDispatchProbe ? $.global.OasisPressToolsAPI.startDispatchProbe() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));\n    }\n    function getEditionTask(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getEditionTask ? $.global.OasisPressToolsAPI.getEditionTask() : '{\\\\\\\"error\\\\\\\":\\\\\\\"OASIS_API_MISSING\\\\\\\"}'\", jsonCallback(callback));",
            "link": "excerpts/press/bridge-js-307.txt",
            "removed": 0
          },
          {
            "label": "Motor PDF",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 14569,
            "end": 14635,
            "code": "    // ============================================================\n\n    function jvExportarPDFPorPaginas(feedback) {\n        var NOMBRE_PRESET = \"ctp2\";\n        function informar(text, level) {\n            if (!feedback) { alert(text); return; }\n            feedback.level = level || \"error\";\n            feedback.message = String(text).split(/[\\r\\n]/)[0];\n            feedback.detail = String(text);\n        }\n\n        // ============================================================\n        // VALIDACIONES\n        // ============================================================\n\n        if (app.documents.length === 0) {\n            informar(\n                \"Debes tener abierto un documento de la edición.\"\n            );\n            return;\n        }\n\n        var documentoReferencia = app.activeDocument;\n\n        if (!documentoReferencia.saved) {\n            informar(\n                \"Primero guarda el documento abierto.\"\n            );\n            return;\n        }\n\n        var carpetaOrigen = documentoReferencia.filePath;\n\n        if (\n            carpetaOrigen === null ||\n            !carpetaOrigen.exists\n        ) {\n            informar(\n                \"No se pudo localizar la carpeta de la edición.\"\n            );\n            return;\n        }\n\n        // ============================================================\n        // LEER PÁGINAS DISPONIBLES\n        // ============================================================\n\n        var mapa = leerPaginasDisponibles(\n            carpetaOrigen\n        );\n\n        if (mapa.orden.length === 0) {\n            informar(\n                \"No se encontraron archivos INDD con la nomenclatura esperada.\\r\\r\" +\n// [línea omitida: revisión de seguridad]\n                carpetaOrigen.fsName +\n                \"\\r\\r\" +\n// [línea omitida: revisión de seguridad]\n                \"ED-060826-A-02-36-CH.indd\"\n            );\n            return;\n        }\n\n        // ============================================================\n        // ELEGIR MODO Y NÚMEROS\n        // ============================================================\n",
            "link": "excerpts/press/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-14569.txt",
            "removed": 2
          }
        ],
        "group": "Herramientas"
      },
      {
        "key": "rutasCEP",
        "title": "Rutas actuales",
        "group": "Herramientas",
        "flow": "Consulta de configuración de destinos; el portafolio no muestra rutas institucionales.",
        "steps": [
          {
            "label": "Presentación de rutas",
            "path": "cep/client/js/tools.js",
            "start": 92,
            "end": 113,
            "code": "        if (input.focus) input.focus();\n    }\n    function routesDetail(r) {\n        return \"Medio: \" + r.medium + \"\\nFecha: \" + r.date +\n            \"\\n\\nEdición\\n\" + (r.editionPath || \"Ruta no resuelta\") + \"\\n\" + (r.editionAvailable ? \"Disponible\" : \"No disponible\") +\n            \"\\n\\nFotografía\\n\" + (r.photosPath || \"Ruta no resuelta\") + \"\\nResolución: \" + (r.resolution || \"No verificada\") +\n            \"\\n\" + (r.photosAvailable ? \"Disponible\" : \"No disponible\") +\n            (r.medium === \"LM\" ? \"\\nTRATADAS: \" + (r.treated ? \"Resuelta\" : \"No resuelta\") : \"\") +\n            (r.candidates && r.candidates.length ? \"\\nCandidatas: \" + r.candidates.join(\"\\n\") : \"\") +\n            \"\\n\\nDestino: \" + (r.destination || \"Edición\") + \"\\n\" + (r.destinationPath || \"No resuelto\") +\n            \"\\n\" + (r.destinationAvailable ? \"Disponible\" : \"No disponible\") + (r.destinationError ? \"\\n\" + r.destinationError : \"\");\n    }\n    function queryView(kind) {\n        var snapshot = global.OasisState.get(), key = contextKey(snapshot), token;\n        show(kind === \"routes\" ? \"Rutas actuales\" : \"Diagnóstico\", \"Consultando\", kind === \"diagnostic\" ?\n            \"Contexto · Consultando\\nEdición · Consultando\\nFotografía · Consultando\\nPhotoshop · Consultando\\nHelper · Consultando\\nQuitar fondo · Consultando\\nPDF · Consultando\\nMotor · Consultando\" : \"Resolviendo contexto actual…\", kind);\n        token = generation;\n        global.OasisBridge.toolsQuery(kind, snapshot, function (r) {\n            if (!isView(kind, token)) return;\n            if (contextKey(global.OasisState.get()) !== key) { queryView(kind); return; }\n            if (!r || r.medium !== snapshot.medium || r.date !== snapshot.workingDate || r.level === \"error\") {\n                text(el(\"result-detail-summary\"), \"Error de consulta\");",
            "link": "excerpts/press/expanded/tools-js-92.txt",
            "removed": 0
          },
          {
            "label": "Consulta",
            "path": "cep/client/js/tools.js",
            "start": 102,
            "end": 128,
            "code": "            \"\\n\" + (r.destinationAvailable ? \"Disponible\" : \"No disponible\") + (r.destinationError ? \"\\n\" + r.destinationError : \"\");\n    }\n    function queryView(kind) {\n        var snapshot = global.OasisState.get(), key = contextKey(snapshot), token;\n        show(kind === \"routes\" ? \"Rutas actuales\" : \"Diagnóstico\", \"Consultando\", kind === \"diagnostic\" ?\n            \"Contexto · Consultando\\nEdición · Consultando\\nFotografía · Consultando\\nPhotoshop · Consultando\\nHelper · Consultando\\nQuitar fondo · Consultando\\nPDF · Consultando\\nMotor · Consultando\" : \"Resolviendo contexto actual…\", kind);\n        token = generation;\n        global.OasisBridge.toolsQuery(kind, snapshot, function (r) {\n            if (!isView(kind, token)) return;\n            if (contextKey(global.OasisState.get()) !== key) { queryView(kind); return; }\n            if (!r || r.medium !== snapshot.medium || r.date !== snapshot.workingDate || r.level === \"error\") {\n                text(el(\"result-detail-summary\"), \"Error de consulta\");\n                text(el(\"result-detail-body\"), r && (r.detail || r.message) || \"No se pudo verificar el contexto vigente.\");\n                return;\n            }\n            text(el(\"result-detail-summary\"), kind === \"routes\" ? \"Solo lectura · contexto vigente\" : \"Comprobaciones individuales; no equivalen a salud global\");\n            if (kind === \"routes\") text(el(\"result-detail-body\"), routesDetail(r));\n            else {\n                var lines = [], checks = r.checks || [], i;\n                for (i = 0; i < checks.length; i += 1) lines.push(checks[i].name + \" · \" + (states[checks[i].state] || \"No verificado\") + \"\\n\" + checks[i].detail);\n                text(el(\"result-detail-body\"), lines.length ? lines.join(\"\\n\\n\") : \"No verificado · El motor no devolvió comprobaciones.\");\n            }\n        });\n    }\n    function applyRecovery(r) {\n        if (recoveryPending) return;\n        recovery = r && typeof r.motor === \"boolean\" && typeof r.ticket === \"boolean\" ? r : null;",
            "link": "excerpts/press/expanded/tools-js-102.txt",
            "removed": 0
          },
          {
            "label": "Puente",
            "path": "cep/client/js/bridge.js",
            "start": 284,
            "end": 304,
            "code": "    }\n\n    function toolsQuery(kind, snapshot, callback, ticket) {\n        snapshot = snapshot || {};\n        var args = [kind, snapshot.workingDate || \"\", snapshot.medium || \"\", snapshot.selectedDestination || \"Edición\", ticket || \"\"];\n        var i, quoted = [];\n        for (i = 0; i < args.length; i += 1) quoted.push(\"'\" + quoteScriptString(args[i]) + \"'\");\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.toolsQuery ? $.global.OasisPressToolsAPI.toolsQuery(\" + quoted.join(\",\") + \") : '{}'\", function (raw) {\n            // Este contrato devuelve JSON literal; no decodificar '%' en rutas/nombres.\n            var result = null;\n            if (/^OASIS_/.test(raw)) { callback({ok: false, error: raw}); return; }\n            try { result = JSON.parse(raw); } catch (errorToolsJSON) {}\n            callback(result);\n        });\n    }\n\n    function ping(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.ping ? $.global.OasisPressToolsAPI.ping() : 'OASIS_API_MISSING'\", callback);\n    }\n    function getStatus(callback) {\n        evalScript(\"$.global.OasisPressToolsAPI && $.global.OasisPressToolsAPI.getStatus ? $.global.OasisPressToolsAPI.getStatus() : 'OASIS_API_MISSING'\", callback);",
            "link": "excerpts/press/expanded/bridge-js-284.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "preferenciasCEP",
        "title": "Preferencias",
        "group": "Herramientas",
        "flow": "Interfaz de preferencias y guardado del perfil de operador.",
        "steps": [
          {
            "label": "Pantalla de preferencias",
            "path": "cep/client/js/tools.js",
            "start": 56,
            "end": 104,
            "code": "        if (result.detail) show(\"Exportar PDF por páginas\", result.message, result.detail, \"pdf-result\");\n    }\n    function preferences() {\n        profile = readProfile();\n        show(\"Preferencias\", \"Nombre del usuario / operador\", \"\", \"preferences\");\n        var body = el(\"result-detail-body\"), label = document.createElement(\"label\"), input = document.createElement(\"input\");\n        var save = document.createElement(\"button\"), status = document.createElement(\"p\");\n        label.className = \"tools-modal-field\";\n        text(label, \"Nombre\");\n        input.id = \"tools-user-name\";\n        input.type = \"text\";\n        input.maxLength = 100;\n        input.value = profile.name || \"\";\n        label.setAttribute(\"for\", input.id);\n        label.appendChild(input);\n        body.appendChild(label);\n        save.type = \"button\";\n        save.className = \"button tools-modal-action\";\n        text(save, \"Guardar\");\n        status.setAttribute(\"role\", \"status\");\n        status.setAttribute(\"aria-live\", \"polite\");\n        body.appendChild(save);\n        body.appendChild(status);\n        save.onclick = function () {\n            var next = readProfile(), name = normalizeName(input.value), serialized;\n            next.name = name;\n            try {\n                serialized = JSON.stringify(next);\n                global.localStorage.setItem(KEY, serialized);\n                if (global.localStorage.getItem(KEY) !== serialized) throw new Error(\"Persistencia no confirmada\");\n                profile = next;\n                input.value = name;\n                renderOperator();\n                text(status, \"Preferencias guardadas\");\n            } catch (errorSave) { text(status, \"No se pudo guardar el nombre en este equipo.\"); }\n        };\n        if (input.focus) input.focus();\n    }\n    function routesDetail(r) {\n        return \"Medio: \" + r.medium + \"\\nFecha: \" + r.date +\n            \"\\n\\nEdición\\n\" + (r.editionPath || \"Ruta no resuelta\") + \"\\n\" + (r.editionAvailable ? \"Disponible\" : \"No disponible\") +\n            \"\\n\\nFotografía\\n\" + (r.photosPath || \"Ruta no resuelta\") + \"\\nResolución: \" + (r.resolution || \"No verificada\") +\n            \"\\n\" + (r.photosAvailable ? \"Disponible\" : \"No disponible\") +\n            (r.medium === \"LM\" ? \"\\nTRATADAS: \" + (r.treated ? \"Resuelta\" : \"No resuelta\") : \"\") +\n            (r.candidates && r.candidates.length ? \"\\nCandidatas: \" + r.candidates.join(\"\\n\") : \"\") +\n            \"\\n\\nDestino: \" + (r.destination || \"Edición\") + \"\\n\" + (r.destinationPath || \"No resuelto\") +\n            \"\\n\" + (r.destinationAvailable ? \"Disponible\" : \"No disponible\") + (r.destinationError ? \"\\n\" + r.destinationError : \"\");\n    }\n    function queryView(kind) {",
            "link": "excerpts/press/expanded/tools-js-56.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "diagnosticoSistema",
        "title": "Diagnóstico",
        "group": "Herramientas",
        "flow": "Consulta del entorno de ejecución y presentación del diagnóstico.",
        "steps": [
          {
            "label": "Consulta CEP",
            "path": "cep/client/js/tools.js",
            "start": 102,
            "end": 138,
            "code": "            \"\\n\" + (r.destinationAvailable ? \"Disponible\" : \"No disponible\") + (r.destinationError ? \"\\n\" + r.destinationError : \"\");\n    }\n    function queryView(kind) {\n        var snapshot = global.OasisState.get(), key = contextKey(snapshot), token;\n        show(kind === \"routes\" ? \"Rutas actuales\" : \"Diagnóstico\", \"Consultando\", kind === \"diagnostic\" ?\n            \"Contexto · Consultando\\nEdición · Consultando\\nFotografía · Consultando\\nPhotoshop · Consultando\\nHelper · Consultando\\nQuitar fondo · Consultando\\nPDF · Consultando\\nMotor · Consultando\" : \"Resolviendo contexto actual…\", kind);\n        token = generation;\n        global.OasisBridge.toolsQuery(kind, snapshot, function (r) {\n            if (!isView(kind, token)) return;\n            if (contextKey(global.OasisState.get()) !== key) { queryView(kind); return; }\n            if (!r || r.medium !== snapshot.medium || r.date !== snapshot.workingDate || r.level === \"error\") {\n                text(el(\"result-detail-summary\"), \"Error de consulta\");\n                text(el(\"result-detail-body\"), r && (r.detail || r.message) || \"No se pudo verificar el contexto vigente.\");\n                return;\n            }\n            text(el(\"result-detail-summary\"), kind === \"routes\" ? \"Solo lectura · contexto vigente\" : \"Comprobaciones individuales; no equivalen a salud global\");\n            if (kind === \"routes\") text(el(\"result-detail-body\"), routesDetail(r));\n            else {\n                var lines = [], checks = r.checks || [], i;\n                for (i = 0; i < checks.length; i += 1) lines.push(checks[i].name + \" · \" + (states[checks[i].state] || \"No verificado\") + \"\\n\" + checks[i].detail);\n                text(el(\"result-detail-body\"), lines.length ? lines.join(\"\\n\\n\") : \"No verificado · El motor no devolvió comprobaciones.\");\n            }\n        });\n    }\n    function applyRecovery(r) {\n        if (recoveryPending) return;\n        recovery = r && typeof r.motor === \"boolean\" && typeof r.ticket === \"boolean\" ? r : null;\n        if (el(\"tools-recovery\")) el(\"tools-recovery\").hidden = !(recovery && (recovery.motor || recovery.ticket));\n    }\n\n    function refreshRecovery(callback) {\n        if (callback) recoveryWaiter = callback;\n        if (recoveryPending) return;\n        recoveryPending = true;\n        global.OasisBridge.toolsQuery(\"recovery\", {}, function (r) {\n            recoveryPending = false;\n            applyRecovery(r);",
            "link": "excerpts/press/expanded/tools-js-102.txt",
            "removed": 0
          },
          {
            "label": "Diagnóstico contextual",
            "path": "OasisPressTools_v9.0_FINAL_C24_FUENTE.jsx",
            "start": 6597,
            "end": 6633,
            "code": "    }\n\n    function jvToolsDiagnostic(date, medium, destination) {\n        var r, routeFailure = \"\", checks = [], spec = \"\", helper = null, helperAvailable = false, helperFailure = \"\", preset = false, i;\n        function add(name, state, detail) { checks.push({name: name, state: state, detail: String(detail || \"\")}); }\n        try { r = jvToolsRoutes(date, medium, destination); }\n        catch (routeError) {\n            routeFailure = obtenerMensajeError(routeError);\n            r = {medium: medium, date: date, resolution: \"error\", destinationError: routeFailure};\n        }\n        add(\"Contexto\", jvCEPDate(date) && /^(ED|CN|LM)$/.test(medium) ? \"correct\" : \"error\", medium + \" · \" + date);\n        add(\"Edición\", routeFailure ? \"error\" : r.editionAvailable ? \"correct\" : \"attention\", routeFailure || r.editionPath || \"Ruta no resuelta\");\n        add(\"Fotografía\", routeFailure ? \"error\" : r.destinationAvailable ? \"correct\" : \"attention\",\n            (r.destinationPath || r.photosPath || \"Ruta no resuelta\") + \" · \" + r.resolution + (r.destinationError ? \" · \" + r.destinationError : \"\") +\n            (typeof JV_COLOCAR_FOTO !== \"undefined\" ? \" · Módulo accesible; actividad del watcher no comprobada.\" : \" · Módulo no comprobado.\"));\n        try { spec = BridgeTalk.getSpecifier(\"photoshop\") || \"\"; } catch (psError) {}\n        add(\"Photoshop\", \"unverified\", spec ? \"Instalación detectada: \" + spec + \". Respuesta BridgeTalk no comprobada.\" : \"Disponibilidad no comprobada.\");\n        try { helper = JV_COLOCAR_FOTO.getHelperFile(); helperAvailable = !!(helper && helper.exists); }\n        catch (helperError) { helperFailure = obtenerMensajeError(helperError); }\n        add(\"Helper\", helperFailure ? \"error\" : helperAvailable ? \"correct\" : \"attention\", helperFailure || (helper ? helper.fsName : \"Helper no localizado\"));\n        add(\"Quitar fondo\", \"unverified\", \"Servicio no sondeado; la existencia de una cola no demuestra respuesta.\");\n        try { for (i = 0; i < app.pdfExportPresets.length; i++) if (String(app.pdfExportPresets[i].name).toLowerCase() === \"ctp2\") preset = true; }\n        catch (presetError) { add(\"PDF\", \"error\", obtenerMensajeError(presetError)); }\n        if (!checks.length || checks[checks.length - 1].name !== \"PDF\") add(\"PDF\", preset ? \"correct\" : \"attention\", preset ? \"Preset ctp2 disponible\" : \"Preset ctp2 no encontrado\");\n        add(\"Motor\", $.global.OasisPressToolsAPI ? \"correct\" : \"error\", \"API cargada · \" + JVPRESS_VERSION + \" · \" + OASIS_UI_BUILD);\n        return {medium: r.medium, date: r.date, checks: checks};\n    }\n\n    function jvToolsRecover(kind, expectedTicket) {\n        var state = jvToolsRecoveryState();\n        if (kind === \"motor\" && state.motor) {\n// [línea omitida: revisión de seguridad]\n            if (!jvToolsRecoveryState().motor) return {level: \"rejected\", message: \"El bloqueo ya no requiere recuperación\"};\n            jvForzarDesbloqueo(false);\n            return {level: \"success\", message: \"Motor desbloqueado\"};\n        }\n        if (kind === \"ticket\" && state.ticket && state.ticketId === String(expectedTicket || \"\")) {",
            "link": "excerpts/press/expanded/OasisPressTools_v9-0_FINAL_C24_FUENTE-jsx-6597.txt",
            "removed": 1
          }
        ]
      },
      {
        "key": "acercaDe",
        "title": "Acerca de",
        "group": "Herramientas",
        "flow": "Presentación de la versión del producto e información de ejecución.",
        "steps": [
          {
            "label": "Pantalla de información",
            "path": "cep/client/js/tools.js",
            "start": 231,
            "end": 272,
            "code": "        body.appendChild(guide);\n    }\n    function aboutView() {\n        var token, version = \"\", runtime = null, versionReady = false, runtimeReady = false;\n        show(\"OasisPressTools\", \"Herramientas de automatización editorial para Adobe InDesign.\", \"Consultando…\", \"about\");\n        appendGuideButton(el(\"result-detail-body\"));\n        token = generation;\n        function render() {\n            var body, metadata, match, build;\n            if (!versionReady || !runtimeReady || !isView(\"about\", token)) return;\n            body = el(\"result-detail-body\");\n            text(body, \"\");\n            function append(tag, value, className, parent) {\n                var node = document.createElement(tag);\n                if (className) node.className = className;\n                text(node, value);\n                (parent || body).appendChild(node);\n                return node;\n            }\n            match = runtime && runtime.ok !== false && runtime.level !== \"error\" &&\n                /^Build cargado:[ \\t]*([^\\r\\n]+)/m.exec(String(runtime.detail || \"\"));\n            build = match ? match[1].replace(/^\\s+|\\s+$/g, \"\") : \"\";\n            metadata = append(\"dl\", \"\", \"tools-about-metadata\");\n            append(\"dt\", \"Versión: \", \"\", metadata);\n            append(\"dd\", version || \"No verificada\", \"\", metadata);\n            append(\"dt\", \"Motor/build interno: \", \"\", metadata);\n            append(\"dd\", build || \"No verificado\", \"\", metadata);\n            append(\"p\", \"OasisPressTools optimiza y automatiza tareas del flujo de producción editorial, integrando herramientas para preparación de ediciones, gestión de páginas, imágenes y procesos de diseño.\", \"tools-about-copy\");\n            append(\"p\", \"Desarrollado para el flujo de producción de Medios Ediasa.\", \"tools-about-copy\");\n            metadata = append(\"div\", \"\", \"tools-about-credits\");\n            append(\"strong\", \"Concepto, diseño y flujo de trabajo: \", \"\", metadata);\n            append(\"span\", \"Josias Villa\", \"\", metadata);\n            append(\"br\", \"\", \"\", metadata);\n            append(\"strong\", \"Desarrollo y asistencia técnica: \", \"\", metadata);\n            append(\"span\", \"OpenAI / ChatGPT\", \"\", metadata);\n            append(\"p\", \"Uso interno de Medios Ediasa.\", \"tools-about-internal\");\n            if (!version || !build) append(\"p\", (!version ? \"No se pudo verificar la versión instalada. \" : \"\") +\n                (!build ? \"No se pudo consultar el build del motor.\" : \"\"), \"tools-about-copy\");\n            appendGuideButton(body);\n        }\n        readProductVersion(function (value) { version = value; versionReady = true; render(); });\n        global.OasisBridge.toolsQuery(\"about\", {}, function (result) { runtime = result; runtimeReady = true; render(); });",
            "link": "excerpts/press/expanded/tools-js-231.txt",
            "removed": 0
          },
          {
            "label": "Lectura de versión",
            "path": "cep/client/js/tools.js",
            "start": 176,
            "end": 207,
            "code": "        });\n    }\n    function readProductVersion(callback) {\n        var request;\n        if (manifestState === \"done\") { callback(manifestVersion); return; }\n        manifestWaiters.push(callback);\n        if (manifestState === \"loading\") return;\n        manifestState = \"loading\";\n        function finish(version) {\n            var waiters, i;\n            if (manifestState !== \"loading\") return;\n            manifestVersion = version || \"\";\n            manifestState = \"done\";\n            waiters = manifestWaiters;\n            manifestWaiters = [];\n            for (i = 0; i < waiters.length; i += 1) waiters[i](manifestVersion);\n        }\n        try {\n            request = new global.XMLHttpRequest();\n            request.open(\"GET\", \"../CSXS/manifest.xml\", true);\n            request.timeout = 5000;\n            request.onerror = request.ontimeout = function () { finish(\"\"); };\n            request.onreadystatechange = function () {\n                var xml, root, version, lists, panels, i;\n                if (request.readyState !== 4) return;\n                try {\n                    // Local file XHR uses status 0; HTTP errors must not become metadata.\n                    if (request.status !== 0 && request.status !== 200) { finish(\"\"); return; }\n                    xml = new global.DOMParser().parseFromString(request.responseText || \"\", \"application/xml\");\n                    root = xml.documentElement;\n                    if (!root || root.nodeName !== \"ExtensionManifest\" || xml.getElementsByTagName(\"parsererror\").length) { finish(\"\"); return; }\n                    version = root.getAttribute(\"ExtensionBundleVersion\") || \"\";",
            "link": "excerpts/press/expanded/tools-js-176.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "recuperarHerramientas",
        "title": "Recuperar estado de herramientas",
        "group": "Herramientas",
        "flow": "Consulta de recuperación y presentación de las acciones disponibles.",
        "steps": [
          {
            "label": "Panel de recuperación",
            "path": "cep/client/js/tools.js",
            "start": 142,
            "end": 191,
            "code": "        });\n    }\n    function recoveryView() {\n        show(\"Recuperación\", \"Consultando estado recuperable\", \"\", \"recovery\");\n        var token = generation;\n        // Reutilizar la consulta en vuelo; ofrecer acciones solo con su respuesta.\n        refreshRecovery(function (r) {\n            if (!isView(\"recovery\", token)) return;\n            text(el(\"result-detail-summary\"), r && (r.motor || r.ticket) ? \"Acciones separadas; cada una conserva sus comprobaciones.\" : \"No hay anomalías recuperables verificadas.\");\n            var body = el(\"result-detail-body\");\n            function add(kind, label, explanation) {\n                var p = document.createElement(\"p\"), button = document.createElement(\"button\");\n                text(p, explanation);\n                body.appendChild(p);\n                button.type = \"button\";\n                button.className = \"button tools-modal-action\";\n                button.setAttribute(\"data-action\", kind === \"motor\" ? \"desbloquearProceso\" : \"releaseOperationState\");\n                text(button, label);\n                body.appendChild(button);\n                button.onclick = function () {\n                    var buttons = body.querySelectorAll(\"button\"), i;\n                    for (i = 0; i < buttons.length; i += 1) buttons[i].disabled = true;\n                    global.OasisBridge.toolsQuery(kind, {}, function (result) {\n                        feedback(result);\n                        if (isView(\"recovery\", token)) {\n                            text(el(\"result-detail-summary\"), result && result.message || \"No se pudo confirmar la recuperación\");\n                            text(body, \"Cierra esta vista y vuelve a consultar el estado antes de otra acción.\");\n                        }\n                        refreshRecovery();\n                    }, r.ticketId);\n                };\n            }\n            if (r && r.motor) add(\"motor\", \"Desbloquear motor\", \"Bloqueo clásico sospechoso por más de 120 s. No libera el ticket CEP.\");\n            if (r && r.ticket) add(\"ticket\", \"Liberar estado\", \"Ticket CEP inactivo sin heartbeat por más de 30 s. No desbloquea el motor.\");\n        });\n    }\n    function readProductVersion(callback) {\n        var request;\n        if (manifestState === \"done\") { callback(manifestVersion); return; }\n        manifestWaiters.push(callback);\n        if (manifestState === \"loading\") return;\n        manifestState = \"loading\";\n        function finish(version) {\n            var waiters, i;\n            if (manifestState !== \"loading\") return;\n            manifestVersion = version || \"\";\n            manifestState = \"done\";\n            waiters = manifestWaiters;\n            manifestWaiters = [];\n            for (i = 0; i < waiters.length; i += 1) waiters[i](manifestVersion);",
            "link": "excerpts/press/expanded/tools-js-142.txt",
            "removed": 0
          },
          {
            "label": "Consulta de estado",
            "path": "cep/client/js/tools.js",
            "start": 130,
            "end": 148,
            "code": "    }\n\n    function refreshRecovery(callback) {\n        if (callback) recoveryWaiter = callback;\n        if (recoveryPending) return;\n        recoveryPending = true;\n        global.OasisBridge.toolsQuery(\"recovery\", {}, function (r) {\n            recoveryPending = false;\n            applyRecovery(r);\n            var done = recoveryWaiter;\n            recoveryWaiter = null;\n            if (done) done(recovery);\n        });\n    }\n    function recoveryView() {\n        show(\"Recuperación\", \"Consultando estado recuperable\", \"\", \"recovery\");\n        var token = generation;\n        // Reutilizar la consulta en vuelo; ofrecer acciones solo con su respuesta.\n        refreshRecovery(function (r) {",
            "link": "excerpts/press/expanded/tools-js-130.txt",
            "removed": 0
          }
        ]
      }
    ]
  },
  {
    "id": "illustrator",
    "title": "Oasis Illustrator Tools",
    "version": "CEP · beta 0.3.2",
    "repo": "OasisIllustratorTools",
    "pre": "actual:",
    "root": "payload/",
    "ui": "index.html",
    "css": [
      "panel.css",
      "infografias/panel.css"
    ],
    "shape": "Panel CEP original",
    "description": "Importación de datos, cuadros editables, normalización CMYK, liberación de máscaras y creación de infografías.",
    "actions": [
      {
        "key": "tables",
        "title": "Cuadros editoriales",
        "flow": "Importación de datos → modelo de tabla → motor de Illustrator → texto y vectores editables.",
        "steps": [
          {
            "label": "Carga de datos",
            "path": "payload/tables.js",
            "start": 128,
            "end": 171,
            "code": "    }\n\n    function load(imported) {\n        if (data.tables.length && !confirm('¿Reemplazar los cuadros actuales del panel?')) return;\n        data = imported;\n        render();\n        OasisPanel.showStep('revisar');\n        status(data.tables.length + (data.tables.length === 1 ? ' cuadro importado.' : ' cuadros importados.') +\n            (data.warnings.length ? '\\n' + data.warnings.join('\\n') : ''));\n    }\n\n    function guard(action) {\n        return function () {\n            try { action(); }\n            catch (error) { status(error.message); }\n        };\n    }\n\n    byId('open').onclick = guard(function () {\n        var result = window.cep.fs.showOpenDialog(false, false, 'Seleccionar archivo', '',\n            ['xlsx', 'docx', 'csv', 'tsv', 'json', 'txt', 'pdf']);\n        if (result.err) throw Error('El selector devolvió el error ' + result.err + '.');\n        if (result.data && result.data.length) load(OTTImport.fromFile(result.data[0]));\n    });\n\n    byId('readPaste').onclick = guard(function () {\n        load(OTTImport.fromText(byId('paste').value, '', 'txt'));\n    });\n\n    byId('add').onclick = function () {\n        data.tables.push({title: '', headers: ['Concepto', 'Valor'], rows: [['', '']], totalRows: []});\n        render();\n        status('');\n    };\n    byId('insert-manual').onclick = function () {\n        byId('add').onclick();\n        OasisPanel.showStep('revisar');\n    };\n\n    byId('save').onclick = guard(function () {\n        if (busy) return;\n        OTTImport.validate(data);\n        var json = JSON.stringify(data, null, 2);\n        setBusy(true);",
            "link": "excerpts/illustrator/tables-js-128.txt",
            "removed": 0
          },
          {
            "label": "Parser XLSX",
            "path": "payload/import.js",
            "start": 29,
            "end": 42,
            "code": "for(var i=0;i<rows.length;i++){if(nonempty(rows[i]))block.push(rows[i]);else flush();}flush();return out;}\nfunction colIndex(s){var m=/^([A-Z]+)/i.exec(s||'');if(!m)return -1;var v=0;for(var i=0;i<m[1].length;i++)v=v*26+m[1].toUpperCase().charCodeAt(i)-64;return v-1;}\n// [línea omitida: revisión de seguridad]\nif(numeric)warnings.push('XLSX: '+numeric+' celdas numéricas importadas con valor interno. Revisa moneda, fecha, porcentaje y separadores; para conservar formato visible, pega desde Sheets/Excel o exporta CSV.');if(formulas)warnings.push('XLSX: '+formulas+' fórmulas con resultado guardado, sin recalcular.');return {schemaVersion:1,tables:tables,warnings:warnings};}\nfunction docx(file){var d=zip(file)('word/document.xml'),body=nodes(d,'body')[0],title='',tables=[];for(var x=body.firstChild;x;x=x.nextSibling){if(x.nodeType!==1)continue;var tag=x.localName||x.nodeName.split(':').pop();if(tag==='p'){var s=texts(x);if(s.replace(/\\s/g,''))title=s;}else if(tag==='tbl'){if(nodes(x,'gridSpan').length||nodes(x,'vMerge').length)fail('DOCX con celdas combinadas: usa JSON o copia desde Sheets.');var rr=direct(x,'tr'),rows=[];for(var i=0;i<rr.length;i++){var cc=direct(rr[i],'tc'),r=[];for(var j=0;j<cc.length;j++){var pp=direct(cc[j],'p'),vals=[];for(var k=0;k<pp.length;k++)vals.push(texts(pp[k]));r.push(vals.join('\\n'));}rows.push(r);}tables=tables.concat(blocks(rows,title));title='';}}return {schemaVersion:1,tables:tables,warnings:['DOCX: revisa títulos asociados y saltos de línea.']};}\nfunction validate(o){if(!o||o.schemaVersion!==1||!Array.isArray(o.tables)||!o.tables.length||o.tables.length>30)fail('JSON sin tablas válidas (máximo 30)');for(var i=0;i<o.tables.length;i++){var t=o.tables[i];if(!t||typeof t.title!=='string'||!Array.isArray(t.headers)||t.headers.length<2||t.headers.length>4||!Array.isArray(t.rows)||!t.rows.length||t.rows.length>500)fail('Tabla '+(i+1)+' inválida: 2–4 columnas, 1–500 filas.');var a=[t.headers].concat(t.rows);for(var j=0;j<a.length;j++){if(!Array.isArray(a[j])||a[j].length!==t.headers.length)fail('Fila irregular en tabla '+(i+1));for(var k=0;k<a[j].length;k++)if(typeof a[j][k]!=='string'||a[j][k].length>1000)fail('Todas las celdas deben ser texto (máx. 1000 caracteres).');}if(!Array.isArray(t.totalRows))t.totalRows=[];for(j=0;j<t.totalRows.length;j++)if(typeof t.totalRows[j]!=='number'||t.totalRows[j]%1||t.totalRows[j]<0||t.totalRows[j]>=t.rows.length)fail('Índice de total inválido');}if(!Array.isArray(o.warnings))o.warnings=[];return o;}\nfunction delimiter(text, ext) {\n    if (ext === 'tsv') return '\\t';\n    var tally = {',':0, ';':0};\n    var found = {',':false, ';':false};\n    var quoted = false;\n    var rows = 0;\n    for (var i = 0; i <= text.length && rows < 12; i++) {\n        var c = text.charAt(i);",
            "link": "excerpts/illustrator/import-js-29.txt",
            "removed": 1
          },
          {
            "label": "Solicitud al host",
            "path": "payload/tables.js",
            "start": 242,
            "end": 264,
            "code": "    });\n\n    byId('generate').onclick = guard(function () {\n        if (busy) return;\n        var opts = options();\n        if (data.warnings.length && !confirm('La importación contiene advertencias. ¿Revisaste los datos?')) return;\n        setBusy(true);\n        status('Calculando tamaños y generando…');\n        OasisHost.call('tables', 'generate', [data, opts], function (result) {\n            setBusy(false);\n            status(result.replace(/^(OK|ERROR)\\|/, ''));\n            OasisPanel.refresh();\n        });\n    });\n\n    var settings = ['style', 'fit', 'font', 'minfont'];\n    for (var i = 0; i < settings.length; i++) byId(settings[i]).onchange = invalidatePreview;\n    document.addEventListener('oasisartboardchange', function () {\n        if (!byId('artwork-preview').hidden && previewArtboard !== OasisPanel.info()) invalidatePreview();\n    });\n    render();\n})();\n",
            "link": "excerpts/illustrator/tables-js-242.txt",
            "removed": 0
          }
        ],
        "group": "Cuadros editoriales"
      },
      {
        "key": "cmyk",
        "title": "Limpiar colores CMYK",
        "flow": "Interfaz → puente CEP → reglas de normalización de color en Illustrator.",
        "steps": [
          {
            "label": "Solicitud",
            "path": "payload/cmyk.js",
            "start": 12,
            "end": 25,
            "code": "        run.disabled = true;\n        status.textContent = 'Revisando colores CMYK…';\n        OasisHost.call('cmyk', 'apply', [{scope: scope, threshold: limit, pastel: pastel}], function (result) {\n            run.disabled = false;\n            var fields = result.split('|');\n            status.textContent = fields[0] === 'OK' ?\n                'Atributos de color modificados: ' + fields[1] + '\\nErrores de lectura o escritura: ' + fields[2] +\n                    (Number(fields[3]) > 0 ? '\\nAviso: revisa el cambio de tono en ' + fields[3] +\n                        (fields[3] === '1' ? ' atributo.' : ' atributos.') : '') :\n                result.slice(6);\n        });\n    };\n})();\n",
            "link": "excerpts/illustrator/cmyk-js-12.txt",
            "removed": 0
          },
          {
            "label": "Motor de color",
            "path": "payload/host/cmyk.jsx",
            "start": 2,
            "end": 53,
            "code": "$.global.OasisCMYK = {\n    version: '2',\n    apply: function (options) {\n    if (!app.documents.length) return 'ERROR|Abre un documento en Illustrator.';\n    var doc = app.activeDocument;\n    if (doc.documentColorSpace !== DocumentColorSpace.CMYK) return 'ERROR|El documento debe estar en modo CMYK.';\n    var limit = Number(options.threshold);\n    if (!/^\\s*\\d+(\\.\\d+)?\\s*$/.test(options.threshold) || !isFinite(limit) || limit < 0 || limit > 10) {\n        return 'ERROR|Usa un umbral entre 0 y 10.';\n    }\n    if (options.scope !== 'selection' && options.scope !== 'document') return 'ERROR|Alcance inválido.';\n    var selectionOnly = options.scope === 'selection';\n    var source = selectionOnly ? doc.selection : doc.pageItems;\n    if (selectionOnly && (!(source instanceof Array) || !source.length)) {\n        return 'ERROR|Selecciona objetos con la herramienta Selección o elige Documento completo.';\n    }\n    // ΔE76 above 3 is flagged for visual review. Distances below compare squared values.\n    var toleranceSquared = 9;\n    var changed = 0, errors = 0, toneChanges = 0, visited = [], recipes = null, cache = {};\n\n    function inkCount(inks) {\n        return (inks[0] > 0 ? 1 : 0) + (inks[1] > 0 ? 1 : 0) +\n            (inks[2] > 0 ? 1 : 0) + (inks[3] > 0 ? 1 : 0);\n    }\n\n    function toLab(inks) {\n        var lab = app.convertSampleColor(ImageColorSpace.CMYK, inks, ImageColorSpace.LAB, ColorConvertPurpose.defaultpurpose);\n        if (!lab || lab.length !== 3 || !isFinite(lab[0]) || !isFinite(lab[1]) || !isFinite(lab[2])) {\n            throw Error('Illustrator no pudo comparar el color en Lab.');\n        }\n        return lab;\n    }\n\n    function distanceSquared(a, b) {\n        var l = a[0] - b[0], x = a[1] - b[1], y = a[2] - b[2];\n        return l * l + x * x + y * y;\n    }\n\n    function processRecipes() {\n        var result = [[], [], [], []];\n        for (var c = 0; c <= 100; c += 10) {\n            for (var m = 0; m <= 100; m += 10) {\n                for (var y = 0; y <= 100; y += 10) {\n                    for (var k = 0; k <= 100; k += 10) {\n                        var inks = [c, m, y, k];\n                        var count = inkCount(inks);\n                        if (count && count <= 3) result[count].push({inks: inks, lab: toLab(inks)});\n                    }\n                }\n            }\n        }\n        return result;",
            "link": "excerpts/illustrator/cmyk-jsx-2.txt",
            "removed": 0
          }
        ],
        "group": "Herramientas"
      },
      {
        "key": "canva",
        "title": "Liberar Canva",
        "flow": "Crea una copia de trabajo y aplica operaciones sobre grupos y máscaras elegibles.",
        "steps": [
          {
            "label": "Solicitud CEP",
            "path": "payload/canva.js",
            "start": 7,
            "end": 24,
            "code": "        run.disabled = true;\n        status.textContent = 'Creando y revisando la copia…';\n        OasisHost.call('canva', 'apply', [], function (result) {\n            run.disabled = false;\n            var fields = result.split('|');\n            if (fields[0] !== 'OK') {\n                status.textContent = result.slice(6);\n                return;\n            }\n            status.textContent = 'Máscaras liberadas: ' + fields[1] + ' · Pendientes: ' + fields[2] +\n                '\\nGrupos liberados: ' + fields[3] + ' · Pendientes: ' + fields[4] +\n                (fields[5] !== '0' ? '\\nErrores de procesamiento: ' + fields[5] : '') +\n                (fields[6] === '1' ? '\\nCopia guardada: ' : '\\nGuarda los cambios en la copia abierta: ') + fields[7];\n            OasisPanel.refresh();\n        });\n    };\n})();\n",
            "link": "excerpts/illustrator/canva-js-7.txt",
            "removed": 0
          },
          {
            "label": "Motor de liberación",
            "path": "payload/host/canva.jsx",
            "start": 1,
            "end": 61,
            "code": "/* ES3. Native mask release (1.4/1.5) and verified native ungroup (1.5). */\n(function () {\n    function isProtected(item) {\n        try {\n            for (var node = item; node && node.typename !== 'Document'; node = node.parent) {\n                if (node.locked || node.hidden || (node.typename === 'Layer' && !node.visible)) return true;\n            }\n            return false;\n        } catch (error) { return true; }\n    }\n\n    function children(group) {\n        var result = [];\n        for (var i = 0; i < group.pageItems.length; i++) {\n            var item = group.pageItems[i];\n            if (item.parent === group) result.push(item);\n        }\n        return result;\n    }\n\n    function hasProtectedChild(group) {\n        var items = children(group);\n        for (var i = 0; i < items.length; i++) {\n            var item = items[i];\n            if (isProtected(item) || (item.typename === 'GroupItem' && hasProtectedChild(item))) return true;\n            if (item.typename === 'CompoundPathItem') {\n                for (var j = 0; j < item.pathItems.length; j++) {\n                    if (isProtected(item.pathItems[j])) return true;\n                }\n            }\n        }\n        return false;\n    }\n\n    function isNeutral(group) {\n        if (Math.abs(group.opacity - 100) > 0.01 || group.blendingMode !== BlendModes.NORMAL || group.isIsolated === true) {\n            return false;\n        }\n        if (typeof KnockoutState !== 'undefined' && group.artworkKnockout === KnockoutState.ENABLED) return false;\n        return true;\n    }\n\n    function isCarrier(item) {\n        if (item.typename === 'PathItem') return item.clipping === true;\n        if (item.typename === 'CompoundPathItem') {\n            for (var i = 0; i < item.pathItems.length; i++) {\n                if (item.pathItems[i].clipping === true) return true;\n            }\n        }\n        return false;\n    }\n\n    function carriers(group) {\n        var items = children(group);\n        var result = [];\n        for (var i = 0; i < items.length; i++) {\n            if (isCarrier(items[i])) result.push(items[i]);\n        }\n        return result;\n    }\n",
            "link": "excerpts/illustrator/canva-jsx-1.txt",
            "removed": 0
          }
        ],
        "group": "Herramientas"
      },
      {
        "key": "inf-screen",
        "title": "Infografías",
        "flow": "Flujo JSON → validación → puente CEP → composición de objetos editables.",
        "steps": [
          {
            "label": "Solicitud de generación",
            "path": "payload/infografias/panel.js",
            "start": 244,
            "end": 270,
            "code": "    };\n\n    byId('generate').onclick = function () {\n        if (busy || !draft) return;\n        if (draft.warnings && !byId('ack').checked) {\n            notify('Revisa y acepta las advertencias del JSON.', true);\n            return;\n        }\n        busy = true;\n        paint();\n        notify('Dibujando y midiendo textos en Illustrator…');\n        OasisHost.call('infografias', 'generate', [draft.token, byId('ack').checked], function (result) {\n            busy = false;\n            if (result.indexOf('OK|') !== 0) notify(result.slice(6), true);\n            else {\n                var part = result.split('|');\n                var fonts = decodeURIComponent(part[4]);\n                notify('Capa creada · ' + part[1] + ' objetos · ' + part[2] + ' textos editables.' +\n                    (fonts ? '\\nCuerpo menor: ' + part[3].replace('.', ',') + ' pt · ' + fonts +\n                        (fonts.indexOf('Arial') !== -1 || fonts.indexOf('Myriad') !== -1 ? ' (fuente alternativa).' : '.') : ''));\n            }\n            paint();\n            refresh();\n        });\n    };\n\n    document.querySelector('[data-screen=\"inf-screen\"]').addEventListener('click', refresh);",
            "link": "excerpts/illustrator/panel-js-244.txt",
            "removed": 0
          },
          {
            "label": "Motor de composición",
            "path": "payload/host/infografias.jsx",
            "start": 1,
            "end": 54,
            "code": "/* ExtendScript ES3. Parser and drawing approach adapted from the POC 0.2. */\n(function () {\n    var MM_PER_PT = 25.4 / 72;\n    var DIMENSION_TOLERANCE = 0.1;\n    var MIN_PT = 6.5;\n    var currentDocument = null;\n    var documentSerial = 0;\n    var importSerial = 0;\n    var imported = null;\n\n    function need(condition, message) {\n        if (!condition) throw Error(message);\n    }\n\n    function owns(object, key) {\n        return Object.prototype.hasOwnProperty.call(object, key);\n    }\n\n    function number(value) {\n        return typeof value === 'number' && isFinite(value);\n    }\n\n    function record(value) {\n        return value !== null && typeof value === 'object' && !(value instanceof Array);\n    }\n\n    // ExtendScript 4.5 has no guaranteed native JSON parser. Preserve duplicate-key\n    // detection from the POC and never interpret a file as executable JavaScript.\n    function parseJSON(source) {\n        var i = 0;\n        source = source.replace(/^\\uFEFF/, '');\n\n        function whitespace() {\n            while (/[ \\t\\r\\n]/.test(source.charAt(i))) i++;\n        }\n\n        function string() {\n            var result = '';\n            var escapes = {'\"':'\"', '\\\\':'\\\\', '/':'/', b:'\\b', f:'\\f', n:'\\n', r:'\\r', t:'\\t'};\n            need(source.charAt(i++) === '\"', 'Se esperaba una cadena JSON en la posición ' + i + '.');\n            while (i < source.length) {\n                var c = source.charAt(i++);\n                if (c === '\"') return result;\n                if (c === '\\\\') {\n                    c = source.charAt(i++);\n                    if (c === 'u') {\n                        var hex = source.substr(i, 4);\n                        need(/^[0-9a-fA-F]{4}$/.test(hex), 'Escape Unicode inválido.');\n                        result += String.fromCharCode(parseInt(hex, 16));\n                        i += 4;\n                    } else {\n                        need(owns(escapes, c), 'Escape JSON inválido.');\n                        result += escapes[c];\n                    }",
            "link": "excerpts/illustrator/infografias-jsx-1.txt",
            "removed": 0
          }
        ],
        "group": "Herramientas"
      },
      {
        "key": "open",
        "title": "Importar archivo",
        "flow": "Lectura de archivos tabulares y conversión a estructura editable.",
        "steps": [
          {
            "label": "Disparador",
            "path": "payload/tables.js",
            "start": 144,
            "end": 175,
            "code": "    }\n\n    byId('open').onclick = guard(function () {\n        var result = window.cep.fs.showOpenDialog(false, false, 'Seleccionar archivo', '',\n            ['xlsx', 'docx', 'csv', 'tsv', 'json', 'txt', 'pdf']);\n        if (result.err) throw Error('El selector devolvió el error ' + result.err + '.');\n        if (result.data && result.data.length) load(OTTImport.fromFile(result.data[0]));\n    });\n\n    byId('readPaste').onclick = guard(function () {\n        load(OTTImport.fromText(byId('paste').value, '', 'txt'));\n    });\n\n    byId('add').onclick = function () {\n        data.tables.push({title: '', headers: ['Concepto', 'Valor'], rows: [['', '']], totalRows: []});\n        render();\n        status('');\n    };\n    byId('insert-manual').onclick = function () {\n        byId('add').onclick();\n        OasisPanel.showStep('revisar');\n    };\n\n    byId('save').onclick = guard(function () {\n        if (busy) return;\n        OTTImport.validate(data);\n        var json = JSON.stringify(data, null, 2);\n        setBusy(true);\n        // The native CEP 5.0 filesystem exposes the open dialog but not the save dialog.\n        OasisHost.call('tables', 'chooseJson', [], function (result) {\n            setBusy(false);\n            if (/^ERROR\\|/.test(result)) return status(result.slice(6));",
            "link": "excerpts/illustrator/tables-js-144.txt",
            "removed": 0
          },
          {
            "label": "Parser XLSX",
            "path": "payload/import.js",
            "start": 29,
            "end": 42,
            "code": "for(var i=0;i<rows.length;i++){if(nonempty(rows[i]))block.push(rows[i]);else flush();}flush();return out;}\nfunction colIndex(s){var m=/^([A-Z]+)/i.exec(s||'');if(!m)return -1;var v=0;for(var i=0;i<m[1].length;i++)v=v*26+m[1].toUpperCase().charCodeAt(i)-64;return v-1;}\n// [línea omitida: revisión de seguridad]\nif(numeric)warnings.push('XLSX: '+numeric+' celdas numéricas importadas con valor interno. Revisa moneda, fecha, porcentaje y separadores; para conservar formato visible, pega desde Sheets/Excel o exporta CSV.');if(formulas)warnings.push('XLSX: '+formulas+' fórmulas con resultado guardado, sin recalcular.');return {schemaVersion:1,tables:tables,warnings:warnings};}\nfunction docx(file){var d=zip(file)('word/document.xml'),body=nodes(d,'body')[0],title='',tables=[];for(var x=body.firstChild;x;x=x.nextSibling){if(x.nodeType!==1)continue;var tag=x.localName||x.nodeName.split(':').pop();if(tag==='p'){var s=texts(x);if(s.replace(/\\s/g,''))title=s;}else if(tag==='tbl'){if(nodes(x,'gridSpan').length||nodes(x,'vMerge').length)fail('DOCX con celdas combinadas: usa JSON o copia desde Sheets.');var rr=direct(x,'tr'),rows=[];for(var i=0;i<rr.length;i++){var cc=direct(rr[i],'tc'),r=[];for(var j=0;j<cc.length;j++){var pp=direct(cc[j],'p'),vals=[];for(var k=0;k<pp.length;k++)vals.push(texts(pp[k]));r.push(vals.join('\\n'));}rows.push(r);}tables=tables.concat(blocks(rows,title));title='';}}return {schemaVersion:1,tables:tables,warnings:['DOCX: revisa títulos asociados y saltos de línea.']};}\nfunction validate(o){if(!o||o.schemaVersion!==1||!Array.isArray(o.tables)||!o.tables.length||o.tables.length>30)fail('JSON sin tablas válidas (máximo 30)');for(var i=0;i<o.tables.length;i++){var t=o.tables[i];if(!t||typeof t.title!=='string'||!Array.isArray(t.headers)||t.headers.length<2||t.headers.length>4||!Array.isArray(t.rows)||!t.rows.length||t.rows.length>500)fail('Tabla '+(i+1)+' inválida: 2–4 columnas, 1–500 filas.');var a=[t.headers].concat(t.rows);for(var j=0;j<a.length;j++){if(!Array.isArray(a[j])||a[j].length!==t.headers.length)fail('Fila irregular en tabla '+(i+1));for(var k=0;k<a[j].length;k++)if(typeof a[j][k]!=='string'||a[j][k].length>1000)fail('Todas las celdas deben ser texto (máx. 1000 caracteres).');}if(!Array.isArray(t.totalRows))t.totalRows=[];for(j=0;j<t.totalRows.length;j++)if(typeof t.totalRows[j]!=='number'||t.totalRows[j]%1||t.totalRows[j]<0||t.totalRows[j]>=t.rows.length)fail('Índice de total inválido');}if(!Array.isArray(o.warnings))o.warnings=[];return o;}\nfunction delimiter(text, ext) {\n    if (ext === 'tsv') return '\\t';\n    var tally = {',':0, ';':0};\n    var found = {',':false, ';':false};\n    var quoted = false;\n    var rows = 0;\n    for (var i = 0; i <= text.length && rows < 12; i++) {\n        var c = text.charAt(i);",
            "link": "excerpts/illustrator/import-js-29.txt",
            "removed": 1
          }
        ],
        "group": "Cuadros editoriales"
      },
      {
        "key": "show-preview",
        "title": "Ver vista previa",
        "flow": "El panel invoca el mismo motor de Illustrator para generar una previsualización.",
        "steps": [
          {
            "label": "Solicitud de vista previa",
            "path": "payload/tables.js",
            "start": 212,
            "end": 241,
            "code": "    }\n\n    byId('show-preview').onclick = guard(function () {\n        if (busy) return;\n        var opts = options();\n        invalidatePreview();\n        var requested = revision;\n        var before = OasisPanel.info();\n        setBusy(true);\n        status('Preparando vista previa en Illustrator…');\n        OasisHost.call('tables', 'preview', [data, opts], function (result) {\n            setBusy(false);\n            if (/^ERROR\\|/.test(result)) return status(result.slice(6));\n            var fields = result.split('|');\n            var path = fields.pop();\n            var artboard = fields.join('|');\n            var current = OasisPanel.info();\n            if (requested !== revision || (current !== before && current !== artboard)) {\n                window.cep.fs.deleteFile(path);\n                return status('');\n            }\n            var content = window.cep.fs.readFile(path, window.cep.encoding.Base64);\n            window.cep.fs.deleteFile(path);\n            if (content.err) return status('Illustrator creó la vista previa, pero CEP no pudo leerla.');\n            var image = byId('artwork-preview');\n            previewArtboard = artboard;\n            image.src = 'data:image/png;base64,' + content.data;\n            image.hidden = false;\n            status('');\n        });",
            "link": "excerpts/illustrator/tables-js-212.txt",
            "removed": 0
          }
        ],
        "group": "Cuadros editoriales"
      },
      {
        "key": "generate",
        "title": "Generar cuadros",
        "flow": "Modelo estructurado → host de Illustrator → composición.",
        "steps": [
          {
            "label": "Solicitud",
            "path": "payload/tables.js",
            "start": 242,
            "end": 264,
            "code": "    });\n\n    byId('generate').onclick = guard(function () {\n        if (busy) return;\n        var opts = options();\n        if (data.warnings.length && !confirm('La importación contiene advertencias. ¿Revisaste los datos?')) return;\n        setBusy(true);\n        status('Calculando tamaños y generando…');\n        OasisHost.call('tables', 'generate', [data, opts], function (result) {\n            setBusy(false);\n            status(result.replace(/^(OK|ERROR)\\|/, ''));\n            OasisPanel.refresh();\n        });\n    });\n\n    var settings = ['style', 'fit', 'font', 'minfont'];\n    for (var i = 0; i < settings.length; i++) byId(settings[i]).onchange = invalidatePreview;\n    document.addEventListener('oasisartboardchange', function () {\n        if (!byId('artwork-preview').hidden && previewArtboard !== OasisPanel.info()) invalidatePreview();\n    });\n    render();\n})();\n",
            "link": "excerpts/illustrator/tables-js-242.txt",
            "removed": 0
          }
        ],
        "group": "Cuadros editoriales"
      }
    ]
  }
];
