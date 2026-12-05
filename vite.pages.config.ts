// Static build for GitHub Pages (`npm run build:pages`). The main vite.config.ts
// (TanStack Start + Nitro/Vercel) is untouched and still used for `dev`/`build`.
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const base = process.env.PAGES_BASE ?? "/aegis-run/";
const outDir = resolve(__dirname, "dist-pages");

function pagesExtras(): Plugin {
  return {
    name: "pages-extras",
    apply: "build",
    closeBundle() {
      const manifest = {
        name: "AEGIS RUN",
        short_name: "AEGIS RUN",
        description: "Offline cyber-future platformer.",
        start_url: base,
        scope: base,
        display: "fullscreen",
        orientation: "landscape",
        background_color: "#070910",
        theme_color: "#070910",
        icons: [
          { src: `${base}__grok/icon-180.png`, sizes: "180x180", type: "image/png" },
          { src: `${base}favicon.svg`, sizes: "any", type: "image/svg+xml" },
        ],
      };
      writeFileSync(resolve(outDir, "manifest.webmanifest"), JSON.stringify(manifest, null, 2));
      // Stop GitHub Pages running Jekyll (it hides folders starting with "_", like __grok).
      writeFileSync(resolve(outDir, ".nojekyll"), "");
    },
  };
}

export default defineConfig({
  root: resolve(__dirname, "pages"),
  base,
  publicDir: resolve(__dirname, "public"),
  resolve: { alias: { "@": resolve(__dirname, "src") } },
  plugins: [tailwindcss(), viteReact(), pagesExtras()],
  build: { outDir, emptyOutDir: true },
});
