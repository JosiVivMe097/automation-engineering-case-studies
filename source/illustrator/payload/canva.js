/* ES5 · copy and release imported artwork. */
(function () {
    var run = document.getElementById('canva-run');
    var status = document.getElementById('canva-status');
    run.onclick = function () {
        if (run.disabled) return;
        run.disabled = true;
        status.textContent = 'Creando y revisando la copia…';
        OasisHost.call('canva', 'apply', [], function (result) {
            run.disabled = false;
            var fields = result.split('|');
            if (fields[0] !== 'OK') {
                status.textContent = result.slice(6);
                return;
            }
            status.textContent = 'Máscaras liberadas: ' + fields[1] + ' · Pendientes: ' + fields[2] +
                '\nGrupos liberados: ' + fields[3] + ' · Pendientes: ' + fields[4] +
                (fields[5] !== '0' ? '\nErrores de procesamiento: ' + fields[5] : '') +
                (fields[6] === '1' ? '\nCopia guardada: ' : '\nGuarda los cambios en la copia abierta: ') + fields[7];
            OasisPanel.refresh();
        });
    };
})();
