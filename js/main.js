(function (globalScope) {
  'use strict';

  const UI = {
    show: function (id) {
      if (id === 'menu') {
        globalScope.SFX.stopMusic();
        globalScope.Adventure.stop();
        globalScope.Infinicode.stop();
        if (globalScope.BackgroundFX) globalScope.BackgroundFX.setTheme('gold');
        globalScope.SFX.playMenuBGM();
      } else if (id === 'settings' || id === 'custom') {
        if (globalScope.Settings.returnScreen !== 'pause') {
          globalScope.Adventure.stop();
          globalScope.Infinicode.stop();
        }
      }

      document.querySelectorAll('.screen-layer').forEach(function (e) {
        e.classList.remove('active');
      });
      const target = document.getElementById('scr-' + id);
      if (target) target.classList.add('active');

      // Mirror state onto body for testability and styling hooks
      if (id === 'menu') document.body.dataset.state = 'title';
      else if (id === 'game') document.body.dataset.state = 'playing';
      else if (id === 'pause') document.body.dataset.state = 'paused';
      else if (id === 'over') document.body.dataset.state = 'gameover';
      else document.body.dataset.state = id;
    },

    toCustom: function () {
      globalScope.Custom.init();
      UI.show('custom');
    },

    openWipeModal: function () {
      const m = document.getElementById('modal-warning');
      if (m) m.style.display = 'flex';
    },

    closeWipeModal: function () {
      const m = document.getElementById('modal-warning');
      if (m) m.style.display = 'none';
    },

    confirmWipe: function () {
      globalScope.SaveSystem.wipe();
      globalScope.Settings.syncUI();
      UI.closeWipeModal();
      globalScope.SFX.uiClick('danger');
    }
  };

  globalScope.UI = UI;

  function setupGlobalAudioHooks() {
    const unlockOnce = function () {
      globalScope.SFX.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    // Hover & click sounds for every interactive button
    document.addEventListener('mouseenter', function (e) {
      const target = e.target;
      if (target && target.closest && target.closest('button.btn, .btn, .keybind-btn')) {
        globalScope.SFX.uiHover();
      }
    }, true);

    document.addEventListener('click', function (e) {
      const target = e.target;
      if (!target || !target.closest) return;
      const btn = target.closest('button.btn, .btn, .keybind-btn');
      if (!btn || btn.disabled) return;
      if (btn.classList.contains('btn-red')) globalScope.SFX.uiClick('danger');
      else if (btn.dataset.start === 'true' || btn.classList.contains('btn-primary')) globalScope.SFX.uiClick('primary');
      else globalScope.SFX.uiClick('standard');
    });
  }

  function setupKeyboardListeners() {
    window.addEventListener('keydown', function (e) {
      if (globalScope.Settings && globalScope.Settings.listeningAction) {
        globalScope.Settings.captureKey(e);
        return;
      }

      const activeInput = document.activeElement;
      if (activeInput && (activeInput.tagName === 'INPUT' || activeInput.tagName === 'SELECT' || activeInput.tagName === 'TEXTAREA')) {
        if (activeInput.type !== 'range' && activeInput.type !== 'checkbox') {
          return;
        }
      }

      const binds = globalScope.SaveSystem.data.keybinds;
      const isMenu = document.getElementById('scr-menu').classList.contains('active');
      if (isMenu && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        globalScope.SFX.unlock();
        globalScope.SFX.uiClick('primary');
        globalScope.Game.initClassic();
        return;
      }

      if (globalScope.GameLogic.isActionKey(e.key, 'pause', binds)) {
        if (document.getElementById('scr-game').classList.contains('active')) {
          globalScope.Game.pause();
          return;
        }
        if (document.getElementById('scr-pause').classList.contains('active')) {
          globalScope.Game.resume();
          return;
        }
      }

      if (e.key === ' ' || e.key.startsWith('Arrow')) {
        if (document.getElementById('scr-game').classList.contains('active') ||
            document.getElementById('scr-summary').classList.contains('active')) {
          e.preventDefault();
        }
      }

      globalScope.Game.input(e.key);
    });

    window.addEventListener('keyup', function (e) {
      if (globalScope.Game.mode === 'adventure') {
        globalScope.Adventure.handleKeyUp(e.key);
      }
    });

    window.addEventListener('blur', function () {
      if (globalScope.Adventure) {
        globalScope.Adventure.keys = { up: false, down: false, left: false, right: false };
      }
    });

    window.addEventListener('resize', function () {
      const gameScr = document.getElementById('scr-game');
      if (gameScr && gameScr.classList.contains('active') && globalScope.Game) {
        const curr = globalScope.Game.queue[globalScope.Game.qIdx];
        if (curr && curr.code.length > 10) {
          globalScope.Game.applyConveyorTransform();
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    globalScope.SaveSystem.init();
    globalScope.SFX.init();
    globalScope.BackgroundFX.init();
    globalScope.Settings.syncUI();
    setupGlobalAudioHooks();
    setupKeyboardListeners();
    UI.show('menu');

    // Support ?autostart=1 for automated testability
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      globalScope.Game.initClassic();
    } else if (params.get('autostart') === 'adventure') {
      globalScope.Game.initAdventure();
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
