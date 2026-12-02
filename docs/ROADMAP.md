# ROADMAP · Un Millón de Piratas

> Objetivo del proyecto, en palabras de su autor: usar esta base (One-Latam) y **superarla**,
> convirtiéndola en un mundo vivo masivo — que se vea y se mueva como *un millón de piratas* —
> **con lore propio**, alimentado por el Catálogo del Mundo.

## Estado al 2026-11-21

- **Catálogo del Mundo integrado** en la Enciclopedia del Mar: 55 entradas con búsqueda,
  filtros por categoría y progreso de descubrimiento (`src/catalogo_engine.js`,
  `src/data/catalogo.json`).
- **Mundo vivo más poblado**: ~274 almas y 36 barcos navegando (antes 171 / 22),
  sin costo de rendimiento medible.
- **Un solo reloj**: el HUD superior y la barra "Mundo Vivo" comparten el tiempo de la
  simulación (`src/mundo/ui.js`).
- **Nubes del mapa más sutiles**: ya no tapan los nombres de las islas (`src/mundo/mapa.js`).
- **Calidad**: 126 tests en verde, build OK, CI de GitHub Actions en verde.

## Principios de trabajo

1. **Un solo mapa**: el mapa vivo (canvas) es la vista del mundo; el globo queda de apoyo.
2. **El lore propio primero**: las decisiones de contenido salen del Catálogo y la Bitácora,
   no del material de origen.
3. **Tests antes de publicar**: nada llega a `main` sin los tests en verde.
4. **Commits pequeños y claros** (`feat(catalogo): …`) para que otro agente o Copilot
   pueda continuar el trabajo sin conflictos.

## Próximos pasos (priorizados)

1. **El catálogo alimenta el mundo vivo**: usar nombres, lugares y categorías del
   Catálogo del Mundo para generar o renombrar islas, rumores y eventos de la simulación
   (puente catálogo → `src/mundo/simulacion.js`).
2. **Completar el lore**: redactar los relatos que aún dicen "Relato pendiente de completar"
   usando `tools/conversor_catalogo.js` como vía de carga.
3. **Identidad propia**: migrar títulos y textos de la interfaz de "One-Latam RPG" a
   "Un Millón de Piratas" (título de la página, portada, HUD).
4. **Más vida en el mar**: rutas comerciales entre islas, convoyes, y hazañas emergentes
   entre tripulaciones que ya existen en la simulación.
5. **Rendimiento**: mover `catalogo.json` (556 KB) a carga diferida fuera del bundle
   principal y decidir el rol del planeta WebGL detrás del mapa vivo.
6. **Registro de decisiones**: anotar aquí cada cambio grande de diseño con fecha,
   para mantener continuidad entre sesiones de trabajo (agente o humano).

## Estado al 2026-12-02 — auditoría de juego completo + reorden v3

### Arreglado en esta sesión

- **Reorden de la interfaz (v3)**: dock de 5 destinos semánticos (Mar · Yo · Barco ·
  Mundo · Sistema) y hub único «El Mundo Vivo» con pestañas Vivo / Atlas del Alma /
  Soberanía / Saber del Mar. El FAB de esquina se eliminó: sus 7 entradas vivían
  duplicadas en el hub. El chip de ubicación volvió a la esquina superior izquierda.
- **Guardado podado**: feed 500→150, archivo 400→60, y las charlas NPC ya expiradas
  salen del payload (589→505 KB en un mundo viejo; el grueso restante es estructural,
  ver backlog 1).
- **Autoguardado humano**: cada 45 s en vez de cada 8 s, con vaciado garantizado en
  `pagehide` y `visibilitychange` — cerrar la pestaña no pierde nada. Antes se
  serializaban ~500 KB cada 8 segundos: un drenaje constante en móvil.
- **Tablón de la carta de isla**: la llave `'tablón'` (con tilde) nunca matcheaba el
  builder `'tablon'` — el cuerpo mostraba el contenido del lugar anterior. Unificado.
- **Carta de isla vs diálogo principal**: ya no coexisten ni se tapan — la carta cierra
  cualquier panel abierto al abrirse (puente `onepiece:force-close-modal`).
- **Oro en la fuente**: `.one-hud-close` y `.one-hud-heading` neutralizados en el STYLE
  base del HUD (la capa de diseño ya los tapaba; ahora el oro no existe ni como residuo).
- **CI/CD reparado**: GitHub Pages estaba en modo `workflow` sin ningún workflow de
  despliegue — el sitio estaba congelado desde el 17-11. Ahora
  `.github/workflows/deploy.yml` corre tests, construye y despliega en cada push a
  `main`, y el build lleva el service worker red-primero (nada de builds viejos cacheados).

### Backlog auditado (priorizado)

1. **El guardado estructural (agents ≈ 409 KB)**: 325 NPCs con personalidad completa
   viven dentro del save y son el 70 % de su peso. Regenerarlos de forma determinista
   desde la seed y persistir solo mutaciones (nivel, opiniones, heridas) → save liviano,
   arranque rápido en móvil, cuota de localStorage a salvo para siempre.
2. **Primer contacto con el modo cine**: el nacimiento abre con zoom máximo y el dock se
   retira (`mil-cine`); un recién llegado no ve la navegación. Sugerencia: arrancar un
   paso más afuera o un hint «alejá para ver el mundo».
3. **La carta de isla no repinta resultados**: ganar en el coliseo avisa por toast, pero
   el cuerpo del lugar sigue mostrando «abre al alba». Repintar el lugar tras cada acción.
4. **Pacing de supervivencia temprano**: al día 3 el bolsillo (฿150) no alcanza ni para
   grano (฿176) ni para la chalupa del objetivo inicial. Calibrar precios de arranque o
   el pago de los primeros tablones para que la meta del nacimiento sea alcanzable sin
   frustración.
5. **Profundidad de combate y encuentros de mar**: `seaEncounter` funciona; falta
   variedad de encuentros, botín distintivo y balance por nivel (roadmap de contenido).
6. **Identidad propia en la portada**: completar la migración de títulos a «Un Millón de
   Piratas» (pendiente desde el 21-11).
7. **Dev-only**: el cliente HMR de Vite reintenta en bucle («connecting…») durante el
   desarrollo; no afecta producción.
