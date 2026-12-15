(function (globalScope) {
  'use strict';

  const Settings = {
    listeningAction: null,
    returnScreen: 'menu',
    _lastDetentStep: {},

    open: function (fromScreen) {
      Settings.returnScreen = fromScreen || 'menu';
      Settings.cancelListening();
      Settings.syncUI();
      globalScope.UI.show('settings');
    },

    close: function () {
      Settings.cancelListening();
      if (Settings.returnScreen === 'pause') {
        globalScope.UI.show('pause');
      } else {
        globalScope.UI.show('menu');
      }
    },

    syncUI: function () {
      const audio = globalScope.SaveSystem.data.audio;
      const binds = globalScope.SaveSystem.data.keybinds;

      ['master', 'music', 'sfx', 'ui'].forEach(function (ch) {
        const slider = document.getElementById('vol-' + ch);
        const valEl = document.getElementById('val-' + ch);
        const fillEl = document.getElementById('fill-' + ch);
        const val = audio[ch] !== undefined ? audio[ch] : 50;
        if (slider) slider.value = val;
        if (valEl) valEl.textContent = val + '%';
        if (fillEl) fillEl.style.width = val + '%';
        Settings._lastDetentStep[ch] = Math.round(val / 3);
      });

      const actions = ['up', 'down', 'left', 'right', 'suppress', 'pause'];
      actions.forEach(function (act) {
        const btn = document.getElementById('bind-' + act);
        if (btn) {
          btn.textContent = globalScope.GameLogic.formatKeyLabel(binds[act]);
          btn.classList.remove('is-listening');
        }
      });

      const arrowChk = document.getElementById('opt-allow-arrows');
      if (arrowChk) {
        arrowChk.checked = binds.allowArrowKeys !== false;
      }
    },

    handleSliderInput: function (channel, rawValue) {
      const val = Math.max(0, Math.min(100, parseInt(rawValue, 10) || 0));
      const valEl = document.getElementById('val-' + channel);
      const fillEl = document.getElementById('fill-' + channel);
      if (valEl) valEl.textContent = val + '%';
      if (fillEl) fillEl.style.width = val + '%';

      globalScope.SFX.setChannelVolume(channel, val);

      // Tactile fader detent sound every 3% step
      const step = Math.round(val / 3);
      if (Settings._lastDetentStep[channel] !== step) {
        Settings._lastDetentStep[channel] = step;
        globalScope.SFX.sliderTick(val / 100);
      }
    },

    toggleMuteChannel: function (channel) {
      const current = globalScope.SaveSystem.data.audio[channel] || 0;
      const next = current > 0 ? 0 : 65;
      Settings.handleSliderInput(channel, next);
      const slider = document.getElementById('vol-' + channel);
      if (slider) slider.value = next;
    },

    toggleAllowArrows: function (checked) {
      globalScope.SaveSystem.setKeybind('allowArrowKeys', Boolean(checked));
    },

    startListening: function (action) {
      Settings.cancelListening();
      Settings.listeningAction = action;
      const btn = document.getElementById('bind-' + action);
      if (btn) {
        btn.textContent = 'PRESS KEY...';
        btn.classList.add('is-listening');
      }
    },

    cancelListening: function () {
      if (!Settings.listeningAction) return;
      const prev = Settings.listeningAction;
      Settings.listeningAction = null;
      const btn = document.getElementById('bind-' + prev);
      if (btn) {
        btn.classList.remove('is-listening');
        btn.textContent = globalScope.GameLogic.formatKeyLabel(
          globalScope.SaveSystem.data.keybinds[prev]
        );
      }
    },

    captureKey: function (e) {
      if (!Settings.listeningAction) return false;
      e.preventDefault();
      e.stopPropagation();

      const action = Settings.listeningAction;
      if (e.key === 'Escape' && action !== 'pause') {
        Settings.cancelListening();
        return true;
      }

      const newKey = e.key === ' ' ? ' ' : (e.key.length === 1 ? e.key.toLowerCase() : e.key);
      const binds = globalScope.SaveSystem.data.keybinds;
      const oldKey = binds[action];

      // Swap if another action already uses this key
      const actions = ['up', 'down', 'left', 'right', 'suppress', 'pause'];
      actions.forEach(function (other) {
        if (other !== action && globalScope.GameLogic.normalizeKey(binds[other]) === globalScope.GameLogic.normalizeKey(newKey)) {
          globalScope.SaveSystem.setKeybind(other, oldKey);
        }
      });

      globalScope.SaveSystem.setKeybind(action, newKey);
      Settings.listeningAction = null;
      Settings.syncUI();
      globalScope.SFX.ok();
      return true;
    },

    resetKeybinds: function () {
      Settings.cancelListening();
      globalScope.SaveSystem.resetKeybinds();
      Settings.syncUI();
      globalScope.SFX.uiClick('primary');
    }
  };

  globalScope.Settings = Settings;
})(typeof window !== 'undefined' ? window : globalThis);
