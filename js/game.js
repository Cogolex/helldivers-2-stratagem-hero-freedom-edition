(function (globalScope) {
  'use strict';

  const Game = {
    mode: 'classic',
    round: 0,
    score: 0,
    timer: 100,
    timerRate: 0,
    queue: [],
    qIdx: 0,
    inIdx: 0,
    locked: false,
    lastTime: 0,
    frame: 0,
    roundErrors: 0,
    perfectCombo: 0,
    summaryType: 'classic', // 'classic' | 'adventure'
    _roundIntroTimeout: 0,
    _arrowEls: [],
    _beltVisualX: 0,
    _beltPrunedPx: 0,
    _beltTargetX: 0,

    initClassic: function () {
      globalScope.Adventure.stop();
      globalScope.Infinicode.stop();
      Game.mode = 'classic';
      Game.timerRate = 0.05;
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setTheme('gold');
      Game.start();
    },

    initAdventure: function () {
      globalScope.Infinicode.stop();
      Game.mode = 'adventure';
      globalScope.Adventure.init();
      Game.start();
    },

    initCustom: function () {
      if (globalScope.Custom.data.library.length === 0) {
        globalScope.Custom.showNotice('Add at least 1 stratagem to your Custom Library first.', true);
        globalScope.SFX.fail();
        return;
      }
      globalScope.Adventure.stop();
      globalScope.Infinicode.stop();
      globalScope.Custom.updateRules();
      Game.mode = 'custom';
      Game.timerRate = globalScope.Custom.data.decay;
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setTheme('gold');
      Game.start();
    },

    initInfinicode: function () {
      globalScope.Adventure.stop();
      Game.mode = 'infinicode';
      Game.score = 0;
      Game.round = 1;
      Game.locked = false;
      document.getElementById('hud-score').innerText = '0';
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setTheme('violet');

      globalScope.UI.show('game');
      globalScope.Infinicode.init();
      globalScope.SFX.stopBGM();
      globalScope.SFX.playBGM('infinicode', 0);

      Game.lastTime = performance.now();
      Game.frame = requestAnimationFrame(Game.loop);
    },

    start: function () {
      cancelAnimationFrame(Game.frame);
      clearTimeout(Game._roundIntroTimeout);
      Game.score = 0;
      Game.round = 0;
      Game.perfectCombo = 0;
      Game.locked = false;
      document.getElementById('hud-score').innerText = '0';
      Game.nextRound();
    },

    nextRound: function () {
      clearTimeout(Game._roundIntroTimeout);
      cancelAnimationFrame(Game.frame);

      if (Game.mode !== 'adventure') {
        globalScope.SFX.stopMusic();
      }
      globalScope.SFX.playBGM(Game.mode, Game.mode === 'adventure' ? globalScope.Adventure.state.phase : 0);

      // Always increment round/batch counter (fixes Round 0 bug in Adventure!)
      Game.round++;
      Game.roundErrors = 0;

      if (Game.mode === 'adventure') {
        globalScope.Adventure.prepareBatch();
      } else {
        Game.timer = 100;
        if (Game.mode === 'classic') Game.timerRate += 0.005;
      }

      const rData = Game.buildQueue();
      Game.queue = rData.list;
      Game.qIdx = 0;
      Game.inIdx = 0;
      Game.locked = false;

      const cardTitle = document.getElementById('card-title');
      const cardRound = document.getElementById('card-round');
      const cardTheme = document.getElementById('card-theme');

      if (Game.mode === 'adventure') {
        const phase = globalScope.Adventure.state.phase;
        if (cardTitle) cardTitle.innerText = phase >= 2 ? 'EXTRACTION BATCH ' : 'INFILTRATION BATCH ';
        if (cardRound) cardRound.innerText = Game.round;
        if (cardTheme) cardTheme.innerText = phase >= 2 ? 'HOLD THE LINE · SURVIVE' : 'PHASE 1 · UPLOAD DATA';
      } else {
        if (cardTitle) cardTitle.innerText = 'ROUND ';
        if (cardRound) cardRound.innerText = Game.round;
        if (cardTheme) cardTheme.innerText = rData.name;
      }

      document.getElementById('hud-round').innerText = Game.round;
      document.getElementById('hud-theme').innerText = rData.name;

      globalScope.UI.show('round');
      globalScope.SFX.round();

      Game._roundIntroTimeout = setTimeout(function () {
        if (!document.getElementById('scr-round').classList.contains('active')) return;
        globalScope.UI.show('game');
        Game.renderBoard();
        Game.lastTime = performance.now();
        Game.frame = requestAnimationFrame(Game.loop);
      }, 1250);
    },

    showAdventureBatchComplete: function (progressGain) {
      cancelAnimationFrame(Game.frame);
      Game.locked = true;
      Game.summaryType = 'adventure';
      globalScope.SFX.playBatchChiptune();

      const topProg = document.querySelector('#adv-layer .adv-top-progress');
      if (topProg) topProg.style.display = 'none';

      const adv = globalScope.Adventure;
      const isPhase1 = adv.state.phase === 1;
      const isPhase2 = adv.state.phase === 2;
      const isExtractionReady = isPhase1 && adv.state.progress >= 100;

      const titleEl = document.getElementById('summary-title');
      const subtitleEl = document.getElementById('summary-subtitle');
      const rowsEl = document.getElementById('summary-rows');
      const promptEl = document.getElementById('summary-continue-hint');

      let p2Checkpoint = null;
      let gateNotice = '';
      if (isPhase2) {
        p2Checkpoint = globalScope.GameLogic.getPhase2CheckpointStatus(
          adv.state.progress,
          adv.state.roundsCompletedInPhase2
        );
        if (p2Checkpoint.isHalted) {
          gateNotice = `GATE ${p2Checkpoint.haltedAtPct}% HALTED · NEED ${p2Checkpoint.batchesRemaining} MORE`;
        } else if (p2Checkpoint.nextCheckpointPct > 0) {
          gateNotice = p2Checkpoint.batchesRemaining === 0
            ? `GATE ${p2Checkpoint.nextCheckpointPct}% UNLOCKED ✓`
            : `GATE ${p2Checkpoint.nextCheckpointPct}% · ${p2Checkpoint.batchesCompleted}/${p2Checkpoint.requiredBatches} BATCHES`;
        } else {
          gateNotice = 'ALL GATES CLEARED · FINISH BATCH AT 0s';
        }
      }

      if (titleEl) {
        titleEl.innerText = isExtractionReady ? 'INFILTRATION COMPLETE' : 'BATCH COMPLETED!';
        titleEl.style.color = isExtractionReady ? 'var(--hd-yellow)' : 'var(--hd-blue)';
      }
      if (subtitleEl) {
        if (isExtractionReady) {
          subtitleEl.innerText = 'EXTRACTION BEACON READY · COMPLETE BATCHES TO PASS 75%, 50% & 25% GATES';
        } else if (isPhase2) {
          subtitleEl.innerText = p2Checkpoint && p2Checkpoint.isHalted
            ? `TIMER PAUSED AT ${p2Checkpoint.haltedAtPct}% · COMPLETE ${p2Checkpoint.batchesRemaining} MORE BATCH${p2Checkpoint.batchesRemaining === 1 ? '' : 'ES'} TO RESUME`
            : `BATCH #${Game.round} CLEARED · COMPLETE BATCHES TO CLEAR CHECKPOINT GATES`;
        } else {
          subtitleEl.innerText = `BATCH #${Game.round} UPLOADED · TAKE A BREATHER`;
        }
      }

      const batchBonus = 150 + Game.round * 25;
      Game.score += batchBonus;
      document.getElementById('hud-score').innerText = Game.score;

      const phaseStatLabel = isPhase1 ? 'INFILTRATION PROGRESS' : 'EXTRACTION REMAINING';
      const phaseStatVal = isPhase1
        ? `${Math.round(adv.state.progress)}% (+${progressGain}%)`
        : `${Math.max(0, Math.ceil(adv.state.progress * (adv.totalExtractionTime / 100)))}s`;

      const gateRowHtml = isExtractionReady
        ? `<div class="summary-row"><span>Extraction Gates</span><span style="color:var(--hd-yellow)">75% · 50% · 25% LOCKS</span></div>`
        : isPhase2
          ? `<div class="summary-row"><span>Extraction Gates</span><span style="color:${p2Checkpoint && p2Checkpoint.isHalted ? 'var(--hd-yellow)' : 'var(--hd-green)'}">${gateNotice}</span></div>`
          : '';

      if (rowsEl) {
        rowsEl.innerHTML = `
          <div class="summary-row"><span>Batch Completed</span><span class="tabular-nums">#${Game.round}</span></div>
          <div class="summary-row"><span>${phaseStatLabel}</span><span class="tabular-nums" style="color:var(--hd-blue)">${phaseStatVal}</span></div>
          ${gateRowHtml}
          <div class="summary-row"><span>Batch Bonus</span><span class="tabular-nums">+${batchBonus}</span></div>
          <div class="summary-row total"><span>TOTAL SCORE</span><span class="tabular-nums">${Game.score.toLocaleString()}</span></div>
        `;
      }
      if (promptEl) {
        promptEl.innerText = isExtractionReady
          ? 'PRESS ANY KEY OR CLICK TO INITIATE EXTRACTION'
          : 'RESTING · PRESS ANY KEY OR CLICK TO DEPLOY NEXT BATCH';
      }

      globalScope.UI.show('summary');
      setTimeout(function () {
        Game.locked = false;
      }, 380);
    },

    showSummary: function () {
      cancelAnimationFrame(Game.frame);
      Game.locked = true;
      Game.summaryType = 'classic';
      globalScope.SFX.stopBGM();

      const summary = globalScope.GameLogic.calculateRoundSummary({
        round: Game.round,
        timerRemaining: Game.timer,
        roundErrors: Game.roundErrors,
        perfectCombo: Game.perfectCombo,
        config: globalScope.GameConfig.GAME_CONFIG
      });

      Game.perfectCombo = summary.nextCombo;
      Game.score += summary.totalAdded;

      const titleEl = document.getElementById('summary-title');
      const subtitleEl = document.getElementById('summary-subtitle');
      const rowsEl = document.getElementById('summary-rows');
      const promptEl = document.getElementById('summary-continue-hint');

      if (titleEl) {
        titleEl.innerText = 'ROUND COMPLETE';
        titleEl.style.color = 'var(--hd-yellow)';
      }
      if (subtitleEl) {
        subtitleEl.innerText = summary.nextCombo > 1
          ? `FLAWLESS STREAK ×${summary.nextCombo} ACTIVE`
          : `ROUND ${Game.round} DEBRIEF`;
      }

      const perfectLabel = summary.nextCombo > 1 ? `Perfect Streak ×${summary.nextCombo}` : 'Perfect Bonus';
      if (rowsEl) {
        rowsEl.innerHTML = `
          <div class="summary-row"><span>Round Clear Bonus</span><span id="sum-round" class="tabular-nums">—</span></div>
          <div class="summary-row"><span>Time Remaining Bonus</span><span id="sum-time" class="tabular-nums">—</span></div>
          <div class="summary-row" style="color:${summary.nextCombo > 1 ? 'var(--hd-yellow)' : 'var(--hd-blue)'};">
            <span>${perfectLabel}</span>
            <span id="sum-perfect" class="tabular-nums">—</span>
          </div>
          <div class="summary-row total"><span>TOTAL SCORE</span><span id="sum-total" class="tabular-nums">—</span></div>
        `;
      }
      if (promptEl) {
        promptEl.innerText = 'PRESS ANY KEY OR CLICK TO CONTINUE';
      }

      globalScope.UI.show('summary');
      globalScope.SFX.summaryMusic();

      const delay = 650;
      setTimeout(function () {
        const el = document.getElementById('sum-round');
        if (el) el.innerText = '+' + summary.roundBonus;
        globalScope.SFX.tally();
      }, delay);

      setTimeout(function () {
        const el = document.getElementById('sum-time');
        if (el) el.innerText = '+' + summary.timeBonus;
        globalScope.SFX.tally();
      }, delay * 2);

      setTimeout(function () {
        const el = document.getElementById('sum-perfect');
        if (el) {
          el.innerHTML = summary.comboExtra > 0
            ? `+${summary.perfectBonus} <span class="combo-extra">(+${summary.comboExtra})</span>`
            : `+${summary.perfectBonus}`;
        }
        if (summary.perfectBonus > 0) globalScope.SFX.tally();
      }, delay * 3);

      setTimeout(function () {
        const el = document.getElementById('sum-total');
        if (el) el.innerText = Game.score.toLocaleString();
        document.getElementById('hud-score').innerText = Game.score;
        globalScope.SFX.ok();
        Game.locked = false;
      }, delay * 4);
    },

    buildQueue: function () {
      const cfg = globalScope.GameConfig;
      let list = [];
      let themeName = 'GENERAL';

      if (Game.mode === 'adventure') {
        if (globalScope.Adventure.state.phase === 2) {
          themeName = 'SURVIVE';
          for (let i = 0; i < 3; i++) {
            const len = 9 + Math.floor(Math.random() * 5);
            const code = [];
            for (let k = 0; k < len; k++) code.push(Math.floor(Math.random() * 4));
            list.push({
              id: 'proc_' + Date.now() + '_' + i,
              name: 'ENCRYPTED SIGNAL',
              code: code,
              img: 'General%20Stratagems/Upload%20Data.svg',
              cat: 'Procedural',
              corrupted: false,
              glitched: false
            });
          }
          return { list, name: themeName };
        }

        const pool = cfg.CLASSIC_DB;
        const count = Math.min(6, 3 + Math.floor(Game.round / 3));
        themeName = 'INFILTRATION';

        for (let i = 0; i < count; i++) {
          const original = pool[Math.floor(Math.random() * pool.length)];
          const strat = {
            ...original,
            code: [...original.code],
            corrupted: false,
            glitched: false
          };

          if (globalScope.Adventure.state.events.includes('JAMMER')) {
            for (let j = strat.code.length - 1; j > 0; j--) {
              const r = Math.floor(Math.random() * (j + 1));
              const t = strat.code[j];
              strat.code[j] = strat.code[r];
              strat.code[r] = t;
            }
          }

          const roll = Math.random();
          if (roll < 0.18) strat.corrupted = true;
          else if (roll < 0.32) strat.glitched = true;

          list.push(strat);
        }
        return { list, name: themeName };
      }

      if (Game.mode === 'custom') {
        const rules = globalScope.Custom.data;
        let pool = [];
        if (rules.themes.length > 0) {
          const theme = rules.themes[Math.floor(Math.random() * rules.themes.length)];
          themeName = theme.name.toUpperCase();
          pool = theme.stratIds.map(function (id) {
            return rules.library.find(function (s) { return s.id === id; });
          }).filter(Boolean);
        }
        if (pool.length === 0) {
          pool = rules.library;
          themeName = 'CUSTOM MIX';
        }
        let count = rules.countStart + Math.floor((Game.round - 1) / rules.countScale);
        if (rules.bossInterval > 0 && Game.round % rules.bossInterval === 0) {
          themeName = 'BOSS WAVE';
          count += 2;
        }
        for (let i = 0; i < count; i++) {
          const isChaos = (Math.random() * 100) < rules.chaosChance;
          if (isChaos && rules.library.length > 0) {
            list.push(rules.library[Math.floor(Math.random() * rules.library.length)]);
          } else if (pool.length > 0) {
            list.push(pool[Math.floor(Math.random() * pool.length)]);
          }
        }
        if (list.length === 0) list = [cfg.CLASSIC_DB[0]];
        return { list, name: themeName };
      }

      const count = Math.min(3 + Math.floor(Game.round / 2), 12);
      const themeDef = cfg.CLASSIC_THEMES[Math.floor(Math.random() * cfg.CLASSIC_THEMES.length)];
      themeName = themeDef.name;
      const themePool = cfg.CLASSIC_DB.filter(themeDef.filter);
      const generalPool = cfg.CLASSIC_DB.filter(function (s) { return s.cat === 'General'; });
      const allPool = cfg.CLASSIC_DB;

      for (let i = 0; i < count; i++) {
        const rand = Math.random();
        if (rand < cfg.GAME_CONFIG.chaosChance) {
          list.push(allPool[Math.floor(Math.random() * allPool.length)]);
        } else if (rand < cfg.GAME_CONFIG.chaosChance + cfg.GAME_CONFIG.generalChance) {
          list.push(generalPool[Math.floor(Math.random() * generalPool.length)]);
        } else {
          list.push(themePool[Math.floor(Math.random() * themePool.length)]);
        }
      }
      return { list, name: themeName };
    },

    continueSummary: function () {
      if (Game.locked) return;
      if (Game.summaryType === 'adventure') {
        globalScope.Adventure.continueAfterBatch();
      } else {
        Game.nextRound();
      }
    },

    input: function (key) {
      if (document.getElementById('scr-summary').classList.contains('active')) {
        if (!Game.locked) Game.continueSummary();
        return;
      }
      if (!document.getElementById('scr-game').classList.contains('active') || Game.locked) return;

      if (Game.mode === 'adventure') {
        globalScope.Adventure.checkInput(key);
        return;
      }
      Game.processStandardInput(key);
    },

    processStandardInput: function (key) {
      const binds = globalScope.SaveSystem.data.keybinds;
      const d = globalScope.GameLogic.resolveDirectionFromKey(key, binds);
      if (d === -1) return;

      const curr = Game.queue[Game.qIdx];
      if (!curr) return;
      const arrs = Game._arrowEls.length ? Game._arrowEls : document.getElementById('arrows-track').children;
      const isCorrupted = Game.mode === 'adventure' && Boolean(curr.corrupted);

      const res = globalScope.GameLogic.evaluateStratagemInput(curr.code, Game.inIdx, d, isCorrupted);

      if (res.matched) {
        globalScope.SFX.input(Game.mode === 'infinicode' ? Game.inIdx % 12 : Game.inIdx);

        if (Game.mode === 'adventure' && curr.glitched) {
          const unlit = [];
          for (let i = 0; i < arrs.length; i++) {
            if (!arrs[i].classList.contains('ok')) unlit.push(arrs[i]);
          }
          if (unlit.length > 0) unlit[Math.floor(Math.random() * unlit.length)].classList.add('ok');
        } else if (arrs[res.expectedIdx]) {
          arrs[res.expectedIdx].classList.remove('next-target');
          arrs[res.expectedIdx].classList.add('ok');
        }

        Game.inIdx = res.nextInIdx;

        // Move the Reverse Input target marker to the next expected rightmost arrow
        if (isCorrupted && !res.completed) {
          const nextIdx = globalScope.GameLogic.getExpectedCodeIndex(curr.code.length, Game.inIdx, true);
          if (arrs[nextIdx]) arrs[nextIdx].classList.add('next-target');
        }

        Game.scrollArrows();

        if (Game.mode === 'infinicode') {
          Game.score += 10;
          document.getElementById('hud-score').innerText = Game.score;
          globalScope.Infinicode.onInputSuccess();
          return;
        }

        if (res.completed) {
          globalScope.SFX.ok();
          let restored = globalScope.GameLogic.calculateTimeRestore(
            curr.code.length,
            Game.round,
            Game.roundErrors === 0
          );
          if (Game.mode !== 'adventure' || globalScope.Adventure.state.phase !== 2) {
            Game.timer = Math.min(100, Game.timer + restored);
          }

          Game.score += 50 + Game.round * 10;
          document.getElementById('hud-score').innerText = Game.score;
          Game.qIdx++;
          Game.inIdx = 0;

          if (Game.mode === 'adventure') {
            if (Game.qIdx >= Game.queue.length) globalScope.Adventure.roundComplete();
            else Game.renderBoard();
          } else if (Game.qIdx >= Game.queue.length) {
            Game.showSummary();
          } else {
            Game.renderBoard();
          }
        }
      } else {
        globalScope.SFX.fail();
        if (Game.mode === 'adventure') globalScope.Adventure.noisePenalty(10);

        Game.locked = true;
        Game.roundErrors++;
        if (arrs[res.expectedIdx]) arrs[res.expectedIdx].classList.add('bad');
        const vp = document.getElementById('arrows-vp');
        if (vp) vp.classList.add('locked-anim');
        setTimeout(function () {
          Game.locked = false;
          if (arrs[res.expectedIdx]) arrs[res.expectedIdx].classList.remove('bad');
          if (vp) vp.classList.remove('locked-anim');
        }, 360);
      }
    },

    renderBoard: function () {
      if (Game.qIdx >= Game.queue.length) return;
      const curr = Game.queue[Game.qIdx];

      const nameEl = document.getElementById('active-name');
      const vp = document.getElementById('arrows-vp');
      const warnArea = document.getElementById('mod-warning-msg');
      const revBanner = document.getElementById('reverse-cue-banner');

      if (nameEl) {
        nameEl.innerText = curr.name;
        nameEl.classList.remove('glitch-text');
      }
      if (vp) vp.classList.remove('is-reverse', 'is-glitched');
      if (warnArea) warnArea.innerText = '';
      if (revBanner) revBanner.style.display = 'none';

      if (Game.mode === 'adventure') {
        if (curr.corrupted) {
          if (vp) vp.classList.add('is-reverse');
          if (revBanner) revBanner.style.display = 'flex';
        } else if (curr.glitched) {
          if (nameEl) nameEl.classList.add('glitch-text');
          if (vp) vp.classList.add('is-glitched');
          if (warnArea) warnArea.innerText = '>> VISUAL SENSORS UNSTABLE <<';
        }
      }

      const categoryIcons = {
        Eagle: '<path d="M12 3L20 15H14V21H10V15H4L12 3Z"/>',
        Orbital: '<circle cx="12" cy="12" r="7"/><path d="M12 2V6M12 18V22M2 12H6M18 12H22"/>',
        Support: '<path d="M4 14H15L19 10H21V15H17L13 19H4V14Z"/>',
        Robotics: '<rect x="6" y="7" width="12" height="10" rx="2"/><circle cx="10" cy="12" r="1.5"/><circle cx="14" cy="12" r="1.5"/>',
        Engineering: '<path d="M12 3L19 7V13C19 17 15.8 20 12 21C8.2 20 5 17 5 13V7L12 3Z"/>',
        Bridge: '<path d="M5 18H19M7 18V10L12 5L17 10V18"/>',
        General: '<polygon points="12,3 15,9 21,10 16.5,14.5 17.5,21 12,17.8 6.5,21 7.5,14.5 3,10 9,9"/>'
      };

      const qBox = document.getElementById('queue-box');
      if (qBox) {
        qBox.innerHTML = '';
        for (let i = Game.qIdx; i < Math.min(Game.qIdx + 5, Game.queue.length); i++) {
          const s = Game.queue[i];
          const slot = document.createElement('div');
          slot.className = i === Game.qIdx ? 'q-slot active' : 'q-slot';

          const fallback = document.createElement('div');
          fallback.className = 'q-fallback';
          const iconPath = categoryIcons[s.cat] || categoryIcons.General;
          fallback.innerHTML = `
            <svg viewBox="0 0 24 24" class="q-fallback-svg" aria-hidden="true">${iconPath}</svg>
            <span>${(s.cat || 'OPS').slice(0, 3).toUpperCase()}</span>
          `;

          const img = document.createElement('img');
          img.className = 'q-icon';
          img.alt = s.name;
          img.referrerPolicy = 'no-referrer';
          img.src = s.img && s.img.startsWith('http') ? s.img : globalScope.GameConfig.BASE_URL + (s.img || '');
          img.onload = function () {
            this.classList.add('is-loaded');
            fallback.style.display = 'none';
          };
          img.onerror = function () {
            this.style.display = 'none';
          };

          slot.appendChild(fallback);
          slot.appendChild(img);
          qBox.appendChild(slot);
        }
      }

      if (Game.inIdx === 0) {
        const track = document.getElementById('arrows-track');
        if (!track) return;
        track.innerHTML = '';
        Game._beltVisualX = 0;
        Game._beltPrunedPx = 0;
        Game._beltTargetX = 0;

        const isLong = curr.code.length > 10;
        if (!isLong) {
          track.style.transition = '';
          track.style.width = '100%';
          track.style.justifyContent = 'center';
          track.style.left = '0px';
          track.style.transform = 'none';
        } else {
          track.style.transition = 'none';
          track.style.width = 'max-content';
          track.style.justifyContent = 'flex-start';
          track.style.left = '0px';
        }

        const frag = document.createDocumentFragment();
        const created = [];
        curr.code.forEach(function (d, idx) {
          const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          const isRevStart = Game.mode === 'adventure' && curr.corrupted && idx === curr.code.length - 1;
          s.setAttribute('class', isRevStart ? 'arrow next-target' : 'arrow');
          s.setAttribute('viewBox', '0 0 24 24');
          const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
          u.setAttribute('href', '#arr-' + d);
          s.appendChild(u);
          frag.appendChild(s);
          created.push(s);
        });
        track.appendChild(frag);
        Game._arrowEls = created;
        Game.scrollArrows(true);
      }
    },

    scrollArrows: function (instant) {
      const curr = Game.queue[Game.qIdx];
      if (!curr || curr.code.length <= 10) return;
      Game._beltTargetX = Game.inIdx * 52 + Game._beltPrunedPx;
      if (instant) {
        Game._beltVisualX = Game._beltTargetX;
        Game.applyConveyorTransform();
      }
    },

    applyConveyorTransform: function () {
      const vp = document.getElementById('arrows-vp');
      const track = document.getElementById('arrows-track');
      if (!track) return;
      const vpWidth = vp && vp.clientWidth ? vp.clientWidth : 680;
      const renderX = globalScope.GameLogic.calculateConveyorRenderX(
        vpWidth,
        Game._beltVisualX,
        Game._beltPrunedPx,
        42
      );
      track.style.left = '0px';
      track.style.transform = `translate3d(${renderX.toFixed(2)}px, 0, 0)`;
    },

    updateConveyorTransform: function (dt) {
      const curr = Game.queue[Game.qIdx];
      if (!curr || curr.code.length <= 10) return;
      const nextVisual = globalScope.GameLogic.stepConveyorVisualScroll(
        Game._beltVisualX,
        Game._beltTargetX,
        dt
      );
      if (nextVisual !== Game._beltVisualX) {
        Game._beltVisualX = nextVisual;
        Game.applyConveyorTransform();
      }
    },

    loop: function (now) {
      if (!document.getElementById('scr-game').classList.contains('active')) return;
      let dt = (now - Game.lastTime) / 1000;
      if (dt > 0.05) dt = 0.05;
      Game.lastTime = now;

      Game.updateConveyorTransform(dt);

      if (Game.mode === 'adventure') {
        globalScope.Adventure.update(now, dt);
        if (globalScope.Adventure.state.phase === 3) return;
        Game.frame = requestAnimationFrame(Game.loop);
        return;
      }

      if (Game.mode === 'infinicode') {
        globalScope.Infinicode.update(dt);
        if (globalScope.Infinicode.active) Game.frame = requestAnimationFrame(Game.loop);
        return;
      }

      let duration = (Game.mode === 'custom' ? globalScope.Custom.data.baseTime : globalScope.GameConfig.GAME_CONFIG.classicTime) - (Game.round * Game.timerRate);
      if (duration < 4) duration = 4;
      Game.timer -= (100 / duration) * dt;

      const bar = document.getElementById('timer-bar');
      if (bar) {
        bar.style.width = Math.max(0, Game.timer).toFixed(2) + '%';
        bar.style.background = Game.timer < 30 ? 'var(--hd-red)' : 'var(--hd-yellow)';
      }

      if (Game.timer <= 0) Game.over('YOU RAN OUT OF TIME');
      else Game.frame = requestAnimationFrame(Game.loop);
    },

    over: function (reason, unlockedInfinicodeNow) {
      cancelAnimationFrame(Game.frame);
      clearTimeout(Game._roundIntroTimeout);
      globalScope.SFX.stopMusic();
      globalScope.SFX.stopBGM();

      if (Game.mode === 'classic') {
        globalScope.SaveSystem.recordClassic(Game.score, Game.round);
      }
      if (Game.mode === 'infinicode') {
        globalScope.Infinicode.stop();
      }

      const isVictory = reason === 'EXTRACTION COMPLETE';
      const screen = document.getElementById('scr-over');
      const title = document.getElementById('over-title');
      const rBox = document.getElementById('fail-reason');

      document.getElementById('final-score').innerText = Game.score.toLocaleString();

      if (isVictory) {
        if (Game.mode === 'adventure') globalScope.SFX.playAdventureVictory();
        else globalScope.SFX.ok();

        title.innerText = 'MISSION ACCOMPLISHED';
        title.style.color = 'var(--hd-yellow)';
        title.style.textShadow = '0 0 20px var(--hd-yellow)';
        rBox.style.color = 'var(--hd-blue)';
        screen.style.background = 'rgba(0, 12, 22, 0.97)';
      } else {
        globalScope.SFX.fail();
        title.innerText = 'MISSION FAILED';
        title.style.color = 'var(--hd-red)';
        title.style.textShadow = 'none';
        rBox.style.color = '#aaa';
        screen.style.background = 'rgba(22, 4, 6, 0.96)';
      }

      if (Game.mode === 'infinicode') {
        globalScope.SaveSystem.recordInfinicode(globalScope.Infinicode.elapsedTime, globalScope.Infinicode.totalInputs);
        const timeStr = globalScope.GameLogic.formatDurationMMSSCS(globalScope.Infinicode.elapsedTime).formatted;
        rBox.innerHTML = `
          <div>${reason}</div>
          <div class="over-stats-card">
            <div class="over-stat-row"><span>TIME SURVIVED</span><strong style="color:var(--hd-yellow);">${timeStr}</strong></div>
            <div class="over-stat-row"><span>TOTAL INPUTS</span><strong style="color:var(--hd-blue);">${globalScope.Infinicode.totalInputs}</strong></div>
          </div>
        `;
      } else if (unlockedInfinicodeNow) {
        rBox.innerHTML = `<div>${reason}</div><div class="unlock-callout">NEW PROTOCOL UNLOCKED: INFINICODE MODE</div>`;
      } else {
        rBox.innerText = reason || 'UNAUTHORIZED TERMINATION';
      }

      globalScope.Adventure.stop();
      globalScope.UI.show('over');
    },

    retry: function () {
      if (Game.mode === 'adventure') Game.initAdventure();
      else if (Game.mode === 'classic') Game.initClassic();
      else if (Game.mode === 'custom') Game.initCustom();
      else Game.initInfinicode();
    },

    pause: function () {
      cancelAnimationFrame(Game.frame);
      const modeNames = {
        classic: 'CLASSIC OPS',
        adventure: 'ADVENTURE OPS',
        custom: 'CUSTOM ARCHITECT',
        infinicode: 'INFINICODE SURVIVAL'
      };
      const pm = document.getElementById('pause-mode-val');
      const pr = document.getElementById('pause-round-val');
      const ps = document.getElementById('pause-score-val');
      if (pm) pm.innerText = modeNames[Game.mode] || 'ACTIVE';
      if (pr) pr.innerText = Game.mode === 'infinicode' ? '∞' : String(Game.round);
      if (ps) ps.innerText = Game.score.toLocaleString();
      globalScope.UI.show('pause');
    },

    resume: function () {
      cancelAnimationFrame(Game.frame);
      globalScope.UI.show('game');
      const curr = Game.queue[Game.qIdx];
      if (curr && curr.code.length > 10) {
        Game.applyConveyorTransform();
      }
      Game.lastTime = performance.now();
      Game.frame = requestAnimationFrame(Game.loop);
    }
  };

  globalScope.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
