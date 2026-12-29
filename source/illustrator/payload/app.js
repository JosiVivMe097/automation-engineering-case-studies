/* ES5 · shared panel navigation and active artboard status. */
var OasisPanel = (function () {
    function byId(id) { return document.getElementById(id); }
    var lastInfo = '';
    var pending = false;
    var screens = document.querySelectorAll('.screen');
    var steps = document.querySelectorAll('.step');
    var links = document.querySelectorAll('[data-screen], [data-step]');
    var refreshButtons = document.querySelectorAll('.refresh');

    function refresh() {
        if (pending) return;
        pending = true;
        OasisHost.call('tables', 'info', [], function (response) {
            pending = false;
            if (lastInfo !== response) {
                lastInfo = response;
                var changed = document.createEvent('Event');
                changed.initEvent('oasisartboardchange', false, false);
                document.dispatchEvent(changed);
            }
            var parts = response.split('|');
            var label = parts[0] === 'OK' ? parts[1].replace('.', ',') + ' × ' +
                parts[2].replace('.', ',') + ' mm · ' + parts[3] : response.replace(/^ERROR\|/, '');
            byId('dim').textContent = byId('home-dim').textContent = label;
        });
    }

    function showStep(id) {
        for (var i = 0; i < steps.length; i++) steps[i].hidden = steps[i].id !== id;
        var controls = document.querySelectorAll('.steps [data-step]');
        for (var j = 0; j < controls.length; j++) {
            if (controls[j].getAttribute('data-step') === id) controls[j].setAttribute('aria-current', 'step');
            else controls[j].removeAttribute('aria-current');
        }
        refresh();
    }

    function showScreen(id) {
        for (var i = 0; i < screens.length; i++) screens[i].hidden = screens[i].id !== id;
        document.body.setAttribute('data-oasis-screen', id);
        window.scrollTo(0, 0);
        refresh();
    }

    for (var i = 0; i < links.length; i++) {
        links[i].onclick = function () {
            var screen = this.getAttribute('data-screen');
            if (screen) showScreen(screen);
            else showStep(this.getAttribute('data-step'));
        };
    }
    for (i = 0; i < refreshButtons.length; i++) refreshButtons[i].onclick = refresh;
    window.addEventListener('focus', refresh);
    window.setInterval(function () {
        if (!document.hidden && !document.webkitHidden &&
                (!byId('home').hidden || !byId('tables').hidden)) refresh();
    }, 1800);
    refresh();

    return { refresh: refresh, showStep: showStep, info: function () { return lastInfo; } };
})();
