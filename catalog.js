export const projects = [
  {
    "id": "revisor",
    "title": "Revisor Editorial IA",
    "version": "InDesign · línea estable documentada",
    "repo": "revisor-editorial-ia",
    "pre": "source:",
    "root": "clients/indesign/",
    "ui": "index.html",
    "css": [
      "css/style.css"
    ],
    "shape": "Panel CEP original",
    "description": "Extracción editorial, prevalidación, integración HTTP/JSON con Apps Script y revisión asistida por IA. Control humano antes de aplicar cambios.",
    "actions": [
      {
        "key": "btnReviewPage",
        "title": "Analizar página",
        "flow": "Panel CEP → puente ExtendScript → selección de Stories por página → clasificación → Apps Script / IA.",
        "steps": [
          {
            "label": "Disparador CEP",
            "path": "clients/indesign/js/main.js",
            "start": 1668,
            "end": 1691,
            "code": "        };\n\n        el(\"btnReviewPage\").onclick = function () {\n            prevalidateAndReview({\n                prevalidateMethod: \"prevalidateAIPage\",\n                reviewMethod: \"continueReviewAI\",\n                reviewTitle: \"Revisando con IA…\",\n                reviewMeta: \"Enviando la página activa y esperando respuesta de OpenAI\"\n            });\n        };\n\n        el(\"btnReviewSelection\").onclick = function () {\n            prevalidateAndReview({\n                prevalidateMethod: \"prevalidateAISelection\",\n                reviewMethod: \"continueReviewAI\",\n                reviewTitle: \"Revisando con IA…\",\n                reviewMeta: \"Enviando la selección y esperando respuesta de OpenAI\"\n            });\n        };\n\n        el(\"btnPrevalidationCorrect\").onclick = function () {\n            cancelPageAnalysis();\n            pendingAIReview = null;\n            closePrevalidation();",
            "link": "excerpts/revisor/main-js-1668.txt",
            "removed": 0
          },
          {
            "label": "Resolución del alcance",
            "path": "clients/indesign/host/RevisorCEPHost.jsx",
            "start": 886,
            "end": 952,
            "code": "    }\n\n    function reviewWithScope(mode, operationId) {\n        var EA = requireCore();\n        EA.invalidateAnalysis(\"reading\", operationId);\n        var scope = mode === \"selection\" ? selectionScope() : pageScope();\n\n        readWithScope(EA, scope, operationId);\n\n        if (EA.state.blocks && EA.state.blocks.length) {\n            if (EA.reviewWithAI() !== true) return errorJSON(\"No se pudo completar correctamente la revisión. Intenta nuevamente.\");\n        }\n\n        return stateJSON(false);\n    }\n\n    function requireCore() {\n        var EA = ensureCore();\n\n        if (!EA) {\n            throw new Error(\n                coreLoadError || \"Backend del Revisor no disponible.\"\n            );\n        }\n\n        return EA;\n    }\n\n    $.global[API_NAME] = {\n\n        version: function () {\n            return \"Revisor Editorial CEP Host INDESIGN-SCOPE-1.0.19\";\n        },\n\n        probe: function () {\n            var ea = coreObject();\n\n            return \"HOST=\" + appName() +\n                \" | VERSION=\" + appVersion() +\n                \" | DOCUMENTS=\" + documentCount() +\n                \" | ACTIVE=\" + activeDocumentName() +\n                \" | CORE=\" + (ea ? \"OK\" : \"NO\") +\n                \" | CORE_PATH=\" + (\n                    corePathOverride || \"(fallback $.fileName)\"\n                ) +\n                (\n                    coreLoadError ?\n                    \" | CORE_ERROR=\" + coreLoadError :\n                    \"\"\n                );\n        },\n\n        boot: function (corePath) {\n            /*\n                CEP nos entrega la ruta absoluta del core.\n                Ya no dependemos de $.fileName para localizarlo.\n            */\n            if (corePath) {\n                setCorePath(corePath);\n            }\n\n            return stateJSON(true);\n        },\n\n        refreshLocal: function (operationId) {\n            var EA = requireCore();\n            EA.invalidateAnalysis(\"reading\", operationId);",
            "link": "excerpts/revisor/RevisorCEPHost-jsx-886.txt",
            "removed": 0
          },
          {
            "label": "Extracción de unidades",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 2312,
            "end": 2355,
            "code": "    }\n\n    function collectUnits(doc, allowedStoryMap) {\n        // 1) Camino estable, limitado al alcance asignado cuando exista.\n        var metadataUnits = collectMetadataUnits(\n            doc,\n            allowedStoryMap\n        );\n\n        // 2) Fallback solo dentro de Stories asignadas.\n        var fallbackUnits = collectFallbackUnits(\n            doc,\n            metadataUnits,\n            allowedStoryMap\n        );\n        var units = metadataUnits.slice(0);\n\n        for (var i = 0; i < fallbackUnits.length; i++) {\n            units.push(fallbackUnits[i]);\n        }\n\n        return units;\n    }\n\n    // ------------------------------------------------------------\n    // Clasificación editorial\n    // ------------------------------------------------------------\n\n    function fontHas(c, token) {\n        return lower(c.font).indexOf(lower(token)) >= 0;\n    }\n\n    function fontStyleHas(c, token) {\n        return lower(c.fontStyle).indexOf(lower(token)) >= 0;\n    }\n\n    function numericLikeWhitespace(ch) {\n        var code = ch.charCodeAt(0);\n        return code === 9 || code === 10 || code === 11 || code === 12 ||\n            code === 13 || code === 32 || code === 160 || code === 5760 ||\n            code === 6158 || (code >= 8192 && code <= 8202) ||\n            code === 8232 || code === 8233 || code === 8239 || code === 8287 ||\n            code === 12288 || code === 65279;\n    }",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-2312.txt",
            "removed": 0
          },
          {
            "label": "Clasificación editorial",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 3289,
            "end": 3332,
            "code": "    }\n\n    function classifyUnit(unit) {\n        if (unit.cls === \"BRIEFS_GROUP\" || unit.role === \"BREVES\") {\n            classifyBriefsUnit(unit);\n        } else {\n            classifyNormalUnit(unit);\n        }\n    }\n\n    // ------------------------------------------------------------\n    // Orden / reconstrucción\n    // ------------------------------------------------------------\n\n    var NORMAL_ORDER = {\n        LOCATOR: 10,\n        TITLE: 20,\n        DECK: 30,\n        LEAD: 40,\n        BODY: 50,\n        PLACEHOLDER: 55,\n        CAPTION: 60,\n        CREDIT: 65,\n        DATA_HEADER: 70,\n        DATA_VALUE: 70,\n        DATA_TEXT: 70,\n        POINT_HEADER: 73,\n        POINT_LABEL: 74,\n        POINT_TEXT: 75,\n        OTHER: 80,\n        AUTHOR: 90,\n        EMAIL: 91,\n        DROPCAP: 5\n    };\n\n    function spatialCompare(a, b) {\n        if (a.page !== b.page) return a.page - b.page;\n        if (Math.abs(a.top - b.top) > 0.2) return a.top - b.top;\n        if (Math.abs(a.left - b.left) > 0.2) return a.left - b.left;\n        if (a.storyMetadataOrder !== b.storyMetadataOrder) return a.storyMetadataOrder - b.storyMetadataOrder;\n        if (a.storyId !== b.storyId) return a.storyId - b.storyId;\n        return a.paragraphIndex - b.paragraphIndex;\n    }\n",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-3289.txt",
            "removed": 0
          },
          {
            "label": "Normalización",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 7203,
            "end": 7244,
            "code": "        }\n\n        function normalizeAnalysis(analysis) {\n            if (!analysis || !analysis.hasMetadata) {\n                return {\n                    hasMetadata: false,\n                    units: [],\n                    warnings: [],\n                    aiReviewText: \"\"\n                };\n            }\n\n            var outUnits = [];\n            var warnings = [];\n            var aiParts = [];\n\n            for (var u = 0; u < analysis.units.length; u++) {\n                var unit = analysis.units[u];\n                var comps = [];\n\n                for (var c = 0; c < unit.components.length; c++) {\n                    comps.push(cloneComponent(unit.components[c]));\n                }\n\n                /*\n                    v0.6.6:\n                    Las unidades virtuales SIN_METADATA no pasan por reglas de\n                    titulares/datos/breves. Se conservan tal cual para revisión.\n                */\n                if (\n                    unit.isFallback ||\n                    String(unit.role || \"\") === \"FALLBACK\" ||\n                    String(unit.type || \"\") === \"SIN_METADATA\"\n                ) {\n                    var fallbackUnit = {\n                        id: unit.id,\n                        name: unit.name,\n                        cls: unit.cls,\n                        role: \"FALLBACK\",\n                        type: \"SIN_METADATA\",\n                        suspicious: false,\n                        isFallback: true,",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-7203.txt",
            "removed": 0
          },
          {
            "label": "Entrada HTTP del backend",
            "path": "backend/production/Code.gs",
            "start": 175,
            "end": 214,
            "code": "   ============================================================ */\n\nfunction doPost(e) {\n  try {\n    var data = leerBodyJSON_(e);\n    var action = normalizar_(data.action || \"\");\n\n    if (action === \"ping\") {\n      return responderJSON_({\n        ok: true,\n        service: REVISOR_BACKEND.service,\n        version: REVISOR_BACKEND.version,\n        timestamp: new Date().toISOString()\n      });\n    }\n\n    if (action === \"review\") {\n      return responderJSON_(revisarConIA_(data));\n    }\n\n    /*\n      Verificación factual BAJO DEMANDA.\n      Se mantiene únicamente por POST para no enviar el dato en la URL.\n      No forma parte de la revisión automática.\n    */\n    if (action === \"verifyfact\") {\n      return responderJSON_(verificarDatoConIA_(data));\n    }\n\n    if (action === \"startreview\") {\n      return responderJSON_(iniciarRevision_(data));\n    }\n\n    if (action === \"finishreview\") {\n      return responderJSON_(finalizarRevision_(data));\n    }\n\n    if (action === \"registerreview\") {\n      return responderJSON_(registrarRevision_(data));\n    }",
            "link": "excerpts/revisor/Code-gs-175.txt",
            "removed": 0
          },
          {
            "label": "Integración HTTP",
            "path": "backend/production/Code.gs",
            "start": 1174,
            "end": 1205,
            "code": "\n  var response =\n    UrlFetchApp.fetch(\n// [línea omitida: revisión de seguridad]\n      {\n        method: \"post\",\n        contentType: \"application/json\",\n        headers: {\n          Authorization:\n            \"Bearer \" + apiKey\n        },\n        payload:\n          JSON.stringify(payload),\n        muteHttpExceptions: true\n      }\n    );\n\n  var httpCode =\n    response.getResponseCode();\n\n  var raw =\n    response.getContentText();\n\n  if (\n    httpCode < 200 ||\n    httpCode >= 300\n  ) {\n    throw new Error(\n      \"OpenAI devolvió HTTP \" +\n      httpCode +\n      \": \" +\n      raw",
            "link": "excerpts/revisor/Code-gs-1174.txt",
            "removed": 1
          }
        ]
      },
      {
        "key": "btnReviewSelection",
        "title": "Analizar selección",
        "flow": "Selecciona texto, marcos o grupos; el host limita las Stories revisables.",
        "steps": [
          {
            "label": "Disparador CEP",
            "path": "clients/indesign/js/main.js",
            "start": 1677,
            "end": 1702,
            "code": "        };\n\n        el(\"btnReviewSelection\").onclick = function () {\n            prevalidateAndReview({\n                prevalidateMethod: \"prevalidateAISelection\",\n                reviewMethod: \"continueReviewAI\",\n                reviewTitle: \"Revisando con IA…\",\n                reviewMeta: \"Enviando la selección y esperando respuesta de OpenAI\"\n            });\n        };\n\n        el(\"btnPrevalidationCorrect\").onclick = function () {\n            cancelPageAnalysis();\n            pendingAIReview = null;\n            closePrevalidation();\n            toast(\"Corrige el contenido y vuelve a revisar.\");\n        };\n\n        el(\"btnPrevalidationContinue\").onclick = continuePreparedAIReview;\n\n        el(\"btnPrev\").onclick = function () { moveIssue(-1); };\n        el(\"btnNext\").onclick = function () { moveIssue(1); };\n\n        el(\"btnGoto\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;",
            "link": "excerpts/revisor/main-js-1677.txt",
            "removed": 0
          },
          {
            "label": "Puente y alcance",
            "path": "clients/indesign/host/RevisorCEPHost.jsx",
            "start": 886,
            "end": 952,
            "code": "    }\n\n    function reviewWithScope(mode, operationId) {\n        var EA = requireCore();\n        EA.invalidateAnalysis(\"reading\", operationId);\n        var scope = mode === \"selection\" ? selectionScope() : pageScope();\n\n        readWithScope(EA, scope, operationId);\n\n        if (EA.state.blocks && EA.state.blocks.length) {\n            if (EA.reviewWithAI() !== true) return errorJSON(\"No se pudo completar correctamente la revisión. Intenta nuevamente.\");\n        }\n\n        return stateJSON(false);\n    }\n\n    function requireCore() {\n        var EA = ensureCore();\n\n        if (!EA) {\n            throw new Error(\n                coreLoadError || \"Backend del Revisor no disponible.\"\n            );\n        }\n\n        return EA;\n    }\n\n    $.global[API_NAME] = {\n\n        version: function () {\n            return \"Revisor Editorial CEP Host INDESIGN-SCOPE-1.0.19\";\n        },\n\n        probe: function () {\n            var ea = coreObject();\n\n            return \"HOST=\" + appName() +\n                \" | VERSION=\" + appVersion() +\n                \" | DOCUMENTS=\" + documentCount() +\n                \" | ACTIVE=\" + activeDocumentName() +\n                \" | CORE=\" + (ea ? \"OK\" : \"NO\") +\n                \" | CORE_PATH=\" + (\n                    corePathOverride || \"(fallback $.fileName)\"\n                ) +\n                (\n                    coreLoadError ?\n                    \" | CORE_ERROR=\" + coreLoadError :\n                    \"\"\n                );\n        },\n\n        boot: function (corePath) {\n            /*\n                CEP nos entrega la ruta absoluta del core.\n                Ya no dependemos de $.fileName para localizarlo.\n            */\n            if (corePath) {\n                setCorePath(corePath);\n            }\n\n            return stateJSON(true);\n        },\n\n        refreshLocal: function (operationId) {\n            var EA = requireCore();\n            EA.invalidateAnalysis(\"reading\", operationId);",
            "link": "excerpts/revisor/RevisorCEPHost-jsx-886.txt",
            "removed": 0
          },
          {
            "label": "Motor editorial",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 5273,
            "end": 5322,
            "code": "        }\n\n        function analyzeDocument(docArg, allowedStoryMap) {\n            doc = docArg;\n\n            /*\n                Normalización virtual previa: reconstruye para cada Story la\n                metadata que sobrevivió en sus TextFrames después del pegado.\n            */\n            buildEffectiveStoryMetaCache(docArg);\n\n            var units = collectUnits(docArg, allowedStoryMap);\n            var nearbyStoryCache = buildNearbyUntaggedStoryCache(docArg);\n            var outUnits = [];\n            var allComponents = [];\n            var reviewParts = [];\n            var diagnostics = [];\n            var warnings = [];\n\n            for (var i = 0; i < units.length; i++) {\n                var unit = units[i];\n                var result = reconstructUnit(unit);\n                var structured = unitStructuredText(unit, result);\n                var nearby = findNearbyUntaggedStories(unit, nearbyStoryCache);\n\n                var unitRec = {\n                    id: String(unit.id),\n                    name: String(unit.name || unit.id),\n                    cls: String(unit.cls || \"\"),\n                    role: String(unit.role || \"\"),\n                    type: String(result.type || \"NOTA\"),\n                    briefCount: Number(result.briefCount || 0),\n                    reconstructedText: String(result.text || \"\"),\n                    components: structured.components,\n                    nearbyUntagged: nearby,\n                    isFallback: !!unit.isFallback\n                };\n\n                outUnits.push(unitRec);\n                reviewParts.push(structured.text);\n\n                for (var c = 0; c < structured.components.length; c++) {\n                    allComponents.push(structured.components[c]);\n                }\n\n                diagnostics.push(\n                    \"===== \" + String(unit.name || unit.id).toUpperCase() + \" =====\\r\\r\" +\n                    diagnosticText(unit, nearby)\n                );\n",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-5273.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "btnApply",
        "title": "Aplicar corrección",
        "flow": "El panel solicita la acción al host; el core mantiene el contexto y la referencia del texto.",
        "steps": [
          {
            "label": "Disparador CEP",
            "path": "clients/indesign/js/main.js",
            "start": 1711,
            "end": 1734,
            "code": "        };\n\n        el(\"btnApply\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n            applyIssueSafely(issue);\n        };\n\n        el(\"btnIgnore\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n\n            runHostState(\n                \"ignoreIssue\",\n                [issue.issueId],\n                \"Actualizando revisión…\",\n                \"Ignorando observación\",\n                issue.issueId\n            );\n        };\n\n        el(\"btnManual\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue || issue.status !== \"pending\" || isVerificationIssue(issue)) return;",
            "link": "excerpts/revisor/main-js-1711.txt",
            "removed": 0
          },
          {
            "label": "Aplicación en el core",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 10221,
            "end": 10282,
            "code": "    };\n\n    EA.applyIssueById = function (issueId) {\n        var index = EA.getIssueIndexById(issueId);\n        if (index < 0) return false;\n\n        EA.state.currentIssueIndex = index;\n        EA.applyCurrent();\n        return true;\n    };\n\n    EA.resolveIssueManuallyById = function (issueId) {\n        var index = EA.getIssueIndexById(issueId);\n        if (index < 0) return false;\n\n        EA.state.currentIssueIndex = index;\n        EA.resolveCurrentManually();\n        return true;\n    };\n\n    EA.ignoreIssueById = function (issueId) {\n        var index = EA.getIssueIndexById(issueId);\n        if (index < 0) return false;\n\n        EA.state.currentIssueIndex = index;\n        EA.ignoreCurrent();\n        return true;\n    };\n\n    /*\n        Namespace público mínimo.\n        CEP podrá invocar:\n        EA.api.gotoIssue(\"I3\")\n        EA.api.applyIssue(\"I3\")\n        ...\n    */\n    EA.api = EA.api || {};\n\n    EA.api.gotoIssue = function (issueId) {\n        return EA.gotoIssueById(issueId);\n    };\n\n    EA.api.applyIssue = function (issueId) {\n        return EA.applyIssueById(issueId);\n    };\n\n    EA.api.resolveIssueManually = function (issueId) {\n        return EA.resolveIssueManuallyById(issueId);\n    };\n\n    EA.api.ignoreIssue = function (issueId) {\n        return EA.ignoreIssueById(issueId);\n    };\n\n    EA.currentIssue = function () {\n        var i = EA.state.currentIssueIndex;\n        if (i < 0 || i >= EA.state.issues.length) return null;\n        return EA.state.issues[i];\n    };\n\n    EA.gotoIssue = function (index) {\n        if (EA.state.analysisOperationId && EA.requireCurrentAnalysis && !EA.requireCurrentAnalysis()) return;",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-10221.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "btnGoto",
        "title": "Ir al texto",
        "flow": "Navegación desde la observación del panel hacia el documento Adobe.",
        "steps": [
          {
            "label": "Acción CEP",
            "path": "clients/indesign/js/main.js",
            "start": 1698,
            "end": 1722,
            "code": "        el(\"btnNext\").onclick = function () { moveIssue(1); };\n\n        el(\"btnGoto\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n\n            apiCall(\"gotoIssue\", [issue.issueId], function (error) {\n                if (error) {\n                    toast(error);\n                    return;\n                }\n                toast(\"Texto localizado en InDesign\");\n            });\n        };\n\n        el(\"btnApply\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n            applyIssueSafely(issue);\n        };\n\n        el(\"btnIgnore\").onclick = function () {\n            var issue = currentIssue();\n            if (!issue) return;\n",
            "link": "excerpts/revisor/main-js-1698.txt",
            "removed": 0
          },
          {
            "label": "Navegación",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 7608,
            "end": 7657,
            "code": "    };\n\n    EA.gotoComponentById = function (componentId) {\n        var component = EA.getComponentById(String(componentId || \"\"));\n        if (!component) {\n            var emptyTargets = EA.state.emptyMicroformatTargets || {};\n            if (!Object.prototype.hasOwnProperty.call(emptyTargets, componentId)) return false;\n            var doc = EA.getDoc(false);\n            if (!doc || String(doc.id) !== String(EA.state.docId)) return false;\n            var emptyStory = EA.getStoryById(emptyTargets[componentId]);\n            try { app.select(emptyStory.insertionPoints[0]); } catch (_) { return false; }\n            try { app.activeWindow.zoom(ZoomOptions.SELECTION); } catch (_) {}\n            return true;\n        }\n\n        var range = EA.componentStoryRange(component);\n        if (!range) return false;\n\n        try { app.select(range); } catch (_) { return false; }\n        try { app.activeWindow.zoom(ZoomOptions.SELECTION); } catch (_) {}\n        return true;\n    };\n\n    EA.getBlockByStoryId = function (storyId) {\n        var blocks = EA.state.blocks || [];\n\n        for (var i = 0; i < blocks.length; i++) {\n            if (Number(blocks[i].storyId) === Number(storyId)) {\n                return blocks[i];\n            }\n        }\n\n        return null;\n    };\n\n    EA.componentStoryRange = function (component) {\n        if (!component) return null;\n\n        var story = EA.getStoryById(component.storyId);\n        if (!story) return null;\n\n        var start = Number(component.start);\n        var end = Number(component.end);\n\n        if (\n            isNaN(start) ||\n            isNaN(end) ||\n            start < 0 ||\n            end < start\n        ) {",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-7608.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "btnUpdateNote",
        "title": "Actualizar contenido",
        "flow": "Relectura y extracción de contenido editorial antes de revisar.",
        "steps": [
          {
            "label": "Acción CEP",
            "path": "clients/indesign/js/main.js",
            "start": 1664,
            "end": 1693,
            "code": "        el(\"btnMenu\").onclick = toggleMenu;\n\n        el(\"btnUpdateNote\").onclick = function () {\n            refreshCurrentNote();\n        };\n\n        el(\"btnReviewPage\").onclick = function () {\n            prevalidateAndReview({\n                prevalidateMethod: \"prevalidateAIPage\",\n                reviewMethod: \"continueReviewAI\",\n                reviewTitle: \"Revisando con IA…\",\n                reviewMeta: \"Enviando la página activa y esperando respuesta de OpenAI\"\n            });\n        };\n\n        el(\"btnReviewSelection\").onclick = function () {\n            prevalidateAndReview({\n                prevalidateMethod: \"prevalidateAISelection\",\n                reviewMethod: \"continueReviewAI\",\n                reviewTitle: \"Revisando con IA…\",\n                reviewMeta: \"Enviando la selección y esperando respuesta de OpenAI\"\n            });\n        };\n\n        el(\"btnPrevalidationCorrect\").onclick = function () {\n            cancelPageAnalysis();\n            pendingAIReview = null;\n            closePrevalidation();\n            toast(\"Corrige el contenido y vuelve a revisar.\");\n        };",
            "link": "excerpts/revisor/main-js-1664.txt",
            "removed": 0
          },
          {
            "label": "Análisis de documento",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 5273,
            "end": 5322,
            "code": "        }\n\n        function analyzeDocument(docArg, allowedStoryMap) {\n            doc = docArg;\n\n            /*\n                Normalización virtual previa: reconstruye para cada Story la\n                metadata que sobrevivió en sus TextFrames después del pegado.\n            */\n            buildEffectiveStoryMetaCache(docArg);\n\n            var units = collectUnits(docArg, allowedStoryMap);\n            var nearbyStoryCache = buildNearbyUntaggedStoryCache(docArg);\n            var outUnits = [];\n            var allComponents = [];\n            var reviewParts = [];\n            var diagnostics = [];\n            var warnings = [];\n\n            for (var i = 0; i < units.length; i++) {\n                var unit = units[i];\n                var result = reconstructUnit(unit);\n                var structured = unitStructuredText(unit, result);\n                var nearby = findNearbyUntaggedStories(unit, nearbyStoryCache);\n\n                var unitRec = {\n                    id: String(unit.id),\n                    name: String(unit.name || unit.id),\n                    cls: String(unit.cls || \"\"),\n                    role: String(unit.role || \"\"),\n                    type: String(result.type || \"NOTA\"),\n                    briefCount: Number(result.briefCount || 0),\n                    reconstructedText: String(result.text || \"\"),\n                    components: structured.components,\n                    nearbyUntagged: nearby,\n                    isFallback: !!unit.isFallback\n                };\n\n                outUnits.push(unitRec);\n                reviewParts.push(structured.text);\n\n                for (var c = 0; c < structured.components.length; c++) {\n                    allComponents.push(structured.components[c]);\n                }\n\n                diagnostics.push(\n                    \"===== \" + String(unit.name || unit.id).toUpperCase() + \" =====\\r\\r\" +\n                    diagnosticText(unit, nearby)\n                );\n",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-5273.txt",
            "removed": 0
          },
          {
            "label": "Stories auxiliares",
            "path": "clients/indesign/host/RevisorBackendCore.jsx",
            "start": 5129,
            "end": 5170,
            "code": "        return{entries:entries};\n    }\n    function findNearbyUntaggedStories(unit,nearbyStoryCache){\n        if(unit&&unit.isFallback)return[];\n        var bounds=unitBounds(unit),out=[];\n        var entries=nearbyStoryCache&&nearbyStoryCache.entries?nearbyStoryCache.entries:[];\n        for(var i=0;i<entries.length;i++){\n            var rec=entries[i];if(!rec)continue;var ub=bounds[String(rec.page)];if(!ub)continue;\n            if(rectCenterInside(rec,ub,0.45))out.push(rec);\n        }\n        out.sort(function(a,b){if(a.page!==b.page)return a.page-b.page;if(Math.abs(a.top-b.top)>0.2)return a.top-b.top;return a.left-b.left;});return out;\n    }\n\n\n\n        function paragraphRangeInfo(rec) {\n            var out = { start: -1, end: -1 };\n\n            try {\n                var story = rec.story;\n                var p = story.paragraphs[rec.paragraphIndex];\n\n                if (\n                    p &&\n                    p.characters &&\n                    p.characters.length > 0\n                ) {\n                    out.start = Number(p.characters[0].index);\n                    out.end = Number(p.characters[p.characters.length - 1].index);\n                    return out;\n                }\n\n                if (\n                    p &&\n                    p.insertionPoints &&\n                    p.insertionPoints.length > 0\n                ) {\n                    out.start = Number(p.insertionPoints[0].index);\n                    out.end = out.start;\n                }\n            } catch (_) {}\n",
            "link": "excerpts/revisor/RevisorBackendCore-jsx-5129.txt",
            "removed": 0
          }
        ]
      },
      {
        "key": "btnFinish",
        "title": "Finalizar revisión",
        "flow": "Acción de cierre y registro de revisión mediante el host y el backend.",
        "steps": [
          {
            "label": "Acción CEP",
            "path": "clients/indesign/js/main.js",
            "start": 1799,
            "end": 1838,
            "code": "        };\n\n        el(\"btnFinish\").onclick = function () {\n            if (apiBusy || operationPending) return;\n            operationPending = true;\n            var finishEpoch = ++screenEpoch;\n            var previousState = state;\n            var userBeforeFinish = friendlyUserName();\n\n            showLoading(\n                \"Finalizando revisión…\",\n                \"Guardando el estado final y preparando el documento\",\n                \"finish\"\n            );\n\n            window.setTimeout(function () {\n                if (finishEpoch !== screenEpoch) { operationPending = false; return; }\n                apiCall(\"finish\", [], function (error, raw) {\n                    if (error) {\n                        setScreen(\"screenResults\");\n                        toast(error);\n                        return;\n                    }\n\n                    var parsed = parseState(raw);\n\n                    if (!parsed || parsed.ok !== true) {\n                        setScreen(\"screenResults\");\n                        toast(\n                            parsed && parsed.error ?\n                            parsed.error :\n                            \"No se pudo finalizar la revisión.\"\n                        );\n                        return;\n                    }\n\n                    /*\n                        Si el usuario canceló la confirmación de pendientes o\n                        Sheets no cerró la revisión, NO hacemos check-in ni\n                        reseteamos la interfaz. Conserva el comportamiento seguro.",
            "link": "excerpts/revisor/main-js-1799.txt",
            "removed": 0
          },
          {
            "label": "Conteo de categorías",
            "path": "backend/production/Code.gs",
            "start": 977,
            "end": 1013,
            "code": "\n\nfunction contarCategoriasReview_(issues) {\n  var out = {\n    corrections: 0,\n    coherence: 0,\n    attention: 0,\n    production: 0\n  };\n\n  issues = issues || [];\n\n  for (var i = 0; i < issues.length; i++) {\n    var type = normalizar_(\n      issues[i] && issues[i].type ?\n      issues[i].type :\n      \"\"\n    );\n\n    if (type === \"correction\") out.corrections++;\n    else if (type === \"coherence\") out.coherence++;\n    else if (type === \"production\") out.production++;\n    else out.attention++;\n  }\n\n  return out;\n}\n\n\nfunction revisarConIA_(data) {\n  var codigo = limpiar_(data.codigo || \"\");\n  var equipo = limpiar_(data.equipo || \"\");\n  var reviewText =\n    String(data.reviewText || data.texto || \"\");\n  var revisionMode =\n    normalizar_(\n      data.revisionMode || \"full\"",
            "link": "excerpts/revisor/Code-gs-977.txt",
            "removed": 0
          }
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
      }
    ]
  }
];
