(function (globalScope) {
  'use strict';

  const { DEFAULT_AUDIO, DEFAULT_KEYBINDS } = globalScope.GameConfig;

  const SaveSystem = {
    key: 'HELLDIVERS_STRAT_HERO_V1',
    data: {
      unlockedInfinicode: false,
      highScore: 0,
      maxRound: 0,
      infTime: 0,
      infInputs: 0,
      audio: { ...DEFAULT_AUDIO },
      keybinds: { ...DEFAULT_KEYBINDS }
    },

    init: function () {
      try {
        const stored = localStorage.getItem(SaveSystem.key);
        if (stored) {
          const parsed = JSON.parse(stored);
          SaveSystem.data = {
            ...SaveSystem.data,
            ...parsed,
            audio: { ...DEFAULT_AUDIO, ...(parsed.audio || {}) },
            keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.keybinds || {}) }
          };
        }
      } catch (e) {
        console.warn('Save data load fallback:', e);
      }
      SaveSystem.updateUI();
    },

    save: function () {
      try {
        localStorage.setItem(SaveSystem.key, JSON.stringify(SaveSystem.data));
      } catch (e) {
        console.warn('Unable to persist save data:', e);
      }
      SaveSystem.updateUI();
    },

    unlockInfinicode: function () {
      if (!SaveSystem.data.unlockedInfinicode) {
        SaveSystem.data.unlockedInfinicode = true;
        SaveSystem.save();
        return true;
      }
      return false;
    },

    recordClassic: function (score, round) {
      let changed = false;
      if (score > SaveSystem.data.highScore) {
        SaveSystem.data.highScore = score;
        changed = true;
      }
      if (round > SaveSystem.data.maxRound) {
        SaveSystem.data.maxRound = round;
        changed = true;
      }
      if (changed) SaveSystem.save();
    },

    recordInfinicode: function (time, inputs) {
      let changed = false;
      if (time > (SaveSystem.data.infTime || 0)) {
        SaveSystem.data.infTime = time;
        changed = true;
      }
      if (inputs > (SaveSystem.data.infInputs || 0)) {
        SaveSystem.data.infInputs = inputs;
        changed = true;
      }
      if (changed) SaveSystem.save();
    },

    setAudioSetting: function (channel, value) {
      const clamped = Math.max(0, Math.min(100, Number(value) || 0));
      SaveSystem.data.audio[channel] = clamped;
      SaveSystem.save();
    },

    setKeybind: function (action, key) {
      SaveSystem.data.keybinds[action] = key;
      SaveSystem.save();
    },

    resetKeybinds: function () {
      SaveSystem.data.keybinds = { ...DEFAULT_KEYBINDS };
      SaveSystem.save();
    },

    wipe: function () {
      try {
        localStorage.removeItem(SaveSystem.key);
      } catch (e) {
        // Ignore storage error
      }
      SaveSystem.data = {
        unlockedInfinicode: false,
        highScore: 0,
        maxRound: 0,
        infTime: 0,
        infInputs: 0,
        audio: { ...DEFAULT_AUDIO },
        keybinds: { ...DEFAULT_KEYBINDS }
      };
      SaveSystem.save();
    },

    updateUI: function () {
      const btn = document.getElementById('btn-infinicode');
      if (btn) {
        btn.style.display = SaveSystem.data.unlockedInfinicode ? 'inline-flex' : 'none';
      }

      const recBox = document.getElementById('menu-records');
      if (!recBox) return;

      const t = SaveSystem.data.infTime || 0;
      const fmt = globalScope.GameLogic.formatDurationMMSSCS(t).formatted;

      let html = `
        <div class="record-section">
          <div class="record-title">CLASSIC SERVICE RECORD</div>
          <div class="record-line"><span>HIGH SCORE</span><span class="record-val">${SaveSystem.data.highScore.toLocaleString()}</span></div>
          <div class="record-line"><span>MAX ROUND</span><span class="record-val">${SaveSystem.data.maxRound}</span></div>
        </div>
      `;

      if (SaveSystem.data.unlockedInfinicode) {
        html += `
          <div class="record-section record-inf">
            <div class="record-title record-title-inf">INFINICODE PROTOCOL</div>
            <div class="record-line"><span>BEST SURVIVAL</span><span class="record-val record-val-inf">${fmt}</span></div>
            <div class="record-line"><span>MAX INPUTS</span><span class="record-val record-val-inf">${SaveSystem.data.infInputs || 0}</span></div>
          </div>
        `;
      }

      recBox.innerHTML = html;
    }
  };

  globalScope.SaveSystem = SaveSystem;
})(typeof window !== 'undefined' ? window : globalThis);
