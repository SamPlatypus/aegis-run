import type { Actions } from "./input";
import {
  ACC_A,
  ACC_G,
  APEX_BAND,
  BUFFER,
  COYOTE,
  DJUMP,
  FRIC,
  GRAV_APEX,
  GRAV_DOWN,
  GRAV_UP,
  JUMP,
  PH,
  PW,
  RUN,
  TERM,
} from "./metrics";
import {
  LEVELS,
  type CheckpointDef,
  type CoinDef,
  type HazardDef,
  type LevelDef,
  type MoverDef,
  type RelicDef,
  type RelicKind,
  type SolidDef,
  spawnTop,
} from "./levels";

export type Mode = "title" | "select" | "play" | "pause" | "dead" | "clear";

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  s: number;
};

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  groundOneWay: boolean;
  jumpsLeft: number;
  coyote: number;
  jumpBuffer: number;
  dropTimer: number;
  riding: string | null;
  facing: 1 | -1;
  landT: number;
  invuln: number;
  wasJumpHeld: boolean;
};

type LiveCoin = CoinDef & { taken: boolean };
type LiveRelic = RelicDef & { taken: boolean };
type LiveCp = CheckpointDef & { armed: boolean };

export type LiveLevel = {
  def: LevelDef;
  coins: LiveCoin[];
  relics: LiveRelic[];
  checkpoints: LiveCp[];
};

export type Save = {
  v: 1;
  unlocked: number;
  best: number[];
  cleared: boolean[];
  relics: string[];
  muted: boolean;
  last: number;
};

export type Run = {
  mode: Mode;
  levelIndex: number;
  level: LiveLevel | null;
  player: Player;
  spawn: { x: number; y: number };
  coins: number;
  camX: number;
  camY: number;
  camReady: boolean;
  simTime: number;
  time: number;
  shake: number;
  flash: number;
  toast: string;
  toastT: number;
  particles: Particle[];
  save: Save;
};

export type Snap = {
  mode: Mode;
  coins: number;
  levelIndex: number;
  levelName: string;
  subtitle: string;
  muted: boolean;
  ready: boolean;
  levels: { id: string; name: string; subtitle: string; best: number; open: boolean; cleared: boolean }[];
  relics: Record<RelicKind, boolean>;
};

const SAVE_KEY = "aegis-run-save-v1";

function emptySave(): Save {
  return {
    v: 1,
    unlocked: 1,
    best: [0, 0, 0],
    cleared: [false, false, false],
    relics: [],
    muted: false,
    last: 0,
  };
}

function freshPlayer(x: number, y: number): Player {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    grounded: true,
    groundOneWay: false,
    jumpsLeft: 2,
    coyote: COYOTE,
    jumpBuffer: 0,
    dropTimer: 0,
    riding: null,
    facing: 1,
    landT: 0,
    invuln: 0,
    wasJumpHeld: false,
  };
}

export const run: Run = {
  mode: "title",
  levelIndex: 0,
  level: null,
  player: freshPlayer(80, spawnTop(920)),
  spawn: { x: 80, y: spawnTop(920) },
  coins: 0,
  camX: 0,
  camY: 0,
  camReady: false,
  simTime: 0,
  time: 0,
  shake: 0,
  flash: 0,
  toast: "",
  toastT: 0,
  particles: [],
  save: emptySave(),
};

let snap: Snap = null as unknown as Snap;
const listeners = new Set<() => void>();
let ready = false;

function publish(): void {
  snap = toSnap();
  listeners.forEach((fn) => fn());
}

const SERVER_SNAP: Snap = toSnap();
snap = SERVER_SNAP;

