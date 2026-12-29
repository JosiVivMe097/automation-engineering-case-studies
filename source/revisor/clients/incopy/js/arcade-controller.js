/* Arcade module v0.1. ES5, Canvas 2D, no host/editorial/backend dependencies. */
(function (root, factory) {
    // CEP can expose CommonJS globals inside a browser script. Loading uses window.
    if (typeof window === "object" && window.document) window.ArcadeController = factory();
    else if (typeof module === "object" && module.exports) module.exports = factory();
    else root.ArcadeController = factory();
}(this, function () {
    "use strict";
    var owner = null, WIDTH = 340, HEIGHT = 280;
    var IDS = ["brick", "trail", "runner"];
    var LABELS = {brick: "BRICK", trail: "TRAIL", runner: "RUNNER"};
    var HINTS = {
        brick: "Mueve el mouse para controlar la paleta. Clic para reiniciar al terminar.",
        trail: "Guía el recorrido. Recoge los sobres claros; evita las barreras rojas.",
        runner: "Clic para saltar las barreras. El mensajero entrega periódicos al pasar."
    };
    function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
    function distance(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
    function rectHit(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }
    function box(ctx, color, x, y, w, h) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
    function paper(ctx, x, y) {
        box(ctx, "#f9f4dc", x, y, 12, 10); box(ctx, "#466376", x + 2, y + 2, 8, 2);
        box(ctx, "#94a4ae", x + 2, y + 6, 5, 1);
    }
    function messenger(ctx, x, y) {
        box(ctx, "#f2bc88", x + 4, y + 4, 9, 8); box(ctx, "#f4d164", x + 2, y, 13, 5);
        box(ctx, "#62dfcc", x + 2, y + 12, 13, 10); box(ctx, "#d8ecf1", x + 11, y + 15, 8, 7);
        box(ctx, "#303b59", x + 3, y + 22, 5, 8); box(ctx, "#303b59", x + 11, y + 22, 5, 8);
    }
    /* Only constrain degenerate angles at launch/collision, not on every frame. */
    function playableAngle(ball) {
        var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) || 170;
        var min = speed * 0.24;
        var sx = ball.vx < 0 ? -1 : 1, sy = ball.vy < 0 ? -1 : 1;
        if (Math.abs(ball.vx) < min) { ball.vx = sx * min; ball.vy = sy * Math.sqrt(speed * speed - min * min); }
        if (Math.abs(ball.vy) < speed * 0.48) { ball.vy = sy * speed * 0.48; ball.vx = sx * Math.sqrt(speed * speed - ball.vy * ball.vy); }
    }
    function newBrick() {
        var blocks = [], row, col;
        for (row = 0; row < 4; row++) for (col = 0; col < 8; col++) {
            blocks.push({x: 12 + col * 39, y: 13 + row * 20, w: 34, h: 13, live: true, row: row});
        }
        return {score: 0, over: false, paddle: 170,
            ball: {x: 170, y: 225, vx: 131.25, vy: -162.5}, blocks: blocks};
    }
    function updateBrick(s, dt, input) {
        s.paddle = clamp(input.x, 27, WIDTH - 27);
        var b = s.ball, prevX = b.x, prevY = b.y, i, block;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 6 || b.x > WIDTH - 6) { b.x = clamp(b.x, 6, WIDTH - 6); b.vx *= -1; playableAngle(b); }
        if (b.y < 6) { b.y = 6; b.vy = Math.abs(b.vy); playableAngle(b); }
        if (b.vy > 0 && prevY <= 228 && b.y >= 228 && b.x >= s.paddle - 34 && b.x <= s.paddle + 34) {
            var speed = 3.35 / 0.016, angle = clamp((b.x - s.paddle) / 28, -1, 1) * 0.92;
            b.y = 228; b.vx = Math.sin(angle) * speed;
            b.vy = -Math.cos(angle) * speed; playableAngle(b);
        }
        for (i = 0; i < s.blocks.length; i++) {
            block = s.blocks[i];
            if (block.live && rectHit({x: b.x - 5, y: b.y - 5, w: 10, h: 10}, block)) {
                block.live = false; s.score += 10;
                if (prevX + 5 <= block.x || prevX - 5 >= block.x + block.w) { b.x = prevX; b.vx *= -1; }
                else { b.y = prevY; b.vy *= -1; }
                playableAngle(b); break;
            }
        }
        if (b.y > 257) s.over = true;
        var live = 0; for (i = 0; i < s.blocks.length; i++) if (s.blocks[i].live) live++;
        if (!live) s.blocks = newBrick().blocks;
    }
    function newTrail() {
        return {score: 0, over: false, head: {x: 50, y: 130}, path: [{x: 50, y: 130}], length: 24,
            collectible: {x: 130, y: 130}, hazards: [
                {x: 166, y: 58, w: 28, h: 22}, {x: 216, y: 166, w: 32, h: 20}, {x: 76, y: 195, w: 28, h: 16}
            ]};
    }
    function safeCollectible(s, rand) {
        var tries, p, j, safe;
        for (tries = 0; tries < 40; tries++) {
            p = {x: 22 + rand() * 296, y: 38 + rand() * 192}; safe = distance(p, s.head) > 30;
            for (j = 0; j < s.hazards.length; j++) if (rectHit({x: p.x - 14, y: p.y - 14, w: 28, h: 28}, s.hazards[j])) safe = false;
            for (j = 0; j < s.path.length; j++) if (distance(p, s.path[j]) < 20) safe = false;
            if (safe) return p;
        }
        /* Bounded deterministic scan: never an unbounded random placement loop. */
        for (var y = 40; y < 232; y += 24) for (var x = 24; x < 318; x += 24) {
            p = {x: x, y: y}; safe = distance(p, s.head) > 30;
            for (j = 0; j < s.hazards.length; j++) if (rectHit({x: x - 14, y: y - 14, w: 28, h: 28}, s.hazards[j])) safe = false;
            for (j = 0; j < s.path.length; j++) if (distance(p, s.path[j]) < 20) safe = false;
            if (safe) return p;
        }
        return null;
    }
    function updateTrail(s, dt, input, rand) {
        var dx = input.x - s.head.x, dy = input.y - s.head.y, len = Math.sqrt(dx * dx + dy * dy);
        var step = Math.min(len, 86 * dt), i;
        if (len > 0.5) { s.head.x += dx / len * step; s.head.y += dy / len * step; }
        s.head.x = clamp(s.head.x, 8, WIDTH - 8); s.head.y = clamp(s.head.y, 24, HEIGHT - 8);
        if (distance(s.head, s.path[0]) >= 3) {
            s.path.unshift({x: s.head.x, y: s.head.y}); if (s.path.length > s.length) s.path.pop();
        }
        for (i = 0; i < s.hazards.length; i++) if (rectHit({x: s.head.x - 5, y: s.head.y - 5, w: 10, h: 10}, s.hazards[i])) s.over = true;
        for (i = 16; i < s.path.length; i++) if (distance(s.head, s.path[i]) < 7) s.over = true;
        if (!s.over && s.collectible && distance(s.head, s.collectible) < 12) {
            s.score += 10; s.length = Math.min(90, s.length + 4); s.collectible = safeCollectible(s, rand);
            if (!s.collectible) s.over = true;
        }
    }
    function newRunner() {
        return {score: 0, over: false, elapsed: 0, speed: 110, y: 218, vy: 0, grounded: true,
            spawnIn: 2.0, obstacles: [], buildings: [{x: 230, delivered: false}], deliveries: 0, scroll: 0};
    }
    function updateRunner(s, dt, input, rand) {
        s.elapsed += dt; s.speed = Math.min(175, 110 + s.elapsed * 2.4); s.scroll += s.speed * dt;
        s.vy += 760 * dt; s.y += s.vy * dt;
        if (s.y >= 218) { s.y = 218; s.vy = 0; s.grounded = true; }
        s.spawnIn -= dt;
        if (s.spawnIn <= 0) {
            var obstacleHeight = 20 + Math.floor(rand() * 7);
            s.obstacles.push({x: WIDTH + 22, y: 218 - obstacleHeight, w: 20, h: obstacleHeight, counted: false});
            s.spawnIn = Math.max(1.65, 2.3 - s.elapsed * 0.006);
        }
        var i, o;
        for (i = s.obstacles.length - 1; i >= 0; i--) {
            o = s.obstacles[i]; o.x -= s.speed * dt;
            if (rectHit({x: 61, y: s.y - 28, w: 12, h: 28}, o)) s.over = true;
            if (!o.counted && o.x + o.w < 59) { o.counted = true; s.score += 5; }
            if (o.x < -30) s.obstacles.splice(i, 1);
        }
        for (i = s.buildings.length - 1; i >= 0; i--) {
            o = s.buildings[i]; o.x -= s.speed * dt;
            if (!o.delivered && o.x < 94) { o.delivered = true; s.deliveries++; s.score += 10; }
            if (o.x < -52) s.buildings.splice(i, 1);
        }
        if (!s.buildings.length || s.buildings[s.buildings.length - 1].x < 185) s.buildings.push({x: WIDTH + 32, delivered: false});
    }
    var GAMES = {
        brick: {create: newBrick, update: updateBrick, click: function () {}},
        trail: {create: newTrail, update: updateTrail, click: function () {}},
        runner: {create: newRunner, update: updateRunner, click: function (s) {
            if (s.grounded) { s.grounded = false; s.vy = -285; }
        }}
    };
    function drawGame(ctx, id, s) {
        var i, o;
        box(ctx, "#101c2d", 0, 0, WIDTH, HEIGHT);
        if (id === "brick") {
            var colors = ["#f4cb74", "#e89b81", "#89bde0", "#7cdbc5"];
            for (i = 0; i < s.blocks.length; i++) { o = s.blocks[i]; if (o.live) box(ctx, colors[o.row], o.x, o.y, o.w, o.h); }
            box(ctx, "#bfeef0", s.paddle - 28, 236, 56, 9); box(ctx, "#fff7ce", s.ball.x - 4, s.ball.y - 4, 8, 8);
        } else if (id === "trail") {
            for (i = s.path.length - 1; i >= 0; i--) box(ctx, i < 3 ? "#bff7e6" : "#39877e", s.path[i].x - 3, s.path[i].y - 3, 6, 6);
            for (i = 0; i < s.hazards.length; i++) {
                o = s.hazards[i]; box(ctx, "#cd615d", o.x, o.y, o.w, o.h);
                box(ctx, "#fff1b6", o.x + 4, o.y + 3, o.w - 8, 3);
            }
            if (s.collectible) paper(ctx, s.collectible.x - 6, s.collectible.y - 5);
            box(ctx, "#9ffff1", s.head.x - 5, s.head.y - 5, 10, 10);
        } else {
            box(ctx, "#24354c", 0, 160, WIDTH, 58); box(ctx, "#435465", 0, 218, WIDTH, 42);
            for (i = 0; i < 6; i++) {
                var bx = i * 72 - (s.scroll * 0.3 % 72);
                var buildingTop = 72 + i % 3 * 14;
                box(ctx, "#324966", bx, buildingTop, 52, 218 - buildingTop);
                box(ctx, "#b6c39a", bx + 9, 114, 9, 13); box(ctx, "#b6c39a", bx + 30, 114, 9, 13);
            }
            for (i = 0; i < s.buildings.length; i++) {
                o = s.buildings[i]; box(ctx, "#69b5ba", o.x, 180, 27, 38);
                if (o.delivered) paper(ctx, o.x + 7, 196); else box(ctx, "#e9da98", o.x + 6, 190, 15, 4);
            }
            for (i = 0; i < s.obstacles.length; i++) {
                o = s.obstacles[i]; box(ctx, "#d68166", o.x, o.y, o.w, o.h);
                box(ctx, "#ffebbd", o.x + 3, o.y + 3, o.w - 6, 4);
            }
            messenger(ctx, 57, s.y - 30);
        }
        ctx.font = "12px monospace"; ctx.fillStyle = "#f1f5ed";
        ctx.fillText("Puntos " + s.score + (id === "runner" ? "   Entregas " + s.deliveries : ""), 12, id === "brick" ? 274 : 18);
        if (s.over) {
            box(ctx, "#17273c", 35, 105, 270, 55); ctx.fillStyle = "#fff1b6";
            ctx.fillText("Fin de ronda", 100, 127);
            ctx.fillText("Clic para volver a jugar", 71, 147);
        }
    }
    function ArcadeController(options) {
        options = options || {};
        this.win = options.window || (typeof window !== "undefined" ? window : null);
        this.doc = options.document || (this.win && this.win.document);
        this.request = options.requestAnimationFrame || (this.win && function (fn) { return this.win.requestAnimationFrame(fn); }.bind(this));
        this.cancel = options.cancelAnimationFrame || (this.win && function (id) { this.win.cancelAnimationFrame(id); }.bind(this));
        this.now = options.now || function () { return new Date().getTime(); };
        this.rand = options.random || Math.random;
        this.onError = options.onError || function () {};
        this.state = "unmounted"; this.active = "brick"; this.games = {}; this.pausedForGameOver = false;
        this.resumeOnFocus = false; this.focusLost = false;
        this.input = {x: 170, y: 130}; this.raf = null; this.generation = 0;
        this.listeners = []; this.frames = 0; this.fps = 0; this.fpsFrames = 0; this.fpsAt = 0;
        this.accumulator = 0; this.lastTime = null; this.error = ""; this.development = options.development === true;
    }
    ArcadeController.prototype._assert = function () { if (this.state === "destroyed") throw new Error("Arcade destroyed; create a new controller"); };
    ArcadeController.prototype._listen = function (target, type, fn) {
        target.addEventListener(type, fn, false); this.listeners.push({target: target, type: type, fn: fn});
    };
    ArcadeController.prototype.mount = function (container) {
        this._assert();
        if (this.container) { if (this.container !== container) throw new Error("Destroy before mounting elsewhere"); return this; }
        if (owner && owner !== this) throw new Error("One mounted ArcadeController per module");
        if (!container || !this.doc || !this.request || !this.cancel) throw new Error("Canvas document and RAF/cancelRAF required");
        var canvas = this.doc.createElement("canvas"), ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D unavailable");
        this.container = container; this.canvas = canvas; this.ctx = ctx; owner = this;
        try {
        var self = this, shell = this.doc.createElement("div"), selector = this.doc.createElement("div"), i, button;
        shell.className = "arcade-module"; selector.className = "arcade-selector";
        selector.setAttribute("role", "group"); selector.setAttribute("aria-label", "Juego de espera");
        this.buttons = {}; this.shell = shell;
        for (i = 0; i < IDS.length; i++) {
            button = this.doc.createElement("button"); button.type = "button"; button.textContent = LABELS[IDS[i]];
            button.setAttribute("data-game", IDS[i]); this.buttons[IDS[i]] = button; selector.appendChild(button);
            this._listen(button, "click", (function (id) { return function () { self.switchGame(id); }; }(IDS[i])));
            this.games[IDS[i]] = GAMES[IDS[i]].create();
        }
        canvas.width = WIDTH; canvas.height = HEIGHT; canvas.className = "arcade-canvas";
        canvas.setAttribute("aria-label", "Arcade: controles con mouse");
        canvas.style.width = "100%"; canvas.style.height = "auto"; canvas.style.display = "block";
        this.hint = this.doc.createElement("p"); this.hint.className = "arcade-hint";
        this.diagnostic = this.doc.createElement("pre"); this.diagnostic.className = "arcade-diagnostic";
        shell.appendChild(selector); shell.appendChild(canvas); shell.appendChild(this.hint);
        if (this.development) shell.appendChild(this.diagnostic);
        container.appendChild(shell);
        this._listen(canvas, "mousemove", function (event) {
            if (self.state !== "running") return;
            var r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
            if (typeof event.clientX !== "number" || typeof event.clientY !== "number" || !isFinite(event.clientX) || !isFinite(event.clientY)) return;
            self.input.x = clamp((event.clientX - r.left) * WIDTH / r.width, 0, WIDTH);
            self.input.y = clamp((event.clientY - r.top) * HEIGHT / r.height, 24, HEIGHT - 8);
        });
        this._listen(canvas, "click", function () {
            var s = self.games[self.active];
            if (self.state === "error" || (self.state !== "running" && !(self.state === "paused" && s.over))) return;
            if (s.over) { self.games[self.active] = GAMES[self.active].create(); self._resetInput(); self.start(); }
            else GAMES[self.active].click(s);
        });
        this._listen(this.win, "resize", function () { self.resize(); });
        this._listen(this.win, "blur", function () { self.focusLost = true; self._pauseForFocus(); });
        this._listen(this.win, "focus", function () { self.focusLost = false; self._resumeForFocus(); });
        this._listen(this.doc, "visibilitychange", function () {
            if (self.doc.hidden) self._pauseForFocus();
            else self._resumeForFocus();
        });
        this.state = "mounted"; this._resetInput(); this._render(); this._status(); return this;
        } catch (mountError) { this.destroy(); throw mountError; }
    };
    ArcadeController.prototype._resetInput = function () {
        var s = this.games[this.active];
        this.input.x = this.active === "trail" ? s.head.x : this.active === "brick" ? s.paddle : 170;
        this.input.y = this.active === "trail" ? s.head.y : 130;
    };
    ArcadeController.prototype._clearRAF = function () {
        this.generation++; if (this.raf !== null) this.cancel(this.raf);
        this.raf = null; this.lastTime = null; this.accumulator = 0; this.fps = 0; this.fpsFrames = 0; this.fpsAt = 0;
    };
    ArcadeController.prototype._schedule = function () {
        if (this.state !== "running" || this.raf !== null) return;
        var self = this, token = this.generation;
        this.raf = this.request(function (time) { self._frame(time, token); });
    };
    ArcadeController.prototype._frame = function (time, token) {
        if (token !== this.generation || this.state !== "running") return;
        this.raf = null;
        try {
            var dt = this.lastTime === null ? 1 / 60 : clamp((time - this.lastTime) / 1000, 0, 0.05);
            this.lastTime = time; this.accumulator += dt;
            var steps = 0, s = this.games[this.active];
            while (this.accumulator >= 1 / 120 && steps < 6) {
                if (!s.over) GAMES[this.active].update(s, 1 / 120, this.input, this.rand);
                this.accumulator -= 1 / 120; steps++;
            }
            this.frames++; this.fpsFrames++;
            var now = this.now(); if (!this.fpsAt) this.fpsAt = now;
            if (now - this.fpsAt >= 1000) { this.fps = Math.round(this.fpsFrames * 1000 / (now - this.fpsAt)); this.fpsFrames = 0; this.fpsAt = now; }
            this._render(); this._schedule();
            if (s.over) { this.pause(); this.pausedForGameOver = true; this._status(); }
            else if (this.development && this.frames % 30 === 0) this._status();
        } catch (error) { this._fail(error); }
    };
    ArcadeController.prototype._render = function () { if (this.ctx && this.games[this.active]) drawGame(this.ctx, this.active, this.games[this.active]); };
    ArcadeController.prototype._status = function () {
        if (!this.hint) return;
        var id, s = this.games[this.active];
        this.hint.textContent = this.error ? "Arcade no disponible. La revisión puede continuar." :
            s.over ? "Fin de ronda. Haz clic en el juego para volver a jugar." : HINTS[this.active];
        for (id in this.buttons) if (Object.prototype.hasOwnProperty.call(this.buttons, id)) {
            this.buttons[id].className = id === this.active ? "active" : "";
            this.buttons[id].setAttribute("aria-pressed", id === this.active ? "true" : "false");
        }
        if (this.development) {
            var d = this.getDiagnostics();
            this.diagnostic.textContent = "state=" + d.state + "  game=" + d.activeGame + "\nloopCount=" + d.loopCount +
                "  listeners=" + d.listenersActive + "  fps≈" + d.fps + "\nframes=" + d.framesProcessed + "  objects≈" + d.gameObjectCount;
        }
    };
    ArcadeController.prototype._fail = function (error) {
        this._clearRAF(); this.state = "error"; this.error = String(error && error.message || error);
        try { this._status(); } catch (_) {}
        try { this.onError(this.error); } catch (_) {}
    };
    ArcadeController.prototype.start = function () {
        this._assert(); if (!this.container) throw new Error("Mount before start");
        if (this.state === "error") return this;
        this.pausedForGameOver = false;
        if (this.doc.hidden || this.focusLost) { this._clearRAF(); this.state = "paused"; this.resumeOnFocus = true; this._status(); return this; }
        this.resumeOnFocus = false;
        if (this.state !== "running") { this.state = "running"; this.lastTime = null; this.accumulator = 0; }
        try { this._schedule(); this._status(); } catch (error) { this._fail(error); } return this;
    };
    ArcadeController.prototype.pause = function () {
        this._assert(); this.pausedForGameOver = false; this.resumeOnFocus = false;
        if (this.state === "running") { this._clearRAF(); this.state = "paused"; this._status(); } return this;
    };
    ArcadeController.prototype.resume = function () {
        this._assert(); if (this.state === "paused") return this.start(); return this;
    };
    ArcadeController.prototype._pauseForFocus = function () {
        if (this.state !== "running") return;
        this.pause(); this.resumeOnFocus = !this.games[this.active].over;
    };
    ArcadeController.prototype._resumeForFocus = function () {
        if (!this.resumeOnFocus || this.focusLost || this.doc.hidden || this.state !== "paused") return;
        this.resumeOnFocus = false;
        if (!this.games[this.active].over) this.start();
        else { this.pausedForGameOver = true; this._status(); }
    };
    ArcadeController.prototype.switchGame = function (id) {
        this._assert(); if (!Object.prototype.hasOwnProperty.call(GAMES, id)) throw new Error("Unknown game");
        if (!this.container) throw new Error("Mount before switch");
        if (this.active === id) return this;
        // A terminal round pauses the loop, not every other game. Other pauses stay paused.
        var canPlay = this.state === "running" || (this.state === "paused" && this.pausedForGameOver);
        this.active = id; this._resetInput(); this.accumulator = 0; this.lastTime = null;
        try {
            this._render();
            if (canPlay && this.games[id].over) { this.pause(); this.pausedForGameOver = true; }
            else if (canPlay) this.start();
            this._status();
        } catch (error) { this._fail(error); } return this;
    };
    ArcadeController.prototype.stop = function () {
        this._assert(); this._clearRAF(); this.pausedForGameOver = false; this.resumeOnFocus = false;
        if (this.container && this.state !== "error") this.state = "stopped";
        this._resetInputIfMounted(); this._status(); return this;
    };
    ArcadeController.prototype._resetInputIfMounted = function () { if (this.container) this._resetInput(); };
    ArcadeController.prototype.resize = function () {
        this._assert(); if (this.container) { try { this._render(); } catch (error) { this._fail(error); } } return this;
    };
    ArcadeController.prototype.destroy = function () {
        if (this.state === "destroyed") return this;
        this._clearRAF(); var i;
        for (i = 0; i < this.listeners.length; i++) this.listeners[i].target.removeEventListener(this.listeners[i].type, this.listeners[i].fn, false);
        this.listeners = [];
        if (this.shell && this.shell.parentNode) this.shell.parentNode.removeChild(this.shell);
        if (owner === this) owner = null;
        this.container = null; this.shell = null; this.canvas = null; this.ctx = null;
        this.hint = null; this.diagnostic = null; this.buttons = null; this.games = {};
        this.win = null; this.doc = null; this.request = null; this.cancel = null; this.onError = null;
        this.state = "destroyed"; return this;
    };
    ArcadeController.prototype.getDiagnostics = function () {
        var count = 0, id, s;
        for (id in this.games) if (Object.prototype.hasOwnProperty.call(this.games, id)) {
            s = this.games[id]; count += 1;
            if (s.blocks) count += s.blocks.length + 1;
            if (s.path) count += s.path.length + s.hazards.length + 1 + (s.collectible ? 1 : 0);
            if (s.obstacles) count += s.obstacles.length + s.buildings.length;
        }
        return {state: this.state, activeGame: this.state === "destroyed" ? null : this.active,
            loopCount: this.raf === null ? 0 : 1, rafActive: this.raf !== null, listenersActive: this.listeners.length,
            framesProcessed: this.frames, fps: this.fps, gameObjectCount: count,
            canvasCount: this.canvas ? 1 : 0, error: this.error};
    };
    return ArcadeController;
}));
