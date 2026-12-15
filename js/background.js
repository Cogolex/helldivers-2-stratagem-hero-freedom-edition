(function (globalScope) {
  'use strict';

  const BackgroundFX = {
    canvas: null,
    ctx: null,
    rainCanvas: null,
    rainCtx: null,
    rafId: 0,
    lastTime: 0,
    lastDrawTime: 0,
    radarAngle: 0,
    theme: 'gold',
    rainActive: false,
    reducedMotion: false,

    stars: [],
    embers: [],
    rainDrops: [],

    init: function () {
      BackgroundFX.canvas = document.getElementById('bg-canvas');
      BackgroundFX.rainCanvas = document.getElementById('rain-canvas');
      if (!BackgroundFX.canvas) return;

      BackgroundFX.ctx = BackgroundFX.canvas.getContext('2d');
      if (BackgroundFX.rainCanvas) {
        BackgroundFX.rainCtx = BackgroundFX.rainCanvas.getContext('2d');
      }

      BackgroundFX.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      for (let i = 0; i < 40; i++) {
        BackgroundFX.stars.push({
          x: Math.random(),
          y: Math.random(),
          size: 1.2 + Math.random() * 1.4,
          speed: 0.005 + Math.random() * 0.01,
          alpha: 0.25 + Math.random() * 0.5
        });
      }

      for (let i = 0; i < 18; i++) {
        BackgroundFX.embers.push({
          x: Math.random(),
          y: Math.random(),
          vx: (Math.random() - 0.5) * 0.01,
          vy: -(0.016 + Math.random() * 0.025),
          size: 1.6 + Math.random() * 1.6,
          alpha: 0.25 + Math.random() * 0.45
        });
      }

      for (let i = 0; i < 50; i++) {
        BackgroundFX.rainDrops.push({
          x: Math.random(),
          y: Math.random(),
          len: 18 + Math.random() * 24,
          speed: 1.4 + Math.random() * 0.8
        });
      }

      BackgroundFX.resize();
      window.addEventListener('resize', BackgroundFX.resize);

      if (!BackgroundFX.reducedMotion) {
        BackgroundFX.lastTime = performance.now();
        BackgroundFX.rafId = requestAnimationFrame(BackgroundFX.tick);
      }
    },

    resize: function () {
      if (BackgroundFX.canvas) {
        BackgroundFX.canvas.width = window.innerWidth;
        BackgroundFX.canvas.height = window.innerHeight;
      }
      if (BackgroundFX.rainCanvas && BackgroundFX.rainCanvas.parentElement) {
        const rect = BackgroundFX.rainCanvas.parentElement.getBoundingClientRect();
        BackgroundFX.rainCanvas.width = Math.max(300, Math.floor(rect.width));
        BackgroundFX.rainCanvas.height = Math.max(200, Math.floor(rect.height));
      }
    },

    setTheme: function (theme) {
      BackgroundFX.theme = theme || 'gold';
    },

    setRain: function (active) {
      BackgroundFX.rainActive = Boolean(active);
      if (BackgroundFX.rainCanvas) {
        BackgroundFX.rainCanvas.style.opacity = active ? '1' : '0';
      }
    },

    getPalette: function () {
      switch (BackgroundFX.theme) {
        case 'cyan':
          return { primary: '0, 234, 255' };
        case 'red':
          return { primary: '255, 52, 52' };
        case 'violet':
          return { primary: '179, 71, 255' };
        default:
          return { primary: '255, 232, 0' };
      }
    },

    tick: function (now) {
      BackgroundFX.rafId = requestAnimationFrame(BackgroundFX.tick);
      if (document.hidden || !BackgroundFX.ctx || !BackgroundFX.canvas) return;
      if (now - BackgroundFX.lastDrawTime < 40) return; // ~25fps lightweight overlay

      const dt = Math.min((now - BackgroundFX.lastTime) / 1000, 0.08);
      BackgroundFX.lastTime = now;
      BackgroundFX.lastDrawTime = now;

      const ctx = BackgroundFX.ctx;
      const w = BackgroundFX.canvas.width;
      const h = BackgroundFX.canvas.height;
      const pal = BackgroundFX.getPalette();

      ctx.clearRect(0, 0, w, h);

      // Orbital radar rings + sweeping beam
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * 0.45;
      BackgroundFX.radarAngle = (BackgroundFX.radarAngle + dt * 0.45) % (Math.PI * 2);

      ctx.strokeStyle = `rgba(${pal.primary}, 0.08)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.55, 0, Math.PI * 2);
      ctx.moveTo(cx + maxR * 0.85, cy);
      ctx.arc(cx, cy, maxR * 0.85, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(${pal.primary}, 0.055)`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, BackgroundFX.radarAngle - 0.3, BackgroundFX.radarAngle);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(${pal.primary}, 0.2)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(BackgroundFX.radarAngle) * maxR, cy + Math.sin(BackgroundFX.radarAngle) * maxR);
      ctx.stroke();

      // Stars
      ctx.fillStyle = 'rgba(235, 244, 255, 0.5)';
      for (let i = 0; i < BackgroundFX.stars.length; i++) {
        const s = BackgroundFX.stars[i];
        s.y += s.speed * dt;
        if (s.y > 1) s.y -= 1;
        ctx.fillRect(s.x * w, s.y * h, s.size, s.size);
      }

      // Rising tactical embers
      ctx.fillStyle = `rgba(${pal.primary}, 0.55)`;
      for (let i = 0; i < BackgroundFX.embers.length; i++) {
        const e = BackgroundFX.embers[i];
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y < -0.05) {
          e.y = 1.05;
          e.x = Math.random();
        }
        ctx.fillRect(e.x * w, e.y * h, e.size, e.size);
      }

      // Heavy Rain overlay streaks
      if (BackgroundFX.rainActive && BackgroundFX.rainCtx && BackgroundFX.rainCanvas) {
        const rctx = BackgroundFX.rainCtx;
        const rw = BackgroundFX.rainCanvas.width;
        const rh = BackgroundFX.rainCanvas.height;
        rctx.clearRect(0, 0, rw, rh);
        rctx.strokeStyle = 'rgba(130, 210, 255, 0.4)';
        rctx.lineWidth = 1.4;
        rctx.beginPath();
        for (let i = 0; i < BackgroundFX.rainDrops.length; i++) {
          const d = BackgroundFX.rainDrops[i];
          d.y += d.speed * dt;
          d.x -= d.speed * 0.18 * dt;
          if (d.y > 1.05) {
            d.y = -0.05;
            d.x = Math.random() * 1.1;
          }
          const px = d.x * rw;
          const py = d.y * rh;
          rctx.moveTo(px, py);
          rctx.lineTo(px - d.len * 0.22, py + d.len);
        }
        rctx.stroke();
      }
    }
  };

  globalScope.BackgroundFX = BackgroundFX;
})(typeof window !== 'undefined' ? window : globalThis);
