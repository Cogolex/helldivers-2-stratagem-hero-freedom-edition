(function (globalScope) {
  'use strict';

  const SFX = {
    ctx: null,
    masterGain: null,
    musicBus: null,
    sfxBus: null,
    uiBus: null,
    noiseBuffer: null,
    microNoiseBuffer: null,
    customAudio: null,

    bgmTimer: null,
    bgmStep: 0,
    musicInterval: null,
    currentTrackKey: '',

    lastHoverTime: 0,
    lastSliderTime: 0,
    unlockedByGesture: false,
    pendingTrack: null,

    init: function () {
      if (SFX.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      SFX.ctx = new AudioCtx();
      SFX.masterGain = SFX.ctx.createGain();
      SFX.musicBus = SFX.ctx.createGain();
      SFX.sfxBus = SFX.ctx.createGain();
      SFX.uiBus = SFX.ctx.createGain();

      SFX.musicBus.connect(SFX.masterGain);
      SFX.sfxBus.connect(SFX.masterGain);
      SFX.uiBus.connect(SFX.masterGain);
      SFX.masterGain.connect(SFX.ctx.destination);

      // Snare / full noise buffer (150ms)
      const snareLen = Math.floor(SFX.ctx.sampleRate * 0.15);
      SFX.noiseBuffer = SFX.ctx.createBuffer(1, snareLen, SFX.ctx.sampleRate);
      const snareData = SFX.noiseBuffer.getChannelData(0);
      for (let i = 0; i < snareLen; i++) {
        snareData[i] = Math.random() * 2 - 1;
      }

      // Crisp micro-impulse buffer for tactile fader detents & mechanical switches (25ms)
      const microLen = Math.floor(SFX.ctx.sampleRate * 0.025);
      SFX.microNoiseBuffer = SFX.ctx.createBuffer(1, microLen, SFX.ctx.sampleRate);
      const microData = SFX.microNoiseBuffer.getChannelData(0);
      for (let i = 0; i < microLen; i++) {
        const env = 1 - i / microLen;
        microData[i] = (Math.random() * 2 - 1) * env * env;
      }

      SFX.customAudio = new Audio();
      SFX.customAudio.loop = true;
      SFX.customAudio.crossOrigin = 'anonymous';

      SFX.applySavedVolumes();
    },

    unlock: function () {
      SFX.init();
      if (!SFX.ctx) return;
      if (SFX.ctx.state === 'suspended') {
        SFX.ctx.resume().catch(function () {});
      }
      if (!SFX.unlockedByGesture) {
        SFX.unlockedByGesture = true;
        if (SFX.pendingTrack) {
          const track = SFX.pendingTrack;
          SFX.pendingTrack = null;
          SFX._startTrack(track);
        }
      }
    },

    applySavedVolumes: function () {
      const audioCfg = (globalScope.SaveSystem && globalScope.SaveSystem.data && globalScope.SaveSystem.data.audio)
        ? globalScope.SaveSystem.data.audio
        : globalScope.GameConfig.DEFAULT_AUDIO;

      const m = (audioCfg.master ?? 45) / 100;
      const mus = (audioCfg.music ?? 65) / 100;
      const sfx = (audioCfg.sfx ?? 80) / 100;
      const ui = (audioCfg.ui ?? 75) / 100;

      if (SFX.ctx && SFX.masterGain) {
        const now = SFX.ctx.currentTime;
        SFX.masterGain.gain.setTargetAtTime(m * 0.65, now, 0.02);
        SFX.musicBus.gain.setTargetAtTime(mus * 0.65, now, 0.02);
        SFX.sfxBus.gain.setTargetAtTime(sfx * 0.9, now, 0.02);
        SFX.uiBus.gain.setTargetAtTime(ui * 0.75, now, 0.02);
      }

      if (SFX.customAudio) {
        SFX.customAudio.volume = Math.max(0, Math.min(1, m * mus));
      }
    },

    setChannelVolume: function (channel, value) {
      if (globalScope.SaveSystem) {
        globalScope.SaveSystem.setAudioSetting(channel, value);
      }
      SFX.applySavedVolumes();
    },

    playTone: function (freq, type, dur, slide, bus, gainScale) {
      SFX.init();
      if (!SFX.ctx) return;
      if (SFX.ctx.state === 'suspended') {
        if (!SFX.unlockedByGesture) return;
        SFX.ctx.resume().catch(function () {});
      }

      const now = SFX.ctx.currentTime;
      const osc = SFX.ctx.createOscillator();
      const gain = SFX.ctx.createGain();
      const targetBus = bus || SFX.sfxBus;
      const gScale = gainScale !== undefined ? gainScale : 0.45;

      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (slide) {
        osc.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), now + dur);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gScale, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(targetBus);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    },

    // Tactile UI hover micro-tick
    uiHover: function () {
      const nowMs = performance.now();
      if (nowMs - SFX.lastHoverTime < 45) return;
      SFX.lastHoverTime = nowMs;
      if (!SFX.unlockedByGesture) return;

      SFX.init();
      if (!SFX.ctx || SFX.ctx.state === 'suspended') return;
      const now = SFX.ctx.currentTime;

      const osc = SFX.ctx.createOscillator();
      const g = SFX.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1080, now);
      osc.frequency.exponentialRampToValueAtTime(1380, now + 0.018);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

      osc.connect(g);
      g.connect(SFX.uiBus);
      osc.start(now);
      osc.stop(now + 0.025);
    },

    // Dynamic button press mechanical switch + tone
    uiClick: function (variant) {
      SFX.unlock();
      if (!SFX.ctx) return;
      const now = SFX.ctx.currentTime;

      // Mechanical micro-switch snap
      if (SFX.microNoiseBuffer) {
        const src = SFX.ctx.createBufferSource();
        src.buffer = SFX.microNoiseBuffer;
        const filter = SFX.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = variant === 'danger' ? 1200 : 2400;
        filter.Q.value = 1.8;
        const g = SFX.ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
        src.connect(filter);
        filter.connect(g);
        g.connect(SFX.uiBus);
        src.start(now);
      }

      if (variant === 'primary') {
        SFX.playTone(540, 'triangle', 0.06, 220, SFX.uiBus, 0.22);
      } else if (variant === 'danger') {
        SFX.playTone(260, 'triangle', 0.08, -70, SFX.uiBus, 0.22);
      } else {
        SFX.playTone(460, 'triangle', 0.045, 90, SFX.uiBus, 0.16);
      }
    },

    // Realistic mechanical fader/potentiometer detent tick (for Settings & Align Signal)
    sliderTick: function (normalizedValue) {
      const nowMs = performance.now();
      if (nowMs - SFX.lastSliderTime < 24) return;
      SFX.lastSliderTime = nowMs;

      SFX.unlock();
      if (!SFX.ctx || SFX.ctx.state === 'suspended') return;
      const now = SFX.ctx.currentTime;
      const norm = Math.max(0, Math.min(1, normalizedValue || 0));

      // 1. Physical fader brush/detent friction burst
      if (SFX.microNoiseBuffer) {
        const src = SFX.ctx.createBufferSource();
        src.buffer = SFX.microNoiseBuffer;
        const filter = SFX.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1550 + norm * 1150;
        filter.Q.value = 3.5;

        const ng = SFX.ctx.createGain();
        ng.gain.setValueAtTime(0.14, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

        src.connect(filter);
        filter.connect(ng);
        ng.connect(SFX.uiBus);
        src.start(now);
      }

      // 2. Subtle damped body thump (makes it feel physical, not digital beepy)
      const osc = SFX.ctx.createOscillator();
      const og = SFX.ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 260 + norm * 160;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.016);

      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.09, now + 0.002);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

      osc.connect(og);
      og.connect(SFX.uiBus);
      osc.start(now);
      osc.stop(now + 0.02);
    },

    playKick: function (volMult, pitch) {
      if (!SFX.ctx || !SFX.unlockedByGesture) return;
      const now = SFX.ctx.currentTime;
      const o = SFX.ctx.createOscillator();
      const g = SFX.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(pitch || 110, now);
      o.frequency.exponentialRampToValueAtTime(24, now + 0.32);
      g.gain.setValueAtTime((volMult || 1) * 0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      o.connect(g);
      g.connect(SFX.musicBus);
      o.start(now);
      o.stop(now + 0.36);
    },

    playSnare: function (volMult) {
      if (!SFX.ctx || !SFX.noiseBuffer || !SFX.unlockedByGesture) return;
      const now = SFX.ctx.currentTime;
      const src = SFX.ctx.createBufferSource();
      src.buffer = SFX.noiseBuffer;
      const filter = SFX.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      const g = SFX.ctx.createGain();
      g.gain.setValueAtTime((volMult || 1) * 0.25, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter);
      filter.connect(g);
      g.connect(SFX.musicBus);
      src.start(now);
    },

    playEpicBrass: function (freq, dur, volMult, type) {
      if (!SFX.ctx || !SFX.unlockedByGesture) return;
      const now = SFX.ctx.currentTime;
      const wave = type || 'sawtooth';
      const detunes = [-6, 0, 6];
      const filter = SFX.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = wave === 'sawtooth' ? 1050 : 2200;

      const g = SFX.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime((volMult || 1) * 0.11, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      filter.connect(g);
      g.connect(SFX.musicBus);

      detunes.forEach(function (det) {
        const o = SFX.ctx.createOscillator();
        o.type = wave;
        o.frequency.setValueAtTime(freq, now);
        o.detune.setValueAtTime(det, now);
        o.connect(filter);
        o.start(now);
        o.stop(now + dur + 0.02);
      });
    },

    playMenuBGM: function () {
      SFX._requestTrack('menu');
    },

    playBGM: function (mode, phase) {
      let track = 'classic';
      if (mode === 'custom' && globalScope.Custom && globalScope.Custom.data.audioSrc) {
        track = 'custom';
      } else if (mode === 'infinicode') {
        track = 'infinicode';
      } else if (mode === 'adventure') {
        track = phase >= 2 ? 'adv_p2' : 'adv_p1';
      }
      SFX._requestTrack(track);
    },

    _requestTrack: function (track) {
      if (SFX.currentTrackKey === track && (SFX.bgmTimer || (track === 'custom' && SFX.customAudio && !SFX.customAudio.paused))) {
        return;
      }
      if (!SFX.unlockedByGesture) {
        SFX.pendingTrack = track;
        return;
      }
      SFX._startTrack(track);
    },

    _startTrack: function (track) {
      SFX.stopBGM();
      SFX.init();
      SFX.currentTrackKey = track;

      if (track === 'custom' && globalScope.Custom && globalScope.Custom.data.audioSrc) {
        SFX.customAudio.src = globalScope.Custom.data.audioSrc;
        SFX.applySavedVolumes();
        SFX.customAudio.play().catch(function () {
          SFX._startTrack('classic');
        });
        return;
      }

      let stepTime = 130;
      let totalSteps = 16;

      if (track === 'menu') {
        stepTime = 240;
        totalSteps = 64;
      } else if (track === 'adv_p2') {
        stepTime = 118;
        totalSteps = 128;
      } else if (track === 'adv_p1') {
        stepTime = 132;
        totalSteps = 64;
      } else if (track === 'infinicode') {
        stepTime = 115;
        totalSteps = 256;
      }

      SFX.bgmStep = 0;
      SFX.bgmTimer = setInterval(function () {
        if (!SFX.ctx || SFX.ctx.state === 'suspended') return;
        const beat = SFX.bgmStep % totalSteps;
        const bar = Math.floor(beat / 16);
        const subStep = beat % 16;

        if (track === 'menu') {
          // Atmospheric Super Destroyer bridge theme
          const roots = [65.41, 51.91, 58.27, 49.0]; // Cm - Ab - Bb - G
          const root = roots[bar % 4];
          if (subStep === 0) {
            SFX.playEpicBrass(root * 2, 3.4, 0.55, 'triangle');
            SFX.playEpicBrass(root * 3, 2.8, 0.35, 'sine');
          }
          if (subStep === 8) {
            SFX.playTone(root * 8, 'sine', 0.35, 0, SFX.musicBus, 0.08);
          }
          if (subStep % 4 === 0) {
            SFX.playTone(root, 'triangle', 0.25, 0, SFX.musicBus, 0.14);
          }
          if (bar % 2 === 1 && subStep === 12) {
            SFX.playEpicBrass(root * 4, 1.4, 0.4, 'sawtooth');
          }
        } else if (track === 'infinicode') {
          const vM = 0.65;
          let root = 65.41;
          if (beat >= 64 && beat < 128) root = 51.91;
          if (beat >= 128 && beat < 192) root = 43.65;
          if (beat >= 192) root = 49.0;

          if (subStep % 2 === 0) SFX.playTone(root, 'triangle', 0.18, 0, SFX.musicBus, 0.18);
          if (subStep % 4 === 0) SFX.playTone(root * 8, 'sine', 0.05, 0, SFX.musicBus, 0.07);
          if (subStep % 4 === 0) SFX.playKick(0.65 * vM, 100);
          if (subStep === 4 || subStep === 12) SFX.playSnare(0.32 * vM);

          if (bar === 0 || bar === 4 || bar === 8 || bar === 12) {
            if (subStep === 0) SFX.playEpicBrass(root * 2, 1.4, 0.7 * vM, 'sawtooth');
            if (subStep === 2) SFX.playEpicBrass(root * 3, 1.0, 0.5 * vM, 'sawtooth');
          }
          if (beat > 128 && subStep % 2 !== 0) {
            const arpNote = (subStep === 5 || subStep === 7) ? root * 4 * 1.2 : root * 4;
            SFX.playTone(arpNote, 'triangle', 0.09, 0, SFX.musicBus, 0.11);
          }
        } else if (track === 'adv_p2') {
          if (subStep % 2 === 0) SFX.playKick(0.8, 90);
          if (subStep === 4 || subStep === 12) SFX.playSnare(0.65);
          if (subStep > 12 && subStep % 2 !== 0) SFX.playSnare(0.22);

          const p2Root = 146.83;
          if (bar < 2) {
            if (subStep === 0) SFX.playEpicBrass(p2Root, 0.8, 1.1);
            if (subStep === 8) SFX.playEpicBrass(p2Root * 1.06, 0.4, 0.8);
          } else if (bar < 4) {
            if (subStep === 0) SFX.playEpicBrass(p2Root * 1.25, 0.8, 1.05);
            if (subStep === 8) SFX.playEpicBrass(p2Root * 1.5, 0.4, 0.95);
          } else if (bar < 6) {
            if (subStep === 0) SFX.playEpicBrass(p2Root * 1.6, 0.8, 1.2);
            if (subStep === 8) SFX.playEpicBrass(p2Root * 1.5, 0.6, 0.95);
          } else {
            if (subStep === 0) SFX.playEpicBrass(p2Root * 1.33, 0.4, 0.95);
            if (subStep === 4) SFX.playEpicBrass(p2Root * 1.25, 0.4, 0.95);
            if (subStep === 8) SFX.playEpicBrass(p2Root * 1.06, 0.4, 1.1);
            if (subStep === 12) SFX.playEpicBrass(p2Root, 0.8, 1.3);
          }
          if (beat % 32 === 0) SFX.playTone(1174.66, 'square', 0.09, 0.1, SFX.musicBus, 0.07);
        } else if (track === 'adv_p1') {
          if (subStep % 4 === 0) SFX.playKick(0.85, 105);
          if (subStep === 4 || subStep === 12) SFX.playSnare(0.55);
          if (bar === 0) {
            if (subStep === 0) SFX.playEpicBrass(130.81, 0.8, 0.95);
            if (subStep === 6) SFX.playEpicBrass(130.81, 0.5, 0.75);
          } else if (bar === 1) {
            if (subStep === 0) SFX.playEpicBrass(174.61, 0.8, 0.95);
            if (subStep === 6) SFX.playEpicBrass(196.0, 0.5, 0.75);
          } else if (bar === 2) {
            if (subStep === 0) SFX.playEpicBrass(207.65, 0.8, 1.1);
            if (subStep === 8) SFX.playEpicBrass(196.0, 0.6, 0.95);
          } else {
            if (subStep === 0) SFX.playEpicBrass(155.56, 0.4, 0.85);
            if (subStep === 4) SFX.playEpicBrass(138.59, 0.4, 0.85);
            if (subStep === 8) SFX.playEpicBrass(130.81, 0.4, 1.0);
          }
        } else {
          // Classic / fallback
          if (subStep % 4 === 0) SFX.playKick(0.8, 110);
          if (subStep === 4 || subStep === 12) SFX.playSnare(0.45);
          if (subStep === 0) SFX.playEpicBrass(130.81, 0.6, 0.95);
          if (subStep === 3) SFX.playEpicBrass(98.0, 0.4, 0.7);
          if (subStep === 6) SFX.playEpicBrass(130.81, 0.5, 0.85);
          if (subStep === 10) SFX.playEpicBrass(155.56, 0.4, 0.8);
        }

        SFX.bgmStep++;
      }, stepTime);
    },

    playAdventureVictory: function () {
      SFX.init();
      SFX.stopBGM();
      let step = 0;
      const stepTime = 120;
      const totalSteps = 128;

      const title = document.getElementById('over-title');
      if (title) title.style.animation = 'victoryPulse 0.48s infinite';

      SFX.bgmTimer = setInterval(function () {
        const bar = Math.floor(step / 16);
        const sub = step % 16;

        if (sub % 4 === 0) SFX.playKick(0.95, 100);
        if (sub === 4 || sub === 12) SFX.playSnare(0.75);
        if (step >= 64 && (sub === 14 || sub === 15)) SFX.playSnare(0.4);

        let root = 73.42;
        if (bar === 4 || bar === 5) root = 58.27;
        if (bar === 6) root = 65.41;

        if (sub % 2 === 0) SFX.playTone(root, 'sawtooth', 0.1, 0, SFX.musicBus, 0.14);

        if (bar < 4) {
          if (sub === 0) SFX.playEpicBrass(root * 2, 0.8, 0.95);
          if (sub === 6) SFX.playEpicBrass(root * 3, 0.4, 0.75);
          if (sub === 12) SFX.playEpicBrass(root * 4, 0.4, 0.75);
        } else if (bar < 6) {
          if (sub === 0) SFX.playEpicBrass(root * 4, 0.8, 1.1);
          if (sub === 3) SFX.playEpicBrass(root * 3, 0.4, 0.95);
          if (sub === 6) SFX.playEpicBrass(root * 4, 0.8, 1.1);
        } else if (bar === 6) {
          if (sub === 0) SFX.playEpicBrass(261.63, 0.3, 1.0);
          if (sub === 4) SFX.playEpicBrass(293.66, 0.3, 1.0);
          if (sub === 8) SFX.playEpicBrass(329.63, 0.3, 1.0);
          if (sub === 12) SFX.playEpicBrass(392.0, 0.3, 1.1);
        } else if (bar === 7 && sub === 0) {
          SFX.playEpicBrass(293.66, 2.0, 1.3);
          SFX.playEpicBrass(369.99, 2.0, 1.1);
          SFX.playEpicBrass(440.0, 2.0, 1.1);
        }

        step++;
        if (step >= totalSteps) {
          clearInterval(SFX.bgmTimer);
          SFX.bgmTimer = null;
          if (title) title.style.animation = 'none';
        }
      }, stepTime);
    },

    stopBGM: function () {
      if (SFX.bgmTimer) {
        clearInterval(SFX.bgmTimer);
        SFX.bgmTimer = null;
      }
      SFX.currentTrackKey = '';
      if (SFX.customAudio) {
        SFX.customAudio.pause();
      }
    },

    summaryMusic: function () {
      SFX.init();
      SFX.stopBGM();
      if (SFX.musicInterval) clearInterval(SFX.musicInterval);

      const fanfare = [
        { f: 261.63, t: 0.0, d: 0.1 },
        { f: 196.0, t: 0.15, d: 0.1 },
        { f: 261.63, t: 0.3, d: 0.1 },
        { f: 329.63, t: 0.45, d: 0.1 },
        { f: 392.0, t: 0.6, d: 0.3 },
        { f: 523.25, t: 1.0, d: 0.45 }
      ];
      fanfare.forEach(function (n) {
        setTimeout(function () {
          SFX.playTone(n.f, 'sawtooth', n.d, 0, SFX.musicBus, 0.16);
        }, n.t * 1000);
      });

      setTimeout(function () {
        if (SFX.musicInterval) clearInterval(SFX.musicInterval);
        let tick = 0;
        const freqs = [130.81, 98.0, 130.81, 164.81];
        SFX.musicInterval = setInterval(function () {
          SFX.playTone(freqs[tick % 4], 'triangle', 0.2, 0, SFX.musicBus, 0.12);
          tick++;
        }, 300);
      }, 1450);
    },

    stopMusic: function () {
      if (SFX.musicInterval) {
        clearInterval(SFX.musicInterval);
        SFX.musicInterval = null;
      }
      SFX.stopBGM();
    },

    // Dynamic gameplay SFX with subtle pitch variation for tactile feel
    input: function (stepIdx) {
      const pitchBump = (stepIdx || 0) * 28;
      SFX.playTone(760 + pitchBump, 'triangle', 0.055, 40, SFX.sfxBus, 0.32);
    },
    fail: function () {
      SFX.playTone(155, 'sawtooth', 0.35, -55, SFX.sfxBus, 0.42);
    },
    ok: function () {
      SFX.playTone(1040, 'sine', 0.12, 260, SFX.sfxBus, 0.35);
    },
    round: function () {
      SFX.playTone(420, 'triangle', 0.28, 120, SFX.sfxBus, 0.35);
    },
    tally: function () {
      SFX.playTone(620, 'square', 0.045, 0, SFX.sfxBus, 0.22);
    },

    playBatchChiptune: function () {
      SFX.init();
      if (!SFX.ctx || !SFX.unlockedByGesture) return;
      const notes = [
        { f: 523.25, t: 0, d: 0.09, wave: 'square' },     // C5
        { f: 659.25, t: 85, d: 0.09, wave: 'square' },    // E5
        { f: 783.99, t: 170, d: 0.09, wave: 'square' },   // G5
        { f: 1046.5, t: 255, d: 0.14, wave: 'square' },   // C6
        { f: 783.99, t: 380, d: 0.09, wave: 'triangle' }, // G5
        { f: 1046.5, t: 470, d: 0.28, wave: 'square' }    // C6 resolve
      ];
      notes.forEach(function (n) {
        setTimeout(function () {
          SFX.playTone(n.f, n.wave, n.d, 0, SFX.sfxBus, 0.22);
        }, n.t);
      });
    }
  };

  globalScope.SFX = SFX;
})(typeof window !== 'undefined' ? window : globalThis);
