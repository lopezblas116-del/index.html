import { STORAGE_KEYS } from "./config.js";
import { initWizard, showSetup } from "./ui/ui.js";

let runtimePromise = null;
let runtimeReady = false;
let pendingStart = false;
let pendingSubmit = false;

function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = import("./main.js")
      .then(() => { runtimeReady = true; })
      .catch((error) => {
        runtimePromise = null;
        throw error;
      });
  }
  return runtimePromise;
}

function reportRuntimeError(error) {
  console.error("[arranque] No se pudo cargar el mundo:", error);
  const wizard = document.getElementById("wizard-container");
  if (!wizard || document.getElementById("runtime-load-error")) return;
  const notice = document.createElement("p");
  notice.id = "runtime-load-error";
  notice.className = "wz-error";
  notice.setAttribute("role", "alert");
  notice.textContent = "No se pudo cargar el mundo. Comprueba tu conexión y recarga la página para volver a intentarlo.";
  wizard.prepend(notice);
}

function hasSavedGame() {
  try {
    return localStorage.getItem(STORAGE_KEYS.save) !== null;
  } catch (error) {
    console.warn("[arranque] No se pudo consultar la partida guardada; se carga el mundo completo.", error);
    return true;
  }
}

initWizard();
document.documentElement.classList.remove("boot");

document.addEventListener("onepiece:quick-start", (event) => {
  if (runtimeReady) return;
  event.stopImmediatePropagation();
  if (pendingStart) return;
  pendingStart = true;
  loadRuntime()
    .then(() => document.dispatchEvent(new CustomEvent("onepiece:quick-start")))
    .catch(reportRuntimeError)
    .finally(() => { pendingStart = false; });
}, true);

document.addEventListener("submit", (event) => {
  if (event.target?.id !== "character-form" || runtimeReady) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (pendingSubmit) return;
  const form = event.target;
  pendingSubmit = true;
  loadRuntime()
    .then(() => form.requestSubmit())
    .catch(reportRuntimeError)
    .finally(() => { pendingSubmit = false; });
}, true);

if (hasSavedGame()) {
  loadRuntime().catch(reportRuntimeError);
} else {
  showSetup();
  const idle = window.requestIdleCallback || ((callback) => setTimeout(callback, 0));
  idle(() => { loadRuntime().catch(reportRuntimeError); }, { timeout: 1800 });
}
