import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { brotliCompress } from "node:zlib";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

/** Writes `<asset>.br` next to each compressible asset; the backend serves it
 *  in place of the proxy's on-the-fly compression, which does worse. */
function precompress(): Plugin {
  return {
    name: "precompress",
    async writeBundle({ dir = "dist" }, bundle) {
      const files = Object.keys(bundle).filter((f) => /^assets\/.*\.(js|css|wasm|bin)$/.test(f));
      await Promise.all(
        files.map(async (f) => {
          const path = resolve(dir, f);
          await writeFile(`${path}.br`, await promisify(brotliCompress)(await readFile(path)));
        }),
      );
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    precompress(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      manifest: {
        name: "sozvon-hub",
        short_name: "sozvon",
        description: "Быстрые видеозвонки по ссылке",
        theme_color: "#141320",
        background_color: "#141320",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/pwa-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any maskable" },
          { src: "/pwa-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" },
        ],
      },
      workbox: {
        navigateFallback: null,
        // Denoiser wasm (~3.6 MB) loads on demand; never precache it into the SW.
        globIgnores: ["**/*.wasm"],
      },
    }),
  ],

  resolve: {
    alias: {
      "@": "/src",
    },
  },

  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/healthz": "http://127.0.0.1:8080",
      "/ws": { target: "ws://127.0.0.1:8080", ws: true },
    },
  },

  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
