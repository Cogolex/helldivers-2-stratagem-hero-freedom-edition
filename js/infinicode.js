(function (globalScope) {
  'use strict';

  const Infinicode = {
    active: false,
    elapsedTime: 0,
    timeLeft: 0,
    totalInputs: 0,
    _barEl: null,
    _timerEl: null,
    _lastDigiCentis: -1,
    _flashRaf: 0,

    init: function () {
      const cfg = globalScope.GameConfig.INFINICODE_CONFIG;
      const Game = globalScope.Game;

      Infinicode.active = true;
      Infinicode.elapsedTime = 0;
      Infinicode.timeLeft = cfg.startTimerVal;
      Infinicode.totalInputs = 0;
      Infinicode._lastDigiCentis = -1;

      Infinicode._barEl = document.getElementById('timer-bar');
      Infinicode._timerEl = document.getElementById('inf-digi-timer');

      if (Infinicode._timerEl) Infinicode._timerEl.style.display = 'block';
      if (Infinicode._barEl) {
        Infinicode._barEl.style.background = '#b347ff';
        Infinicode._barEl.style.boxShadow = '0 0 15px rgba(179, 71, 255, 0.6)';
      }

      document.getElementById('hud-round').innerText = '∞';
      document.getElementById('hud-theme').innerText = 'SURVIVE';

      const initialCode = [];
      for (let i = 0; i < cfg.initialBatch; i++) {
        initialCode.push(Math.floor(Math.random() * 4));
      }

      Game.queue = [{
        id: 'inf_stream',
        name: 'CALL JOHN HELLDIVER',
        code: initialCode,
        img: 'General%20Stratagems/Reinforce.svg',
        cat: 'Infinite',
        corrupted: false
      }];
      Game.qIdx = 0;
      Game.inIdx = 0;

      Game.renderBoard();
      Infinicode.renderBar();
      Infinicode.renderDigiTime();
    },

    update: function (dt) {
      if (!Infinicode.active || globalScope.Game.locked) return;
      const cfg = globalScope.GameConfig.INFINICODE_CONFIG;

      let rate = cfg.baseDrainRate;
      if (Infinicode.elapsedTime > 30) {
        const steps = Math.floor((Infinicode.elapsedTime - 30) / cfg.drainScaleInterval);
        rate += steps * cfg.drainScaleAmount;
      }

      Infinicode.timeLeft -= dt * rate;
      Infinicode.elapsedTime += dt;

      Infinicode.renderBar();
      Infinicode.renderDigiTime();

      if (Infinicode.timeLeft <= 0) {
        globalScope.Game.over('SIGNAL LOST: CONNECTION TERMINATED');
      }
    },

    renderBar: function () {
      const cfg = globalScope.GameConfig.INFINICODE_CONFIG;
      const pct = Math.max(0, (Infinicode.timeLeft / cfg.maxTime) * 100);
      const bar = Infinicode._barEl || document.getElementById('timer-bar');
      if (!bar) return;
      bar.style.width = pct.toFixed(2) + '%';
      bar.style.background = pct < 20 ? 'var(--hd-red)' : '#b347ff';
    },

    renderDigiTime: function () {
      const el = Infinicode._timerEl || document.getElementById('inf-digi-timer');
      if (!el) return;
      const totalCentis = Math.floor(Infinicode.elapsedTime * 100);
      if (totalCentis === Infinicode._lastDigiCentis) return;
      Infinicode._lastDigiCentis = totalCentis;

      const fmt = globalScope.GameLogic.formatDurationMMSSCS(Infinicode.elapsedTime);
      el.innerHTML = `${fmt.minutes}:${fmt.seconds}<span class="digi-ms">:${fmt.centis}</span>`;
    },

    onInputSuccess: function () {
      const cfg = globalScope.GameConfig.INFINICODE_CONFIG;
      const Game = globalScope.Game;
      Infinicode.totalInputs++;
      Infinicode.timeLeft = Math.min(cfg.maxTime, Infinicode.timeLeft + cfg.timeGain);
      Infinicode.renderBar();

      const bar = Infinicode._barEl;
      if (bar) {
        bar.classList.remove('bar-flash');
        if (Infinicode._flashRaf) cancelAnimationFrame(Infinicode._flashRaf);
        Infinicode._flashRaf = requestAnimationFrame(function () {
          bar.classList.add('bar-flash');
        });
      }

      const currentStrat = Game.queue[0];
      if (currentStrat && currentStrat.code.length - Game.inIdx < 24) {
        Infinicode.appendArrows(cfg.batchAdd);
      }

      // Sliding-window prune off-screen consumed arrows without interrupting smooth belt motion
      if (currentStrat && Game.inIdx >= 24) {
        const pruneCount = 16;
        const track = document.getElementById('arrows-track');
        currentStrat.code.splice(0, pruneCount);
        if (Array.isArray(Game._arrowEls)) {
          Game._arrowEls.splice(0, pruneCount);
        }
        if (track) {
          for (let i = 0; i < pruneCount && track.firstElementChild; i++) {
            track.removeChild(track.firstElementChild);
          }
        }
        Game.inIdx -= pruneCount;
        Game._beltPrunedPx += pruneCount * 52;
        Game._beltTargetX = Game.inIdx * 52 + Game._beltPrunedPx;
        Game.applyConveyorTransform();
      }
    },

    appendArrows: function (count) {
      const Game = globalScope.Game;
      const currentStrat = Game.queue[0];
      const track = document.getElementById('arrows-track');
      if (!currentStrat || !track) return;

      const frag = document.createDocumentFragment();
      for (let i = 0; i < count; i++) {
        const d = Math.floor(Math.random() * 4);
        currentStrat.code.push(d);

        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('class', 'arrow');
        s.setAttribute('viewBox', '0 0 24 24');
        const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        u.setAttribute('href', '#arr-' + d);
        s.appendChild(u);
        frag.appendChild(s);
        if (Array.isArray(Game._arrowEls)) {
          Game._arrowEls.push(s);
        }
      }
      track.appendChild(frag);
    },

    stop: function () {
      Infinicode.active = false;
      const timerEl = document.getElementById('inf-digi-timer');
      if (timerEl) timerEl.style.display = 'none';
      const bar = document.getElementById('timer-bar');
      if (bar) {
        bar.style.background = 'var(--hd-yellow)';
        bar.style.boxShadow = 'none';
      }
    }
  };

  globalScope.Infinicode = Infinicode;
})(typeof window !== 'undefined' ? window : globalThis);
