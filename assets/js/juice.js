/* Sam's Stash — Shared 2D Canvas Game-Feel ("Juice") Engine */
(function () {
  "use strict";

  class JuiceEngine {
    constructor() {
      this.hitstop = 0;
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRot = 0;
      this.flashAlpha = 0;
      this.flashColor = "#ffffff";
      this.particles = [];
      this.rings = [];
      this.texts = [];
    }

    reset() {
      this.hitstop = 0;
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRot = 0;
      this.flashAlpha = 0;
      this.particles.length = 0;
      this.rings.length = 0;
      this.texts.length = 0;
    }

    freeze(seconds) {
      this.hitstop = Math.max(this.hitstop, Math.min(seconds, 0.14));
    }

    shake(amount) {
      // Balanced cap so chaos feels punchy, never unreadable
      this.shakeMag = Math.min(18, Math.max(this.shakeMag, amount));
    }

    flash(color, alpha) {
      this.flashColor = color || "#ffffff";
      this.flashAlpha = Math.max(this.flashAlpha, Math.min(alpha || 0.28, 0.45));
    }

    burst(x, y, color, count, opts) {
      const o = opts || {};
      const speedMin = o.speedMin ?? 80;
      const speedMax = o.speedMax ?? 280;
      const sizeMin = o.sizeMin ?? 2.5;
      const sizeMax = o.sizeMax ?? 6;
      const lifeMin = o.lifeMin ?? 0.28;
      const lifeMax = o.lifeMax ?? 0.65;
      const gravity = o.gravity ?? 380;
      const spread = o.spread ?? Math.PI * 2;
      const baseAngle = o.angle ?? 0;
      const shape = o.shape || "circle";
      const colors = Array.isArray(color) ? color : [color];

      for (let i = 0; i < count; i++) {
        const a = spread >= Math.PI * 1.99
          ? Math.random() * Math.PI * 2
          : baseAngle + (Math.random() - 0.5) * spread;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        const life = lifeMin + Math.random() * (lifeMax - lifeMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color: colors[Math.floor(Math.random() * colors.length)],
          life,
          maxLife: life,
          gravity,
          drag: o.drag ?? 0.96,
          shape,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10
        });
      }
      if (this.particles.length > 320) {
        this.particles.splice(0, this.particles.length - 320);
      }
    }

    ring(x, y, color, maxRadius, duration) {
      this.rings.push({
        x,
        y,
        color: color || "#f4c84a",
        radius: 6,
        maxRadius: maxRadius || 68,
        life: duration || 0.42,
        maxLife: duration || 0.42
      });
    }

    floatText(x, y, text, color, opts) {
      const o = opts || {};
      this.texts.push({
        x,
        y,
        vy: o.vy ?? -65,
        text,
        color: color || "#f4c84a",
        size: o.size ?? 15,
        life: o.life ?? 0.85,
        maxLife: o.life ?? 0.85,
        scale: o.scale ?? 1.25
      });
    }

    // Returns true if simulation should freeze this frame (hitstop)
    step(dt) {
      // Decay screen shake & flash even during hitstop
      if (this.shakeMag > 0.15) {
        const a = Math.random() * Math.PI * 2;
        this.shakeX = Math.cos(a) * this.shakeMag;
        this.shakeY = Math.sin(a) * this.shakeMag;
        this.shakeRot = (Math.random() - 0.5) * this.shakeMag * 0.0028;
        this.shakeMag *= Math.pow(0.0018, dt);
      } else {
        this.shakeMag = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeRot = 0;
      }

      if (this.flashAlpha > 0.005) {
        this.flashAlpha *= Math.pow(0.002, dt);
      } else {
        this.flashAlpha = 0;
      }

      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        return true;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        const d = Math.pow(p.drag, dt * 60);
        p.vx *= d;
        p.vy *= d;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        r.radius = 6 + (r.maxRadius - 6) * (1 - Math.pow(1 - t, 3));
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const f = this.texts[i];
        f.life -= dt;
        if (f.life <= 0) {
          this.texts.splice(i, 1);
          continue;
        }
        f.y += f.vy * dt;
        f.vy *= Math.pow(0.25, dt);
        f.scale += (1 - f.scale) * Math.min(1, dt * 12);
      }
      return false;
    }

    applyCamera(ctx, width, height) {
      if (this.shakeMag > 0) {
        ctx.translate(width / 2 + this.shakeX, height / 2 + this.shakeY);
        ctx.rotate(this.shakeRot);
        ctx.translate(-width / 2, -height / 2);
      }
    }

    drawEffects(ctx, width, height) {
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(1.5, alpha * 5);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const t = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 1.15);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const s = p.size * (0.4 + 0.6 * t);
        if (p.shape === "square") {
          ctx.fillRect(-s, -s, s * 2, s * 2);
        } else if (p.shape === "star") {
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * s * 1.4, Math.sin(a) * s * 1.4);
            ctx.lineTo(Math.cos(a + Math.PI / 4) * s * 0.45, Math.sin(a + Math.PI / 4) * s * 0.45);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (let i = 0; i < this.texts.length; i++) {
        const f = this.texts[i];
        const t = Math.max(0, f.life / f.maxLife);
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 1.4);
        ctx.translate(f.x, f.y);
        ctx.scale(f.scale, f.scale);
        ctx.font = `700 ${f.size}px "Press Start 2P", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(12, 10, 24, 0.9)";
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }

      if (this.flashAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function startLoop(onTick) {
    let last = performance.now();
    let rafId = 0;
    let running = true;
    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      onTick(dt, now / 1000);
      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);
    return () => {
      running = false;
      cancelAnimationFrame(rafId);
    };
  }

  function setupHiDpiCanvas(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  window.Juice = {
    JuiceEngine,
    lerp,
    clamp,
    startLoop,
    setupHiDpiCanvas,
    drawRoundedRect
  };
})();
