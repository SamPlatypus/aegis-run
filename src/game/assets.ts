import type { RelicKind } from "./levels";

export type Assets = {
  hero: HTMLImageElement;
  orb: HTMLImageElement;
  vial: HTMLImageElement;
  dagger: HTMLImageElement;
  blade: HTMLImageElement;
  pause: HTMLImageElement;
  hex: HTMLImageElement;
  crystal: HTMLImageElement;
  panel: HTMLImageElement;
  bar: HTMLImageElement;
};

const FILES: Record<keyof Assets, string> = {
  hero: "/game/hero.png",
  orb: "/game/orb.png",
  vial: "/game/vial.png",
  dagger: "/game/dagger.png",
  blade: "/game/blade.png",
  pause: "/game/pause.png",
  hex: "/game/hex.png",
  crystal: "/game/crystal.png",
  panel: "/game/panel.png",
  bar: "/game/bar.png",
};

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`asset ${url}`));
    img.src = import.meta.env.BASE_URL + url.replace(/^\//, "");
  });
}

export async function loadAssets(): Promise<Assets> {
  const pairs = await Promise.all(
    (Object.keys(FILES) as (keyof Assets)[]).map(async (key) => {
      const img = await loadImage(FILES[key]);
      return [key, img] as const;
    }),
  );
  return Object.fromEntries(pairs) as Assets;
}

export function relicImage(assets: Assets, kind: RelicKind): HTMLImageElement {
  if (kind === "vial") return assets.vial;
  if (kind === "dagger") return assets.dagger;
  if (kind === "blade") return assets.blade;
  return assets.orb;
}
