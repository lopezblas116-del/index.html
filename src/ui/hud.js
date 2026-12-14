import { renderCubierta } from "./cubierta.js"; // LA CUBIERTA VIVA: el duelo y los chips viven sobre el mapa
import { listChestItems } from "../block1.js";
import { climateLabel, encargoIntentadoHoy, getTavernCandidates, hasNauticalCrew, enGrandLine, tablonDelPuerto } from "../systems.js";
import { CARAVEL_COST, CHALUPA_COST } from "../config.js";
import { resumenGobierno, filosofoDeIsla, planosDeArquitecto, pagarTributo, desoibirTributo } from "../world_government.js";
import { dominioDeMar } from "../geopolitics.js";
import { analisisMercado, marketStoryEffect } from "../combat_economy.js";
import { estadoHaki, hitosDe } from "../game.js";
import { renderNewspaper, renderPsychology, drawFlag } from "./ui.js";
import { progressionGuide } from "./progression-guide.js";
import { fichaHumana } from "../human_state.js";
import { getMapIslands } from "../map.js";
import { RACES } from "../race_system.js";
import { getGlobalChat, getWhisperHistory, postGlobalChat } from "../chat_engine.js";
import { readJSON, writeJSON } from "../storage_adapter.js";
import { svgIcon } from "./icons.js";
import { atlasPiedras } from "./atlas_piedras.js";
import { rarezaDe, efectoDeProfesion } from "./vetas.js";
import { sincronizarEstado } from "../../js/state.js";
import { PALETTE, STORAGE_KEYS } from "../config.js";
import { avatarAction, avatarEmotion, drawPixelAvatar, npcAppearanceFor } from "../island_renderer.js";
import { renderCodex } from "../codex_engine.js";
import { animateCount } from "../vfx_engine.js";
import { hasLocalGMPin, isLocalGMAvailable, setLocalGMPin, verifyLocalGMPin } from "../gm_engine.js";
import { canReadAncient } from "../archaeology_system.js";
import { describePoliticalStance } from "../lore_engine.js";
const STYLE = `
#game-container .character-panel,#game-container .main-column > :not(#map-panel){display:none!important}
#game-container .main-column{position:absolute;inset:0;display:block!important;pointer-events:none}
#game-container #map-panel{pointer-events:auto}
#one-hud{position:fixed;inset:0;z-index:150;pointer-events:none;color:#f0f4fa;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
/* z-index 150 > 110 (#mil-almas-ui): los modales del HUD TAPAN la barra "Mundo vivo".
   Antes (90) la barra flotaba por encima del modal y tapaba la ✕ para cerrar. */
#one-hud button{font:inherit;cursor:pointer}
#one-hud button{min-width:48px;min-height:48px}
.one-hud-brand{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 58px);left:50%;transform:translateX(-50%);display:flex;align-items:center;width:min(920px,calc(100% - 24px));padding:8px 14px;border:1px solid rgba(255,255,255,.1);border-radius:12px;background:rgba(18,29,54,.92);box-shadow:0 8px 24px #0007;backdrop-filter:blur(8px);pointer-events:auto}
.one-hud-brand-copy{display:flex;align-items:center;justify-content:space-between;gap:clamp(8px,2vw,18px);min-width:0;width:100%}
.one-hud-brand span{display:inline-block;overflow-wrap:anywhere;font-size:12px;white-space:nowrap}.one-hud-clock{color:#c9d2e3;font-weight:600;font-family:'Manrope',system-ui,sans-serif}.one-hud-count{color:var(--color-gold);font-weight:800}.one-hud-captain{color:#f4b41a;font-weight:700;padding:2px 11px;border:1px solid rgba(244,180,26,.35);border-radius:999px;background:rgba(244,180,26,.08)}

.one-hud-round{display:grid;place-items:center;min-width:48px;min-height:48px;width:48px;height:48px;padding:0;border:1px solid var(--color-gold);border-radius:12px;color:var(--color-gold);background:var(--color-panel);font-size:23px;box-shadow:0 8px 22px #0006}
.one-hud-nav{position:absolute;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(540px,calc(100% - 24px));display:flex;justify-content:space-around;align-items:stretch;min-height:60px;padding:6px;border:1px solid rgba(255,255,255,.1);border-radius:16px;background:rgba(18,29,54,.94);backdrop-filter:blur(10px);box-shadow:0 14px 36px rgba(0,0,0,.6);pointer-events:auto;font-size:12px}
.one-hud-nav button{position:relative;display:grid;place-items:center;align-content:center;flex:1 1 0;min-width:48px;min-height:44px;gap:2px;padding:3px 6px;border:0;border-radius:10px;color:#c3cddc;background:transparent;font-size:12px;font-weight:600;letter-spacing:.02em;line-height:1.05;white-space:normal;transition:background .15s,color .15s}.one-hud-nav button span{max-width:100%;overflow-wrap:anywhere}.one-hud-nav button span:first-child{color:#d9b560;font-size:17px}
.one-hud-nav button:hover{background:rgba(255,255,255,.06);color:#fff}
.one-hud-nav button[aria-expanded="true"]{background:#f4b41a;color:#0b1329}.one-hud-nav button[aria-expanded="true"] span:first-child{color:#0b1329}
.one-hud-quickmenu{position:absolute;left:50%;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 80px);transform:translateX(-50%) translateY(8px);display:grid;grid-template-columns:repeat(2,minmax(140px,1fr));gap:8px;width:min(340px,calc(100vw - 28px));padding:10px;border:1px solid rgba(244,180,26,.45);border-radius:14px;background:rgba(18,29,54,.96);backdrop-filter:blur(10px);box-shadow:0 14px 36px rgba(0,0,0,.6);pointer-events:auto;opacity:0;visibility:hidden;transition:opacity .15s,transform .15s,visibility .15s;z-index:1600}
.one-hud-quickmenu.open{opacity:1;visibility:visible;transform:translateX(-50%) translateY(0)}
.one-hud-quickmenu button{display:flex;align-items:center;gap:10px;min-height:54px;padding:8px 11px;border:1px solid rgba(255,255,255,.1);border-radius:10px;color:#c3cddc;background:transparent;font-size:12px;font-weight:600;text-align:left;transition:background .15s,color .15s}
.one-hud-quickmenu button:hover{background:rgba(255,255,255,.06);color:#fff}
.one-hud-quickmenu button b{display:block;color:#f2f5fa;font-size:13px}
.one-hud-quickmenu button small{display:block;color:#8fa0bd;font-weight:500;overflow-wrap:anywhere}
.one-hud-quick-ico{display:grid;place-items:center;flex:0 0 auto;width:26px;height:26px;color:#d9b560}
.one-hud-controls{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:calc(84px + env(safe-area-inset-bottom));display:grid;gap:8px;pointer-events:auto}
.one-hud-zoom{display:grid;place-items:center;width:48px;height:48px;min-width:48px;min-height:48px;padding:0;border:0;border-radius:12px;background:#f4b41a;color:#0b1329;font-size:26px;font-weight:800;box-shadow:0 4px 16px rgba(244,180,26,.38),0 10px 24px #0007;transition:transform .15s,filter .15s}
.one-hud-zoom:hover{filter:brightness(1.08);transform:scale(1.05)}
.one-hud-backdrop{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;padding:16px;background:#030814ee;backdrop-filter:blur(7px) saturate(1.05);-webkit-backdrop-filter:blur(7px) saturate(1.05);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s,visibility .18s}
.one-hud-backdrop.open{opacity:1;visibility:visible;pointer-events:auto}
.one-hud-dialog{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(720px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;padding:18px;color:#f0f4fa;border:1px solid rgba(244,180,26,.45);border-radius:14px;background:#0f1c36;box-shadow:0 20px 55px rgba(0,0,0,.4);z-index:2000}
.one-hud-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;color:#f2f5fa;font:700 18px/1.3 system-ui,sans-serif}.one-hud-close{width:38px;height:38px;flex:0 0 auto;border:1px solid rgba(255,255,255,.14);border-radius:50%;color:#f2f5fa;background:#0b1329;font:20px system-ui,sans-serif}
.one-hud-list{display:grid;gap:8px;margin:10px 0;padding-left:22px}.one-hud-list li{padding:9px;border-left:2px solid #f4b41a;background:#ffffff09;line-height:1.2}.one-hud-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.one-hud-stats div{padding:9px;border:1px solid #ffffff20;border-radius:7px}.one-hud-stats strong{display:block;color:#f4b41a}.one-hud-form{display:grid;gap:8px;margin-top:12px}.one-hud-form textarea{min-height:74px;padding:9px;color:#fff;border:1px solid #f4b41a;border-radius:7px;background:#0b1329;font:15px/1.5 'Manrope',system-ui,sans-serif}.one-hud-form button,.one-hud-action{padding:8px 12px;border:1px solid #f4b41a;border-radius:7px;color:#111;background:#f4b41a;font-weight:700}.one-hud-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.one-hud-slot{min-height:78px;padding:9px;border:1px solid #f4b41a66;border-radius:8px;background:#0b1329;text-align:center}.one-hud-slot strong{display:block;color:#f4b41a}.one-hud-contracts{display:grid;gap:10px}.one-hud-contract{padding:12px;border:1px solid #f4b41a55;border-radius:9px;background:#0b1329}.one-hud-contract h3{margin:0 0 6px;color:#f4b41a;font:700 .95rem/1.4 'Anton',system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase}.one-hud-contract-actions{display:flex;gap:8px;margin-top:9px}.one-hud-tabs{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0}.one-hud-tabs button{flex:1 1 125px;min-height:48px;padding:7px 9px;border:1px solid #f4b41a66;border-radius:7px;color:#fff;background:#0b1329}.one-hud-tabs button[aria-selected="true"]{color:#111;background:#f4b41a}.one-hud-tab-panel[hidden]{display:none}.one-hud-piedra[data-tipo="red"]{border-left:3px solid #e25252}.one-hud-piedra[data-tipo="blue"]{border-left:3px solid #3d8cff}.one-hud-piedra[data-tipo="gold"]{border-left:3px solid #f4b41a}.soul-epiteto{color:#f4b41a;font-style:italic;letter-spacing:.04em}.one-hud-chip{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;border:1px solid #ffffff33;font-size:.72rem;color:#c3cddc;white-space:nowrap}
.one-hud-glyphs{overflow-wrap:anywhere;color:#f4d58c;letter-spacing:.14em;font:18px/1.5 monospace}
@media(max-width:600px){.one-hud-brand{top:calc(max(8px,env(safe-area-inset-top)) + 112px);width:calc(100% - 16px);padding:7px 10px}.one-hud-brand-copy{gap:6px}.one-hud-brand span{font-size:11px}.one-hud-controls{right:10px;bottom:calc(96px + env(safe-area-inset-bottom))}.one-hud-nav{width:calc(100% - 16px);bottom:max(8px,env(safe-area-inset-bottom));min-height:56px}.one-hud-nav button{font-size:11.5px}.one-hud-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}


  /* ── LA PROLIJIDAD (orden del capitán: interfaz moderna, entendible, accesible) ──
  1. LAS TABS NO SE PARTEN: Coliseo caía a una segunda fila y el Puerto se leía roto.
     Una fila que scrollea de costado — en el pulgar, natural; en el teclado, alcanzable. */
  #one-hud .one-hud-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
  #one-hud .one-hud-tabs::-webkit-scrollbar{display:none}
  #one-hud .one-hud-tabs button{flex:0 0 auto;min-width:96px;flex-basis:auto}
  /* 2. EL FOCO SE VE: navegar con teclado era invisible (0 reglas focus-visible). */
  #one-hud :is(button,select,input,textarea,summary,[role="button"]):focus-visible,
  .wizard-card :is(button,input,select,textarea,summary):focus-visible{
    outline:2px solid #f0c94a;outline-offset:2px;border-radius:8px}
  #one-hud .one-hud-close:focus-visible{border-radius:50%}
  /* 3. EL AVISO ARRIBA: el toast colisionaba con las tarjetas del MÁS y el pie del panel. */
  .one-hud-toast{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 84px)!important}
  /* 4. TARGETS DE PULGAR: nada por debajo de 44px donde se toca. */
  #one-hud .one-hud-nav button{min-height:48px}
  /* 5. LOS TOKENS (refs #50): la paleta y el ritmo en variables — lo nuevo del
     HUD se viste con ellas; el legado migra a su tiempo. */
  #one-hud{
    --one-tinta:#0b1329;--one-tinta-2:#111c38;--one-oropa:#f4b41a;--one-perla:#f2f5fa;
    --one-tinta-suave:#9fb0cf;--one-borde:rgba(255,255,255,.1);--one-radio:14px;
    --one-espacio:12px}
  /* 6. EL CONTRASTE (refs #52): auditado — el muted vigente (#9aa4b5 sobre la
     tinta #0b1329) rinde ~6.7:1, AA holgado. Sin CSS fantasma: los tokens
     quedan para lo nuevo y el legado no se pelea a ciegas. */
  /* 7. EL LIBRO DE HITOS: filas prolijas, el hecho se luce sin gritar. */
  .one-libro-fila{padding:8px 0;border-top:1px solid var(--one-borde)}
  .one-libro-fila:first-of-type{border-top:none}
  .one-libro-titulo{display:flex;justify-content:space-between;gap:8px;font-weight:600;color:var(--one-perla)}
  .one-libro-titulo b{color:var(--one-oropa);font-variant-numeric:tabular-nums}
  .one-libro-fila.hecho .one-libro-titulo{color:var(--one-oropa)}
  .one-libro-fila small{display:block;margin-top:3px;line-height:1.45}
  /* 8. EL PRIMER MINUTO (refs #51): el MÁS respira hasta que lo abrís — nadie
     se queda sin saber que hay más puertas. Respeta reduced-motion. */
  @keyframes pulso-mas{0%,100%{box-shadow:0 0 0 0 rgba(244,180,26,.55)}60%{box-shadow:0 0 0 7px rgba(244,180,26,0)}}
  #one-hud .one-hud-nav [data-hud-menu].pulso{animation:pulso-mas 1.8s ease-out infinite;border-radius:12px}
`;
const ACTIONS={profile:["captain","Tarjeta del Alma"],whispers:["radio","Nexo de Conciencia"],world:["globe","El Mundo Vivo"],news:["news","Bitácora del Mar"],chat:["chat","Chat Global y Nexo"],boards:["boards","Tablón de Puerto"],chest:["chest","Barco y tripulación"],more:["more","Sistema"],quick:["radio","Chat Global y Nexo"],navigation:["compass","Tu Rumbo"],tavern:["chat","El Puerto"],ship:["chest","Barco"],codex:["codex","Enciclopedia del Mar"],piedras:["scroll","Atlas de las Ocho Piedras"]};
const PANEL_ID={news:"modal-noticias",mundo:"modal-mundo",chest:"modal-cofre",profile:"modal-perfil",codex:"modal-codex",tavern:"modal-taberna",market:"modal-mercado",chat:"modal-chat",quick:"modal-chat",more:"modal-ajustes",lineage:"modal-linaje",networkStatus:"modal-red",settings:"modal-ajustes",adminGM:"modal-admin-gm",navigation:"modal-navegacion",piedras:"modal-piedras",duelo:"modal-duelo"};
let root;let activeCharacter=null;let currentPanel=null;let selectedItem=null;let selectedPsych=null;let confirmingReset=false;let selectedBoardTab="commerce";let selectedChestTab="supplies";let selectedChatTab="global";let selectedTavernTab="reclutar";let selectedMundoTab="vivo";let __abrirMundoEnHook=null;globalThis.__abrirMundoEn=(tab)=>{if(__abrirMundoEnHook)__abrirMundoEnHook(tab);else{selectedMundoTab=tab||"vivo";if(currentPanel!=="mundo")openPanel("mundo")}};let toastTimer=null;let modalHistoryId=null;/* refs #36: el history.back() del cierre es ASYNC — en móviles tarda cientos de ms (coordina con el hilo de UI del navegador). Si el usuario reabre un panel antes de que aterrice, el popstate atrasado del cierre anterior MATA al panel nuevo (la queja repetida: «aprieto y no se ven los sub paneles»). El flag marca el back propio para consumirlo en el listener. */let backPendiente=false;
/* EL TAP QUE NO MUERE (refs #36): el tap que el arranque se come — splash de era, espejo del mundo tardío, carrera de history — no puede dejar al jugador sin paneles «para siempre» (la queja de semanas: tocar y no ver nada). La intención se registra en CAPTURA, antes de cualquier binding, y un vigilante reintenta UNA sola vez si 750 ms después nada abrió. */let intencionPanel=null;
let gmAuthorized=false;let gmGatePending=false;let panelSig="";let focoPrevio=null;const fmt=n=>new Intl.NumberFormat("es-ES").format(Number(n)||0);const esc=s=>String(s??"");
function emit(name,detail={}){document.dispatchEvent(new CustomEvent(`onepiece:hud-${name}`,{detail}))}
// PATRÓN MODERNO DE MODAL: mientras el panel está abierto, el fondo (mapa, carta
// de isla, dock, cabecera) queda INERT — nada detrás es clicable ni enfocable.
function ponInert(alFondo){
  /* EL DOCK NO SE INERTIZA: es la barra de navegación y el diseño lo declara
     ENCIMA de la hoja (redesign.css le reserva padding al contenido). Con inert,
     el dock se pintaba pero quedaba muerto para el dedo — cambiar de MAR a
     PUERTO con una hoja abierta exigía cerrar con la ✕ antes. El resto del HUD
     (juego, encabezado, pista) sí se inertiza para atrapar el foco. */
  const zonas=[document.getElementById("game-container"),root?.querySelector("#hud-header"),root?.querySelector("#hud-hint")];
  for(const el of zonas){if(!el)continue;if(alFondo)el.setAttribute("inert","");else el.removeAttribute("inert")}
}
function closePanel(fromHistory=false){if(!currentPanel)return;const id=modalHistoryId;modalHistoryId=null;currentPanel=null;selectedItem=null;selectedPsych=null;confirmingReset=false;gmAuthorized=false;panelSig="";/* el título no sobrevive al cierre: el audit lo cazaba como texto sin dialog */const tituloDialogo=root?.querySelector("#hud-dialog-title");if(tituloDialogo)tituloDialogo.textContent="";const overlay=root?.querySelector(".one-hud-backdrop");if(!overlay)return;overlay.classList.remove("open");overlay.setAttribute("aria-hidden","true");overlay.removeAttribute("id");root.querySelectorAll("[data-hud-panel]").forEach(button=>button.setAttribute("aria-expanded","false"));root.querySelector(".one-hud-nav [data-hud-map]")?.setAttribute("aria-current","page");document.dispatchEvent(new CustomEvent("onepiece:modal-visibility",{detail:{open:false}}));if(!fromHistory&&id&&history.state?.onepieceModal===id){backPendiente=true;history.back();}ponInert(false);if(focoPrevio&&focoPrevio.isConnected)focoPrevio.focus?.();focoPrevio=null}
// VISTA MUNDIAL: el estado del mundo compartido, soberanía y clima — viva
// como tab del panel Mundo (antes: panel flotante desde el engranaje).
function renderVistaMundial(container,c){
  // OJO: `world` es una variable LOCAL de openPanel — aquí se lee desde el
  // personaje (c.world). Leer el nombre desnudo tiraba un ReferenceError que
  // la promesa async de openPanel se tragaba y el panel quedaba vacío.
  const cw=c.world||{};const travel=c.travel||{docked:true,logPoseCharge:0,climate:"normal",weather:"clear"};const shared=c.world?.shared||{};const island=getMapIslands(c).find(item=>item.name===c.location?.island);const control=shared.world?.islands_control?.find(item=>item.island_id===island?.id);const connection=shared.status==="online"?"Mundo compartido conectado":shared.status==="connecting"?"Conectando al mundo compartido":shared.status==="offline"?"Sin conexión; simulación local":"Simulación local (servidor no configurado)";stats(container,[["Día",cw.day||0],["Año",cw.year||1],["Era",cw.era||"Era de los Grandes Descubrimientos"],["Ubicación",c.location?.atSea?"Mar abierto":c.location?.island||"Mar abierto"],["Bioma",c.location?.atSea?"Mar abierto":island?.biome||"Desconocido"],["Control",c.location?.atSea?"—":`${control?.faction||island?.control||"Desconocido"}${control?.owner_name?` · ${control.owner_name}`:""}`],["Marea política",describePoliticalStance(c)],["Dominio del mar",dominioDeMar(c.world?.shared?.world||c.world,island?.sea)||"disputado"],["Red",connection],["Clima",climateLabel(travel.climate)],["Cielo",travel.weather==="storm"?"Tormenta":"Despejado"],["Carabela",`${c.ship?.health??100}%`]]);if(shared.error||shared.pending){const p=document.createElement("p");p.textContent=`${shared.error||""}${shared.pending?` · ${shared.pending} eventos pendientes en esta sesión`:""}`;container.append(p)}if(travel.docked)meter(container,"Carga de Log Pose",travel.logPoseCharge||0);const zones=document.createElement("div");zones.className="one-hud-climate-zones";for(const [zone,label] of [["normal","Mar Normal"],["calm-belt","Franja de Calma"],["grand-line","Grand Line"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.setAttribute("aria-pressed",String((c.climateZone||"normal")===zone));button.addEventListener("click",()=>emit("set-climate",{zone}));zones.append(button)}container.append(zones);
  const guidance=document.createElement("p");guidance.className="one-hud-muted";guidance.textContent=progressionGuide(c).territory;container.append(guidance);
  // EL RUMBO ELEGIDO EN EL MAPA: si el capitán marcó una zona, el zarpe sugerido
  // vive aquí — donde la soberanía se mira, no en un panel fantasma aparte.
  if(Number.isFinite(c.navigationTarget?.x)&&Number.isFinite(c.navigationTarget?.y)&&c.status!=="dead"){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=`Sugerir rumbo: ${c.navigationTarget.name||"zona seleccionada"}`;button.addEventListener("click",()=>emit("redirect",{location:c.navigationTarget}));container.append(button)}
  if(currentPanel==="mundo"&&shared.status==="local"){const manage=document.createElement("button");manage.type="button";manage.className="one-hud-action";manage.textContent="Administrar soberanía local";manage.addEventListener("click",()=>openPanel("world"));container.append(manage)}
  // EL PULSO DEL ABISMO: rankings vivos del mundo simulado — mercados calientes,
  // frentes abiertos, el evento en curso, los más buscados y las tripulaciones fuertes.
  ;try{const AB=window.AB,sim=window.JUEGO&&window.JUEGO.sim;if(AB&&sim&&sim.mercados){const t=AB.top(sim);const pul=document.createElement("div");pul.className="ab-pulso";const linea=(titulo,items)=>{const p=document.createElement("p");p.innerHTML=`<strong>${titulo}</strong> ${items}`;return p};
  pul.append(linea("Mercados calientes:",t.hot.length?t.hot.map(h=>`${esc(h.isl)}: ${esc(h.bien)} ${h.delta>0?"+":""}${Math.round(h.delta*100)}%`).join(" · "):"mares en calma"));
  pul.append(linea("Frentes de guerra:",t.frentes.length?t.frentes.map(f=>esc(f.nom||f.isl)).join(" · "):"ninguno abierto"));
  if(t.evento)pul.append(linea("Evento de mundo:",esc(t.evento.nom)));
  pul.append(linea("Más buscados:",t.buscados.length?t.buscados.slice(0,3).map(b=>`${esc(b.n)} (฿${fmt(b.bounty)})`).join(" · "):"nadie con cartel grande"));
  pul.append(linea("Tripulaciones fuertes:",t.crews.slice(0,3).map(c=>`${esc(c.n)} (${fmt(c.poder)})`).join(" · ")));
  container.append(pul)}else{const p=document.createElement("p");p.className="one-hud-muted";p.textContent="El pulso del mundo se verá al zarpar: mercados, guerra y eventos.";container.append(p)}}catch(e){/* el pulso no tumba la vista */}
}
function stats(content,rows){const grid=document.createElement("div");grid.className="one-hud-stats one-hud-stats-libro";for(const [label,value] of rows){const box=document.createElement("div"),strong=document.createElement("strong");strong.textContent=label;box.append(strong,document.createTextNode(esc(value)));grid.append(box)}content.append(grid)}
function barViva(value,label,low){const bar=document.createElement("div");bar.className="one-bar";bar.dataset.low=String(Boolean(low));bar.setAttribute("role","progressbar");bar.setAttribute("aria-label",label||"");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");bar.setAttribute("aria-valuenow",String(value));const fill=document.createElement("i");fill.style.width=`${Math.max(0,Math.min(100,Number(value)||0))}%`;bar.append(fill);return bar}
// modo: "baja" (arder si queda poco — lealtad) · "alta" (arder si se llena — estrés) · "neutro" (nunca arde — brújulas y progresos)
function meter(content,label,value,modo="baja",display=null){const row=document.createElement("div");row.className="one-hud-meter";const head=document.createElement("div");head.className="one-hud-meter-head";const title=document.createElement("strong");title.textContent=label;const num=document.createElement("b");num.textContent=display??`${value}%`;head.append(title,num);row.append(head,barViva(value,label,modo==="alta"?Number(value)>60:modo==="baja"?Number(value)<40:false));content.append(row)}
function list(content,items,empty){const ul=document.createElement("ul");ul.className="one-hud-list";if(!items.length){const li=document.createElement("li");li.textContent=empty;ul.append(li)}else items.forEach(item=>{const li=document.createElement("li");li.textContent=esc(item);ul.append(li)});content.append(ul)}
function renderTabs(container,sections,selected,onSelect){const tabs=document.createElement("div");tabs.className="one-hud-tabs";tabs.setAttribute("role","tablist");const body=document.createElement("div");body.className="one-hud-tab-body";sections.forEach((section,index)=>{const active=section.key===selected;const tab=document.createElement("button");tab.type="button";tab.id=`${container.id || currentPanel}-${section.key}-tab`;tab.setAttribute("role","tab");tab.setAttribute("aria-selected",String(active));tab.setAttribute("aria-controls",`${tab.id}-panel`);const icon=section.key==="bounty"?"bounty":section.key==="archaeology"?"archaeology":section.key==="commerce"?"boards":section.key==="global"?"chat":section.key==="consciousness"?"radio":section.key==="coliseo"?"sword":section.key==="equipment"?"equipment":section.key==="supplies"?"chest":section.key==="relics"?"archaeology":section.key==="inheritance"?"chest":null;if(icon)tab.insertAdjacentHTML("afterbegin",svgIcon(icon));tab.append(document.createTextNode(section.label));const panel=document.createElement("section");panel.id=`${tab.id}-panel`;panel.className="one-hud-tab-panel";panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",tab.id);panel.hidden=!active;section.render(panel);if(currentPanel==="boards"&&section.key==="archaeology"&&activeCharacter)renderArchaeologyBoard(panel,activeCharacter);tab.addEventListener("click",()=>{for(const [i,item]of [...tabs.children].entries()){item.setAttribute("aria-selected",String(i===index));body.children[i].hidden=i!==index}onSelect(section.key)});tabs.append(tab);body.append(panel)});container.append(tabs,body)}
function renderArchaeologyBoard(container,character){const state=character.archaeology||{rubbings:[],translations:[]};const heading=document.createElement("h3");heading.textContent="Calcos y traducciones";container.append(heading);if(!state.rubbings.length){const empty=document.createElement("p");empty.className="one-hud-muted";empty.textContent="Explora ruinas y monolitos para obtener calcos.";container.append(empty);return}for(const rubbing of state.rubbings){const card=document.createElement("article");card.className="one-hud-contract";const title=document.createElement("h3");title.textContent=rubbing.title;const location=document.createElement("p");location.textContent=`${rubbing.category||"Historia"} · ${rubbing.islandName} · ${rubbing.sold?"Vendido":rubbing.translated?"Descifrado":"Sin descifrar"}`;const glyphs=document.createElement("p");glyphs.className="one-hud-glyphs";glyphs.dataset.type=rubbing.type||"blue";glyphs.textContent=rubbing.glyphs;card.append(title,location,glyphs);const translation=state.translations.find(entry=>entry.siteId===rubbing.siteId);if(translation){const text=document.createElement("p");text.textContent=translation.text;card.append(text);if(translation.coordinates){const route=document.createElement("p");route.textContent=`Fragmento de ruta: ${translation.coordinates.name} · X:${translation.coordinates.x} Y:${translation.coordinates.y}`;card.append(route)}if(translation.relic){const relic=document.createElement("p");relic.textContent=`Reliquia: ${translation.relic.name} · ${translation.relic.clue}`;card.append(relic)}}const actions=document.createElement("div");actions.className="one-hud-contract-actions";if(!rubbing.translated&&!rubbing.sold){const translate=document.createElement("button");translate.type="button";translate.className="one-hud-action";translate.textContent="Descifrar";translate.disabled=!canReadAncient(character);translate.addEventListener("click",()=>emit("translate-rubbing",{rubbingId:rubbing.id}));actions.append(translate)}if(!rubbing.sold){const sell=document.createElement("button");sell.type="button";sell.className="one-hud-action";sell.textContent=`Vender calco · ฿300`;sell.disabled=character.status==="dead"||Boolean(character.location?.atSea);sell.addEventListener("click",()=>emit("sell-rubbing",{rubbingId:rubbing.id}));actions.append(sell)}if(actions.childElementCount)card.append(actions);container.append(card)}}
function renderAtlasPiedras(container,c){
  const resolver=(id)=>globalThis.D?.ISLA?.[id]?.n||null;
  const atlas=atlasPiedras(c,null,resolver);
  stats(container,[["Lengua antigua",atlas.lector?"Puedes leer":"Aún no lees"],["Piedras de la Ruta",`${atlas.ruta.leidas}/${atlas.ruta.de}`],["Conocimiento",`${atlas.conocimiento.conocimiento}%`],["Reliquias",String(atlas.reliquias.length)]]);
  const chip=(t)=>({red:"Ruta",blue:"Historia",gold:"Tesoro de 800 años"}[t]||t);
  const estados={["sin-calco"]:"El monolito espera en su isla",["calco"]:"Calco en tu poder",["descifrado"]:"Descifrada",["vendido"]:"Calco vendido"};
  const seccion=(titulo,sub,piedras,extra)=>{const h=document.createElement("h3");h.textContent=titulo;container.append(h);const nota=document.createElement("p");nota.className="one-hud-muted";nota.textContent=sub;container.append(nota);if(!piedras.length)return;for(const piedra of piedras)container.append(cardPiedra(piedra));if(extra)extra()};
  const cardPiedra=(piedra)=>{const card=document.createElement("article");card.className="one-hud-contract one-hud-piedra";card.dataset.tipo=piedra.tipo;const h=document.createElement("h3");h.append(document.createTextNode(piedra.nombre));const chipEl=document.createElement("span");chipEl.className="one-hud-chip";chipEl.textContent=chip(piedra.tipo);h.append(chipEl);card.append(h);
    const lugar=document.createElement("p");lugar.textContent=piedra.road?`Calco en ${piedra.isla} · señala ${piedra.roadName}`:`Calco en ${piedra.isla}`;card.append(lugar);
    const estado=document.createElement("p");estado.textContent=estados[piedra.estado]||piedra.estado;card.append(estado);
    if(piedra.glyphs){const g=document.createElement("p");g.className="one-hud-glyphs";g.dataset.type=piedra.tipo;g.textContent=piedra.glyphs;card.append(g)}
    if(piedra.texto){const t=document.createElement("p");t.textContent=piedra.texto;card.append(t)}
    if(piedra.coordenadas){const r=document.createElement("p");r.textContent=`Ruta: ${piedra.coordenadas.name} · X:${piedra.coordenadas.x} Y:${piedra.coordenadas.y}`;card.append(r)}
    if(piedra.reliquia){const r=document.createElement("p");r.textContent=`Reliquia: ${piedra.reliquia.name} — ${piedra.reliquia.clue}`;card.append(r)}
    const acciones=document.createElement("div");acciones.className="one-hud-contract-actions";
    if(piedra.calcoId&&!piedra.descifrado){const bt=document.createElement("button");bt.type="button";bt.className="one-hud-action";bt.textContent="Descifrar";bt.disabled=!atlas.lector;if(!bt.disabled)bt.addEventListener("click",()=>emit("translate-rubbing",{rubbingId:piedra.calcoId}));acciones.append(bt)}
    if(piedra.calcoId){const vs=document.createElement("button");vs.type="button";vs.className="one-hud-action";vs.textContent="Vender calco · ฿300";vs.disabled=c.status==="dead"||Boolean(c.location?.atSea);vs.addEventListener("click",()=>emit("sell-rubbing",{rubbingId:piedra.calcoId}));acciones.append(vs)}
    if(acciones.childElementCount)card.append(acciones);
    return card};
  const sinNada=atlas.rojas.every(p=>p.estado==="sin-calco")&&atlas.azules.every(p=>p.estado==="sin-calco")&&atlas.doradas.every(p=>p.estado==="sin-calco");
  if(sinNada&&!atlas.lector){const aviso=document.createElement("p");aviso.className="one-hud-muted";aviso.textContent="El mar guarda ocho piedras y ninguna te pertenece todavía: pisa sus islas, toma el calco, y aprende a leer — Tribu del Tres Ojos, oficio arqueólogo o un tomo de glifos.";container.append(aviso)}
  seccion("Piedras de la Ruta · rojas","Cuatro calcas señalan las islas donde el mundo vivo guarda sus Cubos Rojos. Las cuatro leídas pliegan el mar.",atlas.rojas);
  seccion("Historia del Siglo Vacío · azules","Los monolitos que hablan: cada traducción es un silencio que vuelve a hablar.",atlas.azules);
  seccion("Tesoro de 800 años · doradas","Dos piedras guardan la herencia material del siglo borrado.",atlas.doradas,()=>{for(const mapa of atlas.reliquias){const m=document.createElement("p");m.className="one-hud-muted";m.textContent=`Mapa del tesoro: ${mapa.name} — ${mapa.clue}`;container.append(m)}});
  if(atlas.ruta.abierta&&atlas.ruta.final){const fin=document.createElement("p");fin.style.fontWeight="700";fin.textContent=`LA ÚLTIMA RUTA: ${atlas.ruta.final.name} · X:${atlas.ruta.final.x} Y:${atlas.ruta.final.y} — el mar invisible ya se pliega.`;container.append(fin)}
}
function itemRarity(item){if(item.rarity)return item.rarity;const etiqueta={comun:"Común",pococomun:"Poco común",rara:"Raro",epica:"Épico",legendaria:"Legendario"};return etiqueta[rarezaDe(item.name||item).clave]||"Común"}
function renderFilteredItems(container,items,addSlot){const controls=document.createElement("div");controls.className="one-hud-item-filters";const search=document.createElement("input");search.type="search";search.placeholder="Buscar en el cofre…";search.setAttribute("aria-label","Buscar objetos del cofre");const rarity=document.createElement("select");rarity.setAttribute("aria-label","Filtrar por rareza");for(const value of ["Todas las rarezas","Común","Poco común","Raro","Épico","Legendario"]){const option=document.createElement("option");option.value=value;option.textContent=value;rarity.append(option)}const grid=document.createElement("div");grid.className="one-hud-grid";const empty=document.createElement("p");empty.className="one-hud-muted";const draw=()=>{grid.replaceChildren();const filtered=items.filter(item=>(!search.value||item.name.toLocaleLowerCase("es").includes(search.value.toLocaleLowerCase("es")))&&(rarity.value==="Todas las rarezas"||itemRarity(item)===rarity.value));for(const item of filtered)addSlot(grid,item.name,item.qty>1?`x${item.qty}`:item.type,item);empty.hidden=filtered.length>0;empty.textContent=items.length?"No hay objetos que coincidan con los filtros.":"No hay objetos en esta categoría."};search.addEventListener("input",draw);rarity.addEventListener("change",draw);controls.append(search,rarity);container.append(controls,grid,empty);draw()}
function renderSoulCard(container,character,lineage){const registration=document.createElement("p");registration.className="one-hud-soul-registration";registration.textContent=`TARJETA DEL ALMA · ${(character.id||"SIN REGISTRO").slice(0,8).toUpperCase()}`;container.append(registration);const portrait=document.createElement("div");portrait.className="soul-portrait";portrait.setAttribute("role","img");portrait.setAttribute("aria-label",`Retrato de ${character.name||"aventurero"}`);portrait.append(portraitCanvas("soul-pixels",character));
  // tu bandera ondea junto a tu alma: mismo diseño del wizard
  if(character.flag){const flagBox=document.createElement("div");flagBox.className="soul-flag";const flagCv=document.createElement("canvas");flagCv.width=126;flagCv.height=78;flagCv.setAttribute("aria-label","Bandera de tu tripulación");const fctx=flagCv.getContext("2d");if(fctx)drawFlag(fctx,character.flag,flagCv.width,flagCv.height,performance.now());flagBox.append(flagCv);if(character.flag.tripulacion){const crew=document.createElement("small");crew.innerHTML=svgIcon("anchor")+" "+character.flag.tripulacion;flagBox.append(crew)}container.append(flagBox)}container.append(portrait);const title=document.createElement("h3");title.textContent=character.name||"Aventurero";container.append(title);if(character.epiteto){const epi=document.createElement("p");epi.className="soul-epiteto";epi.textContent=`«${character.epiteto}»`;container.append(epi)}const motto=document.createElement("p");motto.className="soul-motto";motto.textContent=`«${character.story||character.soulCard?.dream||"El mar guarda mi historia"}»`;container.append(motto);const objective=document.createElement("p");objective.className="one-hud-objective";objective.textContent=`BUSCA: ${String(character.soulCard?.dream||"Libertad").toLocaleUpperCase("es")}`;container.append(objective);const traits=[...(character.soulCard?.traits?.pros||[]),...(character.soulCard?.traits?.cons||[])].join(" · ")||"Sin rasgos";
  // EL ESPEJO DEL CAPITÁN (refs #27): la isla recuerda tus tratos entre capitanes —
  // la tarjeta del alma muestra la fama local; 5+ tratos abren precios amables (±6%).
  const islaAlma=getMapIslands(character).find((entry)=>entry.name===character.location?.island);
  const tratosIsla=Number(character.world?.famas?.[islaAlma?.id]?.comercios)||0;
  const famaTexto=tratosIsla>=5?`Te conocen (${tratosIsla} tratos): precios amables`:`${tratosIsla>0?`${tratosIsla} trato${tratosIsla===1?"":"s"} en ${character.location?.island||"este puerto"}`:"Aún eres un desconocido en este mar"}`;
  stats(container,[["Facción",character.faction||"Pirata"],["Raza",RACES[character.race]?.name||"Humano"],["Mar de origen",character.originSea||"—"],["Rasgos",traits],["Profesión",(character.profession||"Navegante")+(efectoDeProfesion(character.profession)?` · ${efectoDeProfesion(character.profession)}`:"")],["Generación",lineage.generation||1],["Berries",`฿${fmt(character.berries)}`],["Recompensa",`฿${fmt(character.bounty)}`],["Reputación",famaTexto]]);
}
function contractCategory(contract){if(contract.category)return contract.category;if(/arch|relic|poneglyph|reliquia/i.test(`${contract.id} ${contract.title}`))return"archaeology";return contract.id==="bounty"?"bounty":"commerce"}
function renderFugitiveContracts(container,character){const bosses=(character.world?.shared?.world?.bosses||[]).filter(boss=>boss.status==="fugitive"&&boss.secret_location);for(const boss of bosses){const card=document.createElement("article");card.className="one-hud-contract one-hud-fugitive-contract";const title=document.createElement("h3");title.textContent=`Recaptura: ${boss.name}`;const detail=document.createElement("p");detail.textContent=`Escapó y reúne ${boss.troops||2} combatientes en ${boss.hideout||"una guarida desconocida"}. Recompensa: ฿${fmt(boss.reward||500000)}.`;const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent="Perseguir la fuga";button.disabled=character.status==="dead";button.addEventListener("click",()=>emit("redirect",{location:{...boss.secret_location,name:boss.hideout||boss.name}}));card.append(title,detail,button);container.append(card)}}
function portraitCanvas(className,character){const canvas=document.createElement("canvas");canvas.className=`${className} one-hud-animated-avatar`;canvas.width=64;canvas.height=64;canvas.avatarCharacter=character;canvas.setAttribute("aria-hidden","true");const ctx=canvas.getContext("2d");if(ctx)drawPixelAvatar(ctx,character?.appearance||character||{},{size:64,equipment:character?.equipped,time:performance.now(),action:avatarAction(character),emotion:avatarEmotion(character)});return canvas}
// ── Coliseo de la isla: apuestas de berries por el gladiador del día (LO IMPENSABLE). ──
function renderContratos(container,c,traits){
  const contracts=c.availableContracts||[];
  const categories=[{key:"commerce",label:"Comercio"},{key:"bounty",label:"Caza de Recompensas"},{key:"archaeology",label:"Arqueología"}];
  renderTabs(container,categories.map(category=>({...category,render:panelContent=>{
    const items=contracts.filter(contract=>contractCategory(contract)===category.key);
    if(!items.length){const empty=document.createElement("p");empty.className="one-hud-muted";empty.textContent="No hay contratos disponibles en esta categoría.";panelContent.append(empty)}
    for(const contract of items){
      const card=document.createElement("article");card.className="one-hud-contract";
      const h=document.createElement("h3");h.textContent=contract.title;
      const detail=document.createElement("p");detail.textContent=`Riesgo: ${contract.risk} · Pago: ฿${fmt(contract.reward)}`;
      const actions=document.createElement("div");actions.className="one-hud-contract-actions";
      const active=(c.activeContracts||[]).some(x=>x.id===contract.id&&x.status==="accepted");
      if(active){const badge=document.createElement("strong");badge.className="one-hud-badge";badge.textContent="EN CURSO";actions.append(badge)}
      else for(const decision of ["accept","reject"]){const button=document.createElement("button");button.className="one-hud-action";button.type="button";button.textContent=decision==="accept"?"Aceptar":"Rechazar";button.addEventListener("click",()=>emit("contract-decision",{contract,decision,traits}));actions.append(button)}
      card.append(h,detail,actions);panelContent.append(card)
    }
    if(category.key==="bounty")renderFugitiveContracts(panelContent,c)
  }})),selectedBoardTab,key=>{selectedBoardTab=key});
  if(c.contractNotice){const p=document.createElement("p");p.className="one-hud-muted";p.textContent=c.contractNotice;container.append(p)}
}
// EL TABLÓN VIVE EN SU PANEL: los encargos del día (sugeribles) viven en el
// panel Tablón de Puerto junto a los contratos — antes estaban enterrados en
// Navegación y el panel Tablón era huérfano (nadie lo abría).
function renderTablonDelDia(container,c){
  if(c.location?.atSea||c.status==="dead")return;
      const tablon=document.createElement("section");tablon.className="one-hud-tablon";
      const tabH=document.createElement("h3");tabH.innerHTML=svgIcon("boards")+" Tablón de Puerto · encargos del día";tablon.append(tabH);
      const tabIntro=document.createElement("p");tabIntro.className="one-hud-muted";tabIntro.textContent="Tomá un encargo al instante o sugeríselo a tu avatar. Hay riesgo de heridas y cada encargo se intenta una vez al día en este puerto.";
      tablon.append(tabIntro);
      const ENCARGOS=tablonDelPuerto(c,globalThis.JUEGO?.sim);
      const nivelRiesgo={1:["Bajo","riesgo-bajo"],2:["Medio","riesgo-medio"],3:["Alto","riesgo-alto"]};
      for(const encargo of ENCARGOS){
        const fila=document.createElement("div");fila.className="one-hud-encargo";
        const info=document.createElement("div");info.className="one-hud-encargo-info";
        const head=document.createElement("div");head.className="one-hud-encargo-head";
        const badge=document.createElement("span");badge.className=`one-hud-riesgo ${nivelRiesgo[encargo.riesgo]?.[1]||"riesgo-bajo"}`;badge.textContent=nivelRiesgo[encargo.riesgo]?.[0]||"—";
        const nombre=document.createElement("strong");nombre.textContent=encargo.nombre;
        head.append(badge,nombre);
        const texto=document.createElement("small");texto.textContent=`${encargo.texto} · Pago\u00A0฿${encargo.pago}`;
        info.append(head,texto);
        const intentado=encargoIntentadoHoy(c,encargo);
        const acciones=document.createElement("div");acciones.className="one-hud-encargo-acciones";
        const tomar=document.createElement("button");tomar.type="button";tomar.className="one-hud-action";tomar.textContent=intentado?"Intentado hoy":"Tomar";tomar.disabled=intentado||Boolean(c.captured);tomar.setAttribute("aria-label",`${intentado?"Ya intentado":"Tomar al toque"}: ${encargo.nombre}`);
        tomar.addEventListener("click",()=>{const r=tomar.getBoundingClientRect();emit("tablon-take",{encargoId:encargo.id,presaId:encargo.presaId,x:r.left+r.width/2,y:r.top+r.height/2})});
        const btn=document.createElement("button");btn.type="button";btn.className="one-hud-action one-hud-action-secundario";btn.textContent="Sugerir";btn.setAttribute("aria-label",`Sugerir a ${c.name||"el avatar"}`);
        btn.disabled=intentado||Boolean(c.captured);
        btn.addEventListener("click",()=>emit("tablon-suggest",{encargoId:encargo.id,presaId:encargo.presaId}));
        acciones.append(tomar,btn);
        fila.append(info,acciones);
        tablon.append(fila);
      }
      if(c.encargoSugerido){const pendiente=document.createElement("p");pendiente.className="one-hud-muted";pendiente.textContent=`Encargo pendiente: «${c.encargoSugerido.nombre}» — ${c.name||"el avatar"} irá al tablón cuando pueda.`;const cancelar=document.createElement("button");cancelar.type="button";cancelar.className="one-hud-action";cancelar.textContent="Cancelar encargo pendiente";cancelar.addEventListener("click",()=>emit("tablon-cancel"));tablon.append(pendiente,cancelar)}
  container.append(tablon);
}

// EL DUELO EN PANTALLA: la revolución del combate se JUEGA leyendo — el jefe
// telegrafía su intención arriba (grande, imposible de ignorar) y las tres
// posturas esperan debajo. Barras de vida de los dos, relato de los últimos
// intercambios, retirada legal. Todo cabe a 375px: es el momento más tenso
// del juego y se ve como el momento más tenso del juego.
function renderDuelo(container,c){
  const duelo=c?.dueloEnCurso;
  if(!duelo){
    const vacio=document.createElement("p");vacio.className="one-hud-muted";
    vacio.textContent="No hay duelo abierto. Los jefes de guarida se desafían tocando su popup en la isla — y la ley es una sola: lo pesado se esquiva, lo que carga se corta, lo rápido castiga.";
    container.append(vacio);return;
  }
  const etiquetas={devastador:"DEVASTADOR · se esquiva",rapido:"RÁPIDO · apuesta o Haki",aliento:"CARGA · se corta",aturdido:"APABULLADO · golpe libre",vendado:"VENDADO · sigue veloz"};
  const barras=document.createElement("section");barras.className="duelo-barras";
  const barraJefe=document.createElement("div");barraJefe.className="duelo-barra";
  const cabezaJefe=document.createElement("div");cabezaJefe.className="duelo-barra-head";
  const nombreJefe=document.createElement("strong");nombreJefe.textContent=duelo.jefe;
  const faseChip=document.createElement("span");faseChip.className="duelo-fase";faseChip.textContent=duelo.faseNombre;
  cabezaJefe.append(nombreJefe,faseChip);
  const trackJefe=document.createElement("div");trackJefe.className="duelo-track";trackJefe.setAttribute("role","img");trackJefe.setAttribute("aria-label",`Vida de ${duelo.jefe}: ${Math.round(duelo.hpJefe)}%`);
  const fillJefe=document.createElement("div");fillJefe.className="duelo-fill jefe";fillJefe.style.width=`${Math.max(0,Math.min(100,duelo.hpJefe))}%`;
  trackJefe.append(fillJefe);
  barraJefe.append(cabezaJefe,trackJefe);
  const barraAlma=document.createElement("div");barraAlma.className="duelo-barra";
  const cabezaAlma=document.createElement("div");cabezaAlma.className="duelo-barra-head";
  const nombreAlma=document.createElement("strong");nombreAlma.textContent=c.name||"Tu capitán";
  const hpPct=Math.max(0,Math.min(100,((Number(c.stats?.health)||0)/(Number(c.stats?.maxHealth)||100))*100));
  const hpTxt=document.createElement("small");hpTxt.textContent=`${Number(c.stats?.health)||0} HP`;
  cabezaAlma.append(nombreAlma,hpTxt);
  const trackAlma=document.createElement("div");trackAlma.className="duelo-track";trackAlma.setAttribute("role","img");trackAlma.setAttribute("aria-label",`Vida propia: ${Math.round(hpPct)}%`);
  const fillAlma=document.createElement("div");fillAlma.className="duelo-fill alma";fillAlma.style.width=`${hpPct}%`;
  trackAlma.append(fillAlma);
  barraAlma.append(cabezaAlma,trackAlma);
  barras.append(barraJefe,barraAlma);
  // LA INTENCIÓN: lo que el jefe va a hacer, nombrado antes de llegar
  const intencion=document.createElement("section");intencion.className="duelo-intencion";
  const etiqueta=document.createElement("span");etiqueta.className=`duelo-etiqueta ${duelo.intencion?.tipo||"rapido"}`;etiqueta.textContent=etiquetas[duelo.intencion?.tipo]||"RÁPIDO";
  const texto=document.createElement("p");texto.textContent=`${duelo.jefe} ${duelo.intencion?.texto||""}`;
  intencion.append(etiqueta,texto);
  // LA RESONANCIA: las lecturas limpias encadenadas — el medidor que abre LA
  // apuesta. Tres círculos llenos y el aire se corta: el TODO O NADA despierta
  const lecturas=Math.max(0,Math.min(5,Number(duelo.lecturas)||0));
  const resonancia=document.createElement("div");resonancia.className="duelo-resonancia";
  const circulos="●".repeat(lecturas)+"○".repeat(5-lecturas);
  const etiquetaRes=document.createElement("span");
  etiquetaRes.textContent=lecturas>=3?`LECTURAS ${circulos} · EL TODO O NADA ESTÁ LISTO`:`LECTURAS ${circulos} · 3 limpias desbloquean la apuesta`;
  resonancia.append(etiquetaRes);
  if(lecturas>=3){
    const apuesta=document.createElement("button");apuesta.type="button";apuesta.className="one-hud-action duelo-todo-nada";apuesta.textContent="⚡ TODO O NADA";apuesta.title="La apuesta de la voluntad: ×2.2 en un golpe. Si no muere, la bestia respira (+15 HP) y te cobra a 1.7× sin defensa.";apuesta.setAttribute("aria-label","TODO O NADA — el golpe que se apuesta: cierra el duelo con gloria doble o despertar a la bestia");
    apuesta.addEventListener("click",()=>emit("duelo-responder",{accion:"todo-o-nada"}));
    resonancia.append(apuesta);
  }
  // LAS TRES POSTURAS: leer y contestar — golpear es la CTA de oro
  const posturas=document.createElement("div");posturas.className="duelo-posturas";
  for(const [accion,label,ayuda,principal] of [["golpear","Golpear","interrumpe la carga",true],["esquivar","Esquivar","evita lo pesado",false],["haki","Haki","la Armadura frena lo veloz",false]]){
    const button=document.createElement("button");button.type="button";button.className=principal?"one-hud-action":"one-hud-action one-hud-action-secundario";button.textContent=label;button.title=ayuda;button.setAttribute("aria-label",`${label} — ${ayuda}`);
    if(accion==="haki"&&!c.haki?.busoshoku){button.disabled=true;button.textContent="Haki sin despertar";button.title="Necesitás despertar el Haki de Armadura";button.setAttribute("aria-label",button.title)}
    button.addEventListener("click",()=>emit("duelo-responder",{accion}));
    posturas.append(button);
  }
  // EL RELATO: los últimos intercambios, chico, abajo
  const relato=document.createElement("div");relato.className="duelo-relato";
  for(const linea of (duelo.relato||[]).slice(0,4)){const p=document.createElement("p");p.textContent=linea;relato.append(p)}
  const salir=document.createElement("button");salir.type="button";salir.className="one-hud-action one-hud-action-secundario";salir.textContent="Retirarse de la guarida";
  salir.addEventListener("click",()=>emit("duelo-retirar"));
  const cierre=document.createElement("section");cierre.className="duelo-cierre";cierre.append(salir);
  container.append(barras,intencion,resonancia,posturas,relato,cierre);
}

// EL MERCADO VIVE EN LA TABERNA: era un panel separado al que solo se llegaba
// con dos saltos (navegación → taberna → botón) — ahora es una tab del Puerto.
function renderMercado(container,c,inventory){
    const intro=document.createElement("p");intro.textContent=`${c.location?.island||"Puerto"} · ฿${fmt(c.berries)} · Agua: ${inventory.water||0}`;container.append(intro);
    // EL MERCADO EXPLICA (orden: «causa → efecto, bien escrita»): las razones
    // salen del MISMO análisis que fija los precios — cero textos inventados
    const analisis=analisisMercado(c);
    for(const linea of analisis.resumen){const nota=document.createElement("p");nota.className="one-hud-muted";nota.textContent=linea;container.append(nota)}
    for(const [id,good] of Object.entries(analisis.precios)){const card=document.createElement("article");card.className="one-hud-contract";const heading=document.createElement("h3");heading.textContent=good.label;const info=document.createElement("p");info.textContent=`Compra: ฿${good.buy} · Venta: ฿${good.sell}`;const razones=analisis.porBueno[id]||[];if(razones.length){const causa=document.createElement("small");causa.className="one-hud-muted";causa.textContent=`${razones.join(" · ")}.`;card.append(causa)}const actions=document.createElement("div");actions.className="one-hud-contract-actions";for(const [action,label] of [["buy","Comprar"],["sell","Vender"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.disabled=Boolean(c.location?.atSea)||c.status==="dead";button.addEventListener("click",()=>emit("trade",{id,action}));actions.append(button)}card.append(heading,info,actions);container.append(card)}
}
function renderColiseo(container,character){
  const dia=character.world?.day||1;
  const isla=character.location?.island||"el puerto libre";
  let h=dia*2654435761>>>0;for(const ch of isla)h=(h*31+ch.charCodeAt(0))>>>0;
  const rnd=n=>{let s=(h^(n*2654435761))>>>0;s=(s*1664525+1013904223)>>>0;return (s>>>8)%1000/1000};
  const DN=window.D?.NOMBRES||["Gladiador"],DE=window.D?.EPITETOS||["Sin apodo"];
  const mk=n=>({n:DN[Math.floor(rnd(n)*DN.length)%DN.length],e:DE[Math.floor(rnd(n+3)*DE.length)%DE.length],v:Math.floor(rnd(n+7)*11)+2});
  const f1=mk(1),f2=mk(2);
  // LA ARENA NO ES UN FORMULARIO: cartel de espectáculo, luz de ring, dos
  // gladiadores cara a cara y una apuesta que se hace como se hace en la arena.
  const arena=document.createElement("div");arena.className="coliseo-arena";
  const cartel=document.createElement("header");cartel.className="coliseo-cartel";
  cartel.innerHTML=`${svgIcon("arena")} COLISEO DE <b>${esc(isla)}</b><span>Jornada ${dia} · la arena paga ×2.6</span>`;
  arena.append(cartel);
  if(character.coliseo?.resolving){const espera=document.createElement("p");espera.className="coliseo-esperando";espera.textContent=`En la arena: apostaste ฿${character.coliseo.resolving.amount} por ${character.coliseo.resolving.fighter}. Suena la campana…`;arena.append(espera)}
  if(character.coliseo?.last){const r=document.createElement("p");r.className="coliseo-recuerdo";r.textContent=character.coliseo.last;arena.append(r)}
  const peleoHoy=character.coliseo?.fightDay===dia;
  const traits=[...(character.soulCard?.traits?.pros||[]),...(character.soulCard?.traits?.cons||[])].map(t=>String(t).toLowerCase());
  const temple=traits.some(t=>["agresivo","valiente","ferozo","impulsivo"].includes(t))?"Tu temple agresivo juega a tu favor."
    :traits.some(t=>["prudente","sereno"].includes(t))?"Tu temple prudente resta, pero evita golpes feos.":"Temple neutro: la arena es moneda al aire.";
  const inscripcion=document.createElement("article");inscripcion.className="coliseo-inscripcion";
  const hFight=document.createElement("h3");hFight.textContent=`Que pelee ${character.name||"tu avatar"}`;
  const pFight=document.createElement("p");pFight.textContent=`Inscripción ฿15 · Premio ฿70-150 y renombre. ${temple}${peleoHoy?" Ya peleó hoy: la arena espera al próximo día.":""}`;
  const btnFight=document.createElement("button");btnFight.type="button";btnFight.className="one-hud-action coliseo-btn-inscribir";
  btnFight.innerHTML=peleoHoy?"Ya peleó hoy":'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l12.5 12.5M20 4L7.5 16.5M13 19l6-6M11 19l-6-6M16 16l4 4M8 16l-4 4"/></svg><span>Bajar a la arena</span>';
  btnFight.disabled=peleoHoy||character.status==="dead"||character.location?.atSea||Number(character.berries)<15;
  btnFight.addEventListener("click",()=>emit("coliseo-fight"));
  inscripcion.append(hFight,pFight,btnFight);arena.append(inscripcion);
  const versus=document.createElement("div");versus.className="coliseo-versus";
  [[f1,f2.n],[f2,f1.n]].forEach(([f,rival],i)=>{
    const card=document.createElement("div");card.className="coliseo-peleador";
    const h3=document.createElement("h3");h3.textContent=f.n;card.append(h3);
    const p=document.createElement("p");p.textContent=`«${f.e}» · ${f.v} victorias`;card.append(p);
    const chip=document.createElement("span");chip.className="coliseo-odds";chip.textContent="×2.6";card.append(chip);
    const row=document.createElement("div");row.className="coliseo-apuesta";
    const input=document.createElement("input");input.type="number";input.min="10";input.max=String(Math.max(10,Math.min(500,Number(character.berries)||10)));input.value="20";input.setAttribute("aria-label",`Apuesta por ${f.n}`);row.append(input);
    const bet=document.createElement("button");bet.type="button";bet.className="one-hud-action";bet.textContent="Apostar";
    bet.disabled=character.status==="dead"||character.location?.atSea||Number(character.berries)<10;
    bet.addEventListener("click",()=>{emit("coliseo-bet",{fighter:f.n,rival,amount:input.value})});
    row.append(bet);card.append(row);
    versus.append(card);
    if(i===0){const vs=document.createElement("div");vs.className="coliseo-vs";vs.textContent="VS";versus.append(vs)}
  });
  arena.append(versus);
  container.append(arena);
}
function renderGlobalChat(container,character,sharedEvents){
  const feed=document.createElement("div");feed.className="one-hud-chat-feed";
  const messages=getGlobalChat(sharedEvents);
  if(!messages.length){const empty=document.createElement("p");empty.className="one-hud-muted";empty.textContent="Aún no hay mensajes. Sé el primero en saludar a las tripulaciones.";feed.append(empty)}
  for(const message of messages){
    const row=document.createElement("article");row.className="one-hud-chat-message";
    const appearance=message.author===character.name?character.appearance:{};
    const body=document.createElement("div");body.className="one-hud-chat-body";
    const author=document.createElement("strong");author.textContent=message.author;
    const text=document.createElement("p");text.textContent=message.text;
    const time=document.createElement("time");time.textContent=message.time?new Date(message.time).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}):"Ahora";
    body.append(author,text);row.append(portraitCanvas("one-hud-chat-avatar",appearance),body,time);feed.append(row)
  }
  const notices=(sharedEvents||[]).filter(event=>event.type!=="global_chat").slice(0,8);
  const noticeSection=document.createElement("section");noticeSection.className="one-hud-chat-notices";
  const heading=document.createElement("h3");heading.textContent="Avisos del mundo";noticeSection.append(heading);
  if(!notices.length)list(noticeSection,[],"Sin avisos recientes.");
  for(const notice of notices){const row=document.createElement("article");row.className="one-hud-notice";const appearance=character.name&&String(notice.text).includes(character.name)?null:npcAppearanceFor(notice.text);if(appearance)row.append(portraitCanvas("one-hud-chat-avatar",appearance));const text=document.createElement("p");text.textContent=notice.text;row.append(text);noticeSection.append(row)}
  const form=document.createElement("form");form.className="one-hud-form";const input=document.createElement("textarea");input.maxLength=280;input.placeholder="Mensaje para las tripulaciones…";input.setAttribute("aria-label","Mensaje de chat global");const send=document.createElement("button");send.type="submit";send.className="one-hud-action";send.textContent="Enviar al Chat Global";send.disabled=character.status==="dead";form.append(input,send);form.addEventListener("submit",event=>{event.preventDefault();const result=postGlobalChat(character,input.value);if(!result.ok){showToast(result.message);return}openPanel("chat")});container.append(feed,noticeSection,form)
}
function renderConsciousnessChat(container,character){stats(container,[["Sintonía",`${character.whisper?.affinity??55}%`],["Rebeldía",`${character.whisper?.rebellion??45}%`],["Estado",character.autonomy?.paused?"En pausa":"Reflexionando"]]);const history=document.createElement("div");history.className="one-hud-chat-feed";const entries=getWhisperHistory(character);if(!entries.length){const empty=document.createElement("p");empty.textContent="La bitácora aún no registra susurros.";history.append(empty)}for(const entry of entries){const card=document.createElement("article");card.className="one-hud-chat-message";const body=document.createElement("div");const badge=document.createElement("strong");badge.textContent=entry.status||"Registrado";const message=document.createElement("p");message.textContent=entry.message;body.append(badge,message);if(entry.response){const response=document.createElement("p");response.textContent=entry.response;body.append(response)}card.append(body);history.append(card)}container.append(history);const form=document.createElement("form");form.className="one-hud-form";const input=document.createElement("textarea");input.maxLength=160;input.placeholder="Escribe un consejo para tu avatar…";input.setAttribute("aria-label","Susurro al avatar");const send=document.createElement("button");send.type="submit";send.className="one-hud-action";send.textContent="Enviar Susurro";send.disabled=character.status==="dead";form.append(input,send);form.addEventListener("submit",event=>{event.preventDefault();const text=input.value.trim();if(!text)return;emit("whisper",{text});input.value="";openPanel("chat")});container.append(form)}
function renderTerritoryControls(content,character){if(currentPanel!=="world")return;const shared=character.world?.shared;if(shared?.status!=="local"||character.status==="dead"||character.captured)return;const world=shared.world||{},section=document.createElement("section");section.className="one-hud-contract";const heading=document.createElement("h3");heading.textContent="Soberanía local";section.append(heading);if(!character.location?.atSea){const island=getMapIslands(character).find(entry=>entry.name===character.location?.island);if(!island)return;const control=world.islands_control?.find(entry=>entry.island_id===island.id);const status=document.createElement("p");status.textContent=control?.owner_name?`Controlada por ${control.owner_name} · Impuesto ${control.tax_rate||0}% · Tesorería ฿${fmt(control.treasury)}`:"Isla sin soberanía de jugador.";section.append(status);
const verdadImpuesto=document.createElement("p");verdadImpuesto.className="one-hud-muted";verdadImpuesto.textContent=`Cada comercio que se hace en ${island.name} paga tu impuesto directo a la tesorería. La defensa del puerto se arma sola: +4 por tu nivel, +8 por cada tripulante leal.`;section.append(verdadImpuesto);const form=document.createElement("form");form.className="one-hud-form";const rate=document.createElement("select");rate.setAttribute("aria-label","Impuesto portuario");for(const value of [0,5,10,15,20]){const option=document.createElement("option");option.value=String(value);option.textContent=`Impuesto ${value}%`;option.selected=Number(control?.tax_rate||0)===value;rate.append(option)}const claim=document.createElement("button");claim.type="submit";claim.className="one-hud-action";claim.textContent=control?.owner_id===character.id?"Actualizar impuesto":"Reclamar isla";claim.disabled=Boolean(control?.owner_id&&control.owner_id!==character.id);form.append(rate,claim);form.addEventListener("submit",event=>{event.preventDefault();emit("territory-claim",{islandId:island.id,taxRate:rate.value})});section.append(form)}else{const nearby=getMapIslands(character).filter(island=>Number.isFinite(character.mapPosition?.x)&&Math.hypot(island.x-character.mapPosition.x,island.y-character.mapPosition.y)<=100);if(!nearby.length){const note=document.createElement("p");note.textContent="Acércate a una isla para iniciar un bloqueo naval.";section.append(note)}for(const island of nearby){if(world.islands_control?.find(entry=>entry.island_id===island.id)?.owner_id===character.id)continue;const form=document.createElement("form");form.className="one-hud-form";const duration=document.createElement("select");duration.setAttribute("aria-label",`Duración del bloqueo de ${island.name}`);for(const value of [1,3,7]){const option=document.createElement("option");option.value=String(value);option.textContent=`${value} día${value===1?"":"s"} · ฿${100*value}`;duration.append(option)}const blockade=document.createElement("button");blockade.type="submit";blockade.className="one-hud-action";blockade.textContent=`Bloquear ${island.name}`;form.append(duration,blockade);form.addEventListener("submit",event=>{event.preventDefault();emit("territory-blockade",{islandId:island.id,durationDays:duration.value})});section.append(form)}}content.append(section)}
async function openPanel(panel){const overlay=root?.querySelector(".one-hud-backdrop"),title=root?.querySelector(".one-hud-heading-title"),content=root?.querySelector(".one-hud-content");if(!overlay||!title||!content)return;const c=activeCharacter||{};if(panel==="adminGM"&&!isLocalGMAvailable(c)){showToast("El panel GM solo está disponible en una partida local desconectada.");return}if(panel==="adminGM"&&!gmAuthorized){if(gmGatePending)return;gmGatePending=true;try{const creating=!hasLocalGMPin();const pin=window.prompt(creating?"Creá un PIN local de 4 a 12 dígitos:":"Introducí el PIN del panel GM:");if(pin===null)return;if(creating){const confirmation=window.prompt("Confirmá el PIN:");if(confirmation===null)return;if(pin!==confirmation){showToast("Los PIN no coinciden.");return}const result=await setLocalGMPin(pin);if(!result.ok){showToast(result.message);return}}else if(!await verifyLocalGMPin(pin)){showToast("PIN incorrecto.");return}gmAuthorized=true}catch(error){showToast(error instanceof Error?error.message:"No se pudo verificar el PIN local.");return}finally{gmGatePending=false}}/* EL MÁS QUE NO INVADE (orden: «interfaz prolija»): abrir un panel cierra el
  quickmenu — dos superficies abiertas a la vez tapaban las tabs (jugada real:
  PUERTO con el menú flotando encima). Un estado a la vez, siempre claro. */
root.querySelector("#hud-quickmenu")?.classList.remove("open");
root.querySelector("[data-hud-menu]")?.setAttribute("aria-expanded","false");
if(!currentPanel){modalHistoryId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;/* refs #36: si hay un back() propio pendiente, NO empujar ahora — Chromium puede coalescer el push con la navegación en vuelo y perder la entrada; el consumidor del popstate re-crea la entrada con ESTE id */if(!backPendiente)history.pushState({...history.state,onepieceModal:modalHistoryId},"");document.dispatchEvent(new CustomEvent("onepiece:modal-visibility",{detail:{open:true}}));ponInert(true);focoPrevio=document.activeElement}const world=c.world||{},lineage=c.lineage||{},inventory=c.inventory||{provisions:0,equipment:[],items:[]},traits=[...(c.soulCard?.traits?.pros||[]),...(c.soulCard?.traits?.cons||[])].map(x=>String(x).toLowerCase());const headers={profile:"Tarjeta del Alma",codex:"Enciclopedia del Mar",whispers:"Nexo de Conciencia",world:"Vista Mundial",news:"Bitácora del Mar",chat:"Chat Global y Nexo",boards:"Tablón de Puerto",chest:"Barco",tavern:"El Puerto",market:"Mercado del puerto",more:"Sistema",lineage:"Panteón y Árbol de Linaje",settings:"Ajustes del Sistema",quick:"Chat Global y Nexo",adminGM:"Game Master · Mundo local",navigation:"Tu Rumbo",mundo:"El Mundo Vivo",piedras:"Atlas de las Ocho Piedras",duelo:"El Duelo"};title.textContent=headers[panel]||"Bitácora del Mar";content.replaceChildren();content.classList.remove("mil-entra");void content.offsetWidth;content.classList.add("mil-entra");overlay.id=PANEL_ID[panel]||`modal-${panel}`;currentPanel=panel;if(intencionPanel&&intencionPanel.panel===panel)intencionPanel.abrio=true;overlay.classList.add("open");overlay.setAttribute("aria-hidden","false");/* ABRE PRIMERO (refs #65): si un render lanza a mitad de camino, el panel queda VISIBLE con su título — jamás un botón muerto en silencio */root.querySelector(".one-hud-nav [data-hud-map]")?.removeAttribute("aria-current");
  if(panel==="navigation"){
    // RECONEXIÓN: el botón central del nav quedó sin case al unificar la UI — sin esto el click no mostraba nada.
    title.textContent="Tu Rumbo";
    const travel=c.travel||{docked:true,logPoseCharge:0};
    stats(content,[
      ["Ubicación actual",c.location?.atSea?"Mar abierto":c.location?.island||"Desconocida"],
      ["Estado",travel.docked?"Amarrado en puerto":"Navegando"],
      ["Log Pose",`${Math.round(travel.logPoseCharge||0)}% cargado`],
      ["Barco",c.ship?.acquired?`${c.ship.model||"Carabela"} · Integridad ${c.ship.health??100}%`:"Sin barco aún"],
      /* LA MISIÓN VIVA (orden: «desde inicio hasta el final, sin tomarla a la ligera»):
         la travesía E2E la destapó — el jugador alinea 1/3, 2/3 sin saber QUE ni
         POR QUÉ; la misión vivía solo en los logs. Ahora se ve en su lugar. */
      ["Misión",c.mission?.title?`${c.mission.title}${c.mission.status==="complete"?" · lista para zarpar":" · en curso"}`:"—"]
    ]);
    const intro=document.createElement("p");intro.className="one-hud-muted";
    intro.textContent="Sugerile zarpar a una isla: tu avatar decide con su carácter. El Log Pose se carga navegando: 3 tramos por isla.";
    content.append(intro);
    // el Log Pose del destino: la brújula viva que giró el Grand Line entero
    const carga=Math.round(travel.logPoseCharge||0);
    const lp=c.logPose||{alignment:0,required:3};
    const lpCard=document.createElement("div");lpCard.className="logpose-card";lpCard.style.setProperty("--lp-progress",carga);
    const ring=document.createElement("div");ring.className="logpose-ring";
    const spin=document.createElement("div");spin.className="ring-spin";ring.append(spin);
    const lpVal=document.createElement("span");lpVal.textContent=`${carga}%`;ring.append(lpVal);
    const lpText=document.createElement("div");
    // el ritmo real del zarpe contado antes de vivirlo: 3 alineaciones y el
    // registro lleno invoca la pelea de la misión — sin sorpresas mudas
    const lpFrase=(Number(lp.alignment)||0)+0>=(Number(lp.required)||3)-0&&c.mission?.status==="active"
      ?`El Log Pose está alineado: el próximo zarpe enfrenta la pelea de «${c.mission.title}». Gánala y la ruta avanza.`
      :carga>=100?"El registro está completo: el rumbo apunta a la próxima isla. Zarpar es seguro."
      :carga>=50?`El magnetismo se acumula: tramo ${Math.floor(carga/34)+1} de ${lp.required||3} fijándose. Navegar con carga parcial rinde la mitad.`
      :"El Log Pose apenas susurra: cada tramo de mar graba el magnetismo de la isla en su núcleo.";
    lpText.innerHTML=`<h4>Log Pose del destino</h4><p>${lpFrase}</p><small>Isla registrada: ${c.location?.atSea?"mar abierto":c.location?.island||"—"} · Alineamientos completados: ${Math.floor(lp.alignment||0)}/${lp.required||3}</small>`;
    lpCard.append(ring,lpText);
    content.append(lpCard);
    // el puerto se recorre entero: desde Navegar también se abre la taberna
    // MISMA TABERNA, MISMO NOMBRE en todas partes: este atajo abre el mismo panel del nav
    const tavernaBtn=document.createElement("button");tavernaBtn.type="button";tavernaBtn.className="one-hud-action";tavernaBtn.textContent="Puerto · ronda, reclutas y mercado";tavernaBtn.addEventListener("click",()=>openPanel("tavern"));content.append(tavernaBtn);
    // preparación del zarpe visible: lo que el mar va a cobrar si se improvisa
    if(!c.location?.atSea&&c.status!=="dead"){
      const conNavegante=hasNauticalCrew(c);
      const provisos=Number(c.inventory?.provisions)||0;
      const chips=document.createElement("div");chips.className="one-hud-preparacion";
      const chip=(texto,ok)=>{const s=document.createElement("span");s.className=ok?"prep-ok":"prep-riesgo";s.textContent=texto;chips.append(s)};
      chip(conNavegante?"Navegante a bordo":"Sin navegante: riesgo de deriva",conNavegante);
      chip(provisos>0?"Provisiones suficientes":"Sin provisiones: hambre en alta mar",provisos>0);
      if(Number(c.ship?.health)<50)chip(`Casco al ${c.ship.health}%`,false);
      content.append(chips);
    }
    // ── El Gobierno Mundial: decretos de los Cinco Ancianos, nobles, CP9 y la conspiración del Arquitecto ──
    if(!c.location?.atSea&&c.status!=="dead"){
      const gobierno=document.createElement("section");gobierno.className="one-hud-gobierno";
      const govH=document.createElement("h3");govH.textContent="El Gobierno Mundial";gobierno.append(govH);
      const decreto=document.createElement("p");decreto.className="one-hud-muted";decreto.textContent=resumenGobierno(c);gobierno.append(decreto);
      // el desfile celestial: pagar el tributo o desafiar al noble
      if(c.desfilePendiente){
        const noble=document.createElement("div");noble.className="one-hud-noble";
        const nobleInfo=document.createElement("span");nobleInfo.innerHTML=svgIcon("crown")+" "+c.desfilePendiente.noble+" exige ฿"+fmt(c.desfilePendiente.tributo);
        const nobleBtns=document.createElement("div");nobleBtns.className="one-hud-noble-btns";
        const pagar=document.createElement("button");pagar.type="button";pagar.className="one-hud-action";pagar.textContent="Pagar tributo";
        pagar.disabled=(Number(c.berries)||0)<c.desfilePendiente.tributo;
        pagar.addEventListener("click",()=>emit("tributo-action",{action:"pagar"}));
        const desoir=document.createElement("button");desoir.type="button";desoir.className="one-hud-action";desoir.textContent="Desoír · +recompensa";
        desoir.addEventListener("click",()=>emit("tributo-action",{action:"desoir"}));
        nobleBtns.append(pagar,desoir);noble.append(nobleInfo,nobleBtns);gobierno.append(noble);
      }
      if(c.cp9?.vigilando){const cp9=document.createElement("p");cp9.className="one-hud-warning";cp9.textContent=`CP9 te vigila desde ${c.cp9.isla}: ${c.cp9.agente}, "${c.cp9.apodo}". Zarpar puede costarte una emboscada.`;gobierno.append(cp9)}
      // el filósofo del puerto: teoría del Vacío y, a veces, un plano del Arquitecto
      const filosofo=filosofoDeIsla(c);
      const filaFilosofo=document.createElement("div");filaFilosofo.className="one-hud-encargo";
      const infoFilosofo=document.createElement("div");infoFilosofo.className="one-hud-encargo-info";
      const headFilosofo=document.createElement("div");headFilosofo.className="one-hud-encargo-head";
      const badgeFilosofo=document.createElement("span");badgeFilosofo.className="one-hud-riesgo riesgo-bajo";badgeFilosofo.textContent="Filósofo";
      const nombreFilosofo=document.createElement("strong");nombreFilosofo.textContent=filosofo.nombre;
      headFilosofo.append(badgeFilosofo,nombreFilosofo);
      const textoFilosofo=document.createElement("small");textoFilosofo.textContent=`«${filosofo.teoria}» · consulta ฿${filosofo.precio}`;
      infoFilosofo.append(headFilosofo,textoFilosofo);
      const btnFilosofo=document.createElement("button");btnFilosofo.type="button";btnFilosofo.className="one-hud-action";btnFilosofo.textContent="Consultar";
      btnFilosofo.disabled=(Number(c.berries)||0)<filosofo.precio;
      btnFilosofo.addEventListener("click",()=>emit("filosofo-consult"));
      filaFilosofo.append(infoFilosofo,btnFilosofo);gobierno.append(filaFilosofo);
      // los planos del Arquitecto: la conspiración que se dibuja
      const planos=planosDeArquitecto(c);
      if(planos.some((p)=>p.tenido)){
        const planosBox=document.createElement("div");planosBox.className="one-hud-planos";
        const planosH=document.createElement("strong");planosH.textContent=`Los planos del Arquitecto · ${planos.filter((p)=>p.tenido).length}/${planos.length}`;
        planosBox.append(planosH);
        for(const plano of planos.filter((p)=>p.tenido)){const linea=document.createElement("small");linea.textContent=`${plano.nombre}: ${plano.texto}`;planosBox.append(linea)}
        gobierno.append(planosBox);
      }
      content.append(gobierno);
    }
    // EL MAPA ES LA CARTA: elegir isla y zarpar se hace tocando el mundo vivo
    // (pop de isla → ⛵ Viajar aquí). Este panel ya no copia una lista de islas
    // ni repite el botón "ver mi isla": la cámara ya vive en el mapa.
    const rumbo=document.createElement("p");rumbo.className="one-hud-muted";
    rumbo.textContent="El mapa vivo es tu carta de navegación: tocá una isla y elegí Viajar aquí.";
    content.append(rumbo);
  }
  else if(panel==="chest"){
    title.textContent="Tu Barco";
    const slots=document.createElement("div");slots.className="one-hud-grid";
    const addSlot=(target,label,value,entry)=>{const cell=document.createElement(entry?"button":"div");cell.className="one-hud-slot";if(entry){cell.type="button";cell.dataset.selected=String(selectedItem?.kind===entry.kind&&selectedItem?.name===entry.name);cell.addEventListener("click",()=>{selectedItem={kind:entry.kind,name:entry.name};openPanel("chest")})}const name=document.createElement("strong");name.textContent=label;cell.append(name,document.createTextNode(String(value)));target.append(cell)};
    addSlot(slots,"Berries",`฿ ${fmt(c.berries)}`);
    const equipped=c.equipped||{};addSlot(slots,"Arma activa",equipped.weapon||"—");addSlot(slots,"Armadura activa",equipped.armor||"—");
    content.append(slots);
    const shipyard=document.createElement("section");shipyard.className="one-hud-crew";const shipHeading=document.createElement("h3");shipHeading.textContent="Primer barco y zarpe";shipyard.append(shipHeading);
    // EL ZARPE CON PRECIO (orden: «consecuencia bien escrita»): lo que pasa
    // después de zarpar, contado ANTES con los números reales del motor
    const shipStatus=document.createElement("p");shipStatus.className="one-hud-muted";
    if(!c.ship?.acquired)shipStatus.textContent=`Sin barco · ${c.inventory?.timber||0}/3 tablones · ฿${fmt(c.berries)} — tres tablones y un astillero y la mar es tuya.`;
    else if(hasNauticalCrew(c))shipStatus.textContent=`${c.ship.model||"Carabela"} · Navegante a bordo: rumbo firme. El estrés se sostiene y la banda comparte guardias tranquilas (+1 lealtad por día en la mar).`;
    else shipStatus.textContent=`${c.ship.model||"Carabela"} · Sin navegante: zarpar te cuesta +12 de estrés y cada día a la deriva castiga el casco y el ánimo. Con estrés sobre 70 la banda pierde fe (−2 lealtad por día) y alguien puede desembarcar. El mar cobra caro.`;
    shipyard.append(shipStatus);
    const estres=Number(c.nauticalStress?.value)||0;
    if(c.ship?.acquired&&estres>0)meter(shipyard,"Estrés náutico",estres,estres>70);if(c.ship?.acquired)meter(shipyard,"Integridad del casco",c.ship.health??100,"baja");
    // el muelle SIEMPRE paga: sin barco financia el casco, con barco es jornada de marinero
    const puedeUsarAstillero=c.status!=="dead"&&!c.location?.atSea&&!c.captured;
    const workLabel=c.ship?.acquired?"Jornada portuaria · +฿45":"Trabajar en el muelle · +฿90";
    const workButton=document.createElement("button");workButton.type="button";workButton.className="one-hud-action";workButton.textContent=workLabel;
    workButton.disabled=!puedeUsarAstillero;
    workButton.addEventListener("click",()=>emit("shipyard-action",{action:"work"}));shipyard.append(workButton);
    if(!c.ship?.acquired){for(const [action,label,requirementsMet]of [["gather","Recuperar madera",true],["purchase",`Comprar carabela · ฿${CARAVEL_COST}`,Number(c.berries)>=CARAVEL_COST],["craft",`Construir chalupa · 3 tablones + ฿${CHALUPA_COST}`,Number(c.inventory?.timber)>=3&&Number(c.berries)>=CHALUPA_COST],["steal","Intentar robar un barco · Riesgo alto",true]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.disabled=!puedeUsarAstillero||!requirementsMet;button.addEventListener("click",()=>emit("shipyard-action",{action}));shipyard.append(button)}}
    if(c.ship?.acquired){/* EL SUMIDERO VISIBLE (refs #25): reparar el casco se PAGA — el botón muestra el costo real y se desactiva sin monedas */const falta=Math.max(0,Math.min(100,100-(Number(c.ship.health)||0)));if(falta>0){const costoReparacion=Math.ceil(falta*5+20);const repButton=document.createElement("button");repButton.type="button";repButton.className="one-hud-action";repButton.textContent=`Reparar casco · ฿${costoReparacion} (${falta}% de daño)`;repButton.disabled=!puedeUsarAstillero||Number(c.berries)<costoReparacion;repButton.addEventListener("click",()=>emit("shipyard-action",{action:"repair"}));shipyard.append(repButton)}}
    if(!hasNauticalCrew(c)){const crewNotice=document.createElement("p");crewNotice.className="one-hud-warning";crewNotice.textContent="Sin navegante o carpintero: el mar puede desviarte y la Grand Line exige uno a bordo.";shipyard.append(crewNotice);}
    content.append(shipyard);
    // ── OFICIOS CON MANOS (refs #26): cada oficio a bordo abre SU acción de puerto ──
    // El oficio deja de ser decoración de tarjeta: el botón existe solo si el
    // oficio navega contigo, y se paga al oficio como en todo puerto.
    const OFICIOS_A_BORDO=[["cocin","job-cocinero","Gran olla · +2 provisiones (฿25)"],["medic","job-medico","Botiquín · salud +25 (฿40)"],["médic","job-medico","Botiquín · salud +25 (฿40)"],["carpint","job-carpintero","Travesaños · casco +15 (฿50)"],["naveg","job-navegante","Levantar cartas · Log Pose alinea (฿30)"]];
    const oficiosVistos=new Set();const oficiosFila=[];
    for(const [raiz,accion,label] of OFICIOS_A_BORDO){
      if(oficiosVistos.has(accion))continue;
      if((c.crew||[]).some(m=>{const rol=String(m.role||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");return rol.startsWith(raiz)||rol.startsWith(raiz.normalize("NFD").replace(/[\u0300-\u036f]/g,""))})){oficiosVistos.add(accion);oficiosFila.push([accion,label])}
    }
    if(oficiosFila.length){const oficios=document.createElement("section");oficios.className="one-hud-crew";const oH=document.createElement("h3");oH.textContent="Oficios a bordo";oficios.append(oH);
      for(const [accion,label] of oficiosFila){const b=document.createElement("button");b.type="button";b.className="one-hud-action";b.textContent=label;b.disabled=!puedeUsarAstillero;b.addEventListener("click",()=>emit("shipyard-action",{action:accion}));oficios.append(b)}
      content.append(oficios)}
    // ── la tripulación: cada rostro con su lealtad; en la Grand Line nadie baja gratis ──
    const crewSection=document.createElement("section");crewSection.className="one-hud-crew";const crewH=document.createElement("h3");crewH.textContent="Tripulación del barco";crewSection.append(crewH);
    const enGL=enGrandLine(c);
    const supplies=document.createElement("p");supplies.className="one-hud-muted";supplies.textContent=`Provisiones: ${c.inventory?.provisions??0} · Agua: ${c.inventory?.water??0} · Zona: ${enGL?"Grand Line":"Cuatro Blues"}${c.ship?.acquired&&c.ship?.reinforced?" · Casco reforzado":""}`;crewSection.append(supplies);
    if(Number(c.ship?.health) < 60 && !c.ship?.reinforced){const hull=document.createElement("p");hull.className="one-hud-warning";hull.textContent=`Casco al ${c.ship?.health}%: repara o refuerza antes de la Reverse Mountain.`;crewSection.append(hull)}
    if(!(c.crew||[]).length){const vacia=document.createElement("p");vacia.className="one-hud-muted";vacia.textContent="Sin tripulación: recluta en la taberna de cada puerto.";crewSection.append(vacia)}
    for(const member of (c.crew||[])){const row=document.createElement("div");row.className="one-hud-crew-member";const info=document.createElement("span");info.textContent=`${member.name} · ${member.role}`;const dismiss=document.createElement("button");dismiss.type="button";dismiss.className="one-hud-action";dismiss.textContent=enGL?"Dejar atrás · costo real":"Despedir";dismiss.title=enGL?"En la Grand Line dejar a alguien de la tripulación puede costar la vida: depende de la severidad del capitán":"Se despide en el puerto sin drama";dismiss.addEventListener("click",()=>emit("tavern-action",{visitorId:member.visitorId||member.id||member.name,action:"dismiss"}));const loyalty=barViva(member.loyalty??50,"Lealtad",Number(member.loyalty??50)<40);loyalty.classList.add("one-bar-mini");const loyaltyNum=document.createElement("b");loyaltyNum.className="one-hud-crew-loyalty";loyaltyNum.textContent=`${member.loyalty??50}%`;row.append(info,loyalty,loyaltyNum,dismiss);crewSection.append(row)}
    if(c.usurpedBy){const mutiny=document.createElement("p");mutiny.className="one-hud-warning";mutiny.textContent=`${c.usurpedBy} usurpó el mando del barco: la desconfianza corre por la cubierta.`;const challenge=document.createElement("button");challenge.type="button";challenge.className="one-hud-action";challenge.textContent="Desafiar al usurpador en la taberna";challenge.addEventListener("click",()=>emit("tavern-action",{visitorId:null,action:"challenge"}));crewSection.append(mutiny,challenge)}
    else if(c.distrust){const distrust=document.createElement("p");distrust.className="one-hud-muted";distrust.textContent="La desconfianza sigue viva: los reclutas llegarán mirando de reojo.";crewSection.append(distrust)}
    content.append(crewSection);
    if(c.captured){const rescue=document.createElement("section");rescue.className="one-hud-contract one-hud-rescue-card";const heading=document.createElement("h3");heading.textContent="Rescate en curso";const notice=document.createElement("p");notice.textContent=`Cautivo en ${c.captured.island} · Rescate: ฿${fmt(c.captured.ransom)}.`;rescue.append(heading,notice);const actions=document.createElement("div");actions.className="one-hud-contract-actions";for(const [action,label]of [["ransom","Pagar rescate"],["infiltrate","Infiltrar la subasta"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.disabled=action==="infiltrate"&&!c.crew?.length;button.addEventListener("click",()=>emit("politics",{action}));actions.append(button)}rescue.append(actions);content.append(rescue)}
    const entries=listChestItems(c);
    const documents=[
      ...(c.archaeology?.rubbings||[]).map(rubbing=>({name:`Calco: ${rubbing.title}`,type:rubbing.translated?"Descifrado":"Glifos indescifrables",rarity:"Legendario"})),
      ...(c.systems?.treasureMaps||[]).map(map=>({name:map.name||"Mapa de reliquia",type:map.clue||"Mapa sin descifrar: los glifos guardan su pista",rarity:"Raro"})),
      ...(c.ancientLanguage?.fragments||[]).map(fragment=>({name:`Fragmento: ${fragment.id}`,type:fragment.clue||"Fragmento antiguo",rarity:"Raro"}))
    ];
    // TU IDENTIDAD VIVE EN ALMA (una sola ficha en todo el juego): este panel
    // es logística del barco — slots, astillero, tripulación, cofre, testamento.
    const groups=[
      {key:"supplies",label:"Consumibles",items:entries.filter(entry=>entry.consumable||entry.kind==="provision")},
      {key:"documents",label:"Calcos & Mapas",items:documents},
      {key:"equipment",label:"Equipamiento",items:entries.filter(entry=>entry.kind==="equipment")},
      {key:"inheritance",label:"Cofre de Herencia Persistente",items:lineage.legacyChest||[]}
    ];
    renderTabs(content,groups.map(group=>({key:group.key,label:group.label,render:panel=>{
      if(group.key==="inheritance"){const inherited=group.items.map(item=>typeof item==="string"?{name:item,type:"Reliquia",rarity:"Raro"}:{...item,name:item.name||"Reliquia heredada",type:item.type||"Reliquia"});renderFilteredItems(panel,inherited,(grid,name,value)=>{const card=document.createElement("article");card.className="one-hud-slot";const heading=document.createElement("strong");heading.textContent=name;const detail=document.createElement("p");detail.textContent=value;card.append(heading,detail);grid.append(card)});return}
      if(group.key==="documents"){renderFilteredItems(panel,group.items,(grid,name,value)=>{const card=document.createElement("article");card.className="one-hud-slot";const heading=document.createElement("strong");heading.textContent=name;const detail=document.createElement("p");detail.textContent=value;card.append(heading,detail);grid.append(card)});return}
      renderFilteredItems(panel,group.items,(grid,name,value,entry)=>{const antes=grid.childElementCount;addSlot(grid,name,value,entry);const slot=grid.lastElementChild;if(slot&&grid.childElementCount>antes){const r=rarezaDe(name);slot.style.borderColor=r.c;slot.title=`Rareza: ${r.n}`}});
    }})),selectedChestTab,key=>{selectedChestTab=key});
    const entry=entries.find(item=>item.kind===selectedItem?.kind&&item.name===selectedItem?.name);
    if(entry){const card=document.createElement("article");card.className="one-hud-inspect";const h=document.createElement("h3");h.textContent=entry.name;const info=document.createElement("p");info.textContent=`Tipo: ${entry.type} · Stats: ${entry.stats}`;const desc=document.createElement("p");desc.textContent=entry.description;const actions=document.createElement("div");actions.className="one-hud-contract-actions";
      const act=(label,action,enabled)=>{const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.disabled=!enabled;button.addEventListener("click",()=>emit("chest-use",{ref:{kind:entry.kind,name:entry.name},action}));actions.append(button)};
      act("Consumir","consume",Boolean(entry.consumable));act("Equipar","equip",Boolean(entry.equippable));act("Susurrar a Avatar","whisper",true);
      const priority=(c.whisper?.priorityItems||[]).some(item=>item.kind===entry.kind&&item.name===entry.name);
      const pending=(c.whisper?.itemSuggestions||[]).some(item=>item.kind===entry.kind&&item.name===entry.name);
      for(const [action,label] of [["sell","Sugerir Venta en Puerto"],["priority","Marcar Objeto Prioritario"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.disabled=c.status==="dead"||(action==="sell"&&(priority||pending))||(action==="priority"&&priority);button.addEventListener("click",()=>emit("item-suggestion",{ref:{kind:entry.kind,name:entry.name},action}));actions.append(button)}
      const status=document.createElement("p");status.textContent=priority?"Prioritario: conservar este tipo de objeto.":pending?"Venta sugerida para el próximo puerto.":"Las sugerencias de venta pueden ser rechazadas por el avatar.";card.append(h,info,desc,status,actions);content.append(card)}
    const security=c.shipSecurity||{humidity:10,raidRisk:10};meter(content,"Humedad",security.humidity,"alta");meter(content,"Riesgo de asalto",security.raidRisk,"alta");const cofreEstado=document.createElement("p");cofreEstado.className="one-hud-muted";cofreEstado.textContent=`Seguridad del cofre: ${security.raidRisk<30?"Estable":"En riesgo"}`;content.append(cofreEstado);const note=document.createElement("p");note.className="one-hud-muted";note.textContent=c.lastChestDecision||"El cofre está listo para recibir provisiones.";content.append(note);const add=document.createElement("button");add.className="one-hud-action";add.type="button";add.textContent="Guardar provisión en el cofre";add.addEventListener("click",()=>emit("chest-item",{item:{type:"provision",name:"Provisión de viaje",quantity:1}}));content.append(add);const will=document.createElement("button");will.className="one-hud-action";will.type="button";will.textContent="Redactar Testamento";will.addEventListener("click",()=>emit("draft-will"));content.append(will);if(c.systems?.testament){const testament=document.createElement("p");testament.className="one-hud-testament";testament.textContent=c.systems.testament.text;content.append(testament)}for(const map of c.systems?.treasureMaps||[]){const clue=document.createElement("p");clue.className="one-hud-treasure-map";clue.textContent=map.clue;content.append(clue)}
  }else if(panel==="tavern"){
    // UNA sola taberna con TODO el puerto adentro: reclutar, coliseo, contratos y radio.
    // Antes había botones duplicados por todos lados (taberna en nav, taberna en vista
    // mundial, coliseo enterrado en el chat, tablón inaccesible) — eso era asqueroso.
    const port=document.createElement("p");port.className="one-hud-muted";port.textContent=`${c.location?.island||"Puerto desconocido"} · Día ${c.world?.day||1}` /* el chip del HUD ya dice las berries: no repetirlo */;content.append(port);
    // LA MISMA TABERNA EN TODAS PARTES: los rumores de la isla también viven aquí —
    // la taberna del mapa (carta de isla) y esta muestran lo mismo: rumores + reclutas
    const raiz=c.location?.island&&!c.location?.atSea?getMapIslands(c).find(x=>x.name===c.location.island):null;
    const mapIsl=raiz?Object.values(window.D?.ISLA||{}).find(m=>m.juegoId===raiz.id||m.n===raiz.n):null;
    if(mapIsl&&window.UI?.rumoresDe){const rh=document.createElement("h3");rh.textContent="Lo que se cuenta hoy";content.append(rh);for(const r of window.UI.rumoresDe(mapIsl)){const rp=document.createElement("p");rp.className="one-hud-muted";rp.textContent=r;content.append(rp)}}
    if(lineage.generation>1&&lineage.inheritedReputation>0){const memory=document.createElement("p");memory.className="one-hud-muted";memory.textContent=`Los bardos recuerdan al linaje ${lineage.family}: renombre ancestral ฿${fmt(lineage.inheritedReputation)}.`;content.append(memory)}
    const renderReclutar=(panelContent)=>{
      const visitors=getTavernCandidates(c);const roster=document.createElement("div");roster.className="one-hud-tavern-roster";
      visitors.forEach(visitor=>{const card=document.createElement("article");card.className="one-hud-contract one-hud-tavern-card";const heading=document.createElement("h3");heading.textContent=visitor.name;const detail=document.createElement("p");detail.className="one-hud-card-meta";detail.innerHTML=`${visitor.role} · ${visitor.trait} · <span class="meta-ico" title="Fuerza">${svgIcon("sword")}</span>${visitor.attributes.strength} <span class="meta-ico" title="Agilidad">${svgIcon("walk")}</span>${visitor.attributes.agility} <span class="meta-ico" title="Ingenio">${svgIcon("compass")}</span>${visitor.attributes.ingenuity}`;const loyalty=document.createElement("div");loyalty.className="one-hud-loyalty";const loyaltyLabel=document.createElement("span");loyaltyLabel.textContent="Lealtad";const loyaltyNum=document.createElement("b");loyaltyNum.textContent=`${visitor.loyalty}%`;loyalty.append(loyaltyLabel,barViva(visitor.loyalty,"Lealtad",Number(visitor.loyalty)<40),loyaltyNum);const actions=document.createElement("div");actions.className="one-hud-contract-actions";for(const [action,label] of [["round","Invitar una Ronda · ฿25"],["recruit","Reclutar · ฿75"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.disabled=action==="recruit"&&visitor.loyalty<60;button.addEventListener("click",()=>emit("tavern-action",{visitorId:visitor.id,action}));actions.append(button)}card.append(heading,detail,loyalty,actions);/* EL PORQUÉ VISIBLE (#20): un Reclutar deshabilitado sin explicación es un click muerto para el jugador — la lealtad se sube con una ronda y hay que decirlo donde se ve */if(visitor.loyalty<60){const hint=document.createElement("small");hint.className="one-hud-muted";hint.textContent=`Lealtad ${visitor.loyalty}%: no se fía de vos todavía. Invitale una ronda (฿25) para ganar su confianza antes de reclutar.`;card.append(hint)}roster.append(card)});
      if(!visitors.length){const empty=document.createElement("p");empty.className="one-hud-muted";empty.textContent="No quedan mercenarios disponibles en este puerto.";roster.append(empty)}panelContent.append(roster);
      // la lista de tripulación vive SOLO en Barco (única, con despedir)
      // EL TABLÓN REAL: antes este botón abría Navegación (círculo taverna→navegación→taberna)
      const tablonBtn=document.createElement("button");tablonBtn.type="button";tablonBtn.className="one-hud-action";tablonBtn.innerHTML=svgIcon("boards")+"<span>Tablón de encargos</span>";tablonBtn.addEventListener("click",()=>{selectedTavernTab="tablon";openPanel("tavern")});panelContent.append(tablonBtn);
    };
    renderTabs(content,[
      {key:"reclutar",label:"Reclutar",render:renderReclutar},
      {key:"mercado",label:"Mercado",render:panelContent=>renderMercado(panelContent,c,inventory)},
      {key:"coliseo",label:"Coliseo",render:panelContent=>renderColiseo(panelContent,c)},
      /* EL TABLÓN VIVE EN EL PUERTO (orden: «capas por capas y donde corresponde»):
         era un panel aparte que duplicaba superficie — los encargos son PUERTO. */
      {key:"tablon",label:"Tablón",render:panelContent=>{
        if(c.location?.atSea&&c.status!=="dead"){const mar=document.createElement("p");mar.className="one-hud-muted";mar.textContent="El tablón espera en el próximo puerto: los encargos del día se cuelgan al amarrar.";panelContent.append(mar)}
        renderTablonDelDia(panelContent,c);
        renderContratos(panelContent,c,traits)
      }}
    ],selectedTavernTab,key=>{selectedTavernTab=key});
  }else if(panel==="market"){selectedTavernTab="mercado";return openPanel("tavern")}else if(panel==="news"){
    // UNA PUERTA, UN DESTINO (v2): la Bitácora reúne TODO lo narrativo en un solo
    // panel — Última hora del mar vivo, Hemeroteca y las crónicas de la raíz.
    // UN SOLO FEED: la Gaceta (tabs Mi mar / Importante / Lo mío + cartel SE
    // BUSCA) es la bitácora entera — el feed crudo y la hemeroteca ya no se
    // apilan encima repitiendo los mismos eventos tres veces.
    window.UI?.marcarLeidas?.();
    renderNewspaper(content,c,(location)=>{closePanel();emit("investigate-news",{location})},(location)=>{closePanel();emit("redirect",{location})});
  }else if(panel==="profile"){
    // LA CARTA, NO EL RECIBO: la identidad vive en UNA pieza — bandera ondeando,
    // retrato, lema, chips de linaje y riquezas. Antes todo esto estaba dos veces.
    const carta=document.createElement("section");carta.className="alma-carta";
    const flagBox=document.createElement("div");flagBox.className="alma-bandera";
    if(c.flag){const tela=document.createElement("canvas");tela.width=168;tela.height=105;tela.setAttribute("aria-label","Tu bandera ondeando");const fctx=tela.getContext("2d");if(fctx)drawFlag(fctx,c.flag,tela.width,tela.height,performance.now());flagBox.append(tela)}
    const retrato=document.createElement("div");retrato.className="soul-portrait";retrato.setAttribute("role","img");retrato.setAttribute("aria-label",`Retrato de ${c.name||"aventurero"}`);retrato.append(portraitCanvas("soul-pixels",c));
    const cuerpo=document.createElement("div");cuerpo.className="alma-cuerpo";
    const nombre=document.createElement("h3");nombre.className="alma-nombre";nombre.textContent=c.name||"Aventurero";
    const epiEl=c.epiteto?document.createElement("p"):null;if(epiEl){epiEl.className="soul-epiteto";epiEl.textContent=`«${c.epiteto}»`} // EL MAR TE NOMBRA
    const lema=document.createElement("p");lema.className="soul-motto";lema.textContent=`«${c.story||c.soulCard?.dream||"El mar guarda mi historia"}»`;
    const busca=document.createElement("p");busca.className="one-hud-objective";busca.textContent=`BUSCA: ${String(c.soulCard?.dream||"Libertad").toLocaleUpperCase("es")}`;
    const haki=[c.haki?.busoshoku&&"Armadura",c.haki?.kenbunshoku&&"Observación",c.haki?.haoshoku&&"Conquistador"].filter(Boolean);
    // EL ESPEJO DEL CAPITÁN (refs #27): la isla recuerda tus tratos entre capitanes —
    // la tarjeta lo dice; 5+ tratos abren precios amables (±6%) en este puerto.
    const islaFama=getMapIslands(c).find((entry)=>entry.name===c.location?.island);
    const tratosIsla=Number(c.world?.famas?.[islaFama?.id]?.comercios)||0;
    const famaLocal=tratosIsla>=5?`te conocen: precios amables (${tratosIsla})`:tratosIsla>0?`${tratosIsla} trato${tratosIsla===1?"":"s"} aquí`:"aún un desconocido";
    const chips=document.createElement("div");chips.className="alma-chips";
    for(const [k,v] of [["raza",RACES[c.race]?.name||"Humano"],["facción",c.faction||"Pirata"],["brújula",c.soulCard?.alignment||"Libertad"],["generación",`N.º ${lineage.generation||1}`],["profesión",(c.profession||"Navegante")+(efectoDeProfesion(c.profession)?` · ${efectoDeProfesion(c.profession)}`:"")],["nivel",`${c.level||1}`],["haki",haki.join(" · ")||"sin despertar"],["akuma no mi",c.fruit?.name||"ninguna"],["fama local",famaLocal]]){const chip=document.createElement("span");chip.className="alma-chip";const kk=document.createElement("small");kk.textContent=k;const vv=document.createElement("b");vv.textContent=String(v);chip.append(kk,vv);chips.append(chip)}
    const riqueza=document.createElement("div");riqueza.className="alma-riqueza";
    for(const [k,ico,v] of [["Berries","chest",c.berries||0],["Recompensa","bounty",c.bounty||0]]){const r=document.createElement("span");r.className="alma-moneda";r.innerHTML=svgIcon(ico);const rr=document.createElement("b");rr.textContent=`฿ ${Number(v).toLocaleString("es")}`;const kk=document.createElement("small");kk.textContent=k;r.append(rr,kk);riqueza.append(r)}
    cuerpo.append(nombre);if(epiEl)cuerpo.append(epiEl);cuerpo.append(lema,busca,chips);
    carta.append(flagBox,retrato,cuerpo,riqueza);content.append(carta);
    meter(content,"Salud",Math.round((c.stats?.health??0)/(c.stats?.maxHealth||100)*100),"baja",`${c.stats?.health??0}/${c.stats?.maxHealth||100}`);
    const powerGuide=progressionGuide(c);
    // EL DESPERTAR DEL HAKI, CONTADO (orden: «causa → efecto → consecuencia»):
    // el tracker usa la MISMA aritmética del motor (estadoHaki) — lo que la
    // tarjeta dice, el motor lo cumple. Números reales, cero mentiras.
    try{
      const voluntad=estadoHaki(c);
      const tracker=document.createElement("details");tracker.className="one-hud-contract";tracker.open=!voluntad.pendientes.length?false:true;
      const resumen=document.createElement("summary");resumen.textContent=`El Haki · ${voluntad.pendientes.length?"el despertar, contado":"despierto"}`;
      tracker.append(resumen);
      for(const linea of voluntad.lineas){const causa=document.createElement("p");causa.textContent=linea;tracker.append(causa)}
      if(voluntad.pendientes.length&&voluntad.enGrandLine)meter(tracker,"Resonancia de la voluntad",Math.min(100,voluntad.resonancia*20),"",`${voluntad.resonancia} · a 3 se duplica la chance`);
      content.append(tracker);
    }catch(e){/* el tracker no tumba la tarjeta */}
    for(const [title,text] of [["Cómo encuentra una fruta",powerGuide.fruit]]){const details=document.createElement("details");details.className="one-hud-contract";const summary=document.createElement("summary");summary.textContent=title;const p=document.createElement("p");p.textContent=text;details.append(summary,p);content.append(details)}
    // EL LIBRO DE HITOS (orden: «innovar en general»): la travesía como objetivos
    // legibles — cada hito computado del estado REAL (hitosDe) con su causa→efecto.
    try{
      const hitos=hitosDe(c);
      const cumplidos=hitos.filter((h)=>h.cumplido).length;
      const libro=document.createElement("details");libro.className="one-hud-contract one-libro";
      const libroSum=document.createElement("summary");
      libroSum.textContent=`El Libro de Hitos · ${cumplidos}/${hitos.length}`;
      libro.append(libroSum);
      for(const hito of hitos){
        const fila=document.createElement("div");fila.className="one-libro-fila"+(hito.cumplido?" hecho":"");
        const cabeza=document.createElement("p");cabeza.className="one-libro-titulo";
        const [n,meta]=hito.progreso;
        cabeza.textContent=`${hito.cumplido?"✓":"○"} ${hito.titulo}`;
        const avance=document.createElement("b");avance.textContent=`${Number(n).toLocaleString("es")}/${Number(meta).toLocaleString("es")}`;
        const causa=document.createElement("small");causa.className="one-hud-muted";causa.textContent=hito.linea;
        fila.append(cabeza,causa);cabeza.append(avance);libro.append(fila);
      }
      content.append(libro);
    }catch(e){/* el libro no tumba la tarjeta */}
    // las brújulas morales también con su barra: números desnudos no se leen
    stats(content,[["Ánimo",c.psyche?.mood||"Eufórico"]]);
    // TU CUERPO HOY (refs: emociones + ánimo + cansancio + interés): el humano
    // entero en una tarjeta — energía y hambre con barra, la chispa emocional con
    // intensidad, y lo que le pica AHORA con nombre propio. Texto TikTok: corto.
    const cuerpoHoy=fichaHumana(c);
    const humano=document.createElement("section");humano.className="one-hud-crew";
    const humanoTitulo=document.createElement("h3");humanoTitulo.textContent="Tu cuerpo hoy";humano.append(humanoTitulo);
    meter(humano,"Energía",cuerpoHoy.energia,"baja",`${cuerpoHoy.energia}%`);
    meter(humano,"Hambre",cuerpoHoy.hambre,"alta",cuerpoHoy.hambre>=60?"con hambre":"satisfecho");
    const chispa=document.createElement("p");chispa.className="one-hud-muted";chispa.textContent=cuerpoHoy.emocion?`Se siente ${cuerpoHoy.emocion.palabra} (${cuerpoHoy.emocion.intensidad}).`:"Sin chispas ahora mismo: el mar manda el clima.";
    humano.append(chispa);
    const pica=document.createElement("p");pica.className="one-hud-objective";pica.textContent=cuerpoHoy.interes?`LE PICA: ${cuerpoHoy.interes.label}`:"LE PICA: ver qué rompe la rutina";
    humano.append(pica);
    content.append(humano);
    const honorVal=c.psyche?.morality?.honor??50,codiciaVal=c.psyche?.morality?.greed??50,libertadVal=c.psyche?.morality?.liberty??50;
    meter(content,"Honor",honorVal,"neutro",String(honorVal));
    meter(content,"Codicia",codiciaVal,"neutro",String(codiciaVal));
    meter(content,"Libertad",libertadVal,"neutro",String(libertadVal));
    const profileActions=document.createElement("div");profileActions.className="one-hud-profile-actions";for(const [label,destino]of [["Árbol de linaje","lineage"],["Mi alma en el mundo","__mundo_alma"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.addEventListener("click",()=>{if(destino==="__mundo_alma"&&globalThis.__abrirMundoEn)globalThis.__abrirMundoEn("alma");else openPanel(destino)});profileActions.append(button)}content.append(profileActions);
    
    const choices=document.createElement("div");choices.className="psychology-choices";
    for(const [attribute,label] of [["strength","Fuerza"],["agility","Agilidad"],["ingenuity","Ingenio"]]){const button=document.createElement("button");button.type="button";button.className="psychology-choice";const icon=document.createElement("span");icon.className="meta-ico";icon.setAttribute("aria-hidden","true");icon.innerHTML=svgIcon(attribute==="strength"?"sword":attribute==="agility"?"walk":"compass");const l=document.createElement("span");l.textContent=label;const v=document.createElement("b");v.textContent=c.stats?.[attribute]??0;button.append(icon,l,v);button.setAttribute("aria-pressed",String(selectedPsych?.attribute===attribute));button.addEventListener("click",()=>{selectedPsych={label,attribute};openPanel("profile");content.querySelector(".psychology-card")?.scrollIntoView({block:"nearest"})});choices.append(button)}
    for(const trait of traits){const button=document.createElement("button");button.type="button";button.className="psychology-choice";button.dataset.glifo="✦";const l=document.createElement("span");l.textContent=trait;button.append(l);button.setAttribute("aria-pressed",String(selectedPsych?.label===trait));button.addEventListener("click",()=>{selectedPsych={label:trait};openPanel("profile");content.querySelector(".psychology-card")?.scrollIntoView({block:"nearest"})});choices.append(button)}content.append(choices);
    if(selectedPsych)renderPsychology(content,c,selectedPsych,(attribute)=>{selectedPsych={...selectedPsych,attribute};emit("training-suggestion",{attribute})});
    meter(content,"Estrés Náutico",c.nauticalStress?.value||0,"alta");meter(content,"Brújula Moral",c.nauticalStress?.moralCompass??50,"neutro");meter(content,"Conocimiento de la Lengua Antigua",c.ancientLanguage?.knowledge||0,"neutro");if(c.ancientLanguage?.finalCoordinates){const clue=document.createElement("p");const p=c.ancientLanguage.finalCoordinates;clue.textContent=`La última ruta: ${p.name} · X:${p.x} Y:${p.y}`;content.append(clue)}}
  else if(panel==="mundo"){
    // El mundo vivo deja de tener paneles flotantes propios: su Atlas y su Sistema
    // viven aquí, con el mismo diseño, la misma cabecera y el mismo cierre que todo.
    // Y lo secundario (bitácora, enciclopedia, nexo) vive AQUÍ: el dock solo lleva
    // lo esencial del loop de juego.
    // EL HUB DEL MUNDO: todo lo externo al avatar vive acá, una sola vez, con
    // pestañas que responden a preguntas reales: ¿qué pasa? (Vivo) ¿dónde estoy?
    // (Atlas) ¿quién manda? (Soberanía) ¿qué sé? (Saber). Nada vive dos veces.
    const fila=(destino,ico,titulo,texto,codexTab)=>{const row=document.createElement("button");row.type="button";row.className="one-hud-setting-link one-hud-mundo-fila";
      const ic=document.createElement("span");ic.className="meta-ico";ic.innerHTML=svgIcon(ico);
      const tx=document.createElement("span");const tb=document.createElement("b");tb.textContent=titulo;const ts=document.createElement("small");ts.textContent=texto;tx.append(tb,ts);
      const chev=document.createElement("span");chev.className="one-hud-chev";chev.textContent="›";
      row.append(ic,tx,chev);row.addEventListener("click",()=>{if(codexTab)globalThis.__codexTab=codexTab;openPanel(destino)});return row};
    const intro=t=>{const p=document.createElement("p");p.className="one-hud-muted";p.textContent=t;return p};
    const secciones=[
      {key:"vivo",label:"Vivo",render:p=>{p.append(intro("Lo que pasa AHORA en el mar"));
        p.append(fila("news","news","Bitácora del Mar","Lo que ocurrió en tu ausencia"));
        p.append(fila("boards","boards","Tablón de encargos","Berries al toque, sin preguntas."));
        p.append(fila("navigation","compass","Tu Rumbo","Log Pose y preparación para zarpar"));
        p.append(fila("chat","chat","Chat Global","Todos hablan. Entra vos."));
        p.append(fila("whispers","radio","Nexo de Conciencia","Tu alma susurra. Escuchá."))}},
      {key:"atlas",label:"Atlas del Mar",render:p=>{if(window.UI?.pintaAtlasEn)window.UI.pintaAtlasEn(p);else p.append("Atlas no disponible")}},
      {key:"reinos",label:"Reinos",render:p=>{if(window.UI?.pintaReinosEn)window.UI.pintaReinosEn(p);else p.append("Reinos no disponible")}},
      {key:"alma",label:"Mi Alma",render:p=>{if(window.UI?.pintaFichaEn)window.UI.pintaFichaEn(p);else p.append("Mi alma no disponible")}},
      {key:"world",label:"Soberanía",render:p=>{renderVistaMundial(p,c)}},
      {key:"saber",label:"Saber del Mar",render:p=>{p.append(intro("El conocimiento que la mar ha dado: cómo se juega y qué hay."));
        p.append(fila("codex","codex","Enciclopedia del Mar","Mares, razas, frutos, secretos y leyendas."));
        p.append(fila("codex","help","Cómo se juega","La guía del viaje: reglas, ronda y rumbo.","guia"))}}
    ];
    renderTabs(content,secciones,selectedMundoTab||"vivo",key=>{selectedMundoTab=key});
    // cómodo para el jugador: el hook de módulo ya sabe aterrizar aquí —
    // solo registro el camino rápido hacia la pestaña pedida
    __abrirMundoEnHook=(tab)=>{selectedMundoTab=tab||"vivo";openPanel("mundo")};
  }
  else if(panel==="codex"){renderCodex(content,c,(p)=>openPanel(p))}
  else if(panel==="boards"){selectedTavernTab="tablon";return openPanel("tavern")} // EL TABLÓN VIVE EN EL PUERTO: un solo lugar, la misma superficie
  else if(panel==="duelo"){renderDuelo(content,c)}
  else if(panel==="more"){
    title.textContent="Sistema";
    const wrap=document.createElement("div");wrap.className="one-hud-settings-groups";
    if(confirmingReset){const q=document.createElement("p");q.className="one-hud-warning";q.textContent="¿Estás seguro de reiniciar tu viaje? Se borrará el personaje actual.";const row=document.createElement("div");row.className="one-hud-contract-actions";for(const [label,action]of [["Sí, reiniciar",()=>{closePanel();emit("new-game")}],["Cancelar",()=>{confirmingReset=false;openPanel("more")}]] ){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.addEventListener("click",action);row.append(button)}wrap.append(q,row)}
    else{
      // ajustes con propósito: el estado del mundo en una línea, pantalla, GM y reiniciar.
      // Lo que no le sirve al jugador, no está (adiós Vista mundial duplicada y sub-panels de diagnóstico).
      const statusGroup=document.createElement("section");statusGroup.className="one-hud-settings-group";const statusHeading=document.createElement("h3");statusHeading.textContent="El mundo";statusGroup.append(statusHeading);
      const shared=world.shared||{};
      const estadoRed=document.createElement("p");estadoRed.className="one-hud-muted estado-mundo";
      const puntoRed=document.createElement("i");puntoRed.className="dot-estado "+(shared.status==="online"?"dot-on":shared.status==="connecting"?"dot-wait":"dot-off");
      estadoRed.append(puntoRed,document.createTextNode(shared.status==="online"?"Conectado al mundo compartido: otros capitanes existen.":shared.status==="connecting"?"Conectando al mundo compartido…":"Mundo local: vive en este navegador."));
      statusGroup.append(estadoRed);
      const pendientes=Number(shared.pending)||0;
      if(pendientes>0){const pend=document.createElement("p");pend.className="one-hud-muted";pend.textContent=`${pendientes} eventos esperando sincronización.`;statusGroup.append(pend)}
      const pantalla=document.createElement("button");pantalla.type="button";pantalla.className="one-hud-setting-link";pantalla.textContent="Ajustes de pantalla";pantalla.addEventListener("click",()=>openPanel("settings"));
      // LA BITÁCORA EN TU BOLSILLO: instalada = a pantalla completa, sin barra del
      // navegador, con ancla en la pantalla de inicio. En iPhone no hay gesto del
      // navegador: se enseña el camino (Compartir → Agregar a pantalla de inicio).
      const yaInstalada=globalThis.matchMedia?.("(display-mode: standalone)")?.matches||globalThis.navigator?.standalone===true;
      const instalar=document.createElement("button");instalar.type="button";instalar.className="one-hud-setting-link";
      instalar.textContent=yaInstalada?"Bitácora instalada ✓ · corre a pantalla completa":"Instalar la Bitácora (pantalla completa)";
      instalar.addEventListener("click",()=>{
        const gesto=window.__instalador;
        if(yaInstalada){showToast("Ya corrés instalado: la Bitácora vive en tu pantalla de inicio.");return}
        if(gesto?.prompt){gesto.prompt();gesto.userChoice?.then?.(()=>{window.__instalador=null})}
        else if(/iphone|ipad|ipod/i.test(globalThis.navigator?.userAgent||"")){showToast("En iPhone: botón Compartir → «Agregar a pantalla de inicio», y la Bitácora abre a pantalla completa.")}
        else showToast("Tu navegador no ofrece instalación ahora — probá Chrome o Edge en el teléfono.");
      });
      document.addEventListener("onepiece:puede-instalar",()=>{if(window.__instalador)instalar.textContent="Instalar la Bitácora (pantalla completa)"},{once:false});
      statusGroup.append(pantalla,instalar);
      // guardar/exportar/importar viven SOLO en el panel Mundo → tab Sistema
      wrap.append(statusGroup);
      // EL SELLO DEL BUILD (refs #36): el jugador sabe EN QUÉ build está — si este
      // número no coincide con el último deploy, su navegador está sirviendo cache.
      const sello=document.createElement("p");sello.className="one-hud-muted";sello.style.textAlign="center";
      sello.textContent=`Bitácora · build ${typeof __BUILD_VERSION__!=="undefined"?__BUILD_VERSION__:"dev"}`;
      wrap.append(sello);
      // el sonido es una decisión de una vez y se olvida: vive en Ajustes, no en
      // botones flotando sobre el mar. Dos filas con su estado real, no iconitos.
      const grupoSonido=document.createElement("section");grupoSonido.className="one-hud-settings-group";const sonidoHeading=document.createElement("h3");sonidoHeading.textContent="Sonido";grupoSonido.append(sonidoHeading);
      const filaSonido=(nombre,leeEstado,alternar)=>{
        const fila=document.createElement("button");fila.type="button";fila.className="one-hud-setting-link one-hud-sonido-fila";
        const etiqueta=document.createElement("span");etiqueta.textContent=nombre;
        const valor=document.createElement("b");valor.className="one-hud-sonido-estado";
        const repinta=()=>{const activo=Boolean(leeEstado());valor.textContent=activo?"Activado":"Silenciado";valor.classList.toggle("sordo",!activo)};
        repinta();
        fila.append(etiqueta,valor);
        fila.addEventListener("click",()=>{alternar();repinta()});
        return fila;
      };
      grupoSonido.append(
        filaSonido("Efectos del juego",()=>!(globalThis.SFX?.mudo?.()||globalThis.SONIDO?.mudo?.()),()=>{globalThis.SFX?.toggle?.();globalThis.SONIDO?.toggle?.()}),
        filaSonido("El mar: olas y gaviotas",()=>globalThis.MARSON?.activo===true,()=>globalThis.MARSON?.alternar?.())
      );
      wrap.append(grupoSonido);
      if(isLocalGMAvailable(c)){const gmGroup=document.createElement("section");gmGroup.className="one-hud-settings-group";const gmHeading=document.createElement("h3");gmHeading.textContent="Herramientas de dirección";const gm=document.createElement("button");gm.type="button";gm.className="one-hud-setting-link";gm.textContent="Panel Admin GM";gm.addEventListener("click",()=>openPanel("adminGM"));gmGroup.append(gmHeading,gm);wrap.append(gmGroup)}
      const resetGroup=document.createElement("section");resetGroup.className="one-hud-settings-group";const resetHeading=document.createElement("h3");resetHeading.textContent="Partida";const reset=document.createElement("button");reset.type="button";reset.className="one-hud-setting-link one-hud-reset-link";reset.textContent="Reiniciar Avatar";reset.addEventListener("click",()=>{confirmingReset=true;openPanel("more")});resetGroup.append(resetHeading,reset);wrap.append(resetGroup);
    }content.append(wrap)
  }else if(panel==="adminGM"){
    const warning=document.createElement("p");warning.className="one-hud-warning";warning.textContent="Control local de desarrollo: el PIN no es autenticación segura; el dueño del dispositivo puede eludirlo.";content.append(warning);
    const broadcast=document.createElement("form");broadcast.className="one-hud-form";const message=document.createElement("textarea");message.maxLength=280;message.placeholder="Comunicado local para el Chat Global…";message.setAttribute("aria-label","Comunicado Game Master local");const send=document.createElement("button");send.type="submit";send.className="one-hud-action";send.textContent="Transmitir en Chat local";broadcast.append(message,send);broadcast.addEventListener("submit",event=>{event.preventDefault();emit("gm-broadcast",{text:message.value})});content.append(broadcast);
    const events=document.createElement("section");events.className="one-hud-contracts";const eventHeading=document.createElement("h3");eventHeading.textContent="Detonador de eventos";events.append(eventHeading);
    for(const [type,label]of [["buster_call","Buster Call"],["rogue_wave","Marejada / tormenta"],["berry_boon","Bonificador · ฿500"],["berry_multiplier","Multiplicador · 2× / 8 h"],["legendary_sighting","Avistamiento legendario"]]){
      const row=document.createElement("div");row.className="one-hud-contract-actions";
      const activate=document.createElement("button");activate.type="button";activate.className="one-hud-action";activate.textContent=label;activate.addEventListener("click",()=>emit("gm-event",{type}));
      const schedule=document.createElement("button");schedule.type="button";schedule.className="one-hud-action";schedule.textContent="Programar en 1 h";schedule.setAttribute("aria-label",`Programar ${label} en una hora`);schedule.addEventListener("click",()=>emit("gm-schedule",{type,delayMinutes:60}));
      row.append(activate,schedule);events.append(row)
    }
    const gmState=world.gm||{};const pending=(gmState.scheduled||[]).length;const activeMultiplier=Number(gmState.berryMultiplier?.expiresAt)>(Number(world.day)||0)*1440+(Number(world.minuteOfDay)||0)?`${gmState.berryMultiplier.value}× activo`:"Sin multiplicador activo";
    const scheduleStatus=document.createElement("p");scheduleStatus.className="one-hud-muted";scheduleStatus.textContent=`Agenda local: ${pending} eventos · ${activeMultiplier}`;events.append(scheduleStatus);content.append(events);
    const bountyForm=document.createElement("form");bountyForm.className="one-hud-form";const current=document.createElement("p");current.textContent=`Avatar activo local: ${c.name||"—"} · Recompensa actual: ฿${fmt(c.bounty)}`;const bounty=document.createElement("input");bounty.type="number";bounty.min="0";bounty.max="1000000000";bounty.step="1";bounty.value=String(Number(c.bounty)||0);bounty.setAttribute("aria-label","Nueva recompensa del avatar local");const adjust=document.createElement("button");adjust.type="submit";adjust.className="one-hud-action";adjust.textContent="Actualizar recompensa local";bountyForm.append(current,bounty,adjust);bountyForm.addEventListener("submit",event=>{event.preventDefault();emit("gm-bounty",{value:bounty.value})});content.append(bountyForm);
    const pantheon=[...(world.pantheon||[])].map(entry=>`${entry.name} · Gen. ${entry.generation||"—"} · ${entry.cause||"Legado del mar"}`);const heading=document.createElement("h3");heading.textContent="Panteón local";content.append(heading);list(content,pantheon,"El panteón local aún está vacío.");
  }else if(panel==="lineage"){
    const back=document.createElement("button");back.type="button";back.className="one-hud-action";back.textContent="← Volver al Alma";back.addEventListener("click",()=>openPanel("profile"));content.append(back);stats(content,[["Linaje",lineage.family||c.name],["Generación",lineage.generation||1],["Reliquias heredadas",(lineage.legacyChest||[]).length],["Renombre recordado",`฿${fmt(lineage.inheritedReputation)}`]]);const ancestors=[...(world.shared?.world?.fallen_captains||[]),...(world.pantheon||[])].map(entry=>`${entry.name} · Gen. ${entry.generation||"—"} · ${entry.cause||"Legado del mar"}`);list(content,ancestors,"El árbol familiar aún no registra antepasados caídos.");const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent="Abrir Panteón completo";button.addEventListener("click",()=>{closePanel();emit("open-pantheon")});content.append(button)
  }else if(panel==="settings"){
    const back=document.createElement("button");back.type="button";back.className="one-hud-action";back.textContent="← Volver a Ajustes";back.addEventListener("click",()=>openPanel("more"));content.append(back);const settings=readJSON(STORAGE_KEYS.settings,{});const label=document.createElement("label");label.className="one-hud-setting";const toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=Boolean(settings.reducedMotion);toggle.addEventListener("change",()=>{settings.reducedMotion=toggle.checked;if(!writeJSON(STORAGE_KEYS.settings,settings)){showToast("No se pudieron guardar los ajustes.");return}document.body.classList.toggle("reduced-motion",toggle.checked)});label.append(toggle,document.createTextNode(" Reducir movimiento y animaciones"));content.append(label)
  }
  else if(panel==="whispers"){return openPanel("quick")} // el Nexo vive en el chat: el stub duplicaba 3 stats que la tab del Nexo ya muestra
  else if(panel==="world"){selectedMundoTab="world";return openPanel("mundo")} // LA VISTA MUNDIAL ES LA PESTAÑA SOBERANÍA: un solo mundo, una sola superficie
  // la Taberna y el Mercado se abren desde el nav (Taberna) — nada de botones duplicados aquí
  else if(panel==="chat"||panel==="quick"){const sections=[{key:"global",label:"Chat Global",render:panelContent=>renderGlobalChat(panelContent,c,world.shared?.world?.global_events||[])},{key:"consciousness",label:"Nexo de Conciencia",render:panelContent=>renderConsciousnessChat(panelContent,c)}];const initial=panel==="quick"?"consciousness":selectedChatTab;renderTabs(content,sections,initial==="coliseo"?"global":initial,key=>{selectedChatTab=key})}
    else if(panel==="piedras")renderAtlasPiedras(content,c);
  renderTerritoryControls(content,c);

  root.querySelectorAll("[data-hud-panel]").forEach(button=>button.setAttribute("aria-expanded",String(({tavern:"chat"}[button.dataset.hudPanel]||button.dataset.hudPanel)===panel)));animateHudPortraits();
  // el foco va AL FINAL, cuando el diálogo ya es visible: enfocar antes de que
  // el overlay tenga .open es un no-op silencioso (elemento aún no renderizado)
  root.querySelector(".one-hud-close")?.focus?.({preventScroll:true})
}
let colaToasts=[];
function showToast(text){const s=String(text);if(s===colaToasts[colaToasts.length-1])return;if(colaToasts.length>=3)colaToasts.shift();colaToasts.push(s);if(colaToasts.length>1)return;pintaToast()}
// COLA DE TOASTS: los sistemas pueden disparar varios avisos seguidos (un combate
// suelta botín + cartel + nivel) — antes el último pisaba a los demás; ahora salen
// en fila y ninguno se pierde.
function pintaToast(){const toast=root?.querySelector("[data-hud-toast]");if(!toast){colaToasts.shift();return}const crudo=colaToasts[0]??"";
  // los sistemas marcan sus mensajes con un prefijo interno; el jugador lo
  // recibe LIMPIO: la variante se clasifica por el prefijo, se muestra sin él
  const variante=crudo.startsWith("🐌")||crudo.startsWith("📡")||crudo.startsWith("🗣️")?"denden"
    :crudo.startsWith("📜")?"wanted"
    :crudo.startsWith("🔔")?"bell":null;
  toast.textContent=crudo.replace(/^(?:🐌|📡|🗣️|📜|🔔)\s*/,"");
  toast.className="one-hud-toast"+(variante?" is-"+variante:"");
  toast.classList.remove("mil-entra");void toast.offsetWidth;toast.classList.add("mil-entra");
  toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{colaToasts.shift();if(colaToasts.length)pintaToast();else toast.hidden=true},3500)}
function renderBranch(character){
  let panel=root.querySelector("[data-hud-branch]");
  if(!panel){panel=document.createElement("section");panel.dataset.hudBranch="";panel.className="one-hud-branch";panel.setAttribute("role","status");const text=document.createElement("p");text.textContent="Una señal de náufragos: ¿compartir agua o seguir el rumbo?";panel.append(text);for(const [choice,label] of [["help","Compartir agua"],["pass","Seguir rumbo"]]){const button=document.createElement("button");button.type="button";button.className="one-hud-action";button.textContent=label;button.addEventListener("click",()=>emit("branch-choice",{choice}));panel.append(button)}root.append(panel)}
  panel.hidden=!character?.autonomy?.pendingBranch||character.status==="dead"||character.autonomy.paused;
}
let portraitFrame=null;
function animateHudPortraits(){
  if(portraitFrame!==null||!root||root.hidden||document.body.classList.contains("reduced-motion")||!root.querySelector(".one-hud-animated-avatar"))return;
  const draw=()=>{
    portraitFrame=null;
    if(!root||root.hidden||document.body.classList.contains("reduced-motion"))return;
    const canvases=root.querySelectorAll(".one-hud-animated-avatar");
    if(!canvases.length)return;
    const now=performance.now();
    for(const canvas of canvases){
      if(canvas.closest("[hidden]"))continue;
      const ctx=canvas.getContext("2d");
      if(!ctx)continue;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const character=canvas.avatarCharacter;
      drawPixelAvatar(ctx,character?.appearance||character||{},{size:64,equipment:character?.equipped,time:now,action:avatarAction(character),emotion:avatarEmotion(character)});
    }
    portraitFrame=requestAnimationFrame(draw);
  };
  portraitFrame=requestAnimationFrame(draw);
}
export function setHudVisible(visible){if(root){root.hidden=!visible;const nav=root.querySelector("#bottom-nav");if(nav)nav.hidden=!visible}if(!visible){closePanel();if(portraitFrame!==null){cancelAnimationFrame(portraitFrame);portraitFrame=null}}else{animateHudPortraits();/* EL TAP QUE NO MUERE: si el jugador tocó una tab durante el arranque (HUD oculto), abre apenas el juego está listo */if(intencionPanel&&!intencionPanel.abrio&&Date.now()-intencionPanel.t<6000){const panel=intencionPanel.panel;intencionPanel=null;setTimeout(()=>{if(!currentPanel&&activeCharacter)openPanel(panel)},250)}else intencionPanel=null}}
export function initHud(){
  if(root)return;
  console.log("⚓ One Latam — build", typeof __BUILD_VERSION__!=="undefined"?__BUILD_VERSION__:"dev"); // diagnóstico de cache en 2 segundos
  const style=document.createElement("style");style.textContent=STYLE;document.head.append(style);
  root=document.createElement("div");root.id="one-hud";
  root.style.setProperty("--color-ocean",PALETTE.ocean);root.style.setProperty("--color-panel",PALETTE.panel);root.style.setProperty("--color-gold",PALETTE.gold);
  root.innerHTML=`<header id="hud-header" class="one-hud-brand"><span class="one-hud-res one-hud-count" data-hud-berries>฿ 0</span><span class="one-hud-res"><small>Nivel</small> <span data-hud-nivel>1</span></span><span class="one-hud-res"><small>Día</small> <span data-hud-dia>1</span></span></header><div class="one-hud-toast" data-hud-toast role="status" hidden></div><div id="hud-hint" class="one-hud-hint" role="button" tabindex="0" aria-label="Sugerencia del mundo" hidden></div><nav id="bottom-nav" class="one-hud-nav" aria-label="Navegación del juego"></nav><div id="hud-quickmenu" class="one-hud-quickmenu" role="menu" aria-label="Más secciones"><button type="button" role="menuitem" data-hud-panel="chest" aria-label="Barco"><span class="one-hud-quick-ico">${svgIcon("chest")}</span><span><b>Barco</b><small>Tu tripulación</small></span></button><button type="button" role="menuitem" data-hud-panel="mundo" aria-label="Mundo"><span class="one-hud-quick-ico">${svgIcon("shield")}</span><span><b>Mundo</b><small>El Mundo Vivo</small></span></button><button type="button" role="menuitem" data-hud-panel="piedras" aria-label="Piedras"><span class="one-hud-quick-ico">${svgIcon("scroll")}</span><span><b>Piedras</b><small>Atlas de las Ocho Piedras</small></span></button><button type="button" role="menuitem" data-hud-panel="more" aria-label="Sistema"><span class="one-hud-quick-ico">${svgIcon("gear")}</span><span><b>Sistema</b><small>Ajustes y guardado</small></span></button></div><div class="one-hud-backdrop" aria-hidden="true"><section class="one-hud-dialog" role="dialog" aria-modal="true" aria-labelledby="hud-dialog-title"><div class="one-hud-heading"><span id="hud-dialog-title" class="one-hud-heading-title"></span><button class="one-hud-close" type="button" aria-label="Cerrar">✕</button></div><div class="one-hud-content"></div><div class="one-hud-sombra" data-hud-mas hidden></div></section></div>`;
  // LA SEÑAL DE «HAY MÁS» (refs #42): la hoja móvil scrollea desde el rediseño,
  // pero en un teléfono no hay scrollbar que lo diga — la queja repetida era
  // "sub-paneles invisibles". La sombra vive bajo el contenido y aparece solo
  // mientras quede tira por deslizar: scroll, contenido mutado o resize la
  // re-evalúan — nadie vuelve a perderse «Tu cuerpo hoy» al fondo de la tarjeta.
  const sombraMas=root.querySelector(".one-hud-sombra");
  const contenidoHoja=root.querySelector(".one-hud-content");
  const marcarMas=()=>{
    if(!sombraMas||!contenidoHoja)return;
    const falta=contenidoHoja.scrollHeight-contenidoHoja.scrollTop-contenidoHoja.clientHeight;
    sombraMas.hidden=falta<=28;
  };
  contenidoHoja.addEventListener("scroll",marcarMas,{passive:true});
  new MutationObserver(marcarMas).observe(contenidoHoja,{childList:true,subtree:true});
  globalThis.addEventListener("resize",marcarMas,{passive:true});
  root.querySelector("#bottom-nav").innerHTML=[
    ["Mar","globe","map"],
    ["Yo","captain","profile"],
    ["Puerto","chat","tavern"],
    ["Más","more","menu"]
  ].map(([label,icon,panel])=>panel==="map"
    ? `<button type="button" data-hud-map aria-current="page" aria-label="${label}" title="Volver al mapa"><span class="one-hud-nav-icon">${svgIcon(icon)}</span><span>${label}</span></button>`
    : panel==="menu"
    ? `<button type="button" data-hud-menu aria-haspopup="menu" aria-expanded="false" aria-controls="hud-quickmenu" aria-label="${label}" title="Barco · Mundo · Piedras · Sistema"><span class="one-hud-nav-icon">${svgIcon(icon)}</span><span>${label}</span></button>`
    : `<button type="button" data-hud-panel="${panel}" aria-expanded="false" aria-label="${label}" title="${(ACTIONS[panel]||["globe",label])[1]}"><span class="one-hud-nav-icon">${svgIcon(icon)}</span><span>${label}</span></button>`
  ).join("");
  document.body.append(root);
  // LA MITAD INVISIBLE: en el teléfono el teclado tapa la mitad de la hoja —
  // el viewport LÓGICO no cambia, el VISIBLE sí. El visualViewport manda la
  // altura que de verdad se ve; la hoja mide contra eso (css/redesign.css).
  const vv=window.visualViewport;
  if(vv){const setVV=()=>{root.style.setProperty("--hud-vv",Math.round(vv.height)+"px")};vv.addEventListener("resize",setVV);vv.addEventListener("scroll",setVV);setVV()}
  // Navegación/zoom los maneja el puente del mundo vivo (fusion) en captura:
  // aquí solo abrimos paneles — sin emitir CustomEvents que nadie escucha.
  root.querySelectorAll("[data-hud-panel]").forEach(button=>button.addEventListener("click",()=>{const key=button.dataset.hudPanel;if(button.dataset.codexTab)globalThis.__codexTab=button.dataset.codexTab;openPanel(key)}));
  root.querySelector("[data-hud-map]").addEventListener("click",()=>{if(!currentPanel)openPanel("mundo");else closePanel();root.querySelector("[data-hud-map]").setAttribute("aria-current","page")});
  // EL TAP QUE NO MUERE (refs #36): la intención del tap se anota en CAPTURA —
  // antes de cualquier binding y aunque el mundo siga arrancando — y un vigilante
  // reintenta UNA sola vez si 750 ms después nada abrió. Un cierre legítimo deja
  // abrio=true (nunca reabre de más); un tap muerto revive solo.
  document.addEventListener("click",(event)=>{
    const button=event.target?.closest?.("[data-hud-panel],[data-hud-map]");
    if(!button||!root)return;
    const panel=button.dataset.hudPanel||(currentPanel?null:"mundo");
    if(!panel)return;
    intencionPanel={panel,t:Date.now(),abrio:false};
    if(root.hidden)return; // el boot manda: el drenaje de setHudVisible(true) abre al estar listo
    setTimeout(()=>{
      if(intencionPanel&&!intencionPanel.abrio&&!currentPanel&&activeCharacter&&root&&!root.hidden&&!document.body.classList.contains("mil-cine")){
        intencionPanel=null;openPanel(panel);
      }
    },750);
  },true);
  // EL MENÚ FLOTANTE: máximo 4 botones en la barra — el resto vive aquí, a un
  // toque, sin aturdir. Se cierra al elegir, con Escape o tocando afuera.
  const menuBtn=root.querySelector("[data-hud-menu]"),quickMenu=root.querySelector("#hud-quickmenu");
  const setMenu=open=>{quickMenu.classList.toggle("open",open);menuBtn.setAttribute("aria-expanded",String(open));
    if(open){try{localStorage.setItem("one_mas_visto","1")}catch(e){}menuBtn.classList.remove("pulso")}};
  if(!currentPanel){try{if(!localStorage.getItem("one_mas_visto"))menuBtn.classList.add("pulso")}catch(e){}}
  menuBtn.addEventListener("click",()=>{if(currentPanel){closePanel();return}setMenu(!quickMenu.classList.contains("open"))});
  quickMenu.addEventListener("click",e=>{if(e.target.closest("[data-hud-panel]"))setMenu(false)});
  root.addEventListener("keydown",e=>{if(e.key==="Escape"&&quickMenu.classList.contains("open"))setMenu(false)});
  document.addEventListener("pointerdown",e=>{if(quickMenu.classList.contains("open")&&!quickMenu.contains(e.target)&&!menuBtn.contains(e.target))setMenu(false)});
  // el hint del mundo: un click te lleva a donde está pasando la cosa
  const hint=root.querySelector("#hud-hint");
  if(hint){
    const followHint=()=>{
      const story=activeCharacter?.world?.story?.starterAdventure;
      if(story?.status==="complete"&&!activeCharacter?.ship?.acquired){openPanel("chest");return}
      const sim=globalThis.JUEGO?.sim;
      const island=sim?.user&&!activeCharacter?.location?.atSea&&globalThis.D?.ISLA?.[sim.user.isl];
      if(island&&globalThis.UI?.abrirIsla){globalThis.UI.abrirIsla(island);return}
      openPanel("mundo");
    };
    hint.addEventListener("click",followHint);
    hint.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();followHint()}});
  }
  root.hidden=true;
  window.addEventListener("onepiece:block1-render",event=>{if(event.detail?.toast)showToast(event.detail.toast)});
  // el cartel WANTED se estampa solo cuando la recompensa da un salto que el mundo tiene que ver
  window.addEventListener("onepiece:hud-wanted",event=>{const bounty=Number(event.detail?.bounty)||0;if(bounty>0)showToast(`SE BUSCA · MUERTO O VIVO — ฿${fmt(bounty)}`)});
  document.addEventListener("onepiece:systems-toast",event=>showToast(event.detail?.message));
  // LAS CHISPAS SE DICEN (refs: humano con emociones): una ráfaga fuerte habla en
  // primera persona, estilo TikTok — tres palabras, el alma en un respiro. Las suaves
  // se quedan en la línea del chip; el toast es para lo que duele o entusiasma.
  const BEATS_EMOCION={orgullo:"Orgullo puro. Lo hice yo.",dolor:"Duele. Y se aprende.",curiosidad:"Me pica curiosear eso.",entusiasmo:"Ánimo arriba, moneda arriba.",frustracion:"Sin monedas. Las cuenta el mar.",cansancio:"Sin pila. Una cama ya.",hambre:"Hambre de verdad. Algo caliente.",alivio:"Respiro. Al fin.",fiebre:"La revancha me llama.",fiebreDuelo:"Ese duelo no lo suelto."};
  document.addEventListener("onepiece:emocion-chispa",event=>{const {tipo,intensidad}=event.detail||{};if(Number(intensidad)>=65&&BEATS_EMOCION[tipo])showToast(BEATS_EMOCION[tipo])});
  root.querySelector(".one-hud-close").addEventListener("click",()=>closePanel());
  // puente con la capa del mundo: la carta de isla manda cerrar el diálogo
  // principal al abrirse (las dos superficies nunca coexisten: cero solapamientos)
  document.addEventListener("onepiece:force-close-modal",()=>closePanel());
  document.addEventListener("onepiece:hud-abrir",(event)=>{if(event.detail?.panel)openPanel(event.detail.panel)});
  root.querySelector(".one-hud-backdrop").addEventListener("click",event=>{if(event.target===event.currentTarget)closePanel()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!document.querySelector("dialog[open]"))closePanel();if(event.altKey&&event.shiftKey&&event.code==="KeyG"){event.preventDefault();openPanel("adminGM")}});
  // FOCUS TRAP: con el panel abierto, Tab y Shift+Tab ciclan DENTRO del diálogo —
  // el foco nunca escapa al fondo inerte (estándar moderno de accesibilidad)
  document.addEventListener("keydown",event=>{
    if(event.key!=="Tab"||!currentPanel)return;
    const dlg=root?.querySelector(".one-hud-dialog");if(!dlg||!dlg.contains(event.target))return;
    const enfocables=[...dlg.querySelectorAll("button,[href],input,select,textarea,[tabindex]:not([tabindex='-1'])")]
      .filter(el=>!el.disabled&&el.offsetParent!==null&&!el.closest("[hidden]"));
    if(!enfocables.length)return;
    const primero=enfocables[0],ultimo=enfocables[enfocables.length-1];
    if(event.shiftKey&&(event.target===primero||document.activeElement===primero)){event.preventDefault();ultimo.focus()}
    else if(!event.shiftKey&&(event.target===ultimo||document.activeElement===ultimo)){event.preventDefault();primero.focus()}
  });
  // HÁPTICA SUTIL: cada botón real confirma el toque con una vibración mínima
  // (una sola delegación global, sin costos por botón)
  document.addEventListener("pointerdown",event=>{const b=event.target?.closest?.("button");if(b&&!b.disabled&&navigator.vibrate)navigator.vibrate(8)},{passive:true});
  window.addEventListener("popstate",event=>{/* refs #36: PRIMERO consumir el back() que EL MISMO código programó al cerrar — un popstate atrasado no es el botón atrás del usuario */
  if(backPendiente){backPendiente=false;
    if(currentPanel&&modalHistoryId&&history.state?.onepieceModal!==modalHistoryId){history.pushState({...history.state,onepieceModal:modalHistoryId},"")}
    return;
  }
  if(currentPanel&&event.state?.onepieceModal!==modalHistoryId)closePanel(true);
});
}
// LA CINEMÁTICA DEL ZARPE: la salida del puerto también es un momento —
// la llegada ya tiene su cartel ("Has llegado a…"); el zarpe merece el suyo.
function lanzarCineZarpe(){
  if(document.body.classList.contains("reduced-motion"))return;
  const cine=document.createElement("div");cine.id="zarpe-cine";cine.setAttribute("role","status");cine.setAttribute("aria-label","Soltando amarras");
  cine.innerHTML=`<div class="zarpe-ola zarpe-ola1"></div><div class="zarpe-ola zarpe-ola2"></div><div class="zarpe-texto"><span class="zarpe-ancla">${svgIcon("anchor")}</span><strong>SOLTANDO AMARRAS</strong><small>el Log Pose ya apunta — el mar evalúa tu preparación</small></div>`;
  document.body.append(cine);
  setTimeout(()=>cine.remove(),2300);
}
let zarpeVisto=null;
export function renderHud(character){
  if(!root)initHud();
  activeCharacter=character;
  // el tránsito puerto↔mar abre la cinemática solo si el juego lo vivió (una
  // recarga en medio del mar no repite el zarpe: la cámara ya estaba ahí)
  const atSeaAhora=Boolean(character?.location?.atSea);
  if(zarpeVisto===null)zarpeVisto=atSeaAhora;
  else if(atSeaAhora&&!zarpeVisto){zarpeVisto=true;lanzarCineZarpe()}
  else if(!atSeaAhora)zarpeVisto=false;
  // la identidad vive en la Tarjeta del Alma (ALMA): el marco superior queda
  // limpio — solo el oro que gasta y las dos puertas de ajustes
  if(currentPanel==="adminGM"&&!isLocalGMAvailable(character))closePanel();
  document.body.classList.toggle("reduced-motion",Boolean(readJSON(STORAGE_KEYS.settings,{}).reducedMotion));
  const minute=Number(character?.world?.minuteOfDay)||0;
  // binding estado→pantalla: js/state.js copia el core y js/ui.js repinta los contenedores por data-atributo
  sincronizarEstado(character);
  const wantedReward=root.querySelector(".one-hud-wanted-reward");
  if(wantedReward){if(Number(character?.bounty)>0)animateCount(wantedReward,character.bounty,(value)=>`฿ ${fmt(value)} BERRIES`);else{wantedReward.dataset.countTarget="0";wantedReward.textContent="SIN RECOMPENSA"}}
  root.hidden=!character;
  root.querySelector("#bottom-nav").hidden=!character;
  if(character){
    animateHudPortraits();
    // PRIMERA VEZ EN EL UNIVERSO: el códice abre su pestaña "Cómo se juega" —
    // la guía con puertas reales a cada panel. El botón ? la reabre siempre.
    // (la bandera vive en localStorage ANTES de abrir: el paint corre cada segundo)
    try{if(!localStorage.getItem("one_guia_v1")){localStorage.setItem("one_guia_v1","1");globalThis.__codexTab="guia";
      // LA GUÍA NO TAPA EL MUNDO EN EL SEGUNDO CERO: la izada y el despertar
      // respiran 45 s primero — el mar enseña por sí mismo. Si el jugador ya
      // abrió un panel solo, su curiosidad es mejor maestra y la guía se calla.
      const tGuia=setTimeout(()=>{if(!currentPanel&&document.getElementById("pop-isla")?.classList.contains("oculto"))openPanel("codex")},45000);
      document.addEventListener("click",()=>clearTimeout(tGuia),{capture:true,once:true});
    }}catch(e){/*sin localStorage: la ? sigue ahí*/}
  }
  // LA CUBIERTA VIVA: el duelo y los chips del mundo viven SOBRE el mapa —
  // cada paint la repinta (ella misma decide si cambió algo de verdad)
  try{renderCubierta(character)}catch(error){/* la cubierta jamás tumba el HUD */}
  const hour=Math.floor(minute/60);root.dataset.atmosphere=character?.travel?.climate==="calm-belt"?"mist":hour>=19||hour<6?"night":"day";
  // la luz del body la gobierna el mundo vivo (mundo/ui.js); el HUD solo aporta el mist de la Franja de Calma
  if(character?.travel?.climate==="calm-belt")document.body.dataset.atmosphere="mist";
  renderBranch(character);
  // re-render del panel abierto SOLO cuando su contenido cambió de verdad:
  // antes se reconstruía todo el modal en cada paint (perdía scroll, detalles abiertos y foco)
  // ambos intentos viven: los campos del tablón (arquitecto) y los del duelo (copilot)
  const sig=JSON.stringify([currentPanel,character?.berries,character?.level,character?.status,(character?.log||[]).length,(character?.availableContracts||[]).length,(character?.crew||[]).length,character?.world?.day,character?.experience,character?.bounty,currentPanel==="boards"?[character?.location?.island,character?.encargosPorPuerto,character?.encargoSugerido,character?.captured]:null,character?.dueloEnCurso?.turno,character?.dueloEnCurso?.hpJefe,character?.stats?.health]);
  const writingChat=["chat","quick"].includes(currentPanel)&&[...root.querySelectorAll(".one-hud-content textarea")].some(input=>input.value.trim());
  // Los paneles del nav deben sobrevivir a cada re-render del HUD: si el panel abierto
  // no está en esta lista, el overlay se reconstruye y el usuario lo ve "cerrarse solo".
  if(!writingChat&&currentPanel&&sig!==panelSig&&["chat","quick","chest","boards","tavern","market","profile","codex","world","more","lineage","networkStatus","settings","adminGM","news","navigation","duelo"].includes(currentPanel)){
    const dialog=root.querySelector(".one-hud-dialog");
    const scrollTop=dialog?.scrollTop||0;
    const details=[...root.querySelectorAll(".one-hud-content details")].map(item=>item.open);
    openPanel(currentPanel);
    root.querySelectorAll(".one-hud-content details").forEach((item,index)=>{item.open=Boolean(details[index])});
    if(dialog)dialog.scrollTop=scrollTop;
  }
  panelSig=sig;
}
export function openIslandPanel(panel){
  if(!["chest","tavern","market","blackmarket"].includes(panel)||!activeCharacter)return;
  if(panel!=="chest"&&(activeCharacter.status==="dead"||activeCharacter.captured||activeCharacter.location?.atSea))return;
  if(panel==="blackmarket"&&!getMapIslands(activeCharacter).some(island=>island.name===activeCharacter.location?.island&&island.auctionHouse))return;
  openPanel(panel);
}

// PUENTE PARA EL ORBE (fusion.js): el menú que vive sobre el mapa abre las
// puertas del HUD desde fuera del módulo — una API mínima, cero duplicación.
window.ONE_HUD = {
  abrirMundo(tab) { selectedMundoTab = tab || "atlas"; openPanel("mundo"); },
  abrirPanel(tab) { openPanel(tab); }
};
