import type { Assets } from "./assets";
import { relicImage } from "./assets";
import { hazardRect, moverRect, run, type Particle } from "./sim";
import { DRAW_H, FOOT_X, FOOT_Y, PH, PW, VIEW_TARGET_MAX, VIEW_TARGET_MIN } from "./metrics";

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 97) % 1000,
  y: ((i * 53) % 100) / 100,
  a: 0.25 + (i % 5) * 0.12,
  s: i % 4 === 0 ? 2 : 1,
}));

export function viewOf(cssW: number, cssH: number): { viewW: number; viewH: number } {
  const short = Math.min(cssW, cssH);
  const target = Math.max(VIEW_TARGET_MIN, Math.min(VIEW_TARGET_MAX, short * 0.22));
  return { viewW: (DRAW_H / target) * cssW, viewH: (DRAW_H / target) * cssH };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function plate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hot: boolean): void {
  ctx.fillStyle = "#141a2b";
  roundRect(ctx, x, y, w, h, Math.min(10, h / 2));
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hot ? "#b794f6" : "#3ad7ff";
  ctx.stroke();
  ctx.strokeStyle = "rgba(183,148,246,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 3);
  ctx.lineTo(x + w - 8, y + 3);
  ctx.stroke();
}

function backdrop(ctx: CanvasRenderingContext2D, w: number, h: number, camX: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#070910");
  g.addColorStop(0.5, "#10182c");
  g.addColorStop(1, "#1a1024");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#e7f4ff";
  for (const s of STARS) {
    const x = (((s.x - camX * 0.08) % w) + w) % w;
    ctx.globalAlpha = s.a;
    ctx.fillRect(x, s.y * h * 0.55, s.s, s.s);
  }
  ctx.globalAlpha = 1;

  const horizon = h * 0.46;
  ctx.strokeStyle = "rgba(58, 215, 255, 0.09)";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 7; i++) {
    const y = horizon + (h - horizon) * (i / 7) ** 1.35;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  const vanish = w * 0.5;
  const span = w / 7;
  const shift = ((camX * 0.15) % span);
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(vanish, horizon);
    ctx.lineTo(vanish + i * span - shift, h);
    ctx.stroke();
  }

  for (let i = 0; i < 8; i++) {
    const x = ((((i * 220 - camX * 0.28) % (w + 260)) + w + 260) % (w + 260)) - 80;
    const th = 70 + ((i * 47) % 150);
    const tw = 28 + (i % 3) * 16;
    ctx.fillStyle = "#0c1222";
    ctx.fillRect(x, horizon - th, tw, th);
    ctx.fillStyle = i % 2 === 0 ? "rgba(58,215,255,0.55)" : "rgba(183,148,246,0.55)";
    ctx.fillRect(x + 4, horizon - th + 10, 6, 3);
    ctx.fillRect(x + 4, horizon - th + 22, 6, 3);
  }
}