function toSnap(): Snap {
  const relics: Record<RelicKind, boolean> = {
    vial: run.save.relics.includes("l1-vial"),
    dagger: run.save.relics.includes("l2-dagger"),
    blade: run.save.relics.includes("l2-blade"),
    orb: run.save.relics.includes("l3-orb"),
  };
  const level = run.level?.def;
  return {
    mode: run.mode,
    coins: run.coins,
    levelIndex: run.levelIndex,
    levelName: level?.name ?? "",
    subtitle: level?.subtitle ?? "",
    muted: run.save.muted,
    ready,
    levels: LEVELS.map((def, i) => ({
      id: def.id,
      name: def.name,
      subtitle: def.subtitle,
      best: run.save.best[i] ?? 0,
      open: i < run.save.unlocked,
      cleared: !!run.save.cleared[i],
    })),
    relics,
  };
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getSnap(): Snap {
  return snap;
}

export function getServerSnap(): Snap {
  return SERVER_SNAP;
}

export function setReady(next: boolean): void {
  ready = next;
  publish();
}

export function hydrateSave(raw: string | null): void {
  if (!raw) return;
  try {
    const data = JSON.parse(raw) as Partial<Save>;
    if (data.v !== 1) return;
    run.save = {
      ...emptySave(),
      ...data,
      best: [0, 0, 0].map((n, i) => (typeof data.best?.[i] === "number" ? data.best[i] : n)),
      cleared: [false, false, false].map((n, i) => (typeof data.cleared?.[i] === "boolean" ? data.cleared[i] : n)),
      relics: Array.isArray(data.relics) ? data.relics.filter((id) => typeof id === "string") : [],
      unlocked: Math.min(3, Math.max(1, data.unlocked ?? 1)),
      last: Math.min(2, Math.max(0, data.last ?? 0)),
    };
    publish();
  } catch {
    /* ignore corrupt saves */
  }
}

export function readSaveKey(): string {
  return SAVE_KEY;
}

function persist(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(run.save));
  } catch {
    /* private mode */
  }
}

export function toggleMute(): boolean {
  run.save.muted = !run.save.muted;
  persist();
  publish();
  return run.save.muted;
}

function liveLevel(index: number): LiveLevel {
  const def = LEVELS[index]!;
  return {
    def,
    coins: def.coins.map((c) => ({ ...c, taken: false })),
    relics: def.relics.map((r) => ({ ...r, taken: run.save.relics.includes(r.id) })),
    checkpoints: def.checkpoints.map((c) => ({ ...c, armed: false })),
  };
}

export function openSelect(): void {
  run.mode = "select";
  publish();
}

export function openTitle(): void {
  run.mode = "title";
  publish();
}

export function pauseGame(): void {
  if (run.mode === "play") {
    run.mode = "pause";
    publish();
  }
}

export function resume(): void {
  if (run.mode === "pause") {
    run.mode = "play";
    publish();
  }
}

function toast(text: string): void {
  run.toast = text;
  run.toastT = 1.6;
}

function burst(x: number, y: number, color: string, n: number, speed = 140): void {
  for (let i = 0; i < n; i++) {
    if (run.particles.length > 90) run.particles.shift();
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random());
    run.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0.35 + Math.random() * 0.25,
      max: 0.6,
      color,
      s: 2 + Math.random() * 3,
    });
  }
}

export function startLevel(index: number): void {
  const i = Math.max(0, Math.min(LEVELS.length - 1, index));
  const level = liveLevel(i);
  const spawn = { x: level.def.spawn.x, y: spawnTop(level.def.spawn.feet) };
  run.levelIndex = i;
  run.level = level;
  run.player = freshPlayer(spawn.x, spawn.y);
  run.spawn = spawn;
  run.coins = 0;
  run.simTime = 0;
  run.shake = 0;
  run.flash = 0;
  run.particles = [];
  run.camReady = false;
  run.mode = "play";
  run.save.last = i;
  persist();
  toast(level.def.name.toUpperCase());
  publish();
}

export function continueRun(): void {
  const next = run.save.cleared.findIndex((c) => !c);
  startLevel(next === -1 ? run.save.last : next);
}

export function respawn(): void {
  run.player.x = run.spawn.x;
  run.player.y = run.spawn.y;
  run.player.vx = 0;
  run.player.vy = 0;
  run.player.grounded = true;
  run.player.jumpsLeft = 2;
  run.player.coyote = COYOTE;
  run.player.riding = null;
  run.player.invuln = 0.85;
  run.mode = "play";
  run.flash = 0;
  publish();
}

