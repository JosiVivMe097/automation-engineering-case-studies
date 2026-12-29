/* ES3. Native mask release (1.4/1.5) and verified native ungroup (1.5). */
(function () {
    function isProtected(item) {
        try {
            for (var node = item; node && node.typename !== 'Document'; node = node.parent) {
                if (node.locked || node.hidden || (node.typename === 'Layer' && !node.visible)) return true;
            }
            return false;
        } catch (error) { return true; }
    }

    function children(group) {
        var result = [];
        for (var i = 0; i < group.pageItems.length; i++) {
            var item = group.pageItems[i];
            if (item.parent === group) result.push(item);
        }
        return result;
    }

    function hasProtectedChild(group) {
        var items = children(group);
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (isProtected(item) || (item.typename === 'GroupItem' && hasProtectedChild(item))) return true;
            if (item.typename === 'CompoundPathItem') {
                for (var j = 0; j < item.pathItems.length; j++) {
                    if (isProtected(item.pathItems[j])) return true;
                }
            }
        }
        return false;
    }

    function isNeutral(group) {
        if (Math.abs(group.opacity - 100) > 0.01 || group.blendingMode !== BlendModes.NORMAL || group.isIsolated === true) {
            return false;
        }
        if (typeof KnockoutState !== 'undefined' && group.artworkKnockout === KnockoutState.ENABLED) return false;
        return true;
    }

    function isCarrier(item) {
        if (item.typename === 'PathItem') return item.clipping === true;
        if (item.typename === 'CompoundPathItem') {
            for (var i = 0; i < item.pathItems.length; i++) {
                if (item.pathItems[i].clipping === true) return true;
            }
        }
        return false;
    }

    function carriers(group) {
        var items = children(group);
        var result = [];
        for (var i = 0; i < items.length; i++) {
            if (isCarrier(items[i])) result.push(items[i]);
        }
        return result;
    }

    function isClipped(group) {
        return group.clipped === true || carriers(group).length > 0;
    }

    function canChange(group) {
        if (isProtected(group) || hasProtectedChild(group) || !isNeutral(group)) return false;
        for (var node = group.parent; node && node.typename !== 'Document'; node = node.parent) {
            if (node.typename === 'GroupItem' && (!isNeutral(node) || isClipped(node))) return false;
        }
        return true;
    }

    function groups(doc) {
        var list = [];
        for (var i = 0; i < doc.groupItems.length; i++) {
            var item = doc.groupItems[i];
            var depth = 0;
            for (var parent = item.parent; parent && parent.typename !== 'Document'; parent = parent.parent) depth++;
            list.push({item: item, depth: depth});
        }
        list.sort(function (a, b) { return a.depth - b.depth; });
        return list;
    }

    function exists(doc, group) {
        for (var i = 0; i < doc.groupItems.length; i++) {
            if (doc.groupItems[i] === group) return true;
        }
        return false;
    }

    function runNative(doc, group, command) {
        doc.selection = null;
        try {
            group.selected = true;
            if (doc.selection && doc.selection.length === 1 && doc.selection[0] === group) {
                app.executeMenuCommand(command);
                return true;
            }
            return false;
        } finally { doc.selection = null; }
    }

    function releaseNative(doc, group, carrier) {
        if (!runNative(doc, group, 'releaseMask')) return false;
        // Keep the original carrier. It may contain visible artwork.
        if (isCarrier(carrier)) return false;
        return !exists(doc, group) || !isClipped(group);
    }

    function unwrapNative(doc, group) {
        // Illustrator maintains the children in the native stacking order.
        return runNative(doc, group, 'ungroup') && !exists(doc, group);
    }

    function makeCopy(original) {
        if (!original.saved) throw Error('Guarda el archivo AI y sus cambios antes de liberarlo.');
        var source = original.fullName;
        if (!/\.ai$/i.test(source.name)) throw Error('Abre un archivo guardado con extensión .ai.');
        var stem = source.name.replace(/\.ai$/i, '');
        var counter = 1;
        var target;
        do {
            target = new File(source.parent.fsName + '/' + stem + '_LIBERADO' + (counter === 1 ? '' : '_' + counter) + '.ai');
            counter++;
        } while (target.exists);
        if (!source.copy(target.fsName)) throw Error('No se pudo crear una copia junto al original.');
        return target;
    }

    function apply() {
        if (!app.documents.length) return 'ERROR|Abre un archivo AI en Illustrator.';
        var target = makeCopy(app.activeDocument);
        var doc;
        try { doc = app.open(target); }
        catch (error) { return 'ERROR|La copia se creó, pero no se pudo abrir: ' + target.fsName + '. ' + error.message; }
        var masksReleased = 0;
        var errors = 0;
        var i, group;
        var before = groups(doc);
        for (i = 0; i < before.length; i++) {
            group = before[i].item;
            try {
                if (!exists(doc, group) || !group.clipped || !canChange(group)) continue;
                var paths = carriers(group);
                if (paths.length === 1 && releaseNative(doc, group, paths[0])) masksReleased++;
            } catch (releaseError) { errors++; }
        }
        var remaining = groups(doc);
        for (i = remaining.length - 1; i >= 0; i--) {
            group = remaining[i].item;
            try {
                if (!isClipped(group) && children(group).length && canChange(group) && !unwrapNative(doc, group)) errors++;
            } catch (ungroupError) { errors++; }
        }
        var pending = groups(doc);
        var pendingMasks = 0;
        for (i = 0; i < pending.length; i++) {
            try { if (isClipped(pending[i].item)) pendingMasks++; }
            catch (countError) { errors++; }
        }
        var saved = '1';
        if (!doc.saved) {
            try { doc.save(); }
            catch (saveError) { saved = '0'; }
        }
        app.redraw();
        return ['OK', masksReleased, pendingMasks, before.length - pending.length, pending.length, errors, saved, target.fsName].join('|');
    }

    $.global.OasisCanva = {version: '2', apply: apply};
})();
