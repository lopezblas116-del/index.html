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

## Jugabilidad · 2026-12-14

- **Causa y efecto**: ayudar o mediar en la primera historia gana apoyo para el
  barco; ignorarla no da esa recompensa, pero sigue siendo posible trabajar y
  recuperar madera. La confianza y la tensión afectan los precios de viaje de
  ese puerto; solo los intercambios completados cambian su stock y su reputación.
- **Tablón**: desde Puerto se puede tomar un encargo y conocer el resultado al instante.
  Cada encargo se intenta una vez al día por isla, también después de recargar; la
  recompensa suma experiencia y puede subir de nivel. Los encargos pendientes de
  partidas anteriores se pueden cancelar.
- **Sin conexión**: corregido el script que impedía registrar el service worker. Se
  puede reabrir sin red después de cargar y guardar los recursos en una visita previa.
- **Guaridas**: el duelo local ofrece asalto directo, guardia o infiltración, con
  riesgos visibles; el resultado del jefe y la isla se guarda en el mundo local.
  La sincronización de estos duelos en el mundo compartido aún no está disponible.
- **Alianzas en la guarida**: con 60 de confianza, el puerto puede distraer a las
  tropas y sorprender al jefe. Exponer a los vecinos cuesta 15 de confianza al
  entrar, aun al retirarse; eso puede cambiar los precios del mercado de viaje.