export function restartLevel(): void {
  startLevel(run.levelIndex);
}

function pose(base: number, amp = 0, speed = 0, phase = 0, time = 0): number {
  return base + Math.sin(time * speed + phase) * amp;
}

export function moverRect(m: MoverDef, time: number): SolidDef {
  return {
    id: m.id,
    x: m.axis === "x" ? pose(m.x, m.amp, m.speed, m.phase, time) : m.x,
    y: m.axis === "y" ? pose(m.y, m.amp, m.speed, m.phase, time) : m.y,
    w: m.w,
    h: m.h,
  };
}

export function hazardRect(h: HazardDef, time: number): { x: number; y: number; w: number; h: number } {
  return {
    x: h.axis === "x" ? pose(h.x, h.amp ?? 0, h.speed ?? 0, h.phase ?? 0, time) : h.x,
    y: h.axis === "y" ? pose(h.y, h.amp ?? 0, h.speed ?? 0, h.phase ?? 0, time) : h.y,
    w: h.w,
    h: h.h,
  };
}

type Body = { x: number; y: number; w: number; h: number };

function overlap(a: Body, b: Body): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function solidsNow(level: LiveLevel, time: number): SolidDef[] {
  return [...level.def.solids, ...level.def.movers.map((m) => moverRect(m, time))];
}

function kill(reason: string): void {
  if (run.mode !== "play") return;
  run.mode = "dead";
  run.player.vx = 0;
  run.player.vy = 0;
  run.shake = 14;
  run.flash = 0.7;
  burst(run.player.x + PW / 2, run.player.y + PH / 2, "#ff4d8d", 16, 180);
  toast(reason);
  publish();
}

function collectNear(px: number, py: number, x: number, y: number, r: number): boolean {
  const cx = Math.max(px, Math.min(x, px + PW));
  const cy = Math.max(py, Math.min(y, py + PH));
  const dx = cx - x;
  const dy = cy - y;
  return dx * dx + dy * dy <= r * r;
}

export type StepEvent = "jump" | "djump" | "coin" | "die" | "checkpoint" | "relic" | "goal" | "land";

