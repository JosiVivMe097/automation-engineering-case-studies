/* ES5, deterministic. This binds an existing verification to an exact edit;
 * it does not infer the requested attribute from prose or verify new facts. */
function rewriteFactualSafety_(original, proposed, evidence) {
  if (!evidence) return {status: "linguistic", canApply: true, reason: ""};
  var target = evidence.correctionTarget;
  var reason = "La evidencia no identifica una corrección exacta del atributo solicitado. Conserva la observación pendiente y resuélvela manualmente.";
  if (evidence.verdict !== "contradicted" || !target || target.kind !== "exact_verified_claim" ||
      typeof target.original !== "string" || target.original !== original || target.original !== evidence.claim ||
      typeof target.replacement !== "string" || target.replacement !== evidence.suggestedCorrection ||
      !/\S/.test(target.replacement) || target.replacement === original ||
      /^\s*\((eliminar|corregir|revisar|verificar)/i.test(target.replacement) ||
      !evidence.sources || !evidence.sources.length) {
    return {status: "uncertain", canApply: false, reason: reason};
  }
  var hasSource = false;
  for (var i = 0; i < evidence.sources.length; i++) {
    if (evidence.sources[i] && /^https?:\/\//i.test(String(evidence.sources[i].url || ""))) hasSource = true;
  }
  if (!hasSource) return {status: "uncertain", canApply: false, reason: reason};
  if (proposed !== target.replacement) return {status: "unsafe", canApply: false,
    reason: "Propuesta insegura: cambia contenido fuera de la corrección factual exacta respaldada. Usa Ir al texto y resuelve manualmente."};
  return {status: "exact_verified_edit", canApply: true, reason: ""};
}
