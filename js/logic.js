(function (globalScope) {
  'use strict';

  const UP = 0;
  const DOWN = 1;
  const LEFT = 2;
  const RIGHT = 3;

  function normalizeKey(key) {
    if (!key) return '';
    if (key === 'Spacebar' || key === ' ') return ' ';
    return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
  }

  function resolveDirectionFromKey(key, keybinds, allowArrowsOverride) {
    const norm = normalizeKey(key);
    const binds = keybinds || { up: 'w', down: 's', left: 'a', right: 'd', allowArrowKeys: true };
    const allowArrows = allowArrowsOverride !== undefined ? allowArrowsOverride : binds.allowArrowKeys !== false;

    if (norm === normalizeKey(binds.up) || (allowArrows && norm === 'arrowup')) return UP;
    if (norm === normalizeKey(binds.down) || (allowArrows && norm === 'arrowdown')) return DOWN;
    if (norm === normalizeKey(binds.left) || (allowArrows && norm === 'arrowleft')) return LEFT;
    if (norm === normalizeKey(binds.right) || (allowArrows && norm === 'arrowright')) return RIGHT;
    return -1;
  }

  function isActionKey(key, action, keybinds) {
    const norm = normalizeKey(key);
    const binds = keybinds || { suppress: ' ', pause: 'Escape' };
    if (action === 'suppress') {
      return norm === normalizeKey(binds.suppress || ' ');
    }
    if (action === 'pause') {
      return norm === normalizeKey(binds.pause || 'Escape') || norm === 'escape';
    }
    return false;
  }

  function formatKeyLabel(key) {
    if (!key) return '?';
    if (key === ' ' || key === 'Spacebar') return 'SPACE';
    const lower = key.toLowerCase();
    if (lower === 'arrowup') return '↑ UP';
    if (lower === 'arrowdown') return '↓ DOWN';
    if (lower === 'arrowleft') return '← LEFT';
    if (lower === 'arrowright') return '→ RIGHT';
    if (lower === 'escape') return 'ESC';
    if (lower === 'enter') return 'ENTER';
    if (lower === 'shift') return 'SHIFT';
    if (lower === 'control') return 'CTRL';
    if (lower === 'tab') return 'TAB';
    return key.toUpperCase();
  }

  function getExpectedCodeIndex(codeLength, inIdx, isCorrupted) {
    if (codeLength <= 0) return 0;
    return isCorrupted ? (codeLength - 1 - inIdx) : inIdx;
  }

  function evaluateStratagemInput(code, inIdx, direction, isCorrupted) {
    if (!Array.isArray(code) || code.length === 0 || direction < 0 || direction > 3) {
      return { matched: false, expectedIdx: 0, nextInIdx: inIdx, completed: false };
    }
    const expectedIdx = getExpectedCodeIndex(code.length, inIdx, Boolean(isCorrupted));
    if (expectedIdx < 0 || expectedIdx >= code.length) {
      return { matched: false, expectedIdx: 0, nextInIdx: inIdx, completed: false };
    }
    if (direction === code[expectedIdx]) {
      const nextInIdx = inIdx + 1;
      return {
        matched: true,
        expectedIdx,
        nextInIdx,
        completed: nextInIdx >= code.length
      };
    }
    return {
      matched: false,
      expectedIdx,
      nextInIdx: inIdx,
      completed: false
    };
  }

  function calculateRoundSummary(params) {
    const round = Math.max(1, params.round || 1);
    const timerRemaining = Math.max(0, params.timerRemaining || 0);
    const roundErrors = Math.max(0, params.roundErrors || 0);
    const prevCombo = Math.max(0, params.perfectCombo || 0);
    const cfg = params.config || {
      classicScorePerRound: 20,
      classicPerfectBonus: 100,
      extraClassicPerfectBonusPerCombo: 20
    };

    let nextCombo = 0;
    let perfectBonus = 0;
    let comboExtra = 0;

    if (roundErrors === 0) {
      nextCombo = prevCombo + 1;
      comboExtra = (nextCombo - 1) * cfg.extraClassicPerfectBonusPerCombo;
      perfectBonus = cfg.classicPerfectBonus + comboExtra;
    }

    const roundBonus = round * cfg.classicScorePerRound;
    const timeBonus = Math.floor(timerRemaining);
    const totalAdded = roundBonus + timeBonus + perfectBonus;

    return {
      roundBonus,
      timeBonus,
      perfectBonus,
      comboExtra,
      nextCombo,
      totalAdded
    };
  }

  function calculateSignalMatch(params) {
    const distV = Math.abs(params.targetV - params.valV);
    const distH = Math.abs(params.targetH - params.valH);
    const accV = Math.max(0, 100 - distV * 2.8);
    const accH = Math.max(0, 100 - distH * 2.8);
    const signalPct = (accV + accH) / 2;
    return {
      accV,
      accH,
      signalPct,
      isLocked: signalPct >= 95
    };
  }

  function getCaptchaShortestDirection(currentIdx, targetIdx, symbolCount) {
    const n = symbolCount || 7;
    if (currentIdx === targetIdx) {
      return { direction: 'MATCH', steps: 0 };
    }
    const downSteps = (targetIdx - currentIdx + n) % n;
    const upSteps = (currentIdx - targetIdx + n) % n;
    if (upSteps <= downSteps) {
      return { direction: 'W', steps: upSteps };
    }
    return { direction: 'S', steps: downSteps };
  }

  function calculateTimeRestore(codeLength, round, isPerfectSoFar) {
    const base = 4.0 + (codeLength * 1.0);
    const decay = Math.max(0.2, 1 - (round * 0.02));
    let amount = base * decay;
    if (isPerfectSoFar) amount *= 1.5;
    return amount;
  }

  function parseCodeString(str) {
    const map = { W: UP, S: DOWN, A: LEFT, D: RIGHT };
    const code = [];
    const upper = String(str || '').toUpperCase();
    for (let i = 0; i < upper.length; i++) {
      if (map[upper[i]] !== undefined) {
        code.push(map[upper[i]]);
      }
    }
    return code;
  }

  function formatDurationMMSSCS(seconds) {
    const t = Math.max(0, seconds || 0);
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const cs = Math.floor((t % 1) * 100);
    return {
      minutes: String(m).padStart(2, '0'),
      seconds: String(s).padStart(2, '0'),
      centis: String(cs).padStart(2, '0'),
      formatted: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
    };
  }

  function getPhase2CheckpointStatus(progressPct, batchesCompletedInP2) {
    const p = Math.max(0, Math.min(100, Number(progressPct) || 0));
    const r = Math.max(0, Math.floor(batchesCompletedInP2 || 0));

    const gates = [
      { pct: 75, floor: 70, requiredBatches: 2 },
      { pct: 50, floor: 45, requiredBatches: 4 },
      { pct: 25, floor: 20, requiredBatches: 6 }
    ];

    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (p <= g.pct && p > g.floor && r < g.requiredBatches) {
        return {
          isHalted: true,
          haltedAtPct: g.pct,
          nextCheckpointPct: g.pct,
          requiredBatches: g.requiredBatches,
          batchesCompleted: r,
          batchesRemaining: g.requiredBatches - r
        };
      }
    }

    let nextGate = null;
    for (let i = 0; i < gates.length; i++) {
      if (p > gates[i].pct) {
        nextGate = gates[i];
        break;
      }
    }

    return {
      isHalted: false,
      haltedAtPct: null,
      nextCheckpointPct: nextGate ? nextGate.pct : 0,
      requiredBatches: nextGate ? nextGate.requiredBatches : 6,
      batchesCompleted: r,
      batchesRemaining: nextGate ? Math.max(0, nextGate.requiredBatches - r) : 0,
      isFinalBatchPending: p <= 0
    };
  }

  function shouldCompletePhase2Extraction(progressPct, completedBatchNow) {
    return Boolean(completedBatchNow) && (Number(progressPct) || 0) <= 0;
  }

  function calculateConveyorOffset(viewportWidth, inIdx, arrowWidth, gap) {
    const vpW = Math.max(0, Number(viewportWidth) || 0);
    const idx = Math.max(0, Math.floor(inIdx || 0));
    const aw = arrowWidth || 42;
    const g = gap !== undefined ? gap : 10;
    const stride = aw + g;
    return (vpW / 2) - (aw / 2) - (idx * stride);
  }

  function stepConveyorVisualScroll(currentVisualX, targetVisualX, dt) {
    const cur = Number(currentVisualX) || 0;
    const tgt = Number(targetVisualX) || 0;
    if (dt >= 1) return tgt;
    const safeDt = Math.max(0, Number(dt) || 0);
    const alpha = 1 - Math.exp(-26 * safeDt);
    const next = cur + (tgt - cur) * alpha;
    if (Math.abs(tgt - next) < 0.05) return tgt;
    return next;
  }

  function calculateConveyorRenderX(viewportWidth, visualX, prunedPx, arrowWidth) {
    const vpW = Math.max(0, Number(viewportWidth) || 0);
    const aw = arrowWidth || 42;
    return (vpW / 2) - (aw / 2) - ((Number(visualX) || 0) - (Number(prunedPx) || 0));
  }

  const GameLogic = {
    UP,
    DOWN,
    LEFT,
    RIGHT,
    normalizeKey,
    resolveDirectionFromKey,
    isActionKey,
    formatKeyLabel,
    getExpectedCodeIndex,
    evaluateStratagemInput,
    calculateRoundSummary,
    calculateSignalMatch,
    getCaptchaShortestDirection,
    calculateTimeRestore,
    parseCodeString,
    formatDurationMMSSCS,
    getPhase2CheckpointStatus,
    shouldCompletePhase2Extraction,
    calculateConveyorOffset,
    stepConveyorVisualScroll,
    calculateConveyorRenderX
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameLogic;
  }
  globalScope.GameLogic = GameLogic;
})(typeof window !== 'undefined' ? window : globalThis);