export function step(state: Run, actions: Actions, dt: number): StepEvent[] {
  const events: StepEvent[] = [];
  state.toastT = Math.max(0, state.toastT - dt);
  state.shake = Math.max(0, state.shake - dt * 28);
  state.flash = Math.max(0, state.flash - dt * 1.4);
  state.player.landT = Math.max(0, state.player.landT - dt * 5);
  state.player.invuln = Math.max(0, state.player.invuln - dt);
  state.player.dropTimer = Math.max(0, state.player.dropTimer - dt);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]!;
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  if (state.mode !== "play" || !state.level) return events;

  const level = state.level;
  const player = state.player;
  state.simTime += dt;
  const time = state.simTime;

  if (player.riding) {
    const mover = level.def.movers.find((m) => m.id === player.riding);
    if (mover) {
      const now = moverRect(mover, time);
      const prev = moverRect(mover, time - dt);
      player.x += now.x - prev.x;
      player.y += now.y - prev.y;
    }
  }

  const target = actions.moveX * RUN;
  const accel = player.grounded ? ACC_G : ACC_A;
  if (Math.abs(actions.moveX) > 0.08) {
    const d = target - player.vx;
    const max = accel * dt;
    player.vx += Math.sign(d) * Math.min(Math.abs(d), max);
    player.facing = actions.moveX < 0 ? -1 : 1;
  } else if (player.grounded) {
    const max = FRIC * dt;
    const d = -player.vx;
    player.vx += Math.sign(d) * Math.min(Math.abs(d), max);
    if (Math.abs(player.vx) < 10) player.vx = 0;
  } else {
    player.vx *= Math.max(0, 1 - 0.55 * dt);
  }

  let g = player.vy < 0 ? GRAV_UP : GRAV_DOWN;
  if (player.vy < 0 && player.vy > -APEX_BAND) g = GRAV_APEX;
  player.vy = Math.min(TERM, player.vy + g * dt);

  if (actions.jumpPressed) player.jumpBuffer = BUFFER;
  player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

  const wantDrop = actions.jumpPressed && actions.down && player.grounded && player.groundOneWay;
  if (wantDrop) {
    player.dropTimer = 0.18;
    player.vy = 60;
    player.grounded = false;
    player.riding = null;
    player.jumpBuffer = 0;
  } else if (player.jumpBuffer > 0 && (player.grounded || player.coyote > 0)) {
    player.vy = JUMP;
    player.jumpsLeft = 1;
    player.grounded = false;
    player.coyote = 0;
    player.jumpBuffer = 0;
    player.riding = null;
    player.groundOneWay = false;
    events.push("jump");
    burst(player.x + PW / 2, player.y + PH, "#3ad7ff", 6, 80);
  } else if (player.jumpBuffer > 0 && player.jumpsLeft > 0 && !player.grounded && player.coyote <= 0) {
    player.vy = DJUMP;
    player.jumpsLeft = 0;
    player.jumpBuffer = 0;
    events.push("djump");
    burst(player.x + PW / 2, player.y + PH * 0.6, "#b794f6", 8, 100);
  }

  if (player.wasJumpHeld && !actions.jumpHeld && player.vy < -80) player.vy *= 0.48;
  player.wasJumpHeld = actions.jumpHeld;

  const cols = solidsNow(level, time);
  const supports = [...level.def.movers.map((m) => moverRect(m, time)), ...level.def.solids];
  const sub = Math.max(1, Math.ceil((Math.max(Math.abs(player.vx), Math.abs(player.vy)) * dt) / 7));
  const sdt = dt / sub;
  let ground: SolidDef | null = null;

  for (let s = 0; s < sub; s++) {
    player.x += player.vx * sdt;
    for (const solid of cols) {
      if (solid.oneWay) continue;
      if (!overlap(playerBox(player), solid)) continue;
      const overlapY = Math.min(player.y + PH, solid.y + solid.h) - Math.max(player.y, solid.y);
      if (overlapY < 8) continue;
      if (player.vx > 0) player.x = solid.x - PW;
      else if (player.vx < 0) player.x = solid.x + solid.w;
      else player.x = player.x < solid.x ? solid.x - PW : solid.x + solid.w;
      player.vx = 0;
    }
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    }
    if (player.x + PW > level.def.width) {
      player.x = level.def.width - PW;
      player.vx = 0;
    }

    const prevBottom = player.y + PH;
    player.y += player.vy * sdt;
    let landed: SolidDef | null = null;
    for (const solid of supports) {
      if (!overlap(playerBox(player), solid)) continue;
      const overlapX = Math.min(player.x + PW, solid.x + solid.w) - Math.max(player.x, solid.x);
      if (overlapX < 4) continue;
      if (player.vy >= 0 && prevBottom <= solid.y + 4) {
        if (solid.oneWay && player.dropTimer > 0) continue;
        if (betterSupport(landed, solid, player)) landed = solid;
      } else if (player.vy < 0 && !solid.oneWay) {
        const prevTop = prevBottom - PH;
        if (prevTop >= solid.y + solid.h - 3) {
          player.y = solid.y + solid.h;
          player.vy = 0;
        }
      }
    }
    if (landed) {
      player.y = landed.y - PH;
      player.vy = 0;
      ground = landed;
    }
  }

  const wasGround = player.grounded;
  if (!ground) {
    const probe = { x: player.x, y: player.y + 2, w: PW, h: PH };
    for (const solid of supports) {
      if (player.dropTimer > 0 && solid.oneWay) continue;
      if (!overlap(probe, solid)) continue;
      if (overlap(playerBox(player), solid)) continue;
      if (player.y + PH <= solid.y + 3 && betterSupport(ground, solid, player)) ground = solid;
    }
    if (ground) player.y = ground.y - PH;
  }

  player.grounded = !!ground;
  player.groundOneWay = !!ground?.oneWay;
  player.riding = ground && ground.id.startsWith("m") ? ground.id : null;
  if (player.grounded) {
    player.coyote = COYOTE;
    player.jumpsLeft = 2;
    if (!wasGround) {
      player.landT = 1;
      events.push("land");
    }
  } else {
    player.coyote -= dt;
    if (player.coyote <= 0 && player.jumpsLeft > 1) player.jumpsLeft = 1;
  }

  if (player.y > level.def.height - 70) {
    kill("SIGNAL LOST");
    events.push("die");
    return events;
  }

  if (player.invuln <= 0) {
    const inset = { x: player.x + 5, y: player.y + 6, w: PW - 10, h: PH - 10 };
    for (const hz of level.def.hazards) {
      const rect = hazardRect(hz, time);
      if (overlap(inset, rect)) {
        kill(hz.kind === "bolt" ? "BOLT HIT" : "LASER HIT");
        events.push("die");
        return events;
      }
    }
  }

  for (const coin of level.coins) {
    if (coin.taken) continue;
    if (!collectNear(player.x, player.y, coin.x, coin.y, 20)) continue;
    coin.taken = true;
    state.coins += 1;
    events.push("coin");
    burst(coin.x, coin.y, "#7ef0ff", 8, 90);
  }

  for (const relic of level.relics) {
    if (relic.taken) continue;
    if (!collectNear(player.x, player.y, relic.x, relic.y, 26)) continue;
    relic.taken = true;
    if (!state.save.relics.includes(relic.id)) state.save.relics.push(relic.id);
    persist();
    events.push("relic");
    burst(relic.x, relic.y, "#b794f6", 12, 120);
    toast("RELIC SECURED");
  }

  for (const cp of level.checkpoints) {
    if (cp.armed) continue;
    const x = cp.x + PW / 2;
    const y = cp.feet - 28;
    if (!collectNear(player.x, player.y, x, y, 34)) continue;
    cp.armed = true;
    state.spawn = { x: cp.x, y: spawnTop(cp.feet) };
    events.push("checkpoint");
    burst(x, y, "#3ad7ff", 12, 110);
    toast("CHECKPOINT");
  }

  const goal = level.def.goal;
  if (overlap(playerBox(player), goal)) {
    state.mode = "clear";
    state.save.cleared[state.levelIndex] = true;
    state.save.unlocked = Math.max(state.save.unlocked, Math.min(3, state.levelIndex + 2));
    if (state.coins > (state.save.best[state.levelIndex] ?? 0)) state.save.best[state.levelIndex] = state.coins;
    persist();
    events.push("goal");
    burst(goal.x + goal.w / 2, goal.y + 30, "#3ad7ff", 18, 160);
    publish();
  }

  return events;
}

