import { cpSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { defineConfig } from "vite";

// EL SELLO DEL BUILD (refs #36): cada build lleva su hash de commit — el jugador
// puede verlo en Sistema (MÁS) y saber en 2 segundos si su navegador está
// mostrando la build nueva o una vieja guardada.
let SELLO = "dev";
try { SELLO = execSync("git rev-parse --short HEAD").toString().trim() + " · " + new Date().toISOString().slice(0, 10); } catch { /* sin git */ }

export default defineConfig({
  base: "./",
  define: { __BUILD_VERSION__: JSON.stringify(SELLO) },
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          const path = id.replaceAll("\\", "/");
          if (!path.includes("/src/")) return;
          if (path.includes("/src/mundo/")) return "world";
          if (path.endsWith("/src/ui/hud.js")) return "hud";
          if (path.includes("/src/ui/")) return "interface";
        }
      }
    }
  },
  plugins: [{
    name: "copy-lazy-lore",
    closeBundle() {
      cpSync(resolve("src/data"), resolve("dist/src/data"), { recursive: true });
      // EL GUARDIÁN ANTI-BUILD-VIEJA: sin sw.js en el dist, el service worker no
      // existe en producción y los assets sin hash (main.css, systems.js…) quedan
      // cacheados por UN AÑO en el teléfono del jugador — la fuente real de los
      // errores "imposibles" que solo ve quien ya había jugado antes.
      cpSync(resolve("sw.js"), resolve("dist/sw.js"));
    }
  }]
});