export function render(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  assets: Assets | null,
  reduce: boolean,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = ctx.canvas;
  const bw = Math.max(1, Math.round(cssW * dpr));
  const bh = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }

  const { viewW, viewH } = viewOf(cssW, cssH);
  const shake = reduce ? 0 : run.shake;
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  backdrop(ctx, cssW, cssH, run.camX);

  const level = run.level;
  if (!level || run.mode === "title" || run.mode === "select") {
    if (run.flash > 0) veil(ctx, cssW, cssH);
    return;
  }

  const scale = cssW / viewW;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (-run.camX * scale + sx) * dpr, (-run.camY * scale + sy) * dpr);

  const time = run.simTime;
  for (const hz of level.def.hazards) {
    const r = hazardRect(hz, time);
    if (hz.kind === "laser") {
      const pulse = 0.45 + Math.sin(time * 9 + r.x) * 0.15;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "#ff3d78";
      roundRect(ctx, r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffe6f2";
      ctx.fillRect(r.x + 4, r.y + r.h * 0.4, r.w - 8, Math.max(2, r.h * 0.2));
      ctx.globalAlpha = 1;
    } else {
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      ctx.fillStyle = "rgba(255,61,120,0.25)";
      ctx.beginPath();
      ctx.arc(cx, cy, r.w * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd0e4";
      ctx.beginPath();
      ctx.arc(cx, cy, r.w * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ff3d78";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - r.w * 0.7, cy);
      ctx.lineTo(cx, cy - r.h * 0.55);
      ctx.lineTo(cx + r.w * 0.15, cy - 2);
      ctx.lineTo(cx + r.w * 0.7, cy + 4);
      ctx.stroke();
    }
  }

  for (const s of level.def.solids) plate(ctx, s.x, s.y, s.w, s.h, false);
  for (const m of level.def.movers) {
    const r = moverRect(m, time);
    plate(ctx, r.x, r.y, r.w, r.h, true);
    ctx.strokeStyle = "#3ad7ff";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(r.x + 10, r.y + r.h / 2);
    ctx.lineTo(r.x + r.w - 10, r.y + r.h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const cp of level.checkpoints) {
    const size = 52;
    const x = cp.x + PW / 2 - size / 2;
    const y = cp.feet - size - 6 + Math.sin(time * 2 + cp.x) * 3;
    ctx.globalAlpha = cp.armed ? 1 : 0.45;
    if (assets) ctx.drawImage(assets.hex, x, y, size, size);
    else {
      ctx.strokeStyle = "#3ad7ff";
      ctx.strokeRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
  }

  for (const coin of level.coins) {
    if (coin.taken) continue;
    const bob = Math.sin(time * 3 + coin.x) * 4;
    const s = 28;
    if (assets) ctx.drawImage(assets.crystal, coin.x - s / 2, coin.y - s / 2 + bob, s, s);
  }

  for (const relic of level.relics) {
    if (relic.taken) continue;
    const s = 46;
    const bob = Math.sin(time * 2.2 + relic.y) * 3;
    if (assets) ctx.drawImage(relicImage(assets, relic.kind), relic.x - s / 2, relic.y - s / 2 + bob, s, s);
  }

  const goal = level.def.goal;
  ctx.fillStyle = "#222a40";
  ctx.fillRect(goal.x + goal.w * 0.42, goal.y + 28, 8, goal.h - 20);
  ctx.fillStyle = "#b794f6";
  const wave = reduce ? 0 : Math.sin(time * 4) * 5;
  ctx.beginPath();
  ctx.moveTo(goal.x + goal.w * 0.42 + 8, goal.y + 32);
  ctx.lineTo(goal.x + goal.w * 0.42 + 36 + wave, goal.y + 46);
  ctx.lineTo(goal.x + goal.w * 0.42 + 8, goal.y + 60);
  ctx.closePath();
  ctx.fill();
  if (assets) {
    const os = 62;
    ctx.drawImage(
      assets.orb,
      goal.x + goal.w / 2 - os / 2,
      goal.y - 18 + (reduce ? 0 : Math.sin(time * 2) * 4),
      os,
      os,
    );
  }

  ctx.font = "600 16px Rajdhani, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#93a4c3";
  for (const sign of level.def.signs) {
    ctx.fillStyle = "rgba(18,24,42,0.8)";
    const width = Math.max(72, sign.text.length * 8);
    roundRect(ctx, sign.x, sign.y - 16, width, 22, 6);
    ctx.fill();
    ctx.fillStyle = "#3ad7ff";
    ctx.textAlign = "left";
    ctx.fillText(sign.text, sign.x + 6, sign.y);
    ctx.textAlign = "center";
  }

  drawPlayer(ctx, assets, reduce);
  for (const p of run.particles) drawParticle(ctx, p);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (run.toastT > 0 && run.mode === "play") {
    ctx.globalAlpha = Math.min(1, run.toastT);
    ctx.font = "600 22px Orbitron, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e7f4ff";
    ctx.fillText(run.toast, cssW / 2, cssH * 0.22);
    ctx.globalAlpha = 1;
  }
  if (run.flash > 0) veil(ctx, cssW, cssH);
}

function veil(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.globalAlpha = Math.min(0.45, run.flash);
  ctx.fillStyle = "#ff3d78";
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.globalAlpha = Math.max(0, p.life / p.max);
  ctx.fillStyle = p.color;
  ctx.fillRect(p.x, p.y, p.s, p.s);
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx: CanvasRenderingContext2D, assets: Assets | null, reduce: boolean): void {
  const player = run.player;
  if (player.invuln > 0 && Math.sin(run.time * 40) > 0) return;
  const bob = !reduce && player.grounded ? Math.sin(run.time * 12) * Math.min(1, Math.abs(player.vx) / RUN_SAFE) * 2.2 : 0;
  const squash = 1 + player.landT * 0.18;
  ctx.save();
  ctx.translate(player.x + PW / 2, player.y + PH + bob);
  if (player.facing < 0) ctx.scale(-1, 1);
  if (!player.grounded) ctx.rotate(Math.max(-0.18, Math.min(0.18, player.vx / 900)));
  ctx.scale(squash, 1 / squash);
  if (assets) {
    const drawW = DRAW_H * (assets.hero.width / assets.hero.height);
    ctx.drawImage(assets.hero, -drawW * FOOT_X, -DRAW_H * FOOT_Y, drawW, DRAW_H);
  } else {
    ctx.fillStyle = "#3ad7ff";
    ctx.fillRect(-PW / 2, -PH, PW, PH);
  }
  ctx.restore();
}

const RUN_SAFE = 255;
