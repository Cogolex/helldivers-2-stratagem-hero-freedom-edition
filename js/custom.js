(function (globalScope) {
  'use strict';

  const Custom = {
    data: {
      baseTime: 12,
      decay: 0.2,
      library: [],
      themes: [],
      countStart: 3,
      countScale: 5,
      bossInterval: 10,
      chaosChance: 5,
      audioSrc: ''
    },

    init: function () {
      Custom.filterLibrary('');
      Custom.renderLibrary();
      Custom.renderThemes();

      const setVal = function (id, val) {
        const el = document.getElementById(id);
        if (el) el.value = val;
      };

      setVal('rule-time', Custom.data.baseTime);
      setVal('rule-decay', Custom.data.decay);
      setVal('rule-start', Custom.data.countStart || 3);
      setVal('rule-scale', Custom.data.countScale || 5);
      setVal('rule-boss', Custom.data.bossInterval !== undefined ? Custom.data.bossInterval : 10);

      const chaos = Custom.data.chaosChance !== undefined ? Custom.data.chaosChance : 5;
      setVal('rule-chaos', chaos);
      const lbl = document.getElementById('lbl-chaos');
      if (lbl) lbl.innerText = chaos + '%';
    },

    showNotice: function (msg, isError) {
      const el = document.getElementById('custom-status-msg');
      if (!el) return;
      el.textContent = msg;
      el.className = 'custom-status-msg ' + (isError ? 'is-error' : 'is-ok');
      clearTimeout(Custom._noticeTimer);
      Custom._noticeTimer = setTimeout(function () {
        el.textContent = '';
        el.className = 'custom-status-msg';
      }, 3200);
    },

    filterLibrary: function (query) {
      const sel = document.getElementById('lib-import');
      if (!sel) return;
      const q = String(query || '').toLowerCase();
      const matches = globalScope.GameConfig.CLASSIC_DB.filter(function (s) {
        return s.name.toLowerCase().includes(q);
      });

      let html = '<option value="">-- Select Stratagem to Import --</option>';
      if (matches.length === 0) {
        html += '<option value="" disabled>No matches found</option>';
      } else {
        html += matches.map(function (s) {
          return `<option value="${s.id}">${s.name}</option>`;
        }).join('');
      }
      sel.innerHTML = html;
    },

    importClassic: function (id) {
      if (!id) return;
      if (Custom.data.library.find(function (s) { return s.id === id; })) {
        Custom.showNotice('Stratagem already in custom library', true);
        return;
      }
      const ref = globalScope.GameConfig.CLASSIC_DB.find(function (s) { return s.id === id; });
      if (!ref) return;
      Custom.data.library.push({ ...ref, code: [...ref.code], isCustom: false });
      Custom.renderLibrary();
      Custom.renderThemes();
      Custom.showNotice(`Added ${ref.name}`, false);
    },

    addStrat: function () {
      const nameEl = document.getElementById('cust-name');
      const codeEl = document.getElementById('cust-code');
      const imgEl = document.getElementById('cust-img');
      const name = (nameEl ? nameEl.value : '').trim();
      const codeStr = (codeEl ? codeEl.value : '').trim();
      const img = (imgEl ? imgEl.value : '').trim();

      const code = globalScope.GameLogic.parseCodeString(codeStr);
      if (!name || code.length === 0) {
        Custom.showNotice('Provide a name and valid WASD sequence', true);
        if (globalScope.SFX) globalScope.SFX.fail();
        return;
      }

      const id = 'cust_' + Date.now();
      Custom.data.library.push({ id, name, code, img, isCustom: true });
      Custom.renderLibrary();
      Custom.renderThemes();
      Custom.showNotice(`Created ${name}`, false);

      if (nameEl) nameEl.value = '';
      if (codeEl) codeEl.value = '';
      if (imgEl) imgEl.value = '';
    },

    removeStrat: function (idx) {
      const item = Custom.data.library[idx];
      if (!item) return;
      const id = item.id;
      Custom.data.themes.forEach(function (t) {
        t.stratIds = t.stratIds.filter(function (sid) { return sid !== id; });
      });
      Custom.data.library.splice(idx, 1);
      Custom.renderLibrary();
      Custom.renderThemes();
    },

    addTheme: function () {
      const nameEl = document.getElementById('theme-name');
      const name = (nameEl ? nameEl.value : '').trim();
      if (!name) {
        Custom.showNotice('Enter a theme name first', true);
        return;
      }
      Custom.data.themes.push({ name, stratIds: [] });
      Custom.renderThemes();
      if (nameEl) nameEl.value = '';
    },

    addToTheme: function (themeIdx, stratId) {
      if (!stratId) return;
      const t = Custom.data.themes[themeIdx];
      if (t && !t.stratIds.includes(stratId)) {
        t.stratIds.push(stratId);
        Custom.renderThemes();
      }
    },

    removeFromTheme: function (themeIdx, stratId) {
      const t = Custom.data.themes[themeIdx];
      if (!t) return;
      t.stratIds = t.stratIds.filter(function (id) { return id !== stratId; });
      Custom.renderThemes();
    },

    renderLibrary: function () {
      const container = document.getElementById('list-library');
      if (!container) return;
      if (Custom.data.library.length === 0) {
        container.innerHTML = '<div class="empty-hint">Library empty. Import from database or craft a custom stratagem.</div>';
        return;
      }
      container.innerHTML = Custom.data.library.map(function (s, i) {
        return `
          <div class="list-item">
            <span class="list-item-name ${s.isCustom ? 'is-custom' : ''}">${s.name}</span>
            <button type="button" class="btn btn-small btn-red" aria-label="Remove ${s.name}" onclick="Custom.removeStrat(${i})">DEL</button>
          </div>
        `;
      }).join('');
    },

    renderThemes: function () {
      const container = document.getElementById('list-themes');
      if (!container) return;
      if (Custom.data.themes.length === 0) {
        container.innerHTML = '<div class="empty-hint">No themes created yet. Optional: create themes to group stratagems per round.</div>';
        return;
      }
      const opts = Custom.data.library.map(function (s) {
        return `<option value="${s.id}">${s.name}</option>`;
      }).join('');

      container.innerHTML = Custom.data.themes.map(function (t, i) {
        const items = t.stratIds.map(function (sid) {
          const f = Custom.data.library.find(function (x) { return x.id === sid; });
          if (!f) return '';
          return `
            <span class="theme-tag">
              ${f.name}
              <button type="button" class="del-x" aria-label="Remove ${f.name} from ${t.name}" onclick="Custom.removeFromTheme(${i}, '${sid}')">×</button>
            </span>
          `;
        }).join('');

        return `
          <div class="theme-box">
            <div class="theme-box-header">
              <span class="theme-box-title">${t.name}</span>
              <button type="button" class="btn btn-small btn-red" onclick="Custom.data.themes.splice(${i},1);Custom.renderThemes()">DEL</button>
            </div>
            <select aria-label="Add stratagem to ${t.name}" onchange="Custom.addToTheme(${i}, this.value)">
              <option value="">+ Add Stratagem</option>
              ${opts}
            </select>
            <div class="theme-strat-list">${items || '<span class="empty-hint-inline">No stratagems assigned</span>'}</div>
          </div>
        `;
      }).join('');
    },

    handleAudioURL: function (url) {
      Custom.data.audioSrc = url;
      Custom.pulseViz();
    },

    handleAudioUpload: function (input) {
      if (input.files && input.files[0]) {
        const file = input.files[0];
        Custom.data.audioSrc = URL.createObjectURL(file);
        const urlEl = document.getElementById('cust-audio-url');
        if (urlEl) urlEl.value = '[LOCAL FILE LOADED]';
        Custom.pulseViz();
      }
    },

    pulseViz: function () {
      const bars = document.querySelectorAll('.audio-viz-bar');
      bars.forEach(function (b) { b.classList.add('active'); });
      setTimeout(function () {
        bars.forEach(function (b) { b.classList.remove('active'); });
      }, 360);
    },

    updateRules: function () {
      Custom.data.baseTime = parseFloat(document.getElementById('rule-time').value) || 12;
      Custom.data.decay = parseFloat(document.getElementById('rule-decay').value) || 0.2;
      Custom.data.countStart = parseInt(document.getElementById('rule-start').value, 10) || 3;
      Custom.data.countScale = parseInt(document.getElementById('rule-scale').value, 10) || 5;
      Custom.data.bossInterval = parseInt(document.getElementById('rule-boss').value, 10) || 0;
      Custom.data.chaosChance = parseInt(document.getElementById('rule-chaos').value, 10) || 0;
      const urlVal = document.getElementById('cust-audio-url').value;
      if (urlVal && urlVal !== '[LOCAL FILE LOADED]') Custom.data.audioSrc = urlVal;
    },

    save: function () {
      const saveData = { ...Custom.data };
      if (saveData.audioSrc.startsWith('blob:')) {
        saveData.audioSrc = '';
        Custom.showNotice('Exported config (local audio blobs omitted)', false);
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(saveData, null, 2)], { type: 'text/plain' }));
      a.download = 'stratagem_freedom.txt';
      a.click();
    },

    load: function (input) {
      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          Custom.data = JSON.parse(e.target.result);
          if (!Custom.data.audioSrc) Custom.data.audioSrc = '';
          Custom.init();
          Custom.showNotice('Loaded custom preset', false);
        } catch (x) {
          Custom.showNotice('Invalid preset file', true);
        }
      };
      if (input.files && input.files[0]) reader.readAsText(input.files[0]);
    }
  };

  globalScope.Custom = Custom;
})(typeof window !== 'undefined' ? window : globalThis);