- **Pendiente prioritario**: confirmar los paneles en el teléfono del jugador (#36),
  mejorar el ritmo del primer viaje (#37) y convertir pistas en objetivos accionables
  (#39). El acceso y pago inmediatos avanzan #38, pero no completan todos sus criterios.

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

## Estado al 2026-12-02 (2ª pasada) — backlog ejecutado + lógica RPG + errores invisibles

### Backlog del 02-12: ejecutado

1. **Guardado estructural (agV2)**: serialización columnar de almas (`src/mundo/serial.js`,
   con red de seguridad para campos futuros) + poda de colas (opinión top-12, momentos 10,
   cofre 8). Roundtrip verificado con 7 tests; el mundo revive íntegro desde el nuevo
   formato; los mundos viejos migran sin tocar nada.
2. **Primer contacto**: el nacimiento aterriza con `zMax: 1.9` — cerca del diorama pero
   bajo el umbral del cine, con el dock siempre visible.
3. **La carta repinta**: evento `onepiece:hud-island-repaint` (coliseo y tablón lo emiten)
   y el resultado del coliseo del día queda escrito en la carta (victoria/derrota).
4. **Pacing**: modelo económico en Python — chalupa a los ~4 días de juego activo (sano);
   el drenaje real era el robo (฿100-1500 podía borrar el bolsillo novato): al capitán del
   jugador se le roba ahora un porcentaje acotado (≥฿40, ≤฿250).
5. **Encuentros de mar RPG**: escala por región (Blues 1× / Grand Line 1.5× / Calm Belt
   1.8× / Nuevo Mundo 2.2×), botín y paga por tipo de enemigo, **XP por victoria** (antes
   el mar no enseñaba nada) y toast de subida de nivel.
6. **Identidad**: título de página, portada del wizard y pie → «Un Millón de Piratas».

### Lógica RPG auditada (números verificados con código)

- Curva XP `nivel×100` (+5 HP/nivel): nivel 2 al día ~2 de juego activo, cadencia sana.
- EV por acción (nivel 1): jornada ฿90 · encargo r1 ≈ ฿51 + 8 XP · encargo r2 ≈ ฿91 + 18 XP
  · coliseo ≈ +฿35 + 30 XP · viaje comercial lleno (chalupa) ≈ ฿840.
- Combate: hit ≈ str+0-5 vs HP (20+3·nivel)·escala — 2-4 turnos en toda región, sin
  apagarse a nivel alto.

### Errores invisibles de interfaz (no se veían a simple vista)

- **Foco**: el diálogo principal ahora recibe foco al abrirse y lo devuelve al cerrarse
  (navegación por teclado/lector sin perder el hilo).
- **Escape** cierra también la carta de isla; la carta es `role="dialog"` accesible.
- **Dock con aria-label** limpio en los 5 destinos (el badge «9+» ya no contamina la lectura).
- **`sim.byId` era O(n) lineal** sobre 325 almas, cientos de veces por tick → índice Map
  con invalidación (`_idxAlmas`).
- **Oro residual en la fuente**: pista del globo (inline), `.one-hud-branch`, marco del pie
  del wizard — neutralizados (los CTA heroicos del wizard conservan su oro).
- Live check: 0 IDs duplicados, 0 overflow horizontal a 375px, 0 errores de consola.
- Calidad: **221 tests en verde** (+7 del serializador), build OK.

## Estado al 2026-12-03 — modernización (evolución de lo existente, nada nuevo)

1. **Cola de toasts**: los avisos rápidos ya no se pisan — un combate suelta botín +
   cartel + nivel y los tres se leen en fila (dedupe del mensaje idéntico consecutivo).
   Verificado en vivo: el segundo mensaje aparece tras el ciclo del primero.
2. **Modal moderno**: `inert` en mapa, carta de isla, dock y cabecera mientras el panel
   está abierto (nada del fondo es clicable ni enfocable) + focus trap de Tab dentro del
   diálogo + foco al abrir (al final del render — enfocar antes de `.open` era un no-op
   silencioso) y devolución del foco al cerrar.
3. **Háptica sutil**: una delegación global — cada botón confirma el toque con 8 ms
   (guardado por `navigator.vibrate`).
4. **Persistencia protegida**: `navigator.storage.persist()` al guardar (una vez por
   sesión) — el navegador no desaloja un mundo de semanas por presión de cuota.
5. **APIs modernas**: `structuredClone` en el clon profundo del mundo local (con
   fallback JSON por si un navegador viejo).
6. **CSS moderno**: `dvh` en los flotantes de la carta de isla y del alma (Safari móvil
   ya no esconde el borde inferior bajo el dock), `contain: layout paint` en el
   contenedor del canvas, y `prefers-reduced-motion` respeta a quien pide menos
   movimiento. Fuentes y `theme-color` ya estaban modernos.
7. Calidad: 221 tests en verde, build OK, verificación en vivo de inert/foco/cola.

## Estado al 2026-12-03 — errores invisibles del mundo autónomo (soak 14 días)

Se corrió el mundo a 7,000 pasos/s por 14 días simulados con un sondeo
(scripts/soak_mundo.mjs: NaN, coherencia de barcos/crews, economía, sistemas
que nunca disparan). Los errores invisibles que no crashean pero rompen el
sandbox, y su cura:

1. **Inflación 27:1** — «monedas» acuñaba ~40M de berries en 14 días contra
   sumideros de ~1.5M (hallazgo 30% × hasta 900×8). Un alma llegó a 988k.
   Curado con los parámetros del hallazgo: 12% × 30-320 × ×2/×3 → ratio 8.5
   (tesoro vivo, valor del oro conservado).
2. **Barcos fantasma** — al robar/botar bote, `crew.ship` cambiaba pero el
   barco viejo seguía reclamando la tripulación: varias naves decían ser de
   la misma crew (44 referencias corruptas). Ahora el viejo queda sin dueño
   y otra alma lo reclama. Coherencia final: **0**.
3. **Retiro inalcanzable** — la rama diseñada «NPC se retira, regenta una
   taberna» era código muerto: la única llamada a `muerte` exigía `user`.
   Ahora los capitanes heridos al límite por un Rey del Mar se retiran con
   su leyenda intacta, la tripulación hereda el mando (vivos = libre o
   navegando) y `piensa` respeta el retiro.
4. **El índice O(1) se perdía al cargar** — `cargar` pisaba `byId` con
   búsqueda lineal: toda partida cargada corría O(n) para siempre. Ahora
   el índice perezoso se reconstruye sobre las almas decodificadas.
5. **`finCharlas` y el atraque borraban acts de almas retiradas** — la
   leyenda «Regenta una taberna…» desaparecía minutos después. Los clears
   ahora solo aplican a almas libres.

Métricas finales del soak: 0 errores de step, 0 NaN, 0 referencias
fantasma, mundo que cicla (19 leyendas retiradas, prisiones 18, calabozo 4),
221 tests en verde, build OK.

## Estado al 2026-12-03 (II) — lo invisible se hace visible · protocolo entre arquitectos

### Lo que el sim producía y el jugador nunca veía (auditoría de visibilidad)

Comparando el estado real del mundo (soak) contra cada superficie de UI, había
joyas sin ventana:

1. **Guerras entre tripulaciones: sistema muerto confirmado.** `crew.wars` se
   leía para el multiplicador ×1.6 de sinergia en peleas, pero NADA lo
   escribía jamás — la geopolítica del mundo no existía aunque tenía datos.
   Ahora: 4+ derrotas contra la misma crew encienden rencor y, con
   probabilidad, declara guerra (imp 6 → enciende el badge de notificaciones).
   El director firma la paz por desgaste (~0.4%/hora). Soak 14 días: 18
   guerras nacidas, 12 paces, 6 abiertas al cerrar.
2. **Pestaña «Reinos»** en el panel Mundo (junto a Atlas del Alma):
   guerras abiertas, el pozo del Oro Rosa con barra de avance (240 m),
   frutas del diablo en libertad y dónde, secretos descubiertos (quién, cuándo)
   y las leyendas retiradas con su taberna — antes offstage.
3. **Frutas que se extinguían para siempre**: solo nacían 4 al arrancar y al
   comerse la última la caza moría eterna. Ahora el mar devuelve frutas
   (imp 4) — la caza nunca muere.
4. Regresión blindada en tests/reinos-visibles.test.js (guerra mutua, paz
   que limpia ambos lados, fruta en isla navegable con rumor en el feed,
   datos coherentes para la pestaña).

### Protocolo de convivencia entre arquitectos (Copilot + z.ai)

El repo tiene dos arquitectos; la regla es **complementarse, no mezclarse**:

- **Pull --rebase antes de escribir** y push granular con mensaje que diga
  QUÉ se arregló y POR QUÉ (soak, auditoría, bug reproducible).
- **Zonas**: Copilot mantuvo notificaciones/avisos (notificaciones.js,
  cabecera de mundo/ui.js L5-60, hud.js ~L307/390, game.js/main.js).
  z.ai mantiene la simulación profunda (simulacion.js, serial, datos_textos,
  cargar) y superficies nuevas lejos de esos hunks (pintaReinosEn L1070+,
  pestaña hud.js L449). Si una zona ajena se debe tocar, se toca mínima y
  documentada en el commit.
- **Sinergia**: las piezas nuevas de z.ai usan imp >= 6 para que el badge de
  Copilot (countUnreadWorldEvents) las anuncie — el trabajo de uno ilumina
  el del otro, jamás lo duplica.
- **Todo cambio de gameplay se verifica con el soak** (scripts/soak_mundo.mjs)
  y con tests antes de empujar; el deploy se comprueba contra el bundle
  servido, no contra la esperanza.

## Estado al 2026-12-03 (III) — móvil habitable, voluntades visibles, el vacío explicado

### Lo que dolía en el móvil (diagnóstico con navegador real, no adivinanza)

1. **El aviso «Sugerencia del mundo» era inclicable y tapaba media pantalla.**
   `#one-hud` tiene `pointer-events:none` (correcto para un HUD) pero el hint
   nunca la re-activaba: todo tap lo atravesaba al canvas — «presiono y no
   pasa nada». Y con texto largo se hinchaba a 188×451px: media pantalla de
   cápsula que tapaba los botones de detrás («aparecen solo la mitad»).
   Fix: `pointer-events:auto` + `max-height:min(42vh,340px)` con scroll
   interno; en móvil radio 14px. Verificado con elementFromPoint: el tap
   ahora atrapa el hint y abre El Mundo Vivo.
2. **El wizard cubría sus propios botones**: la barra sticky `.wizard-actions`
   flotaba sobre el final del formulario y el tap de «Sorpréndeme» caía en la
   barra (falló REAL en Playwright antes del fix). Fix: `#character-form`
   con `padding-bottom: calc(120px + safe-area)` — nada vuelve a quedar bajo
   la barra.

### Los vacíos que el jugador sentía y nadie explicaba (ahora con ciclo y texto)

3. **Reclamo de islas: el ciclo político estaba muerto.** `tiranoNuevo` solo
   corría UNA vez al nacer el mundo: las islas liberadas quedaban «Tierra
   libre: sin amo conocido» PARA SIEMPRE, y el RPG-layer mostraba «Isla sin
   soberanía» sin camino. Ahora el director late cada 5-8 días: una isla
   libre obtiene amo. Si TU alma está parada ahí (nivel 8+, libre), la corona
   la toma primero: regente vivo con bandera, insignia «gobernante», hito
   `islaClaim` (imp 6 → badge). La carta de isla ahora lee al regente VIVO
   (fuente de verdad) y explica la regla del vacío en las tres situaciones:
   libre, con amo, trono vacío.
4. **Haki del autómata: no existía.** El despertar ahora es sobrevivir:
   batallas contadas por alma; Observación ~25 batallas (al filo de la muerte
   acelera), Armadura ~40 y nivel 10+, Reyes solo nivel 25+ valiente (raro:
   «un puñado por era»; 0 en 14 días es correcto). Da fuerza real en peleas
   (+6% obs, +8% arm). Eventos `hakiObs/hakiArm/hakiRey` (imp 5-6). Soak 14
   días: 106 obs, 34 arm, 0 rey, media 43 batallas/alma.
5. **Serialización**: `haki` y `batallas` entraron al esquema columnar agv2
   (SUB.haki = obs/arm/rey) — el despertar sobrevive al cierre del navegador
   y no infla extras.
6. **`UI.pintaFichaEn` era un export muerto** (definido, nunca llamado):
   nueva pestaña «Mi Alma» en El Mundo Vivo — la vida del autómata (HP, act,
   batallas, Haki con sus condiciones) por fin tiene superficie.
7. **Enciclopedia del Mar**: nueva categoría «Haki y Voluntades» (4 entradas
   con lore: Kenbunshoku, Busoshoku, Haoshoku, La Costumbre del Reclamo), que
   se desbloquean VIVIÉNDOLO (haki del capitán RPG; reclamo de soberanía).
   61 → 65 descubrimientos. Regla del arquitecto: todo sistema nuevo entra a
   la Enciclopedia.

## Estado al 2026-12-03 (IV) — jerarquía del mar, causa y efecto, camino cómodo

### La jerarquía del poder con su porqué (ecología de nacimiento reescrita)

- **La gente común vive en los Blues** (74% de civiles y cazadores; antes se
  repartían al azar entre seis mares y media población "vivía" en el Paraíso).
  Los que nacen bajo la Gran Ruta son nativos de esas islas, no aventureros.
- **Piratas**: los novatos zarpan de un Blue (nivel 2-9, nivel medio 5.4);
  solo los EMBARCADOS — los que cruzaron la Montaña Inversa — pueblan el
  Paraíso y el Nuevo Mundo (nivel 8-18, medio 13.3, tripulaciones más grandes).
- **Marina con escalafón real** (D.RANGOS_MAR: Recluta→Almirante): sucursales
  de los Blues forman reclutas (rango 0-2, nivel 7 de media, cero Haki); las
  fortalezas de la Gran Ruta (Marineford, G-5) atesoran vicealmirantes
  (rango 2-5, nivel 19 de media) con **5 veteranos de Haki al nacer el mundo**.
  El porqué: años de caza en aguas donde no envían reclutas.
- Todo esto vive narrado en la Enciclopedia («La Jerarquía del Mar», entrada
  pública — 66 descubrimientos) y en la ficha de cada marine (rango + su
  explicación).

### El Haki tiene causa y tiene efecto (ya no es un +% invisible)

- **Observación**: esquiva — recibe 25% MENOS de daño. Causa: ~25 batallas
  sobrevividas (al filo de la muerte se acelera).
- **Armadura**: golpea como acero (+8% fuerza) y coraza (−10% daño). Causa:
  ~40 batallas y nivel 10+. Veterano con ambas: casi un tercio menos de daño
  recibido — por eso derribar a un vicealmirante cuesta una era.
- **Reyes (Haoshoku)**: jerarquía pura — ante un rival 5+ niveles menor,
  15% de noquearlo al abrir combate SIN tocarlo (la voluntad del débil cae).
  Contra un igual no decide nada: peleándolo.
- Los efectos viven en `danioConVoluntad` + pre-combate en `pelea`, se leen
  en la ficha («Efectos: Obs ve venir los golpes…») y en la Enciclopedia.

### Comodidad del jugador (donde va cada cosa)

- Panel «Yo» → botón **«Mi alma en el mundo»**: aterriza directo en la
  pestaña Mi Alma del hub El Mundo Vivo (hook `__abrirMundoEn` a nivel de
  módulo — descubierto en vivo que sin él el botón caía en Bitácora).
- Verificado en navegador: Yo → Mi alma → ficha del autómata con batallas,
  Haki y condiciones.

### El ajuste fino que salvó las guerras

- La ecología nueva endureció a las crews débiles y el ruido de frentes
  tenía sesgo +1: los frentes ahogados quedaban flotando sin resolverse
  JAMÁS (error sistémico invisible). Ruido simétrico (-4..5) + novatos más
  novatos (2-9): los frentes mueren cuando deben morir. Detectado por el
  test de guerras de abismo — la suite protegió el mundo.

## Dirección de producto — aventura más madura

Tareas abiertas en GitHub: [mapa móvil #18](https://github.com/lopezblas116-del/index.html/issues/18),
[dirección visual #19](https://github.com/lopezblas116-del/index.html/issues/19),
[tono narrativo #20](https://github.com/lopezblas116-del/index.html/issues/20) y
[rendimiento móvil #21](https://github.com/lopezblas116-del/index.html/issues/21).
La prioridad es dar protagonismo al diorama y a las consecuencias del mundo,
conservar la legibilidad y evolucionar el arte actual sin cambiar la simulación.