function betterSupport(current: SolidDef | null, next: SolidDef, player: Player): boolean {
  if (!current) return true;
  if (next.y < current.y - 1) return true;
  if (current.y < next.y - 1) return false;
  const span = (s: SolidDef) => Math.max(0, Math.min(player.x + PW, s.x + s.w) - Math.max(player.x, s.x));
  return span(next) >= span(current);
}

function playerBox(player: Player): Body {
  return { x: player.x, y: player.y, w: PW, h: PH };
}

let acc = 0;

export function frame(dt: number, actions: Actions): StepEvent[] {
  const capped = Math.min(0.05, Math.max(0, dt));
  run.time += capped;

  if (actions.pausePressed) {
    if (run.mode === "play") run.mode = "pause";
    else if (run.mode === "pause") run.mode = "play";
    publish();
  }
  if (actions.restartPressed && run.mode === "dead") respawn();

  if (run.mode !== "play") {
    run.toastT = Math.max(0, run.toastT - capped);
    run.shake = Math.max(0, run.shake - capped * 28);
    return [];
  }

  acc += capped;
  const events: StepEvent[] = [];
  let guard = 0;
  while (acc >= 1 / 60 && guard++ < 4) {
    events.push(...step(run, actions, 1 / 60));
    actions.jumpPressed = false;
    acc -= 1 / 60;
  }
  if (events.some((e) => e === "coin" || e === "relic")) publish();
  return events;
}

