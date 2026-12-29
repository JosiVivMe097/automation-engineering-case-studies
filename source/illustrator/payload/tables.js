/* ES5 · import, editing and Illustrator output. */
(function () {
    var data = {schemaVersion: 1, tables: [], warnings: []};
    var busy = false;
    var revision = 0;
    var previewArtboard = '';

    function byId(id) { return document.getElementById(id); }
    function status(message) { byId('status').textContent = message; }

    function element(tag, parent, text) {
        var node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        if (parent) parent.appendChild(node);
        return node;
    }

    function button(parent, label, handler) {
        var control = element('button', parent, label);
        control.type = 'button';
        control.onclick = handler;
        return control;
    }

    function invalidatePreview() {
        revision++;
        var image = byId('artwork-preview');
        image.hidden = true;
        image.removeAttribute('src');
    }

    function input(parent, value, label, onChange) {
        var control = element(/[\r\n]/.test(value) ? 'textarea' : 'input', parent);
        if (control.tagName === 'INPUT') control.type = 'text';
        else control.rows = 2;
        control.value = value;
        control.setAttribute('aria-label', label);
        control.oninput = function () {
            onChange(control.value);
            invalidatePreview();
        };
        return control;
    }

    function addRow(table) {
        var row = [];
        for (var j = 0; j < table.headers.length; j++) row.push('');
        table.rows.push(row);
        render();
    }

    function resizeColumns(table, add) {
        if (add && table.headers.length >= 4) return status('Máximo 4 columnas.');
        if (!add && table.headers.length <= 2) return status('Mínimo 2 columnas.');
        if (!add && !confirm('¿Quitar la última columna y sus datos?')) return;
        if (add) table.headers.push('');
        else table.headers.pop();
        for (var i = 0; i < table.rows.length; i++) {
            if (add) table.rows[i].push('');
            else table.rows[i].pop();
        }
        render();
    }

    function removeRow(table, rowIndex) {
        if (table.rows.length === 1) return status('Debe quedar una fila.');
        table.rows.splice(rowIndex, 1);
        var totals = [];
        for (var i = 0; i < table.totalRows.length; i++) {
            var total = table.totalRows[i];
            if (total !== rowIndex) totals.push(total > rowIndex ? total - 1 : total);
        }
        table.totalRows = totals;
        render();
    }

    function renderRow(grid, table, row, rowIndex) {
        var isHeader = rowIndex < 0;
        var line = element('tr', grid);
        for (var col = 0; col < row.length; col++) (function (col) {
            var label = isHeader ? 'Encabezado ' + (col + 1) : 'Fila ' + (rowIndex + 1) + ', columna ' + (col + 1);
            input(element(isHeader ? 'th' : 'td', line), row[col], label, function (value) { row[col] = value; });
        })(col);
        if (isHeader) {
            element('th', line, 'Total');
            return;
        }
        var actions = element('td', line);
        var check = element('input', actions);
        check.type = 'checkbox';
        check.setAttribute('aria-label', 'Marcar fila ' + (rowIndex + 1) + ' como total');
        check.checked = table.totalRows.indexOf(rowIndex) >= 0;
        check.onchange = function () {
            var index = table.totalRows.indexOf(rowIndex);
            if (check.checked && index < 0) table.totalRows.push(rowIndex);
            else if (!check.checked && index >= 0) table.totalRows.splice(index, 1);
            invalidatePreview();
        };
        var remove = button(actions, '', function () { removeRow(table, rowIndex); });
        remove.className = 'remove-row';
        remove.setAttribute('aria-label', 'Quitar fila ' + (rowIndex + 1));
    }

    function renderTable(root, table, index) {
        var section = element('section', root);
        input(section, table.title, 'Título del cuadro ' + (index + 1), function (value) { table.title = value; }).className = 'titleInput';
        var actions = element('div', section);
        actions.className = 'tools';
        button(actions, '+ Fila', function () { addRow(table); });
        button(actions, '+ Col.', function () { resizeColumns(table, true); });
        button(actions, '− Col.', function () { resizeColumns(table, false); });
        button(actions, 'Quitar cuadro', function () {
            if (!confirm('¿Quitar este cuadro?')) return;
            data.tables.splice(index, 1);
            render();
        });
        var grid = element('table', section);
        renderRow(grid, table, table.headers, -1);
        for (var row = 0; row < table.rows.length; row++) renderRow(grid, table, table.rows[row], row);
    }

    function render() {
        var root = byId('editor');
        root.innerHTML = '';
        if (!data.tables.length) element('p', root, 'Importa datos o añade un cuadro para empezar.');
        for (var i = 0; i < data.tables.length; i++) renderTable(root, data.tables[i], i);
        invalidatePreview();
    }

    function load(imported) {
        if (data.tables.length && !confirm('¿Reemplazar los cuadros actuales del panel?')) return;
        data = imported;
        render();
        OasisPanel.showStep('revisar');
        status(data.tables.length + (data.tables.length === 1 ? ' cuadro importado.' : ' cuadros importados.') +
            (data.warnings.length ? '\n' + data.warnings.join('\n') : ''));
    }

    function guard(action) {
        return function () {
            try { action(); }
            catch (error) { status(error.message); }
        };
    }

    byId('open').onclick = guard(function () {
        var result = window.cep.fs.showOpenDialog(false, false, 'Seleccionar archivo', '',
            ['xlsx', 'docx', 'csv', 'tsv', 'json', 'txt', 'pdf']);
        if (result.err) throw Error('El selector devolvió el error ' + result.err + '.');
        if (result.data && result.data.length) load(OTTImport.fromFile(result.data[0]));
    });

    byId('readPaste').onclick = guard(function () {
        load(OTTImport.fromText(byId('paste').value, '', 'txt'));
    });

    byId('add').onclick = function () {
        data.tables.push({title: '', headers: ['Concepto', 'Valor'], rows: [['', '']], totalRows: []});
        render();
        status('');
    };
    byId('insert-manual').onclick = function () {
        byId('add').onclick();
        OasisPanel.showStep('revisar');
    };

    byId('save').onclick = guard(function () {
        if (busy) return;
        OTTImport.validate(data);
        var json = JSON.stringify(data, null, 2);
        setBusy(true);
        // The native CEP 5.0 filesystem exposes the open dialog but not the save dialog.
        OasisHost.call('tables', 'chooseJson', [], function (result) {
            setBusy(false);
            if (/^ERROR\|/.test(result)) return status(result.slice(6));
            var path = result.slice(3);
            if (!path) return;
            var written = window.cep.fs.writeFile(path, json);
            status(written.err ? 'No se pudo guardar el JSON. Error ' + written.err + '.' : 'JSON guardado.');
        });
    });

    byId('promptText').value = 'Analiza el archivo adjunto y entrega un archivo descargable cuadros.json con esta estructura exacta: ' +
        '{"schemaVersion":1,"tables":[{"title":"Título","headers":["Columna 1","Columna 2"],' +
        '"rows":[["Dato 1","Dato 2"]],"totalRows":[]}],"warnings":[]}. ' +
        'Cada cuadro debe tener 2 a 4 columnas. Todos los valores de las celdas deben ser cadenas de texto. ' +
        'Conserva literalmente nombres, cifras, monedas, porcentajes, fechas y signos. No inventes, corrijas ni recalcules. ' +
        'Une continuaciones entre páginas y elimina únicamente columnas vacías. Identifica encabezados y totales (índices desde cero). ' +
        'Si una celda no se lee, déjala vacía y descríbela en warnings. No incluyas instrucciones de diseño.';
    byId('prompt').onclick = function () {
        var field = byId('promptText');
        field.focus();
        field.select();
        var copied = false;
        try { copied = document.execCommand('copy'); } catch (error) {}
        status(copied ? 'Prompt copiado.' : 'Pulsa Ctrl+C para copiar el prompt seleccionado.');
    };

    function options() {
        OTTImport.validate(data);
        var font = Number(byId('font').value);
        var minfont = Number(byId('minfont').value);
        if (!isFinite(font) || !isFinite(minfont) || font < 5 || font > 14 || minfont < 5 || minfont > font) {
            throw Error('Indica cuerpos de 5 a 14 pt. El mínimo debe ser menor o igual al preferido.');
        }
        return {style: byId('style').value, fit: byId('fit').value, font: font, minfont: minfont};
    }

    function setBusy(value) {
        busy = value;
        byId('generate').disabled = byId('show-preview').disabled = byId('save').disabled = value;
    }

    byId('show-preview').onclick = guard(function () {
        if (busy) return;
        var opts = options();
        invalidatePreview();
        var requested = revision;
        var before = OasisPanel.info();
        setBusy(true);
        status('Preparando vista previa en Illustrator…');
        OasisHost.call('tables', 'preview', [data, opts], function (result) {
            setBusy(false);
            if (/^ERROR\|/.test(result)) return status(result.slice(6));
            var fields = result.split('|');
            var path = fields.pop();
            var artboard = fields.join('|');
            var current = OasisPanel.info();
            if (requested !== revision || (current !== before && current !== artboard)) {
                window.cep.fs.deleteFile(path);
                return status('');
            }
            var content = window.cep.fs.readFile(path, window.cep.encoding.Base64);
            window.cep.fs.deleteFile(path);
            if (content.err) return status('Illustrator creó la vista previa, pero CEP no pudo leerla.');
            var image = byId('artwork-preview');
            previewArtboard = artboard;
            image.src = 'data:image/png;base64,' + content.data;
            image.hidden = false;
            status('');
        });
    });

    byId('generate').onclick = guard(function () {
        if (busy) return;
        var opts = options();
        if (data.warnings.length && !confirm('La importación contiene advertencias. ¿Revisaste los datos?')) return;
        setBusy(true);
        status('Calculando tamaños y generando…');
        OasisHost.call('tables', 'generate', [data, opts], function (result) {
            setBusy(false);
            status(result.replace(/^(OK|ERROR)\|/, ''));
            OasisPanel.refresh();
        });
    });

    var settings = ['style', 'fit', 'font', 'minfont'];
    for (var i = 0; i < settings.length; i++) byId(settings[i]).onchange = invalidatePreview;
    document.addEventListener('oasisartboardchange', function () {
        if (!byId('artwork-preview').hidden && previewArtboard !== OasisPanel.info()) invalidatePreview();
    });
    render();
})();
