let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.25);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  return ctx;
}

export function unlockAudio(): void {
  const audio = ensure();
  if (audio && audio.state === "suspended") void audio.resume();
}

export function resumeAudio(): void {
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

export function setMuted(next: boolean): void {
  muted = next;
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(next ? 0 : 0.9, ctx.currentTime, 0.02);
}

function tone(freq: number, dur: number, type: OscillatorType, gain = 0.07, slide = 0): void {
  const audio = ensure();
  if (!audio || !master || muted) return;
  const t = audio.currentTime;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  osc.onended = () => {
    osc.disconnect();
    amp.disconnect();
  };
}

function burst(): void {
  const audio = ensure();
  if (!audio || !master || !noise || muted) return;
  const src = audio.createBufferSource();
  src.buffer = noise;
  const amp = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 400;
  const t = audio.currentTime;
  amp.gain.setValueAtTime(0.18, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(master);
  src.start(t);
  src.stop(t + 0.25);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    amp.disconnect();
  };
}

export type Sfx = "jump" | "djump" | "coin" | "die" | "checkpoint" | "relic" | "goal" | "land";

export function playSfx(kind: Sfx): void {
  switch (kind) {
    case "jump":
      tone(180, 0.14, "square", 0.05, 220);
      break;
    case "djump":
      tone(320, 0.16, "square", 0.05, 340);
      tone(640, 0.1, "sine", 0.03, 200);
      break;
    case "coin":
      tone(740, 0.08, "sine", 0.05);
      tone(1180, 0.12, "sine", 0.04);
      break;
    case "land":
      tone(90, 0.06, "sine", 0.03);
      break;
    case "checkpoint":
      tone(392, 0.1, "square", 0.04);
      tone(523, 0.12, "square", 0.04);
      tone(784, 0.18, "sine", 0.04);
      break;
    case "relic":
      tone(520, 0.12, "sine", 0.05);
      tone(780, 0.16, "sine", 0.04, 200);
      break;
    case "goal":
      tone(262, 0.16, "square", 0.05);
      tone(392, 0.18, "square", 0.05);
      tone(523, 0.22, "sine", 0.05);
      tone(784, 0.32, "sine", 0.04);
      break;
    case "die":
      burst();
      tone(180, 0.28, "sawtooth", 0.04, -120);
      break;
    default:
      break;
  }
}
