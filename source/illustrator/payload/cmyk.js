/* ES5 · controls for CMYK ink reduction. */
(function () {
    var form = document.getElementById('cmyk-form');
    var run = document.getElementById('cmyk-run');
    var status = document.getElementById('cmyk-status');
    form.onsubmit = function (event) {
        event.preventDefault();
        if (run.disabled) return;
        var scope = form.querySelector('input[name="cmyk-scope"]:checked').value;
        var limit = document.getElementById('cmyk-threshold').value;
        var pastel = document.getElementById('cmyk-pastel').checked;
        run.disabled = true;
        status.textContent = 'Revisando colores CMYK…';
        OasisHost.call('cmyk', 'apply', [{scope: scope, threshold: limit, pastel: pastel}], function (result) {
            run.disabled = false;
            var fields = result.split('|');
            status.textContent = fields[0] === 'OK' ?
                'Atributos de color modificados: ' + fields[1] + '\nErrores de lectura o escritura: ' + fields[2] +
                    (Number(fields[3]) > 0 ? '\nAviso: revisa el cambio de tono en ' + fields[3] +
                        (fields[3] === '1' ? ' atributo.' : ' atributos.') : '') :
                result.slice(6);
        });
    };
})();
