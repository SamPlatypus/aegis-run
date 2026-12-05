export type Actions = {
  moveX: number;
  down: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  pausePressed: boolean;
  restartPressed: boolean;
};

type Kind = "drag" | "jump" | "left" | "right";

type Ptr = {
  kind: Kind;
  x: number;
  y: number;
  ox: number;
  oy: number;
  flicked: boolean;
};

const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
  "KeyA",
  "KeyD",
  "KeyW",
  "KeyS",
  "KeyP",
  "KeyR",
  "Escape",
]);

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function deadzone(x: number, y: number, dz = 0.18): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = (m - dz) / (1 - dz) / m;
  return { x: x * scale, y: y * scale };
}

export class Input {
  private keys = new Set<string>();
  private qa: Set<string> | null = null;
  private ptrs = new Map<number, Ptr>();
  private prevJump = false;
  private prevPause = false;
  private prevRestart = false;
  private kick = 0;
  private analogX = 0;
  private touchJump = false;
  private touchDown = false;
  private left = false;
  private right = false;
  private padPause = false;
  puck: { x: number; y: number } | null = null;
  /** Called whenever a touch control is pressed or released, so the UI can update. */
  onPad: ((pad: { left: boolean; right: boolean; jump: boolean }) => void) | null = null;

  // Safety net: release a finger wherever it lifts, even if the button never hears it.
  private onWinUp = (e: PointerEvent) => {
    if (!this.ptrs.has(e.pointerId)) return;
    this.release(e.pointerId);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (GAME_KEYS.has(e.code)) e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.ptrs.clear();
    this.left = false;
    this.right = false;
    this.touchJump = false;
    this.analogX = 0;
    this.puck = null;
    this.emitPad();
  };

  attach(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onBlur);
    window.addEventListener("pointerup", this.onWinUp, true);
    window.addEventListener("pointercancel", this.onWinUp, true);
  }

  detach(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onBlur);
    window.removeEventListener("pointerup", this.onWinUp, true);
    window.removeEventListener("pointercancel", this.onWinUp, true);
  }

  /** QA probe. Holds these keys until the next call. Pass [] to release. */
  setKeys(codes: string[]): void {
    this.qa = new Set(codes);
  }

  pointerDown(kind: Kind, e: PointerEvent): void {
    e.preventDefault();
    // Capture on the touched element itself. React passes the native event while
    // `currentTarget` is the React root, and capturing there swallows pointerup.
    (e.target as Element | null)?.setPointerCapture?.(e.pointerId);
    this.ptrs.set(e.pointerId, {
      kind,
      x: e.clientX,
      y: e.clientY,
      ox: e.clientX,
      oy: e.clientY,
      flicked: false,
    });
    if (kind === "left") this.left = true;
    if (kind === "right") this.right = true;
    if (kind === "jump") this.touchJump = true;
    this.recomputePointers();
    this.emitPad();
  }

  pointerMove(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    this.recomputePointers();
  }

  pointerUp(_kind: Kind, e: PointerEvent): void {
    this.release(e.pointerId);
  }

  private release(id: number): void {
    this.ptrs.delete(id);
    this.left = this.any("left");
    this.right = this.any("right");
    this.touchJump = this.any("jump");
    this.recomputePointers();
    this.emitPad();
  }

  private emitPad(): void {
    this.onPad?.({ left: this.left, right: this.right, jump: this.touchJump });
  }

  private any(kind: Kind): boolean {
    for (const p of this.ptrs.values()) if (p.kind === kind) return true;
    return false;
  }

  private recomputePointers(): void {
    let ax = 0;
    let down = false;
    let drag = false;
    this.puck = null;
    for (const p of this.ptrs.values()) {
      if (p.kind !== "drag") continue;
      drag = true;
      const dx = p.x - p.ox;
      const dy = p.y - p.oy;
      ax += clamp(dx / 64, -1, 1);
      if (dy > 70) down = true;
      if (dy < -52 && !p.flicked) {
        p.flicked = true;
        this.kick = 0.16;
      }
      this.puck = { x: p.x, y: p.y };
    }
    this.analogX = drag ? clamp(ax, -1, 1) : 0;
    this.touchDown = down;
  }

  sample(dt: number): Actions {
    const src = this.qa ?? this.keys;
    let moveX = 0;
    if (src.has("ArrowLeft") || src.has("KeyA")) moveX -= 1;
    if (src.has("ArrowRight") || src.has("KeyD")) moveX += 1;

    if (!this.qa) {
      if (this.left) moveX -= 1;
      if (this.right) moveX += 1;
      moveX += this.analogX;
      const pads = navigator.getGamepads?.();
      const pad = pads ? Array.from(pads).find((g) => g && g.connected && g.mapping === "standard") : null;
      if (pad) {
        const stick = deadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
        moveX += stick.x;
        if (pad.buttons[14]?.pressed) moveX -= 1;
        if (pad.buttons[15]?.pressed) moveX += 1;
        if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed) this.touchJump = true;
        else if (!this.any("jump")) this.touchJump = false;
        if (pad.buttons[13]?.pressed) this.touchDown = true;
        this.padPause = !!pad.buttons[9]?.pressed;
      } else {
        this.padPause = false;
      }
    }

    if (this.kick > 0) this.kick -= dt;
    const jumpHeld =
      src.has("Space") ||
      src.has("KeyW") ||
      src.has("ArrowUp") ||
      (!this.qa && (this.touchJump || this.kick > 0));
    const jumpPressed = jumpHeld && !this.prevJump;
    this.prevJump = jumpHeld;

    const pauseHeld = src.has("Escape") || src.has("KeyP") || this.padPause;
    const pausePressed = pauseHeld && !this.prevPause;
    this.prevPause = pauseHeld;

    const restartHeld = src.has("KeyR");
    const restartPressed = restartHeld && !this.prevRestart;
    this.prevRestart = restartHeld;

    return {
      moveX: clamp(moveX, -1, 1),
      down: src.has("ArrowDown") || src.has("KeyS") || (!this.qa && this.touchDown),
      jumpHeld,
      jumpPressed,
      pausePressed,
      restartPressed,
    };
  }
}
