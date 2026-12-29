(function (window, document) {
    "use strict";

    var directions = [
        "up-left", "up", "up-right",
        "left", "center", "right",
        "down-left", "down", "down-right"
    ];
    var clockwise = ["right", "down-right", "down", "down-left", "left", "up-left", "up", "up-right"];
    var reactions = ["heart", "sparkle", "delighted", "wink"];
    var reactionNames = ["blink", "heart", "sparkle", "surprised", "wink", "bashful", "sleepy", "dizzy", "delighted"];
    var reactionIndex = 0;
    var reactionTimer = 0;
    var pointerFrame = 0;
    var running = true;

    function eachMascot(callback) {
        var mascots = document.querySelectorAll(".mascot-wrap");
        var i;
        for (i = 0; i < mascots.length; i++) callback(mascots[i], i);
    }

    function isVisible(node) {
        if (!node || node.offsetParent === null) return false;
        return node.getAttribute("aria-hidden") !== "true";
    }

    function cell(layer, index) {
        if (!layer || index < 0) return;
        layer.style.backgroundPosition = ((index % 3) * 50) + "% " + (Math.floor(index / 3) * 50) + "%";
    }

    function setDirection(name) {
        var index = directions.indexOf(name);
        if (index < 0) index = 4;
        eachMascot(function (mascot) {
            if (!isVisible(mascot)) return;
            var layer = mascot.querySelector(".mascot-directions");
            cell(layer, index);
        });
    }

    function pointMascots(event) {
        if (!running || reactionTimer || document.hidden || document.webkitHidden) return;
        if (pointerFrame) return;
        pointerFrame = window.setTimeout(function () {
            pointerFrame = 0;
            eachMascot(function (mascot) {
                if (!isVisible(mascot)) return;
                var box = mascot.getBoundingClientRect();
                var dx = event.clientX - (box.left + box.width / 2);
                var dy = event.clientY - (box.top + box.height / 2);
                var distance = Math.sqrt(dx * dx + dy * dy);
                var name = "center";
                if (distance >= 60) {
                    name = clockwise[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
                }
                setDirection(name);
            });
        }, 0);
    }

    function restoreDirections() {
        reactionTimer = 0;
        eachMascot(function (mascot) {
            var direction = mascot.querySelector(".mascot-directions");
            var reaction = mascot.querySelector(".mascot-reactions");
            if (direction) direction.style.opacity = "1";
            if (reaction) reaction.style.opacity = "0";
        });
    }

    function react(mascot) {
        var chosen;
        var direction;
        var reaction;
        if (!running || !isVisible(mascot)) return;
        chosen = reactions[reactionIndex % reactions.length];
        reactionIndex += 1;
        reactionTimer = true;
        mascot.className = mascot.className.replace(/\s*boop\b/g, "");
        void mascot.offsetWidth;
        mascot.className += " boop";
        eachMascot(function (item) {
            direction = item.querySelector(".mascot-directions");
            reaction = item.querySelector(".mascot-reactions");
            if (direction) direction.style.opacity = "0";
            if (reaction) {
                cell(reaction, reactionNames.indexOf(chosen));
                reaction.style.opacity = "1";
            }
        });
        window.clearTimeout(reactionTimer);
        reactionTimer = window.setTimeout(restoreDirections, 650);
    }

    function bind() {
        eachMascot(function (mascot) {
            mascot.onclick = function () { react(mascot); };
        });
        document.addEventListener("mousemove", pointMascots, false);
        setDirection("center");
    }

    function stop() {
        running = false;
        if (pointerFrame) window.clearTimeout(pointerFrame);
        pointerFrame = 0;
        window.clearTimeout(reactionTimer);
        reactionTimer = 0;
    }

    function start() {
        running = true;
        setDirection("center");
    }

    function repaint() {
        if (!running) return;
        setDirection("center");
    }

    bind();
    document.addEventListener("visibilitychange", function () {
        if (document.hidden || document.webkitHidden) stop();
        else start();
    }, false);
    window.addEventListener("unload", stop, false);

    window.RevisorGlasses = {
        start: start,
        stop: stop,
        repaint: repaint,
        react: react
    };
}(window, document));
