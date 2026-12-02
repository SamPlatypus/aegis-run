import { PH } from "./metrics";

export type RelicKind = "vial" | "dagger" | "blade" | "orb";

export type SolidDef = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
};

export type MoverDef = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  axis: "x" | "y";
  amp: number;
  speed: number;
  phase: number;
};

export type CoinDef = { id: string; x: number; y: number };
export type HazardDef = {
  id: string;
  kind: "laser" | "bolt";
  x: number;
  y: number;
  w: number;
  h: number;
  axis?: "x" | "y";
  amp?: number;
  speed?: number;
  phase?: number;
};
export type CheckpointDef = { id: string; x: number; feet: number };
export type RelicDef = { id: string; kind: RelicKind; x: number; y: number };
export type SignDef = { x: number; y: number; text: string };
export type GoalDef = { x: number; y: number; w: number; h: number };

export type LevelDef = {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  spawn: { x: number; feet: number };
  solids: SolidDef[];
  movers: MoverDef[];
  coins: CoinDef[];
  hazards: HazardDef[];
  checkpoints: CheckpointDef[];
  relics: RelicDef[];
  signs: SignDef[];
  goal: GoalDef;
};

const H = 1240;

function arc(prefix: string, x0: number, y: number, n: number, dx: number, lift: number): CoinDef[] {
  const coins: CoinDef[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    coins.push({
      id: `${prefix}-${i}`,
      x: x0 + dx * t,
      y: y - Math.sin(t * Math.PI) * lift,
    });
  }
  return coins;
}

function goalAt(x: number, feet: number): GoalDef {
  return { x, y: feet - 132, w: 54, h: 132 };
}

