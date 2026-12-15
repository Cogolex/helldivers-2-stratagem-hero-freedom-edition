(function (globalScope) {
  'use strict';

  const Adventure = {
    active: false,
    totalExtractionTime: 150,
    progressGainPerRound: 10, // 10% per batch (10 batches to Extraction)
    state: {
      phase: 1,
      progress: 0,
      noise: 0,
      traitor: false,
      events: [],
      highAlertActive: false,
      quietTimer: 0,
      roundsCompletedInPhase2: 0,
      finalBatchPending: false,
      lastRoundTime: 0,
      breachWarning: false,
      lockoutActive: false,
      lockoutType: null,
      lockoutData: null,
      rainTimeout: 0,
      ionTimeout: 0
    },
    timers: { emergency: 0, breach: 0, roundStart: 0, lockoutCooldown: 0 },
    mechanics: { eyeX: 50, eyeV: 1.5, zoneLeft: 40 },
    keys: { up: false, down: false, left: false, right: false },
    _activeCleanup: null,
    _lastSignalTickV: -1,
    _lastSignalTickH: -1,

    init: function () {
      Adventure.stop();
      Adventure.active = true;
      Adventure.state = {
        phase: 1,
        progress: 0,
        noise: 0,
        traitor: false,
        events: [],
        highAlertActive: false,
        quietTimer: 0,
        roundsCompletedInPhase2: 0,
        finalBatchPending: false,
        lastRoundTime: performance.now(),
        breachWarning: false,
        lockoutActive: false,
        lockoutType: null,
        lockoutData: null,
        rainTimeout: 0,
        ionTimeout: 0
      };
      Adventure.keys = { up: false, down: false, left: false, right: false };
      Adventure.mechanics = { eyeX: 50, eyeV: 1.5, zoneLeft: 40 };

      const layer = document.getElementById('adv-layer');
      if (layer) layer.style.display = 'flex';
      const timerBar = document.getElementById('timer-bar');
      if (timerBar) timerBar.style.display = 'none';

      const progTrack = document.getElementById('adv-progress-track');
      if (progTrack) progTrack.classList.remove('is-halted', 'is-final-ready');
      const progBar = document.getElementById('adv-progress-bar');
      if (progBar) {
        progBar.style.width = '0%';
        progBar.style.background = 'var(--hd-blue)';
        progBar.classList.remove('is-halted', 'is-final-ready');
      }
      const p2Gates = document.getElementById('adv-p2-gates');
      if (p2Gates) p2Gates.style.display = 'none';
      const cpLbl = document.getElementById('adv-checkpoint-lbl');
      if (cpLbl) {
        cpLbl.textContent = '';
        cpLbl.classList.remove('is-halted');
      }
      const phaseLbl = document.getElementById('adv-phase-lbl');
      if (phaseLbl) {
        phaseLbl.innerText = 'PHASE 1: INFILTRATION · 0%';
        phaseLbl.style.color = 'var(--hd-blue)';
      }

      Adventure.buildStealthHUD();
      Adventure.randomizeZone();
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setTheme('cyan');
    },

    buildStealthHUD: function () {
      const hud = document.getElementById('adv-stealth-hud');
      if (!hud) return;
      const suppressKey = globalScope.GameLogic.formatKeyLabel(
        globalScope.SaveSystem.data.keybinds.suppress
      );

      hud.innerHTML = `
        <div class="stealth-header-row">
          <span class="stealth-tag">PATROL ALERTNESS</span>
          <span class="stealth-hint">PRESS [${suppressKey}] IN ZONE TO SUPPRESS NOISE</span>
        </div>
        <div id="adv-noise-track"><div id="adv-noise-fill"></div></div>
        <div id="qte-track">
          <div class="qte-zone"></div>
          <div id="stealth-eye"></div>
        </div>
      `;
    },

    stop: function () {
      Adventure.active = false;
      Adventure.state.highAlertActive = false;
      Adventure.state.lockoutActive = false;
      Adventure.cleanupDrag();

      const layer = document.getElementById('adv-layer');
      if (layer) layer.style.display = 'none';
      const timer = document.getElementById('timer-bar');
      if (timer) {
        timer.style.display = 'block';
        timer.style.width = '100%';
      }
      const screen = document.querySelector('.screen-container');
      if (screen) screen.classList.remove('terminal-blur', 'traitor-anim');
      const track = document.getElementById('arrows-track');
      if (track) track.classList.remove('jammer-vibrate', 'ion-storm');
      const stealth = document.getElementById('adv-stealth-hud');
      if (stealth) stealth.style.display = 'none';
      const emerg = document.getElementById('adv-emergency');
      if (emerg) emerg.style.display = 'none';
      const evText = document.getElementById('adv-events');
      if (evText) evText.innerHTML = '';
      const p2Gates = document.getElementById('adv-p2-gates');
      if (p2Gates) p2Gates.style.display = 'none';
      const progTrack = document.getElementById('adv-progress-track');
      if (progTrack) progTrack.classList.remove('is-halted', 'is-final-ready');
      const progBar = document.getElementById('adv-progress-bar');
      if (progBar) progBar.classList.remove('is-halted', 'is-final-ready');
      const cpLbl = document.getElementById('adv-checkpoint-lbl');
      if (cpLbl) {
        cpLbl.textContent = '';
        cpLbl.classList.remove('is-halted');
      }
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setRain(false);
    },

    cleanupDrag: function () {
      if (typeof Adventure._activeCleanup === 'function') {
        Adventure._activeCleanup();
        Adventure._activeCleanup = null;
      }
    },

    prepareBatch: function () {
      Adventure.clearVisuals();
      const topProg = document.querySelector('#adv-layer .adv-top-progress');
      if (topProg) topProg.style.display = 'block';
      const evEl = document.getElementById('adv-events');
      if (evEl) evEl.style.display = 'flex';
      Adventure.state.lastRoundTime = performance.now();
      Adventure.state.breachWarning = false;
      Adventure.timers.roundStart = performance.now() + 1800;

      if (Adventure.state.phase === 1.5) return;

      if (Adventure.state.phase === 1) {
        if (!Adventure.state.highAlertActive && Math.random() < 0.35) {
          Adventure.state.highAlertActive = true;
          Adventure.state.noise = 0;
          Adventure.state.quietTimer = 0;
        }
      } else if (Adventure.state.phase === 2) {
        Adventure.state.highAlertActive = true;
      }

      Adventure.timers.breach = performance.now() + 30000;
      const stealthHud = document.getElementById('adv-stealth-hud');
      if (stealthHud) stealthHud.style.display = 'none';
      Adventure.updateHUD();
    },

    update: function (now, dt) {
      if (!Adventure.active || globalScope.Game.locked) return;
      const hud = document.getElementById('adv-stealth-hud');

      // Ion Storm cleanup
      if (Adventure.state.events.includes('ION STORM') && Adventure.state.ionTimeout > 0 && now > Adventure.state.ionTimeout) {
        Adventure.removeEvent('ION STORM');
        const track = document.getElementById('arrows-track');
        if (track) track.classList.remove('ion-storm');
        Adventure.state.ionTimeout = 0;
      }

      // Heavy Rain cleanup
      if (Adventure.state.events.includes('HEAVY RAIN') && Adventure.state.rainTimeout > 0 && now > Adventure.state.rainTimeout) {
        Adventure.removeEvent('HEAVY RAIN');
        const screen = document.querySelector('.screen-container');
        if (screen) screen.classList.remove('terminal-blur');
        if (globalScope.BackgroundFX) globalScope.BackgroundFX.setRain(false);
        Adventure.state.rainTimeout = 0;
      }

      // Lockout Minigame Updates
      if (Adventure.state.lockoutActive) {
        if (Adventure.state.lockoutType === 'grid') {
          const data = Adventure.state.lockoutData;
          let dx = 0;
          let dy = 0;
          const speed = 64;
          if (Adventure.keys.up) dy -= 1;
          if (Adventure.keys.down) dy += 1;
          if (Adventure.keys.left) dx -= 1;
          if (Adventure.keys.right) dx += 1;

          if (dx !== 0 || dy !== 0) {
            const len = Math.sqrt(dx * dx + dy * dy);
            dx /= len;
            dy /= len;
            data.cursor.x = Math.max(2, Math.min(98, data.cursor.x + dx * speed * dt));
            data.cursor.y = Math.max(2, Math.min(98, data.cursor.y + dy * speed * dt));
            const curElem = document.getElementById('grid-cursor');
            if (curElem) {
              curElem.style.left = data.cursor.x + '%';
              curElem.style.top = data.cursor.y + '%';
            }
            const coordEl = document.getElementById('grid-coords');
            if (coordEl) {
              coordEl.textContent = `X:${Math.round(data.cursor.x)} · Y:${Math.round(data.cursor.y)}`;
            }
          }

          const cellSize = 100 / 6;
          const minX = data.target.col * cellSize;
          const maxX = minX + cellSize;
          const minY = data.target.row * cellSize;
          const maxY = minY + cellSize;
          const fill = document.getElementById('grid-hold-fill');

          if (data.cursor.x >= minX && data.cursor.x <= maxX && data.cursor.y >= minY && data.cursor.y <= maxY) {
            data.timer += dt;
            const pct = Math.min(100, (data.timer / 1.15) * 100);
            if (fill) fill.style.width = pct + '%';
            if (data.timer >= 1.15) Adventure.enableUpload();
          } else {
            data.timer = Math.max(0, data.timer - dt * 1.5);
            if (fill) fill.style.width = Math.min(100, (data.timer / 1.15) * 100) + '%';
          }
        } else if (Adventure.state.lockoutType === 'signal') {
          const data = Adventure.state.lockoutData;
          const adjustSpeed = 28;
          let moved = false;

          if (Adventure.keys.up) { data.valV = Math.min(100, data.valV + adjustSpeed * dt); moved = true; }
          if (Adventure.keys.down) { data.valV = Math.max(0, data.valV - adjustSpeed * dt); moved = true; }
          if (Adventure.keys.right) { data.valH = Math.min(100, data.valH + adjustSpeed * dt); moved = true; }
          if (Adventure.keys.left) { data.valH = Math.max(0, data.valH - adjustSpeed * dt); moved = true; }

          if (moved) {
            Adventure.updateSignalUI(true);
          }

          const res = globalScope.GameLogic.calculateSignalMatch(data);
          const fill = document.getElementById('sig-fill');
          if (res.isLocked) {
            data.timer += dt;
            if (fill) fill.classList.add('locked');
            if (data.timer >= 0.65) Adventure.enableUpload();
          } else {
            data.timer = 0;
            if (fill) fill.classList.remove('locked');
          }
        }
      }

      // High Alert Stealth Loop
      if (Adventure.state.highAlertActive) {
        if (hud) hud.style.display = (!Adventure.state.lockoutActive) ? 'flex' : 'none';
        const increaseRate = Adventure.state.phase === 2 ? 4.8 : 3.4;
        Adventure.state.noise = Math.min(100, Adventure.state.noise + increaseRate * dt);
        if (Adventure.state.noise >= 100) {
          globalScope.Game.over('DETECTED BY AUTOMATON PATROL');
          return;
        }

        Adventure.mechanics.eyeX += Adventure.mechanics.eyeV * (dt * 60);
        if (Adventure.mechanics.eyeX >= 94) {
          Adventure.mechanics.eyeX = 94;
          Adventure.mechanics.eyeV = -Math.abs(Adventure.mechanics.eyeV);
        } else if (Adventure.mechanics.eyeX <= 0) {
          Adventure.mechanics.eyeX = 0;
          Adventure.mechanics.eyeV = Math.abs(Adventure.mechanics.eyeV);
        }

        const eyeElem = document.getElementById('stealth-eye');
        if (eyeElem) eyeElem.style.left = Adventure.mechanics.eyeX + '%';

        if (Adventure.state.noise < 10) Adventure.state.quietTimer += dt;
        else Adventure.state.quietTimer = 0;

        if (Adventure.state.phase === 1 && Adventure.state.quietTimer >= 10) {
          globalScope.SFX.ok();
          Adventure.state.highAlertActive = false;
          if (hud) hud.style.display = 'none';
          Adventure.removeEvent('HIGH ALERT');
        }

        const mainFill = document.getElementById('adv-noise-fill');
        if (mainFill) mainFill.style.width = Adventure.state.noise + '%';
        const lockoutFill = document.getElementById('lockout-noise-fill');
        if (lockoutFill) lockoutFill.style.width = Adventure.state.noise + '%';

        const hint = document.querySelector('.stealth-hint');
        if (hint && Adventure.state.phase === 1) {
          const suppressKey = globalScope.GameLogic.formatKeyLabel(globalScope.SaveSystem.data.keybinds.suppress);
          if (Adventure.state.noise < 10) {
            const left = Math.max(0, 10 - Adventure.state.quietTimer);
            hint.innerText = `HOLD SILENCE: ${left.toFixed(1)}s`;
            hint.style.color = 'var(--hd-blue)';
          } else {
            hint.innerText = `PRESS [${suppressKey}] IN ZONE TO SUPPRESS NOISE`;
            hint.style.color = '#9bb8cc';
          }
        }
      } else if (hud) {
        hud.style.display = 'none';
      }

      // Random Events
      if (now > Adventure.timers.roundStart && !Adventure.state.lockoutActive) {
        if (now > Adventure.timers.lockoutCooldown && Math.random() < 0.0018) {
          Adventure.triggerLockout();
        }
        if (Adventure.state.phase === 1 && Math.random() < 0.0009) {
          const types = ['HEAVY RAIN', 'ION STORM', 'JAMMER'];
          const t = types[Math.floor(Math.random() * types.length)];
          if (!Adventure.state.events.includes(t)) Adventure.triggerEvent(t);
        }
      }

      // Data Breach
      if (Adventure.state.phase === 1 && !Adventure.state.breachWarning) {
        if (now - Adventure.state.lastRoundTime > 30000) {
          Adventure.state.breachWarning = true;
          Adventure.triggerEvent('DATA BREACH');
          globalScope.SFX.fail();
        }
      }
      if (Adventure.state.breachWarning) {
        Adventure.state.progress = Math.max(0, Adventure.state.progress - dt);
        const bar = document.getElementById('adv-progress-bar');
        if (bar) bar.style.width = Adventure.state.progress + '%';
      }

      // Phase 2 Extraction Timer
      if (Adventure.state.phase === 2 && !Adventure.state.lockoutActive) {
        const p = Adventure.state.progress;
        const r = Adventure.state.roundsCompletedInPhase2;
        const cp = globalScope.GameLogic.getPhase2CheckpointStatus(p, r);
        const phaseLbl = document.getElementById('adv-phase-lbl');
        const cpLbl = document.getElementById('adv-checkpoint-lbl');
        const progTrack = document.getElementById('adv-progress-track');
        const progBar = document.getElementById('adv-progress-bar');

        if (!cp.isHalted && !Adventure.state.finalBatchPending) {
          const drainRate = 100 / Adventure.totalExtractionTime;
          Adventure.state.progress = Math.max(0, Adventure.state.progress - drainRate * dt);
        }

        if (Adventure.state.progress <= 0) {
          Adventure.state.progress = 0;
          Adventure.state.finalBatchPending = true;
        }

        const isFinalPending = Adventure.state.finalBatchPending || Adventure.state.progress <= 0;
        const cpNow = globalScope.GameLogic.getPhase2CheckpointStatus(Adventure.state.progress, r);

        if (progTrack) {
          progTrack.classList.toggle('is-halted', cpNow.isHalted && !isFinalPending);
          progTrack.classList.toggle('is-final-ready', isFinalPending);
        }
        if (progBar) {
          progBar.classList.toggle('is-halted', cpNow.isHalted && !isFinalPending);
          progBar.classList.toggle('is-final-ready', isFinalPending);
          progBar.style.width = Math.max(0, Adventure.state.progress) + '%';
        }

        if (cpLbl) {
          cpLbl.classList.toggle('is-halted', cpNow.isHalted || isFinalPending);
          if (isFinalPending) {
            cpLbl.textContent = 'FINAL BATCH · COMPLETE TO EXTRACT';
          } else if (cpNow.isHalted) {
            cpLbl.textContent = `GATE ${cpNow.haltedAtPct}% LOCKED · ${cpNow.batchesCompleted}/${cpNow.requiredBatches} BATCHES`;
          } else if (cpNow.nextCheckpointPct > 0) {
            cpLbl.textContent = cpNow.batchesRemaining === 0
              ? `GATE ${cpNow.nextCheckpointPct}% UNLOCKED ✓`
              : `NEXT GATE ${cpNow.nextCheckpointPct}% · ${cpNow.batchesCompleted}/${cpNow.requiredBatches} BATCHES`;
          } else {
            cpLbl.textContent = 'ALL GATES CLEARED · FINISH BATCH AT 0s';
          }
        }

        if (phaseLbl) {
          if (isFinalPending) {
            phaseLbl.innerHTML = '<span class="blink-anim" style="color:var(--hd-yellow);">TIMER AT 0s · COMPLETE CURRENT BATCH TO EXTRACT!</span>';
          } else if (cpNow.isHalted) {
            const rem = cpNow.batchesRemaining;
            phaseLbl.innerHTML = `<span class="blink-anim" style="color:var(--hd-yellow);">TIMER HALTED AT ${cpNow.haltedAtPct}% · COMPLETE ${rem} MORE BATCH${rem === 1 ? '' : 'ES'} TO CONTINUE</span>`;
          } else {
            const secondsRemaining = Math.max(0, Math.ceil(Adventure.state.progress * (Adventure.totalExtractionTime / 100)));
            phaseLbl.style.color = 'var(--hd-red)';
            phaseLbl.innerText = `PHASE 2: EXTRACTION · ${secondsRemaining}s`;
          }
        }
      }
    },

    noisePenalty: function (amount) {
      if (Adventure.active && Adventure.state.highAlertActive) {
        Adventure.state.noise = Math.min(100, Adventure.state.noise + amount);
      }
    },

    checkInput: function (key) {
      const binds = globalScope.SaveSystem.data.keybinds;
      const dir = globalScope.GameLogic.resolveDirectionFromKey(key, binds);

      if (Adventure.state.lockoutActive) {
        if (Adventure.state.lockoutType === 'captcha') {
          const data = Adventure.state.lockoutData;
          let changed = false;
          if (dir === globalScope.GameConfig.LEFT) {
            data.activeCol = (data.activeCol - 1 + 5) % 5;
            globalScope.SFX.tally();
            changed = true;
          } else if (dir === globalScope.GameConfig.RIGHT) {
            data.activeCol = (data.activeCol + 1) % 5;
            globalScope.SFX.tally();
            changed = true;
          } else if (dir === globalScope.GameConfig.UP) {
            data.playerState[data.activeCol] = (data.playerState[data.activeCol] - 1 + 7) % 7;
            globalScope.SFX.playTone(270, 'square', 0.05, -50, globalScope.SFX.sfxBus, 0.25);
            changed = true;
          } else if (dir === globalScope.GameConfig.DOWN) {
            data.playerState[data.activeCol] = (data.playerState[data.activeCol] + 1) % 7;
            globalScope.SFX.playTone(210, 'square', 0.05, 50, globalScope.SFX.sfxBus, 0.25);
            changed = true;
          }
          if (changed) Adventure.updateCaptchaUI();
          return;
        }

        if (dir === globalScope.GameConfig.UP) Adventure.keys.up = true;
        else if (dir === globalScope.GameConfig.DOWN) Adventure.keys.down = true;
        else if (dir === globalScope.GameConfig.LEFT) Adventure.keys.left = true;
        else if (dir === globalScope.GameConfig.RIGHT) Adventure.keys.right = true;

        if (Adventure.state.lockoutType === 'arrows' && dir !== -1) {
          const target = Adventure.state.lockoutData.code[Adventure.state.lockoutData.idx];
          const pads = document.getElementById('lockout-arrows').children;
          if (dir === target) {
            const pad = pads[Adventure.state.lockoutData.idx];
            if (pad) {
              pad.classList.add('active');
              const svg = pad.querySelector('.mini-arrow');
              if (svg) svg.classList.add('active');
            }
            Adventure.state.lockoutData.idx++;
            globalScope.SFX.input(Adventure.state.lockoutData.idx);
            if (Adventure.state.lockoutData.idx >= Adventure.state.lockoutData.code.length) {
              Adventure.enableUpload();
            }
          } else {
            globalScope.SFX.fail();
          }
        }
        return;
      }

      // Stealth pulse key (Space by default)
      if (globalScope.GameLogic.isActionKey(key, 'suppress', binds)) {
        if (Adventure.state.highAlertActive && !Adventure.state.lockoutActive) {
          const zoneL = Adventure.mechanics.zoneLeft;
          const zoneR = zoneL + 15;
          const track = document.getElementById('qte-track');
          if (Adventure.mechanics.eyeX >= zoneL && Adventure.mechanics.eyeX <= zoneR) {
            Adventure.state.noise = Math.max(0, Adventure.state.noise - 16);
            if (Adventure.state.phase === 1) {
              Adventure.state.quietTimer = Math.min(10, Adventure.state.quietTimer + 1.0);
            }
            globalScope.SFX.ok();
            if (track) {
              track.style.boxShadow = '0 0 20px var(--hd-blue)';
              setTimeout(function () { track.style.boxShadow = 'none'; }, 200);
            }
            Adventure.randomizeZone();
            const sign = Adventure.mechanics.eyeV > 0 ? 1 : -1;
            Adventure.mechanics.eyeV = (1.1 + Math.random() * 1.3) * sign;
          } else {
            Adventure.state.noise = Math.min(100, Adventure.state.noise + 10);
            globalScope.SFX.fail();
          }
        }
        return;
      }

      if (dir !== -1) {
        Adventure.noisePenalty(1.8);
      }
      globalScope.Game.processStandardInput(key);
    },

    handleKeyUp: function (key) {
      const binds = globalScope.SaveSystem.data.keybinds;
      const dir = globalScope.GameLogic.resolveDirectionFromKey(key, binds);
      if (dir === globalScope.GameConfig.UP) Adventure.keys.up = false;
      else if (dir === globalScope.GameConfig.DOWN) Adventure.keys.down = false;
      else if (dir === globalScope.GameConfig.LEFT) Adventure.keys.left = false;
      else if (dir === globalScope.GameConfig.RIGHT) Adventure.keys.right = false;
    },

    roundComplete: function () {
      Adventure.state.breachWarning = false;
      Adventure.removeEvent('DATA BREACH');

      if (Adventure.state.phase === 1.5) {
        globalScope.SFX.ok();
        Adventure.startPhase2();
        return;
      }

      const Game = globalScope.Game;
      let gain = 0;

      if (Adventure.state.phase === 1) {
        gain = Adventure.state.traitor ? 0 : Adventure.progressGainPerRound;
        Adventure.state.progress = Math.min(100, Adventure.state.progress + gain);
        const progBar = document.getElementById('adv-progress-bar');
        if (progBar) progBar.style.width = Adventure.state.progress + '%';
        const phaseLbl = document.getElementById('adv-phase-lbl');
        if (phaseLbl) phaseLbl.innerText = `PHASE 1: INFILTRATION · ${Math.round(Adventure.state.progress)}%`;
      } else if (Adventure.state.phase === 2) {
        Adventure.state.roundsCompletedInPhase2++;
        Adventure.updateGateTicks();
        if (Adventure.state.finalBatchPending || globalScope.GameLogic.shouldCompletePhase2Extraction(Adventure.state.progress, true)) {
          Adventure.state.progress = 0;
          Adventure.state.finalBatchPending = false;
          Adventure.state.phase = 3;
          Game.score += 5000;
          const unlockedNow = globalScope.SaveSystem.unlockInfinicode();
          Adventure.stop();
          Game.over('EXTRACTION COMPLETE', unlockedNow);
          return;
        }
      }

      const stealthHud = document.getElementById('adv-stealth-hud');
      if (stealthHud) stealthHud.style.display = 'none';
      const evEl = document.getElementById('adv-events');
      if (evEl) evEl.style.display = 'none';

      // Show "BATCH COMPLETED!" rest screen so player can rest between batches in both Phase 1 & Phase 2
      Game.showAdventureBatchComplete(gain);
    },

    updateGateTicks: function () {
      const r = Adventure.state.roundsCompletedInPhase2;
      const gates = document.querySelectorAll('#adv-p2-gates .adv-gate-tick');
      gates.forEach(function (tick) {
        const pct = Number(tick.getAttribute('data-pct'));
        const req = pct === 75 ? 2 : pct === 50 ? 4 : 6;
        tick.classList.toggle('is-cleared', r >= req);
      });
    },

    continueAfterBatch: function () {
      const Game = globalScope.Game;
      if (Adventure.state.phase === 1 && Adventure.state.progress >= 100) {
        Adventure.state.phase = 1.5;
        Game.round++;
        Game.queue = [{
          name: 'INITIATE EXTRACTION',
          code: [
            globalScope.GameConfig.UP, globalScope.GameConfig.DOWN,
            globalScope.GameConfig.RIGHT, globalScope.GameConfig.LEFT,
            globalScope.GameConfig.UP, globalScope.GameConfig.UP,
            globalScope.GameConfig.DOWN, globalScope.GameConfig.DOWN,
            globalScope.GameConfig.RIGHT, globalScope.GameConfig.LEFT
          ],
          img: 'General%20Stratagems/Reinforce.svg',
          cat: 'General',
          corrupted: false,
          glitched: false
        }];
        Game.qIdx = 0;
        Game.inIdx = 0;
        Game.locked = false;
        document.getElementById('hud-round').innerText = Game.round;
        document.getElementById('hud-theme').innerText = 'EXTRACTION BEACON';
        globalScope.UI.show('game');
        Game.renderBoard();
        cancelAnimationFrame(Game.frame);
        Game.lastTime = performance.now();
        Game.frame = requestAnimationFrame(Game.loop);
      } else {
        Game.nextRound();
      }
    },

    startPhase2: function () {
      Adventure.state.phase = 2;
      Adventure.state.progress = 100;
      Adventure.state.roundsCompletedInPhase2 = 0;
      Adventure.state.finalBatchPending = false;
      Adventure.clearVisuals();

      globalScope.SFX.stopBGM();
      globalScope.SFX.playBGM('adventure', 2);
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setTheme('red');

      const phaseLbl = document.getElementById('adv-phase-lbl');
      if (phaseLbl) {
        phaseLbl.innerText = 'PHASE 2: EXTRACTION · SURVIVE';
        phaseLbl.style.color = 'var(--hd-red)';
      }
      const p2Gates = document.getElementById('adv-p2-gates');
      if (p2Gates) p2Gates.style.display = 'block';
      Adventure.updateGateTicks();
      const cpLbl = document.getElementById('adv-checkpoint-lbl');
      if (cpLbl) {
        cpLbl.textContent = 'NEXT GATE 75% · 0/2 BATCHES';
        cpLbl.classList.remove('is-halted');
      }
      const progTrack = document.getElementById('adv-progress-track');
      if (progTrack) progTrack.classList.remove('is-halted', 'is-final-ready');
      const progBar = document.getElementById('adv-progress-bar');
      if (progBar) {
        progBar.style.width = '100%';
        progBar.style.background = 'var(--hd-yellow)';
        progBar.classList.remove('is-halted', 'is-final-ready');
      }

      globalScope.SFX.round();
      globalScope.Game.nextRound();
    },

    clearVisuals: function () {
      Adventure.state.events = [];
      const t = document.getElementById('arrows-track');
      if (t) t.classList.remove('jammer-vibrate', 'ion-storm');
      const screen = document.querySelector('.screen-container');
      if (screen) screen.classList.remove('terminal-blur');
      const evEl = document.getElementById('adv-events');
      if (evEl) evEl.innerHTML = '';
      if (globalScope.BackgroundFX) globalScope.BackgroundFX.setRain(false);
    },

    removeEvent: function (name) {
      const idx = Adventure.state.events.indexOf(name);
      if (idx > -1) {
        Adventure.state.events.splice(idx, 1);
        Adventure.renderEvents();
      }
    },

    renderEvents: function () {
      const el = document.getElementById('adv-events');
      if (!el) return;
      el.innerHTML = Adventure.state.events.map(function (e) {
        return `<span class="adv-event-badge">${e}</span>`;
      }).join('');
    },

    triggerEvent: function (name) {
      if (Adventure.state.events.includes(name)) return;
      Adventure.state.events.push(name);
      Adventure.renderEvents();

      const arrows = document.getElementById('arrows-track');
      const screen = document.querySelector('.screen-container');
      const now = performance.now();

      if (name === 'JAMMER') {
        if (arrows) arrows.classList.add('jammer-vibrate');
        Adventure.scrambleQueue();
      } else if (name === 'ION STORM') {
        if (arrows) arrows.classList.add('ion-storm');
        Adventure.state.ionTimeout = now + 18000;
      } else if (name === 'HEAVY RAIN') {
        if (screen) screen.classList.add('terminal-blur');
        if (globalScope.BackgroundFX) globalScope.BackgroundFX.setRain(true);
        Adventure.state.rainTimeout = now + (10000 + Math.random() * 5000);
      }
    },

    scrambleQueue: function () {
      const Game = globalScope.Game;
      for (let i = Game.qIdx; i < Game.queue.length; i++) {
        const s = Game.queue[i];
        for (let j = s.code.length - 1; j > 0; j--) {
          const r = Math.floor(Math.random() * (j + 1));
          const tmp = s.code[j];
          s.code[j] = s.code[r];
          s.code[r] = tmp;
        }
      }
      Game.inIdx = 0;
      Game.renderBoard();
    },

    updateHUD: function () {
      const hud = document.getElementById('adv-stealth-hud');
      if (!hud) return;
      if (Adventure.state.highAlertActive && !Adventure.state.lockoutActive) {
        const gameScreen = document.getElementById('scr-game');
        const isPlaying = gameScreen && gameScreen.classList.contains('active');
        hud.style.display = isPlaying ? 'flex' : 'none';
        if (!Adventure.state.events.includes('HIGH ALERT')) {
          Adventure.triggerEvent('HIGH ALERT');
        }
        Adventure.randomizeZone();
      } else {
        hud.style.display = 'none';
      }
    },

    randomizeZone: function () {
      const newLeft = 8 + Math.floor(Math.random() * 72);
      Adventure.mechanics.zoneLeft = newLeft;
      const zone = document.querySelector('.qte-zone');
      if (zone) zone.style.left = newLeft + '%';
    },

    updateCaptchaUI: function () {
      const data = Adventure.state.lockoutData;
      const playerGrid = document.getElementById('captcha-player-grid');
      if (!data || !playerGrid) return;
      const playerCells = playerGrid.children;
      const btn = document.getElementById('btn-upload');

      for (let i = 0; i < 5; i++) {
        const cell = playerCells[i];
        const symbolIdx = data.playerState[i];

        cell.classList.toggle('active', i === data.activeCol);
        const pathEl = cell.querySelector('path');
        if (pathEl) pathEl.setAttribute('d', globalScope.GameConfig.CAPTCHA_SYMBOLS[symbolIdx].path);
      }

      // Highlight only the active input symbol position in the order reference strip (no target hint)
      const activeSource = data.playerState[data.activeCol];
      const cycleItems = document.querySelectorAll('.captcha-cycle-item');
      cycleItems.forEach(function (item, idx) {
        item.classList.toggle('is-source', idx === activeSource);
      });

      let isCorrect = true;
      for (let i = 0; i < 5; i++) {
        if (data.playerState[i] !== data.targetState[i]) {
          isCorrect = false;
          break;
        }
      }

      if (isCorrect) {
        Adventure.enableUpload();
      } else if (btn) {
        btn.disabled = true;
        btn.classList.remove('ready');
      }
    },

    updateSignalUI: function (playTactileSound) {
      const data = Adventure.state.lockoutData;
      if (!data) return;

      const vFill = document.getElementById('guide-v-fill');
      const vThumb = document.getElementById('guide-v-thumb');
      const vReadout = document.getElementById('guide-v-readout');
      const hFill = document.getElementById('guide-h-fill');
      const hThumb = document.getElementById('guide-h-thumb');
      const hReadout = document.getElementById('guide-h-readout');

      if (vFill) vFill.style.height = data.valV.toFixed(1) + '%';
      if (vThumb) vThumb.style.bottom = data.valV.toFixed(1) + '%';
      if (vReadout) vReadout.textContent = Math.round(data.valV) + ' Hz';

      if (hFill) hFill.style.width = data.valH.toFixed(1) + '%';
      if (hThumb) hThumb.style.left = data.valH.toFixed(1) + '%';
      if (hReadout) hReadout.textContent = Math.round(data.valH) + '°';

      const res = globalScope.GameLogic.calculateSignalMatch(data);
      const sigFill = document.getElementById('sig-fill');
      const sigVal = document.getElementById('sig-val');
      if (sigFill) sigFill.style.width = res.signalPct.toFixed(1) + '%';
      if (sigVal) {
        sigVal.textContent = Math.floor(res.signalPct) + '%';
        sigVal.classList.toggle('is-locked', res.isLocked);
      }

      // Live dual-wave oscilloscope SVG update
      const wavePlayer = document.getElementById('sig-wave-player');
      const waveTarget = document.getElementById('sig-wave-target');
      if (wavePlayer && waveTarget) {
        const buildWave = function (ampVal, phaseVal) {
          const amp = 6 + (ampVal / 100) * 14;
          const phase = (phaseVal / 100) * Math.PI * 2.5;
          let d = '';
          for (let x = 0; x <= 220; x += 6) {
            const y = 24 + Math.sin((x / 220) * Math.PI * 4 + phase) * amp;
            d += (x === 0 ? 'M ' : ' L ') + x + ' ' + y.toFixed(1);
          }
          return d;
        };
        waveTarget.setAttribute('d', buildWave(data.targetV, data.targetH));
        wavePlayer.setAttribute('d', buildWave(data.valV, data.valH));
        wavePlayer.style.stroke = res.isLocked ? 'var(--hd-green)' : 'var(--hd-blue)';
      }

      if (playTactileSound && globalScope.SFX) {
        const stepV = Math.round(data.valV / 2.5);
        const stepH = Math.round(data.valH / 2.5);
        if (stepV !== Adventure._lastSignalTickV || stepH !== Adventure._lastSignalTickH) {
          Adventure._lastSignalTickV = stepV;
          Adventure._lastSignalTickH = stepH;
          globalScope.SFX.sliderTick((data.valV + data.valH) / 200);
        }
      }
    },

    triggerLockout: function (forcedType) {
      Adventure.cleanupDrag();
      Adventure.state.lockoutActive = true;
      Adventure.keys = { up: false, down: false, left: false, right: false };

      const overlay = document.getElementById('adv-emergency');
      const container = document.getElementById('lockout-content');
      const btn = document.getElementById('btn-upload');
      const instr = document.getElementById('lockout-instr');
      if (!overlay || !container || !btn || !instr) return;

      overlay.style.display = 'flex';
      btn.disabled = true;
      btn.classList.remove('ready');
      btn.innerText = 'UPLOAD PACKET';
      container.innerHTML = '';

      const noiseBox = document.createElement('div');
      noiseBox.className = 'lockout-noise-wrap';
      noiseBox.innerHTML = `
        <div class="lockout-noise-label">DETECTION PROXIMITY</div>
        <div class="lockout-noise-bar"><div id="lockout-noise-fill" class="lockout-noise-fill" style="width:${Adventure.state.noise}%"></div></div>
      `;
      container.appendChild(noiseBox);

      const types = ['click', 'slide', 'arrows', 'type', 'grid', 'signal', 'captcha', 'satellite'];
      const type = forcedType && types.includes(forcedType)
        ? forcedType
        : types[Math.floor(Math.random() * types.length)];
      Adventure.state.lockoutType = type;

      const binds = globalScope.SaveSystem.data.keybinds;
      const kUp = globalScope.GameLogic.formatKeyLabel(binds.up);
      const kDown = globalScope.GameLogic.formatKeyLabel(binds.down);
      const kLeft = globalScope.GameLogic.formatKeyLabel(binds.left);
      const kRight = globalScope.GameLogic.formatKeyLabel(binds.right);

      if (type === 'click') {
        instr.innerText = 'MANUAL OVERRIDE: ACTIVATE ALL 5 RELAY NODES';
        let activeNodes = 0;
        const wrap = document.createElement('div');
        wrap.className = 'nodes-rack';
        for (let i = 0; i < 5; i++) {
          const d = document.createElement('button');
          d.type = 'button';
          d.className = 'data-node';
          d.innerHTML = `<span class="node-id">N-0${i + 1}</span><span class="node-core"></span>`;
          d.onclick = function () {
            if (this.classList.contains('active')) return;
            this.classList.add('active');
            globalScope.SFX.tally();
            activeNodes++;
            if (activeNodes === 5) Adventure.enableUpload();
          };
          wrap.appendChild(d);
        }
        container.appendChild(wrap);
      } else if (type === 'slide') {
        instr.innerText = 'MANUAL OVERRIDE: SLIDE FADER TO 95%+ LOCK ZONE';
        const wrap = document.createElement('div');
        wrap.className = 'tactile-fader-wrap';
        wrap.innerHTML = `
          <div class="fader-readout-row"><span>FREQUENCY CARRIER</span><span id="fader-pct">0%</span></div>
          <div class="custom-slider-track" id="slider-track">
            <div class="fader-target-zone"></div>
            <div class="custom-slider-fill" id="slider-fill"></div>
            <div class="custom-slider-handle" id="slider-handle" role="slider" aria-label="Frequency fader" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
          </div>
          <div class="fader-ruler"><span>0</span><span>25</span><span>50</span><span>75</span><span>LOCK</span></div>
        `;
        container.appendChild(wrap);
        Adventure.initSliderControls();
      } else if (type === 'arrows') {
        instr.innerText = 'MANUAL OVERRIDE: INPUT VERIFICATION SEQUENCE';
        const code = [];
        for (let i = 0; i < 6; i++) code.push(Math.floor(Math.random() * 4));
        Adventure.state.lockoutData = { code: code, idx: 0 };
        const track = document.createElement('div');
        track.id = 'lockout-arrows';
        track.className = 'lockout-arrows-rack';
        code.forEach(function (d) {
          const pad = document.createElement('div');
          pad.className = 'mini-arrow-pad';
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('class', 'mini-arrow');
          svg.setAttribute('viewBox', '0 0 24 24');
          const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
          u.setAttribute('href', '#arr-' + d);
          svg.appendChild(u);
          pad.appendChild(svg);
          track.appendChild(pad);
        });
        container.appendChild(track);
      } else if (type === 'type') {
        instr.innerText = 'MANUAL OVERRIDE: TYPE AUTHORIZATION PHRASE';
        const targetPhrase = 'CONFIRM UPLOAD';
        const wrap = document.createElement('div');
        wrap.className = 'type-protocol-wrap';
        const preview = document.createElement('div');
        preview.className = 'type-preview';
        preview.id = 'type-preview';
        preview.textContent = targetPhrase;

        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'lockout-input';
        inp.placeholder = targetPhrase;
        inp.setAttribute('aria-label', 'Confirmation phrase');
        inp.oninput = function () {
          const val = this.value.toUpperCase();
          let html = '';
          for (let i = 0; i < targetPhrase.length; i++) {
            const ch = targetPhrase[i] === ' ' ? '&nbsp;' : targetPhrase[i];
            if (i < val.length) {
              html += `<span class="${val[i] === targetPhrase[i] ? 'char-ok' : 'char-bad'}">${ch}</span>`;
            } else {
              html += `<span class="char-pend">${ch}</span>`;
            }
          }
          preview.innerHTML = html;
          if (val === targetPhrase) {
            this.style.borderColor = 'var(--hd-green)';
            globalScope.SFX.tally();
            Adventure.enableUpload();
          }
        };
        wrap.appendChild(preview);
        wrap.appendChild(inp);
        container.appendChild(wrap);
        setTimeout(function () { inp.focus(); }, 60);
      } else if (type === 'grid') {
        instr.innerText = `MANUAL OVERRIDE: STEER RETICLE [${kUp}/${kDown}/${kLeft}/${kRight}] INTO TARGET`;
        const col = Math.floor(Math.random() * 6);
        const row = Math.floor(Math.random() * 6);
        Adventure.state.lockoutData = { cursor: { x: 50.0, y: 50.0 }, target: { col: col, row: row }, timer: 0 };

        const gridWrap = document.createElement('div');
        gridWrap.className = 'grid-console-wrap';
        gridWrap.innerHTML = `
          <div class="grid-coords" id="grid-coords">X:50 · Y:50</div>
          <div class="lockout-grid-container">
            <div class="grid-target-zone" style="left:${col * 16.666}%;top:${row * 16.666}%;width:16.666%;height:16.666%;"></div>
            <div class="grid-cursor-smooth" id="grid-cursor" style="left:50%;top:50%;"></div>
          </div>
          <div class="grid-hold-bar"><div id="grid-hold-fill"></div></div>
        `;
        container.appendChild(gridWrap);
      } else if (type === 'signal') {
        instr.innerText = 'MANUAL OVERRIDE: ALIGN SIGNAL TO 95%+';
        btn.innerText = 'CONNECT TO ROUTER';
        const tV = 15 + Math.floor(Math.random() * 70);
        const tH = 15 + Math.floor(Math.random() * 70);
        Adventure.state.lockoutData = {
          valV: Math.random() < 0.5 ? 15 : 82,
          valH: Math.random() < 0.5 ? 18 : 84,
          targetV: tV,
          targetH: tH,
          timer: 0
        };
        Adventure._lastSignalTickV = Math.round(Adventure.state.lockoutData.valV / 2.5);
        Adventure._lastSignalTickH = Math.round(Adventure.state.lockoutData.valH / 2.5);

        const sigCont = document.createElement('div');
        sigCont.className = 'signal-container';
        sigCont.innerHTML = `
          <div class="signal-instr">[${kUp}/${kDown}] OR DRAG VERTICAL · [${kLeft}/${kRight}] OR DRAG HORIZONTAL</div>
          <div class="signal-workspace">
            <div class="signal-fader-v-box">
              <div class="guide-v-track" id="guide-v-track">
                <div class="guide-ticks-v"></div>
                <div id="guide-v-fill" class="guide-v-fill"></div>
                <div id="guide-v-thumb" class="guide-v-thumb"></div>
              </div>
              <div class="guide-label">VERT <span id="guide-v-readout">0 Hz</span></div>
            </div>
            <div class="signal-center-stack">
              <div class="signal-scope">
                <svg viewBox="0 0 220 48" class="signal-scope-svg">
                  <path id="sig-wave-target" class="sig-wave-target" d=""></path>
                  <path id="sig-wave-player" class="sig-wave-player" d=""></path>
                </svg>
              </div>
              <div class="signal-fader-h-box">
                <div class="guide-h-track" id="guide-h-track">
                  <div class="guide-ticks-h"></div>
                  <div id="guide-h-fill" class="guide-h-fill"></div>
                  <div id="guide-h-thumb" class="guide-h-thumb"></div>
                </div>
                <div class="guide-label">HORZ <span id="guide-h-readout">0°</span></div>
              </div>
            </div>
          </div>
          <div class="signal-stat-wrapper">
            <div class="signal-stat-bar">
              <div class="signal-threshold-mark" style="left:95%;"></div>
              <div id="sig-fill" class="signal-stat-fill"></div>
            </div>
            <div class="signal-readout-row">
              <span class="signal-target-note">TARGET: 95%+ LOCK</span>
              <span id="sig-val" class="signal-text">0%</span>
            </div>
          </div>
        `;
        container.appendChild(sigCont);
        Adventure.initSignalDragControls();
        Adventure.updateSignalUI(false);
      } else if (type === 'captcha') {
        instr.innerText = 'SECURITY VERIFICATION REQUIRED';
        btn.innerText = 'CONFIRM CIPHER';
        const targetState = [];
        const playerState = [];
        for (let i = 0; i < 5; i++) {
          targetState.push(Math.floor(Math.random() * 7));
          let startVal = Math.floor(Math.random() * 7);
          while (startVal === targetState[i]) startVal = Math.floor(Math.random() * 7);
          playerState.push(startVal);
        }
        Adventure.state.lockoutData = { activeCol: 0, targetState: targetState, playerState: playerState };

        const cycleHtml = globalScope.GameConfig.CAPTCHA_SYMBOLS.map(function (sym, idx) {
          return `
            <div class="captcha-cycle-item" data-idx="${idx}" title="${sym.name}">
              <span class="cycle-num">${idx + 1}</span>
              <svg class="cap-svg cycle-icon" viewBox="0 0 24 24"><path d="${sym.path}"></path></svg>
            </div>
          `;
        }).join('<span class="cycle-arrow">›</span>');

        const wrap = document.createElement('div');
        wrap.className = 'captcha-wrapper';
        wrap.innerHTML = `
          <div class="captcha-cycle-panel">
            <div class="captcha-cycle-header">
              <span>SYMBOL CYCLE ORDER ([${kUp}] ◀ PREV · [${kDown}] ▶ NEXT)</span>
              <span>MATCH TARGET KEY ON RIGHT</span>
            </div>
            <div class="captcha-cycle-strip">${cycleHtml}</div>
          </div>
          <div class="captcha-container">
            <div class="captcha-group">
              <span class="captcha-label">SOURCE INPUT ([${kLeft}/${kRight}] SELECT)</span>
              <div class="captcha-grid" id="captcha-player-grid"></div>
            </div>
            <div class="captcha-divider"></div>
            <div class="captcha-group">
              <span class="captcha-label" style="color:var(--hd-red);">TARGET KEY</span>
              <div class="captcha-grid captcha-target" id="captcha-target-grid"></div>
            </div>
          </div>
        `;
        container.appendChild(wrap);

        const pGrid = document.getElementById('captcha-player-grid');
        playerState.forEach(function (val, idx) {
          const cell = document.createElement('button');
          cell.type = 'button';
          cell.className = idx === 0 ? 'captcha-cell active' : 'captcha-cell';
          cell.setAttribute('aria-label', `Source slot ${idx + 1}`);
          cell.innerHTML = `<svg class="cap-svg player-icon" viewBox="0 0 24 24"><path d="${globalScope.GameConfig.CAPTCHA_SYMBOLS[val].path}"></path></svg>`;
          cell.onclick = function () {
            const d = Adventure.state.lockoutData;
            if (d.activeCol === idx) {
              d.playerState[idx] = (d.playerState[idx] + 1) % 7;
              globalScope.SFX.playTone(220, 'square', 0.05, 50, globalScope.SFX.sfxBus, 0.25);
            } else {
              d.activeCol = idx;
              globalScope.SFX.tally();
            }
            Adventure.updateCaptchaUI();
          };
          pGrid.appendChild(cell);
        });

        const tGrid = document.getElementById('captcha-target-grid');
        targetState.forEach(function (val) {
          const cell = document.createElement('div');
          cell.className = 'captcha-cell';
          cell.innerHTML = `<svg class="cap-svg target-icon" viewBox="0 0 24 24"><path d="${globalScope.GameConfig.CAPTCHA_SYMBOLS[val].path}"></path></svg>`;
          tGrid.appendChild(cell);
        });

        Adventure.updateCaptchaUI();
      } else if (type === 'satellite') {
        instr.innerText = 'MANUAL OVERRIDE: ROTATE DISH INTO CYAN SECTOR';
        btn.innerText = 'LOCK SATELLITE';
        const targetAngle = Math.floor(Math.random() * 360);
        const startAngle = (targetAngle + 140 + Math.floor(Math.random() * 80)) % 360;
        Adventure.state.lockoutData = { target: targetAngle, current: startAngle, success: false };

        const satCont = document.createElement('div');
        satCont.className = 'satellite-container';
        satCont.innerHTML = `
          <div class="sat-unit">
            <div class="sat-wheel-track" id="sat-input-wheel">
              <div class="sat-wheel-deco"></div>
              <div id="sat-grip-pivot" class="sat-grip-pivot" style="transform: rotate(${startAngle}deg);">
                <div id="sat-grip" class="sat-grip"></div>
              </div>
            </div>
            <div class="sat-label">ROTARY DIAL</div>
          </div>
          <div class="sat-unit">
            <div class="sat-radar-screen">
              <div class="sat-grid-lines"></div>
              <div class="sat-target-zone" style="transform: rotate(${targetAngle}deg);"></div>
              <div id="sat-radar-sweep" class="sat-radar-sweep" style="transform: rotate(${-startAngle}deg);">
                <div class="sat-radar-dot"></div>
              </div>
            </div>
            <div class="sat-label">RADAR DISH · <span id="sat-deg-readout">${Math.round((-startAngle % 360 + 360) % 360)}°</span></div>
          </div>
        `;
        container.appendChild(satCont);
        Adventure.initSatelliteControls();
      }
    },

    initSignalDragControls: function () {
      const vTrack = document.getElementById('guide-v-track');
      const hTrack = document.getElementById('guide-h-track');
      if (!vTrack || !hTrack) return;

      let dragMode = null;

      const updateFromPointer = function (e) {
        const data = Adventure.state.lockoutData;
        if (!data || Adventure.state.lockoutType !== 'signal') return;
        if (dragMode === 'v') {
          const rect = vTrack.getBoundingClientRect();
          const pct = ((rect.bottom - e.clientY) / rect.height) * 100;
          data.valV = Math.max(0, Math.min(100, pct));
          Adventure.updateSignalUI(true);
        } else if (dragMode === 'h') {
          const rect = hTrack.getBoundingClientRect();
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          data.valH = Math.max(0, Math.min(100, pct));
          Adventure.updateSignalUI(true);
        }
      };

      const onMove = function (e) {
        if (dragMode) updateFromPointer(e);
      };
      const onUp = function () {
        dragMode = null;
      };

      vTrack.addEventListener('mousedown', function (e) {
        e.preventDefault();
        dragMode = 'v';
        updateFromPointer(e);
      });
      hTrack.addEventListener('mousedown', function (e) {
        e.preventDefault();
        dragMode = 'h';
        updateFromPointer(e);
      });

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);

      Adventure._activeCleanup = function () {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
    },

    initSliderControls: function () {
      const handle = document.getElementById('slider-handle');
      const track = document.getElementById('slider-track');
      const fill = document.getElementById('slider-fill');
      const pctEl = document.getElementById('fader-pct');
      if (!handle || !track) return;

      let isDragging = false;
      let success = false;
      let lastStep = -1;

      const updatePosition = function (clientX) {
        if (!isDragging || success) return;
        const rect = track.getBoundingClientRect();
        let percent = (clientX - rect.left) / rect.width;
        percent = Math.max(0, Math.min(1, percent));
        const pct100 = Math.round(percent * 100);

        handle.style.left = pct100 + '%';
        if (fill) fill.style.width = pct100 + '%';
        if (pctEl) pctEl.textContent = pct100 + '%';

        const step = Math.round(pct100 / 3);
        if (step !== lastStep) {
          lastStep = step;
          globalScope.SFX.sliderTick(percent);
        }

        if (percent >= 0.95) {
          success = true;
          handle.style.left = '100%';
          if (fill) fill.style.width = '100%';
          if (pctEl) pctEl.textContent = '100% LOCK';
          handle.classList.add('success');
          globalScope.SFX.ok();
          Adventure.enableUpload();
          Adventure.cleanupDrag();
        }
      };

      const onDown = function (e) {
        e.preventDefault();
        isDragging = true;
        updatePosition(e.clientX);
      };
      const onMove = function (e) {
        if (isDragging) updatePosition(e.clientX);
      };
      const onUp = function () {
        if (isDragging && !success) {
          isDragging = false;
          handle.style.left = '0%';
          if (fill) fill.style.width = '0%';
          if (pctEl) pctEl.textContent = '0%';
        }
        isDragging = false;
      };

      track.addEventListener('mousedown', onDown);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);

      Adventure._activeCleanup = function () {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
    },

    initSatelliteControls: function () {
      const grip = document.getElementById('sat-grip');
      const pivot = document.getElementById('sat-grip-pivot');
      const sweep = document.getElementById('sat-radar-sweep');
      const wheel = document.getElementById('sat-input-wheel');
      const targetZone = document.querySelector('.sat-target-zone');
      const degReadout = document.getElementById('sat-deg-readout');
      const btn = document.getElementById('btn-upload');
      if (!grip || !wheel || !sweep || !targetZone) return;

      let dragging = false;
      let lastDegStep = -1;

      const onMove = function (e) {
        if (!dragging || !Adventure.state.lockoutActive || Adventure.state.lockoutType !== 'satellite') return;
        const rect = wheel.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        let angle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI) + 90;

        pivot.style.transform = `rotate(${angle}deg)`;
        const radarAngle = -angle;
        sweep.style.transform = `rotate(${radarAngle}deg)`;

        let normRadar = radarAngle % 360;
        if (normRadar < 0) normRadar += 360;
        if (degReadout) degReadout.textContent = Math.round(normRadar) + '°';

        const step = Math.floor(normRadar / 12);
        if (step !== lastDegStep) {
          lastDegStep = step;
          globalScope.SFX.sliderTick(normRadar / 360);
        }

        const target = Adventure.state.lockoutData.target;
        let diff = Math.abs(normRadar - target);
        if (diff > 180) diff = 360 - diff;

        if (diff < 12) {
          if (!Adventure.state.lockoutData.success) {
            Adventure.state.lockoutData.success = true;
            sweep.style.background = 'conic-gradient(from -1deg, transparent 0deg, var(--hd-blue) 1deg, transparent 2deg)';
            targetZone.classList.add('active');
            globalScope.SFX.ok();
            Adventure.enableUpload();
          }
        } else if (Adventure.state.lockoutData.success) {
          Adventure.state.lockoutData.success = false;
          sweep.style.background = 'conic-gradient(from -1deg, transparent 0deg, var(--hd-green) 1deg, transparent 2deg)';
          targetZone.classList.remove('active');
          if (btn) {
            btn.disabled = true;
            btn.classList.remove('ready');
          }
        }
      };

      const onUp = function () {
        dragging = false;
      };

      wheel.addEventListener('mousedown', function (e) {
        e.preventDefault();
        dragging = true;
        onMove(e);
      });
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);

      Adventure._activeCleanup = function () {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
    },

    enableUpload: function () {
      const btn = document.getElementById('btn-upload');
      if (!btn) return;
      btn.disabled = false;
      btn.classList.add('ready');
    },

    completeEmergency: function () {
      Adventure.cleanupDrag();
      const overlay = document.getElementById('adv-emergency');
      if (overlay) overlay.style.display = 'none';
      globalScope.SFX.ok();
      Adventure.state.lockoutActive = false;
      Adventure.timers.lockoutCooldown = performance.now() + 4500;
    }
  };

  globalScope.Adventure = Adventure;
})(typeof window !== 'undefined' ? window : globalThis);
