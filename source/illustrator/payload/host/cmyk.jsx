/* CMYK process-ink reduction using Illustrator's Lab conversion. ExtendScript ES3. */
$.global.OasisCMYK = {
    version: '2',
    apply: function (options) {
    if (!app.documents.length) return 'ERROR|Abre un documento en Illustrator.';
    var doc = app.activeDocument;
    if (doc.documentColorSpace !== DocumentColorSpace.CMYK) return 'ERROR|El documento debe estar en modo CMYK.';
    var limit = Number(options.threshold);
    if (!/^\s*\d+(\.\d+)?\s*$/.test(options.threshold) || !isFinite(limit) || limit < 0 || limit > 10) {
        return 'ERROR|Usa un umbral entre 0 y 10.';
    }
    if (options.scope !== 'selection' && options.scope !== 'document') return 'ERROR|Alcance inválido.';
    var selectionOnly = options.scope === 'selection';
    var source = selectionOnly ? doc.selection : doc.pageItems;
    if (selectionOnly && (!(source instanceof Array) || !source.length)) {
        return 'ERROR|Selecciona objetos con la herramienta Selección o elige Documento completo.';
    }
    // ΔE76 above 3 is flagged for visual review. Distances below compare squared values.
    var toleranceSquared = 9;
    var changed = 0, errors = 0, toneChanges = 0, visited = [], recipes = null, cache = {};

    function inkCount(inks) {
        return (inks[0] > 0 ? 1 : 0) + (inks[1] > 0 ? 1 : 0) +
            (inks[2] > 0 ? 1 : 0) + (inks[3] > 0 ? 1 : 0);
    }

    function toLab(inks) {
        var lab = app.convertSampleColor(ImageColorSpace.CMYK, inks, ImageColorSpace.LAB, ColorConvertPurpose.defaultpurpose);
        if (!lab || lab.length !== 3 || !isFinite(lab[0]) || !isFinite(lab[1]) || !isFinite(lab[2])) {
            throw Error('Illustrator no pudo comparar el color en Lab.');
        }
        return lab;
    }

    function distanceSquared(a, b) {
        var l = a[0] - b[0], x = a[1] - b[1], y = a[2] - b[2];
        return l * l + x * x + y * y;
    }

    function processRecipes() {
        var result = [[], [], [], []];
        for (var c = 0; c <= 100; c += 10) {
            for (var m = 0; m <= 100; m += 10) {
                for (var y = 0; y <= 100; y += 10) {
                    for (var k = 0; k <= 100; k += 10) {
                        var inks = [c, m, y, k];
                        var count = inkCount(inks);
                        if (count && count <= 3) result[count].push({inks: inks, lab: toLab(inks)});
                    }
                }
            }
        }
        return result;
    }

    function closestRecipe(original, rounded, maximum) {
        if (!recipes) recipes = processRecipes();
        var preferredCount = inkCount(rounded);
        var fallback = null;
        for (var count = 1; count <= maximum; count++) {
            if (count === preferredCount) {
                // Honor residual-ink and optional pastel settings when their result is close.
                var preferredDistance = distanceSquared(original, toLab(rounded));
                if (preferredDistance <= toleranceSquared) return {inks: rounded, distance: preferredDistance};
            }
            var closest = null;
            var candidates = recipes[count];
            for (var i = 0; i < candidates.length; i++) {
                var candidate = candidates[i];
                var distance = distanceSquared(original, candidate.lab);
                if (!closest || distance < closest.distance) closest = {inks: candidate.inks, distance: distance};
            }
            if (closest.distance <= toleranceSquared) return closest;
            if (!fallback || closest.distance < fallback.distance) fallback = closest;
        }
        return fallback;
    }

    function clean(color) {
        if (!color || color.typename !== 'CMYKColor') return null;
        var a = [color.cyan, color.magenta, color.yellow, color.black];
        if (a[0] === 0 && a[1] === 0 && a[2] === 0) return null;
        // Illustrator CC 2014 returns small floating-point deviations for ink percentages.
        for (var i = 0; i < 4; i++) a[i] = Math.round(a[i] * 100000) / 100000;
        var key = a.join(',');
        if (Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
        var count = inkCount(a);
        if (count === 0) return null;
        var rounded = [];
        for (i = 0; i < 4; i++) rounded[i] = a[i] > limit ? Math.round(a[i] / 10) * 10 : 0;
        var original = toLab(a);
        var result;
        if (count === 1) {
            // Keep the same plate and retain visible marks close to paper white.
            for (i = 0; i < 4; i++) if (a[i]) rounded[i] = Math.max(10, Math.round(a[i] / 10) * 10);
            result = {inks: rounded, distance: distanceSquared(original, toLab(rounded))};
        } else {
            if (options.pastel && a[0] >= 8 && a[0] <= 20 && a[1] >= 8 && a[1] <= 20 &&
                    Math.abs(a[0] - a[1]) <= 3 && a[2] <= 5 && a[3] <= 5 && !rounded[2] && !rounded[3]) {
                rounded[0] = rounded[1] = Math.max(10, Math.floor(Math.min(a[0], a[1]) / 10) * 10);
            }
            result = closestRecipe(original, rounded, Math.min(count, 3));
        }
        cache[key] = key === result.inks.join(',') ? null : result;
        return cache[key];
    }

    function apply(obj, key) {
        try {
            var match = clean(obj[key]);
            if (!match) return;
            var inks = match.inks;
            var color = new CMYKColor();
            color.cyan = inks[0]; color.magenta = inks[1]; color.yellow = inks[2]; color.black = inks[3];
            obj[key] = color;
            changed++;
            if (match.distance > toleranceSquared) toneChanges++;
        } catch(e) { errors++; }
    }
    function editable(obj) { try { var p=obj; while(p && p.typename!=='Document') { if(p.locked || p.hidden || (p.typename==='Layer' && !p.visible)) return false; p=p.parent; } return true; } catch(e) { return false; } }
    function walk(obj) {
        if(!obj || !editable(obj)) return;
        for(var k=0;k<visited.length;k++) if(visited[k]===obj) return;
        visited.push(obj);
        try {
            var i, t=obj.typename;
            if(t==='GroupItem') { for(i=0;i<obj.pageItems.length;i++) walk(obj.pageItems[i]); }
            else if(t==='CompoundPathItem') { if(obj.pathItems.length) walk(obj.pathItems[0]); }
            else if(t==='PathItem') { if(obj.guides || obj.clipping) return; if(obj.filled) apply(obj,'fillColor'); if(obj.stroked) apply(obj,'strokeColor'); }
            else if(t==='TextFrame') { for(i=0;i<obj.characters.length;i++) { var attr=obj.characters[i].characterAttributes; apply(attr,'fillColor'); apply(attr,'strokeColor'); } }
        } catch(e) { errors++; }
    }
    var roots = [], j;
    for (j = 0; j < source.length; j++) roots.push(source[j]);
    // Document.pageItems includes descendants. Start from direct roots.
    for (j = 0; j < roots.length; j++) {
        if (!selectionOnly && roots[j].parent.typename !== 'Layer' && roots[j].parent.typename !== 'Document') continue;
        walk(roots[j]);
    }
    app.redraw();
    return 'OK|' + changed + '|' + errors + '|' + toneChanges;
    }
};