export const LEVELS: LevelDef[] = [
  {
    id: "slipgate",
    name: "Slipgate",
    subtitle: "Jump the gap. Ride the rail.",
    width: 3900,
    height: H,
    spawn: { x: 80, feet: 920 },
    solids: [
      { id: "s0", x: 0, y: 920, w: 760, h: 220 },
      { id: "s1", x: 890, y: 920, w: 560, h: 220 },
      { id: "s2", x: 1180, y: 800, w: 170, h: 16, oneWay: true },
      { id: "s3", x: 1400, y: 680, w: 180, h: 16, oneWay: true },
      { id: "s4", x: 1520, y: 920, w: 620, h: 220 },
      { id: "s5", x: 2580, y: 920, w: 1320, h: 220 },
    ],
    movers: [
      { id: "m1", x: 2260, y: 878, w: 180, h: 18, axis: "x", amp: 240, speed: 0.95, phase: 0 },
    ],
    hazards: [
      { id: "z0", kind: "laser", x: 770, y: 1088, w: 110, h: 28 },
      { id: "z1", kind: "laser", x: 2160, y: 1100, w: 400, h: 36 },
    ],
    checkpoints: [{ id: "cp1", x: 1760, feet: 920 }],
    relics: [{ id: "l1-vial", kind: "vial", x: 1488, y: 628 }],
    signs: [
      { x: 120, y: 850, text: "ARROWS OR DRAG" },
      { x: 760, y: 850, text: "JUMP" },
      { x: 1360, y: 620, text: "DOUBLE JUMP" },
      { x: 1760, y: 850, text: "CHECKPOINT" },
      { x: 2200, y: 820, text: "RIDE THE RAIL" },
    ],
    coins: [
      ...arc("a", 180, 870, 5, 420, 36),
      ...arc("b", 790, 860, 3, 90, 70),
      { id: "c0", x: 1260, y: 750 },
      { id: "c1", x: 1488, y: 630 },
      ...arc("d", 1600, 870, 4, 360, 28),
      ...arc("e", 2140, 820, 4, 420, 48),
      ...arc("f", 2860, 860, 5, 520, 40),
    ],
    goal: goalAt(3520, 920),
  },
  {
    id: "conduit",
    name: "Conduit",
    subtitle: "Elevators, then a long rail.",
    width: 5100,
    height: H,
    spawn: { x: 70, feet: 940 },
    solids: [
      { id: "s0", x: 0, y: 940, w: 440, h: 200 },
      { id: "p1", x: 500, y: 840, w: 170, h: 16, oneWay: true },
      { id: "p2", x: 730, y: 745, w: 180, h: 16, oneWay: true },
      { id: "p3", x: 900, y: 655, w: 300, h: 16, oneWay: true },
      { id: "deck", x: 1420, y: 590, w: 340, h: 18, oneWay: true },
      { id: "p4", x: 1820, y: 700, w: 160, h: 16, oneWay: true },
      { id: "p5", x: 2040, y: 820, w: 180, h: 16, oneWay: true },
      { id: "land", x: 2720, y: 820, w: 420, h: 16, oneWay: true },
      { id: "p6", x: 3180, y: 750, w: 180, h: 16, oneWay: true },
      { id: "p6b", x: 3320, y: 620, w: 120, h: 16, oneWay: true },
      { id: "p7", x: 3520, y: 820, w: 180, h: 16, oneWay: true },
      { id: "fin", x: 3760, y: 940, w: 1340, h: 200 },
    ],
    movers: [
      { id: "m1", x: 1220, y: 700, w: 140, h: 16, axis: "y", amp: 120, speed: 0.85, phase: 0.4 },
      { id: "m2", x: 2465, y: 820, w: 180, h: 16, axis: "x", amp: 335, speed: 0.7, phase: -0.4 },
    ],
    hazards: [
      { id: "z0", kind: "laser", x: 450, y: 1100, w: 40, h: 20 },
      { id: "z1", kind: "laser", x: 2340, y: 1040, w: 360, h: 36 },
      { id: "z2", kind: "bolt", x: 4300, y: 860, w: 36, h: 36, axis: "y", amp: 78, speed: 2.15, phase: 0 },
    ],
    checkpoints: [{ id: "cp1", x: 2080, feet: 820 }],
    relics: [
      { id: "l2-dagger", kind: "dagger", x: 1580, y: 530 },
      { id: "l2-blade", kind: "blade", x: 3370, y: 560 },
    ],
    signs: [
      { x: 80, y: 870, text: "CLIMB THE CONDUIT" },
      { x: 1180, y: 560, text: "RIDE UP" },
      { x: 2300, y: 760, text: "STAY ON THE RAIL" },
      { x: 3320, y: 560, text: "DOUBLE JUMP" },
    ],
    coins: [
      ...arc("a", 140, 890, 4, 240, 30),
      { id: "b0", x: 580, y: 790 },
      { id: "b1", x: 820, y: 690 },
      { id: "b2", x: 1060, y: 590 },
      ...arc("c", 1480, 540, 3, 200, 24),
      { id: "d0", x: 1900, y: 650 },
      { id: "d1", x: 2120, y: 770 },
      ...arc("e", 2300, 760, 4, 500, 50),
      { id: "f0", x: 3040, y: 770 },
      { id: "f1", x: 3260, y: 700 },
      ...arc("g", 3900, 880, 6, 700, 46),
    ],
    goal: goalAt(4780, 940),
  },
  {
    id: "spire",
    name: "Spire",
    subtitle: "The core is at the far gate.",
    width: 6400,
    height: H,
    spawn: { x: 64, feet: 960 },
    solids: [
      { id: "s0", x: 0, y: 960, w: 520, h: 200 },
      { id: "s1", x: 760, y: 960, w: 250, h: 200 },
      { id: "s2", x: 1080, y: 860, w: 160, h: 16, oneWay: true },
      { id: "s3", x: 1300, y: 760, w: 160, h: 16, oneWay: true },
      { id: "s4", x: 1520, y: 660, w: 180, h: 16, oneWay: true },
      { id: "s5", x: 2680, y: 820, w: 220, h: 16, oneWay: true },
      { id: "s6", x: 2960, y: 700, w: 150, h: 16, oneWay: true },
      { id: "s7", x: 3160, y: 560, w: 160, h: 16, oneWay: true },
      { id: "deck", x: 3560, y: 510, w: 320, h: 18, oneWay: true },
      { id: "s8", x: 3960, y: 660, w: 150, h: 16, oneWay: true },
      { id: "s9", x: 4180, y: 820, w: 160, h: 16, oneWay: true },
      { id: "fin", x: 4400, y: 960, w: 2000, h: 200 },
    ],
    movers: [
      { id: "m1", x: 2050, y: 820, w: 180, h: 16, axis: "x", amp: 550, speed: 0.4, phase: 0 },
      { id: "m2", x: 3360, y: 640, w: 130, h: 16, axis: "y", amp: 140, speed: 0.78, phase: 1.1 },
    ],
    hazards: [
      { id: "z0", kind: "laser", x: 530, y: 1120, w: 220, h: 30 },
      { id: "z1", kind: "laser", x: 1720, y: 1080, w: 940, h: 40 },
      { id: "z2", kind: "bolt", x: 1880, y: 560, w: 32, h: 32, axis: "x", amp: 70, speed: 1.5, phase: 0.4 },
      { id: "z3", kind: "bolt", x: 5200, y: 880, w: 38, h: 34, axis: "y", amp: 84, speed: 2.3, phase: 0.8 },
    ],
    checkpoints: [
      { id: "cp1", x: 1560, feet: 660 },
      { id: "cp2", x: 3640, feet: 510 },
    ],
    relics: [{ id: "l3-orb", kind: "orb", x: 3740, y: 390 }],
    signs: [
      { x: 80, y: 890, text: "DOUBLE THE GAP" },
      { x: 1900, y: 760, text: "LONG RAIL" },
      { x: 3600, y: 450, text: "CORE SHARD" },
      { x: 4700, y: 890, text: "GATE AHEAD" },
    ],
    coins: [
      ...arc("a", 140, 910, 4, 280, 34),
      ...arc("b", 560, 880, 3, 180, 80),
      { id: "c0", x: 1160, y: 810 },
      { id: "c1", x: 1380, y: 710 },
      { id: "c2", x: 1600, y: 610 },
      ...arc("d", 1900, 760, 5, 700, 40),
      { id: "e0", x: 2780, y: 770 },
      { id: "e1", x: 3040, y: 650 },
      { id: "e2", x: 3240, y: 510 },
      ...arc("f", 3600, 460, 3, 180, 20),
      { id: "g0", x: 3740, y: 360 },
      ...arc("h", 4600, 900, 7, 900, 50),
    ],
    goal: goalAt(6000, 960),
  },
];

export function spawnTop(feet: number): number {
  return feet - PH;
}
