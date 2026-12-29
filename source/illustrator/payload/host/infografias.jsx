/* ExtendScript ES3. Parser and drawing approach adapted from the POC 0.2. */
(function () {
    var MM_PER_PT = 25.4 / 72;
    var DIMENSION_TOLERANCE = 0.1;
    var MIN_PT = 6.5;
    var currentDocument = null;
    var documentSerial = 0;
    var importSerial = 0;
    var imported = null;

    function need(condition, message) {
        if (!condition) throw Error(message);
    }

    function owns(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    }

    function number(value) {
        return typeof value === 'number' && isFinite(value);
    }

    function record(value) {
        return value !== null && typeof value === 'object' && !(value instanceof Array);
    }

    // ExtendScript 4.5 has no guaranteed native JSON parser. Preserve duplicate-key
    // detection from the POC and never interpret a file as executable JavaScript.
    function parseJSON(source) {
        var i = 0;
        source = source.replace(/^\uFEFF/, '');

        function whitespace() {
            while (/[ \t\r\n]/.test(source.charAt(i))) i++;
        }

        function string() {
            var result = '';
            var escapes = {'"':'"', '\\':'\\', '/':'/', b:'\b', f:'\f', n:'\n', r:'\r', t:'\t'};
            need(source.charAt(i++) === '"', 'Se esperaba una cadena JSON en la posición ' + i + '.');
            while (i < source.length) {
                var c = source.charAt(i++);
                if (c === '"') return result;
                if (c === '\\') {
                    c = source.charAt(i++);
                    if (c === 'u') {
                        var hex = source.substr(i, 4);
                        need(/^[0-9a-fA-F]{4}$/.test(hex), 'Escape Unicode inválido.');
                        result += String.fromCharCode(parseInt(hex, 16));
                        i += 4;
                    } else {
                        need(owns(escapes, c), 'Escape JSON inválido.');
                        result += escapes[c];
                    }
                } else {
                    need(c.charCodeAt(0) >= 32, 'Carácter de control en el JSON.');
                    result += c;
                }
            }
            throw Error('Cadena JSON sin cerrar.');
        }

        function compound(depth, object) {
            var value = object ? {} : [];
            var end = object ? '}' : ']';
            i++;
            whitespace();
            if (source.charAt(i) === end) { i++; return value; }
            while (true) {
                if (object) {
                    whitespace();
                    var key = string();
                    need(!/^(?:__proto__|constructor|prototype)$/.test(key), 'Clave JSON no admitida.');
                    need(!owns(value, key), 'Clave JSON duplicada: ' + key + '.');
                    whitespace();
                    need(source.charAt(i++) === ':', 'Se esperaba dos puntos en el JSON.');
                    value[key] = read(depth + 1);
                } else {
                    value.push(read(depth + 1));
                }
                whitespace();
                var token = source.charAt(i++);
                if (token === end) return value;
                need(token === ',', 'Se esperaba una coma en la posición ' + i + '.');
            }
        }

        function read(depth) {
            need(depth < 30, 'JSON demasiado profundo.');
            whitespace();
            var c = source.charAt(i);
            if (c === '"') return string();
            if (c === '[' || c === '{') return compound(depth, c === '{');
            if (source.substr(i, 4) === 'true') { i += 4; return true; }
            if (source.substr(i, 5) === 'false') { i += 5; return false; }
            if (source.substr(i, 4) === 'null') { i += 4; return null; }
            var match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(source.substring(i));
            need(match, 'Valor JSON inválido en la posición ' + i + '.');
            i += match[0].length;
            var value = Number(match[0]);
            need(number(value), 'Número JSON no finito.');
            return value;
        }

        var parsed = read(0);
        whitespace();
        need(i === source.length, 'Hay contenido después del JSON.');
        return parsed;
    }

    function keys(value, supported) {
        need(record(value), 'Se esperaba un objeto JSON.');
        for (var key in value) {
            if (owns(value, key)) need(supported.indexOf(' ' + key + ' ') !== -1, 'Campo no admitido: ' + key + '.');
        }
    }

    function safeText(value, max) {
        if (typeof value !== 'string' || value.length > max || !/\S/.test(value)) return false;
        if (/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFD]/.test(value)) return false;
        if (/(?:[a-z][a-z\d+.-]*:\/\/|(?:javascript|data|file):|(?:^|\s)www\.|[a-z]:[\/\\]|\\\\|(?:^|\s)\.{1,2}[\/\\]|<\/?[a-z!])/i.test(value)) return false;
        // Invalid surrogate halves cannot be transferred in the bridge's diagnostics.
        try { encodeURIComponent(value); } catch (error) { return false; }
        return true;
    }

    function inRange(value, minimum, maximum) {
        return number(value) && value >= minimum && value <= maximum;
    }

    function closeRatio(w, h, cw, ch) {
        return Math.abs((w / h) / (cw / ch) - 1) <= 0.015;
    }

    function validate(d) {
        keys(d, ' schemaVersion canvas palette objects warnings ');
        need(d.schemaVersion === 1, 'schemaVersion debe ser 1.');
        var c = d.canvas;
        keys(c, ' width height suggestedWidthMm suggestedHeightMm ');
        need(inRange(c.width, 100, 5000) && inRange(c.height, 100, 5000), 'Lienzo fuera del rango de 100 a 5000 unidades.');
        var w = c.suggestedWidthMm;
        var legacy = !owns(c, 'suggestedHeightMm');
        var h = legacy ? w * c.height / c.width : c.suggestedHeightMm;
        need(inRange(w, 0.0001, 1000) && inRange(h, 0.0001, 1000), 'Medidas declaradas fuera del rango de este contrato.');
        need(closeRatio(w, h, c.width, c.height), 'La proporción del lienzo difiere de las medidas declaradas.');
        need(d.warnings instanceof Array && d.warnings.length <= 100, 'warnings debe contener hasta 100 cadenas.');
        for (var i = 0; i < d.warnings.length; i++) {
            need(safeText(d.warnings[i], 1000), 'Advertencia ' + (i + 1) + ' no válida.');
        }

        need(record(d.palette), 'Falta la paleta CMYK.');
        var colors = 0;
        for (var key in d.palette) {
            if (!owns(d.palette, key)) continue;
            colors++;
            var a = d.palette[key];
            need(/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(key), 'Nombre de tinta no válido.');
            need(a instanceof Array && a.length === 4, 'Color CMYK inválido: ' + key + '.');
            var tac = 0;
            for (var j = 0; j < a.length; j++) {
                need(inRange(a[j], 0, 100), 'Tinta fuera de rango: ' + key + '.');
                tac += a[j];
            }
            need(tac <= 220, 'La tinta ' + key + ' supera el límite de 220%.');
        }
        need(colors > 0, 'La paleta CMYK está vacía.');
        need(d.objects instanceof Array && d.objects.length >= 1 && d.objects.length <= 500,
            'El JSON debe contener de 1 a 500 objetos.');
        var groups = {};
        var lastGroup = null;
        var texts = 0;

        function validColor(v) {
            return v === null || v === undefined || (typeof v === 'string' && owns(d.palette, v));
        }

        for (i = 0; i < d.objects.length; i++) {
            var o = d.objects[i];
            try {
                validateObject(o, c, validColor);
                if (o.group !== lastGroup) {
                    key = '$' + o.group;
                    need(!owns(groups, key), 'Los objetos del mismo grupo deben ser contiguos.');
                    groups[key] = true;
                    lastGroup = o.group;
                }
                if (o.type === 'text') texts++;
            } catch (error) {
                throw Error('Objeto ' + (i + 1) + (o && typeof o.group === 'string' ? ' [' + o.group.substr(0, 80) + ']' : '') +
                    ': ' + error.message);
            }
        }
        return {data:d, width:w, height:h, legacy:legacy, texts:texts};
    }

    function validateObject(o, canvas, color) {
        need(record(o), 'Se esperaba un objeto.');
        need(safeText(o.group, 80), 'Nombre de grupo inválido.');
        var types = {
            text:' x y w h text size minSize font fill align valign ',
            rect:' x y w h radius fill stroke strokeWidth ',
            ellipse:' x y w h fill stroke strokeWidth ',
            line:' points stroke strokeWidth ',
            polygon:' points fill stroke strokeWidth '
        };
        need(typeof o.type === 'string' && owns(types, o.type), 'Tipo no soportado.');
        keys(o, ' type group' + types[o.type]);
        need(color(o.fill) && color(o.stroke), 'Color ausente de la paleta.');
        need(o.fill || o.stroke, 'Se requiere relleno o trazo.');
        if (o.stroke) need(inRange(o.strokeWidth, 0.0000001, 20), 'Trazo fuera de rango.');
        else need(o.strokeWidth === undefined, 'strokeWidth requiere un color de trazo.');
        var margin = o.stroke ? o.strokeWidth / 2 : 0;

        function inside(x, y) {
            return inRange(x, margin, canvas.width - margin) && inRange(y, margin, canvas.height - margin);
        }

        if (o.type === 'line' || o.type === 'polygon') {
            need(o.points instanceof Array && o.points.length >= (o.type === 'line' ? 2 : 3) &&
                o.points.length <= 150, 'Número de puntos inválido.');
            for (var i = 0; i < o.points.length; i++) {
                var pt = o.points[i];
                need(pt instanceof Array && pt.length === 2 && inside(pt[0], pt[1]), 'Punto o trazo fuera del lienzo.');
            }
            return;
        }
        need(number(o.w) && o.w > 0 && number(o.h) && o.h > 0 && inside(o.x, o.y) &&
            inside(o.x + o.w, o.y + o.h), 'Caja o trazo fuera del lienzo.');
        if (o.type === 'rect' && o.radius !== undefined) {
            need(inRange(o.radius, 0, Math.min(o.w, o.h) / 2), 'Radio fuera de la caja.');
        }
        if (o.type !== 'text') return;
        need(safeText(o.text, 3000), 'Texto inválido o contiene código, ruta o URL.');
        need(o.font === 'bold' || o.font === 'medium', 'Fuente inválida.');
        need(inRange(o.size, 12, 150) && inRange(o.minSize, 12, o.size), 'Cuerpos fuera de rango.');
        need(o.align === 'left' || o.align === 'center' || o.align === 'right', 'Alineación horizontal inválida.');
        need(o.valign === 'top' || o.valign === 'center', 'Alineación vertical inválida.');
    }

    function sameDocument(a, b) {
        if (!a || !b) return false;
        // In CC 2014, comparing a handle after its document closed can throw.
        try { return a === b; } catch (error) { return false; }
    }

    function context() {
        if (!app.documents.length) {
            currentDocument = null;
            return null;
        }
        var doc = app.activeDocument;
        if (!sameDocument(doc, currentDocument)) {
            currentDocument = doc;
            documentSerial++;
        }
        var index = doc.artboards.getActiveArtboardIndex();
        var rect = doc.artboards[index].artboardRect;
        return {doc:doc, rect:rect, index:index, cmyk:doc.documentColorSpace === DocumentColorSpace.CMYK,
            w:(rect[2] - rect[0]) * MM_PER_PT, h:(rect[1] - rect[3]) * MM_PER_PT,
            key:[documentSerial, index, rect.join(':')].join(':')};
    }

    function activeCMYK() {
        var target = context();
        need(target, 'Abre un documento CMYK y selecciona la mesa activa.');
        need(target.cmyk, 'Usa un documento CMYK.');
        return target;
    }

    function info() {
        var target = context();
        if (!target) return 'ERROR|Abre un documento CMYK y selecciona la mesa activa.';
        return ['OK', target.w, target.h, target.cmyk ? 'CMYK' : 'RGB', target.key, target.index + 1].join('|');
    }

    function inspect(path) {
        var file = new File(path);
        need(/\.json$/i.test(file.name) && file.exists, 'Selecciona un archivo JSON local.');
        need(file.length <= 1500000, 'El JSON supera 1,5 MB.');
        file.encoding = 'UTF-8';
        need(file.open('r'), 'No se pudo abrir el JSON.');
        var raw;
        try { raw = file.read(1500001); } finally { file.close(); }
        need(raw.length <= 1500000, 'El JSON supera el tamaño permitido.');
        var item = validate(parseJSON(raw));
        var target = context();
        item.token = String(++importSerial);
        item.target = target && target.cmyk ? target : null;
        imported = item;
        return ['OK', item.token, item.width, item.height, item.data.objects.length, item.texts, item.legacy ? '1' : '0',
            item.target ? item.target.key : '', encodeURIComponent(item.data.warnings.join('\n')),
            encodeURIComponent(file.displayName)].join('|');
    }

    function openJSON() {
        var file = File.openDialog('Importar infografía', 'JSON:*.json', false);
        return file ? inspect(file.fsName) : 'OK|cancel';
    }

    function savePrompt(text) {
        need(typeof text === 'string' && text.length > 0 && text.length < 20000, 'Prepara el prompt primero.');
        var initial = new File(Folder.myDocuments.fsName + '/prompt-infografia.txt');
        var file = initial.saveDlg('Guardar prompt para ChatGPT', 'TXT:*.txt');
        if (!file) return 'OK|cancel';
        if (!/\.txt$/i.test(file.name)) {
            file = new File(file.fsName + '.txt');
            if (file.exists && !confirm('¿Reemplazar ' + file.name + '?')) return 'OK|cancel';
        }
        file.encoding = 'UTF-8';
        need(file.open('w'), 'No se pudo guardar el TXT.');
        try { need(file.write(text), 'No se pudo escribir el prompt.'); } finally { file.close(); }
        return 'OK|saved';
    }

    function chooseFont(names) {
        for (var i = 0; i < names.length; i++) {
            try { return app.textFonts.getByName(names[i]); } catch (error) {}
        }
        throw Error('Instala StagSans, Arial o Myriad Pro para dibujar los textos.');
    }

    function bounds(item) {
        var b = item.visibleBounds;
        return {left:b[0], top:b[1], width:b[2] - b[0], height:b[1] - b[3]};
    }

    function formatText(text, value, font, color, size) {
        text.contents = value;
        var range = text.textRange;
        var attr = range.characterAttributes;
        attr.textFont = font;
        attr.size = size;
        attr.fillColor = color;
        attr.horizontalScale = 100;
        attr.verticalScale = 100;
        attr.autoLeading = false;
        attr.leading = size * 1.13;
        range.paragraphAttributes.justification = Justification.LEFT;
    }

    function wrapParagraphs(value, fits) {
        var paragraphs = value.replace(/\r\n|\n/g, '\r').split('\r');
        var lines = [];
        for (var i = 0; i < paragraphs.length; i++) {
            var line = paragraphs[i];
            if (fits(line)) { lines.push(line); continue; }
            var tokens = line.match(/[^ \t]+|[ \t]+/g) || [];
            var current = '';
            var space = '';
            for (var j = 0; j < tokens.length; j++) {
                var token = tokens[j];
                if (/^[ \t]+$/.test(token)) { space += token; continue; }
                if (current && !fits(current + space + token)) {
                    lines.push(current);
                    current = token;
                } else {
                    current += space + token;
                }
                if (!fits(current)) return null;
                space = '';
            }
            lines.push(current + space);
        }
        return lines.join('\r');
    }

    function drawText(group, o, frame, font, fill) {
        var left = frame.x(o.x);
        var top = frame.y(o.y);
        var text = group.textFrames.pointText([left, top]);
        var w = o.w * frame.scale;
        var h = o.h * frame.scale;
        var preferred = o.size * frame.scale;
        var minimum = Math.max(MIN_PT, o.minSize * frame.scale);

        function fit(size) {
            var s = wrapParagraphs(o.text, function (line) {
                if (!/\S/.test(line)) return true;
                formatText(text, line, font, fill, size);
                return bounds(text).width <= w + 0.01;
            });
            if (s === null) return null;
            formatText(text, s, font, fill, size);
            var area = bounds(text);
            return area.width <= w + 0.01 && area.height <= h + 0.01 ? {value:s, size:size} : null;
        }

        var best = fit(preferred);
        if (!best) {
            best = fit(minimum);
            need(best, 'No cabe «' + o.text.substr(0, 95) + '» en ' + (w * MM_PER_PT).toFixed(2) + ' × ' +
                (h * MM_PER_PT).toFixed(2) + ' mm con mínimo de ' + minimum.toFixed(2) + ' pt.');
            var low = minimum;
            var high = preferred;
            for (var i = 0; i < 10 && high - low > 0.08; i++) {
                var mid = (low + high) / 2;
                var choice = fit(mid);
                if (choice) { low = mid; best = choice; }
                else high = mid;
            }
            formatText(text, best.value, font, fill, best.size);
        }
        var b = bounds(text);
        var dx = o.align === 'center' ? (w - b.width) / 2 : o.align === 'right' ? w - b.width : 0;
        var dy = o.valign === 'center' ? (h - b.height) / 2 : 0;
        text.translate(left + dx - b.left, top - dy - b.top);
        text.name = 'Texto ' + o.text.substr(0, 50);
        text.zOrder(ZOrderMethod.BRINGTOFRONT);
        return best.size;
    }

    function drawPath(group, o, frame, color) {
        var p;
        if (o.type === 'rect') {
            var args = [frame.y(o.y), frame.x(o.x), o.w * frame.scale, o.h * frame.scale];
            if (o.radius > 0) {
                var radius = o.radius * frame.scale;
                p = group.pathItems.roundedRectangle(args[0], args[1], args[2], args[3], radius, radius);
            } else {
                p = group.pathItems.rectangle(args[0], args[1], args[2], args[3]);
            }
        } else if (o.type === 'ellipse') {
            p = group.pathItems.ellipse(frame.y(o.y), frame.x(o.x), o.w * frame.scale, o.h * frame.scale);
        } else {
            var points = [];
            for (var i = 0; i < o.points.length; i++) points.push([frame.x(o.points[i][0]), frame.y(o.points[i][1])]);
            p = group.pathItems.add();
            p.setEntirePath(points);
            p.closed = o.type === 'polygon';
        }
        p.filled = !!o.fill;
        if (o.fill) p.fillColor = color(o.fill);
        p.stroked = !!o.stroke;
        if (o.stroke) {
            p.strokeColor = color(o.stroke);
            p.strokeWidth = o.strokeWidth * frame.scale;
            p.strokeDashes = [];
            p.strokeJoin = StrokeJoin.ROUNDENDJOIN;
            p.strokeCap = StrokeCap.BUTTENDCAP;
        }
        return p;
    }

    function generate(token, acceptWarnings) {
        need(imported && imported.token === token, 'Importa el JSON de nuevo antes de generar.');
        var item = imported;
        var d = item.data;
        need(!d.warnings.length || acceptWarnings === true, 'Revisa y acepta las advertencias del JSON.');
        var target = activeCMYK();
        if (item.target) {
            need(sameDocument(item.target.doc, target.doc) && item.target.index === target.index &&
                item.target.rect.join(':') === target.rect.join(':'),
                'Cambió el documento o la mesa desde la importación. Vuelve a importar el JSON en la mesa de destino.');
        }
        need(Math.abs(target.w - item.width) <= DIMENSION_TOLERANCE + 0.00000001 &&
            Math.abs(target.h - item.height) <= DIMENSION_TOLERANCE + 0.00000001 &&
            closeRatio(target.w, target.h, d.canvas.width, d.canvas.height),
            'El JSON corresponde a ' + item.width.toFixed(2) + ' × ' + item.height.toFixed(2) +
            ' mm. La mesa activa mide ' + target.w.toFixed(2) + ' × ' + target.h.toFixed(2) +
            ' mm. Prepara un prompt nuevo o activa la mesa correspondiente.');

        var rect = target.rect;
        var width = rect[2] - rect[0];
        var height = rect[1] - rect[3];
        var scale = Math.min(width / d.canvas.width, height / d.canvas.height);
        var originX = rect[0] + (width - d.canvas.width * scale) / 2;
        var originY = rect[1] - (height - d.canvas.height * scale) / 2;
        var frame = {scale:scale, x:function (x) { return originX + x * scale; }, y:function (y) { return originY - y * scale; }};
        var fonts = {};
        var i, o;
        for (i = 0; i < d.objects.length; i++) {
            o = d.objects[i];
            if (o.type !== 'text') continue;
            need(o.size * scale + 0.000001 >= MIN_PT, 'Objeto ' + (i + 1) + ' [' + o.group + ']: «' +
                o.text.substr(0, 70) + '» quedaría en ' + (o.size * scale).toFixed(2) + ' pt. El mínimo es 6,5 pt.');
            if (fonts[o.font]) continue;
            fonts[o.font] = o.font === 'bold' ? chooseFont(['StagSans-Bold','Arial-BoldMT','MyriadPro-Bold']) :
                chooseFont(['StagSans-Medium','ArialMT','MyriadPro-Regular']);
        }

        function color(key) {
            var c = new CMYKColor();
            var a = d.palette[key];
            c.cyan = a[0]; c.magenta = a[1]; c.yellow = a[2]; c.black = a[3];
            return c;
        }

        var doc = target.doc;
        var oldLayer = doc.activeLayer;
        var oldCoordinates = app.coordinateSystem;
        var layer = null;
        var group = null;
        var last = null;
        var smallest = Infinity;
        try {
            app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
            layer = doc.layers.add();
            layer.name = 'Oasis Infografías - ' + new Date().getTime();
            for (i = 0; i < d.objects.length; i++) {
                o = d.objects[i];
                try {
                    if (o.group !== last) {
                        group = layer.groupItems.add();
                        group.name = last = o.group;
                        group.zOrder(ZOrderMethod.BRINGTOFRONT);
                    }
                    if (o.type === 'text') {
                        smallest = Math.min(smallest, drawText(group, o, frame, fonts[o.font], color(o.fill)));
                    } else {
                        var path = drawPath(group, o, frame, color);
                        path.zOrder(ZOrderMethod.BRINGTOFRONT);
                        var area = bounds(path);
                        need(area.left >= rect[0] - 0.05 && area.top <= rect[1] + 0.05 &&
                            area.left + area.width <= rect[2] + 0.05 && area.top - area.height >= rect[3] - 0.05,
                            'La forma o el trazo salen de la mesa.');
                    }
                } catch (error) {
                    throw Error('Objeto ' + (i + 1) + ' [' + o.group + ']: ' + error.message);
                }
            }
            app.redraw();
        } catch (error) {
            if (layer) {
                try { layer.remove(); }
                catch (rollback) { throw Error(error.message + ' No se pudo retirar la capa temporal: ' + rollback.message); }
            }
            throw error;
        } finally {
            app.coordinateSystem = oldCoordinates;
            doc.activeLayer = oldLayer;
        }
        var names = [];
        if (fonts.bold) names.push(fonts.bold.name);
        if (fonts.medium) names.push(fonts.medium.name);
        return ['OK', d.objects.length, item.texts, item.texts ? smallest.toFixed(2) : '-',
            encodeURIComponent(names.join(' / ')), encodeURIComponent(layer.name)].join('|');
    }

    $.global.OasisInfografias = {version:'4', info:info, inspect:inspect, openJSON:openJSON, savePrompt:savePrompt, generate:generate};
})();
