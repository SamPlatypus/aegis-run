import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadAssets, type Assets } from "@/game/assets";

const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, "");
import { playSfx, resumeAudio, setMuted, unlockAudio } from "@/game/audio";
import { Input } from "@/game/input";
import { render, viewOf } from "@/game/render";
import {
  continueRun,
  frame,
  getServerSnap,
  getSnap,
  hydrateSave,
  openSelect,
  openTitle,
  pauseGame,
  progress,
  readSaveKey,
  respawn,
  restartLevel,
  resume,
  run,
  setReady,
  startLevel,
  subscribe,
  toggleMute,
  updateCamera,
} from "@/game/sim";

declare global {
  interface Window {
    __controlsTest?: {
      getX: () => number;
      getY: () => number;
      getYaw: () => number;
      getSpeed: () => number;
      setKeys: (codes: string[]) => void;
    };
  }
}

export function AegisGame() {
  const snap = useSyncExternalStore(subscribe, getSnap, getServerSnap);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<Input | null>(null);
  const assetsRef = useRef<Assets | null>(null);
  const queueRef = useRef<number | "continue" | null>(null);
  const [pad, setPadState] = useState({ left: "false", right: "false", jump: "false" });
  const mark = (key: "left" | "right" | "jump", on: boolean) => {
    setPadState((prev) => ({ ...prev, [key]: on ? "true" : "false" }));
  };

  useEffect(() => {
    hydrateSave(localStorage.getItem(readSaveKey()));
    const input = new Input();
    inputRef.current = input;
    input.attach();
    let dead = false;
    void loadAssets()
      .then((assets) => {
        if (dead) return;
        assetsRef.current = assets;
        setReady(true);
        const queued = queueRef.current;
        if (queued === "continue") continueRun();
        else if (typeof queued === "number") startLevel(queued);
        queueRef.current = null;
      })
      .catch(() => {
        if (!dead) setReady(true);
      });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.__controlsTest = {
      getX: () => run.player.x,
      getY: () => run.player.y,
      getYaw: () => 0,
      getSpeed: () => Math.abs(run.player.vx),
      setKeys: (codes: string[]) => input.setKeys(codes),
    };

    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register(asset("/sw.js")).catch(() => undefined);
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ctx || !canvas) return;
      const cssW = canvas.clientWidth || window.innerWidth;
      const cssH = canvas.clientHeight || window.innerHeight;
      const actions = input.sample(dt);
      try {
        const events = frame(dt, actions);
        const view = viewOf(cssW, cssH);
        updateCamera(view.viewW, view.viewH, dt, cssW > cssH);
        for (const ev of events) {
          if (ev === "land") continue;
          playSfx(ev);
        }
        if (fillRef.current) fillRef.current.style.width = `${Math.round(progress() * 82)}%`;
        render(ctx, cssW, cssH, assetsRef.current, reduce);
      } catch (err) {
        console.error(err);
      }
    };
    raf = requestAnimationFrame(loop);

    const onVis = () => {
      if (document.visibilityState === "visible") resumeAudio();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      input.detach();
      document.removeEventListener("visibilitychange", onVis);
      delete window.__controlsTest;
    };
  }, []);

  const boot = (which: number | "continue") => {
    unlockAudio();
    setMuted(snap.muted);
    if (!snap.ready) {
      queueRef.current = which;
      return;
    }
    if (which === "continue") continueRun();
    else startLevel(which);
  };

  const onMute = () => {
    unlockAudio();
    setMuted(toggleMute());
  };

  const playing = snap.mode === "play";
  const showTouch = playing;

  return (
    <main className="shell">
      <canvas ref={canvasRef} className="playfield" aria-hidden="true" />
      <div className="scanlines" />

      {playing || snap.mode === "pause" || snap.mode === "dead" || snap.mode === "clear" ? (
        <>
          <div className="hud">
            <div className="hud-coins">
              <img src={asset("/game/crystal.png")} alt="" />
              <span>{String(snap.coins).padStart(3, "0")}</span>
            </div>
            <div className="relic-row" aria-hidden="true">
              <img className={snap.relics.vial ? "on" : ""} src={asset("/game/vial.png")} alt="" />
              <img className={snap.relics.dagger ? "on" : ""} src={asset("/game/dagger.png")} alt="" />
              <img className={snap.relics.blade ? "on" : ""} src={asset("/game/blade.png")} alt="" />
              <img className={snap.relics.orb ? "on" : ""} src={asset("/game/orb.png")} alt="" />
            </div>
            {playing ? (
              <button type="button" className="pause-btn" aria-label="Pause" onClick={() => { unlockAudio(); pauseGame(); }}>
                <img src={asset("/game/pause.png")} alt="" />
              </button>
            ) : (
              <span />
            )}
          </div>
          <div className="progress-frame" aria-hidden="true">
            <div ref={fillRef} className="progress-fill" />
          </div>
        </>
      ) : null}

      {showTouch ? (
        <div className="touch-layer">
          <div
            className="drag-zone"
            onPointerDown={(e) => inputRef.current?.pointerDown("drag", e.nativeEvent)}
            onPointerMove={(e) => inputRef.current?.pointerMove(e.nativeEvent)}
            onPointerUp={(e) => inputRef.current?.pointerUp("drag", e.nativeEvent)}
            onPointerCancel={(e) => inputRef.current?.pointerUp("drag", e.nativeEvent)}
          />
          <div
            className="jump-zone"
            onPointerDown={(e) => {
              mark("jump", true);
              inputRef.current?.pointerDown("jump", e.nativeEvent);
            }}
            onPointerUp={(e) => {
              mark("jump", false);
              inputRef.current?.pointerUp("jump", e.nativeEvent);
            }}
            onPointerCancel={(e) => {
              mark("jump", false);
              inputRef.current?.pointerUp("jump", e.nativeEvent);
            }}
          />
          <div className="arrows">
            <button
              type="button"
              className="pad"
              aria-label="Left"
              data-on={pad.left}
              onPointerDown={(e) => {
                mark("left", true);
                inputRef.current?.pointerDown("left", e.nativeEvent);
              }}
              onPointerUp={(e) => {
                mark("left", false);
                inputRef.current?.pointerUp("left", e.nativeEvent);
              }}
              onPointerCancel={(e) => {
                mark("left", false);
                inputRef.current?.pointerUp("left", e.nativeEvent);
              }}
            >
              ◀
            </button>
            <button
              type="button"
              className="pad"
              aria-label="Right"
              data-on={pad.right}
              onPointerDown={(e) => {
                mark("right", true);
                inputRef.current?.pointerDown("right", e.nativeEvent);
              }}
              onPointerUp={(e) => {
                mark("right", false);
                inputRef.current?.pointerUp("right", e.nativeEvent);
              }}
              onPointerCancel={(e) => {
                mark("right", false);
                inputRef.current?.pointerUp("right", e.nativeEvent);
              }}
            >
              ▶
            </button>
          </div>
          <div className="drag-hint">DRAG</div>
          <button
            type="button"
            className="jump-btn"
            aria-label="Jump"
            data-on={pad.jump}
            onPointerDown={(e) => {
              mark("jump", true);
              inputRef.current?.pointerDown("jump", e.nativeEvent);
            }}
            onPointerUp={(e) => {
              mark("jump", false);
              inputRef.current?.pointerUp("jump", e.nativeEvent);
            }}
            onPointerCancel={(e) => {
              mark("jump", false);
              inputRef.current?.pointerUp("jump", e.nativeEvent);
            }}
          >
            JUMP
          </button>
        </div>
      ) : null}

      {snap.mode === "title" ? (
        <div className="modal">
          <img className="hero-portrait" src={asset("/game/hero.png")} alt="Armored vanguard with axe and shield" />
          <section className="panel-frame">
            <p className="kicker">OFFLINE FIELD UNIT</p>
            <h1 className="title">AEGIS RUN</h1>
            <p className="sub">Cyber-future platformer. Run, jump, double-jump, and reach the gate.</p>
            <div className="btn-row">
              <button type="button" className="btn primary" data-ready={snap.ready} onClick={() => boot("continue")}>
                {snap.ready ? "PLAY" : "CALIBRATING"}
              </button>
              <button type="button" className="btn ghost" onClick={() => { unlockAudio(); openSelect(); }}>
                LEVEL SELECT
              </button>
              <button type="button" className="btn ghost" onClick={onMute}>
                {snap.muted ? "SOUND OFF" : "SOUND ON"}
              </button>
            </div>
            <p className="fine">
              Arrows or drag to run. Tap jump, then jump again in the air. Add to your Android home screen to keep it offline.
            </p>
          </section>
        </div>
      ) : null}

      {snap.mode === "select" ? (
        <div className="modal center">
          <section className="panel-frame">
            <p className="kicker">SECTORS</p>
            <h2 className="title">SELECT</h2>
            <div className="level-list">
              {snap.levels.map((level, i) => (
                <button
                  key={level.id}
                  type="button"
                  className="btn ghost level-btn"
                  disabled={!level.open}
                  onClick={() => boot(i)}
                >
                  <span>
                    {level.name}
                    <small>{level.open ? level.subtitle : "Locked"}</small>
                  </span>
                  <small>{level.best > 0 ? `${level.best} coins` : level.cleared ? "Clear" : ""}</small>
                </button>
              ))}
            </div>
            <button type="button" className="btn ghost" onClick={openTitle}>
              BACK
            </button>
          </section>
        </div>
      ) : null}

      {snap.mode === "pause" ? (
        <div className="modal center">
          <section className="panel-frame">
            <p className="kicker">{snap.levelName}</p>
            <h2 className="title">PAUSED</h2>
            <p className="sub">{snap.subtitle}</p>
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={() => { unlockAudio(); resume(); }}>
                RESUME
              </button>
              <button type="button" className="btn ghost" onClick={restartLevel}>
                RESTART
              </button>
              <button type="button" className="btn ghost" onClick={openSelect}>
                LEVEL SELECT
              </button>
              <button type="button" className="btn ghost" onClick={onMute}>
                {snap.muted ? "SOUND OFF" : "SOUND ON"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {snap.mode === "dead" ? (
        <div className="modal center">
          <section className="panel-frame">
            <p className="kicker">HULL BREACH</p>
            <h2 className="title">DOWN</h2>
            <p className="sub">Restart from the last checkpoint. Coins you already pocketed stay pocketed.</p>
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={() => { unlockAudio(); respawn(); }}>
                RESTART
              </button>
              <button type="button" className="btn ghost" onClick={restartLevel}>
                FROM START
              </button>
              <button type="button" className="btn ghost" onClick={openSelect}>
                LEVEL SELECT
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {snap.mode === "clear" ? (
        <div className="modal center">
          <section className="panel-frame">
            <p className="kicker">{snap.levelName}</p>
            <h2 className="title">GATE OPEN</h2>
            <p className="sub">{snap.coins} coins secured this run.</p>
            <div className="btn-row">
              {snap.levelIndex < 2 ? (
                <button type="button" className="btn primary" onClick={() => startLevel(snap.levelIndex + 1)}>
                  NEXT SECTOR
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={openTitle}>
                  CORE STABLE
                </button>
              )}
              <button type="button" className="btn ghost" onClick={restartLevel}>
                REPLAY
              </button>
              <button type="button" className="btn ghost" onClick={openSelect}>
                LEVEL SELECT
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