export function updateCamera(viewW: number, viewH: number, dt: number, landscape: boolean): void {
  if (!run.level || run.mode === "title" || run.mode === "select") return;
  const bias = landscape ? 0.4 : 0.5;
  const look = run.player.facing * viewW * 0.07;
  let tx = run.player.x + PW / 2 - viewW * 0.36 + look;
  let ty = run.player.y + PH * 0.45 - viewH * bias;
  const maxX = Math.max(0, run.level.def.width - viewW);
  const maxY = Math.max(0, run.level.def.height - viewH);
  tx = Math.max(0, Math.min(maxX, tx));
  ty = Math.max(0, Math.min(maxY, ty));
  if (!run.camReady) {
    run.camX = tx;
    run.camY = ty;
    run.camReady = true;
    return;
  }
  const k = 1 - Math.exp(-5 * dt);
  run.camX += (tx - run.camX) * k;
  run.camY += (ty - run.camY) * k;
}

export function progress(): number {
  const level = run.level;
  if (!level) return 0;
  const goal = level.def.goal.x;
  const start = level.def.spawn.x;
  return Math.max(0, Math.min(1, (run.player.x - start) / Math.max(1, goal - start)));
}

export function selfTest(): string {
  startLevel(0);
  const actions: Actions = {
    moveX: 0,
    down: false,
    jumpHeld: false,
    jumpPressed: false,
    pausePressed: false,
    restartPressed: false,
  };
  for (let i = 0; i < 40; i++) step(run, actions, 1 / 60);
  const y0 = run.player.y;
  for (let i = 0; i < 30; i++) step(run, actions, 1 / 60);
  if (Math.abs(run.player.y - y0) > 0.6 || !run.player.grounded) {
    throw new Error(`not grounded y=${run.player.y} vy=${run.player.vy}`);
  }
  actions.moveX = 1;
  const x0 = run.player.x;
  for (let i = 0; i < 45; i++) step(run, actions, 1 / 60);
  if (run.player.x < x0 + 30) throw new Error(`right failed x=${run.player.x} from ${x0}`);
  actions.moveX = -1;
  const x1 = run.player.x;
  for (let i = 0; i < 45; i++) step(run, actions, 1 / 60);
  if (run.player.x > x1 - 30) throw new Error(`left failed x=${run.player.x} from ${x1}`);
  actions.moveX = 0;
  for (let i = 0; i < 20; i++) step(run, actions, 1 / 60);
  const yb = run.player.y;
  actions.jumpPressed = true;
  actions.jumpHeld = true;
  const ev = step(run, actions, 1 / 60);
  actions.jumpPressed = false;
  if (!ev.includes("jump")) throw new Error("jump did not fire");
  for (let i = 0; i < 12; i++) step(run, actions, 1 / 60);
  if (run.player.y >= yb - 8) throw new Error(`jump too low y=${run.player.y} from ${yb}`);
  const y2 = run.player.y;
  actions.jumpPressed = true;
  const ev2 = step(run, actions, 1 / 60);
  actions.jumpPressed = false;
  if (!ev2.includes("djump")) throw new Error(`double jump missing jumps=${run.player.jumpsLeft} coyote=${run.player.coyote}`);
  for (let i = 0; i < 8; i++) step(run, actions, 1 / 60);
  if (run.player.y >= y2 - 4) throw new Error(`double jump too low ${run.player.y} vs ${y2}`);

  actions.jumpHeld = false;
  for (let i = 0; i < 180; i++) step(run, actions, 1 / 60);
  if (!run.player.grounded) throw new Error("did not land");

  run.player.x = 800;
  run.player.y = 1040;
  run.player.invuln = 0;
  run.mode = "play";
  const died = step(run, actions, 1 / 60);
  const modeAfter: string = run.mode;
  if (!died.includes("die") || modeAfter !== "dead") throw new Error("hazard did not kill");
  respawn();
  if (run.mode !== "play") throw new Error("respawn failed");

  run.mode = "title";
  return "ok";
}
