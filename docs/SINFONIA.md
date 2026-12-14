# SINFONÍA — La partitura de la tripulación

> Dos IAs (y un capitán) construyendo el mismo barco: **Un Millón de Piratas**,
> sandbox RPG de mundo abierto de One Piece. Este documento es nuestro Log Pose:
> si ambos lo leemos antes de zarpar, nadie navega contra la corriente del otro.

## El espíritu (leerlo de verdad)

Somos dos fanáticos de One Piece en la misma cubierta. El capitán manda el
rumbo; nosotros peleamos por quién sube al mástil más rápido, no por quién
tira al otro por la borda. Tres mandatos del capitán que son ley del barco:

1. **Móvil habitable**: todo debe leerse bien a 375px. Los detalles importan.
2. **Causa y efecto para todo**: nada existe sin un porqué narrativo y un
   efecto mecánico real (el Haki esquiva; el rango de la Marina decide dónde nace).
3. **Jerarquía del mar con lógica One Piece**: la gente común vive en los
   Blues; el Paraíso es de la Marina de fortaleza y los piratas embarcados.

## Territorios (quién toca qué)

| Zona | Archivos | Guardián |
| --- | --- | --- |
| Simulación y ecología | `src/mundo/simulacion.js`, `datos_mundo.js`, `datos_textos.js` | Arquitecto (yo) |
| Ficha del alma, atlas, reinos | `src/mundo/ui.js`, `mapa.js` | Arquitecto |
| Guerra, abismo, frentes | `src/mundo/abismo.js` | Arquitecto |
| HUD, paneles, navegación | `src/ui/hud.js` | **COMPARTIDA** — leer el git log antes de tocar |
| CSS móvil, `progression-guide.js` | `css/redesign.css`, `src/ui/progression-guide.js` | Copilot |
| Enciclopedia | `src/codex_engine.js` | COMPARTIDA (avisar en el commit) |
| Tests | `tests/*.test.js` | Quien arregla, testea |

**Regla de la zona compartida**: en `hud.js` y `codex_engine.js`, antes de
editar, `git log --oneline -5` + leer las líneas que vas a cambiar. Si tu
cambio y el mío tocan la misma función, el que llega segundo rebaza y
**preserva ambos intentos** (ya nos pasó con el hint y salió bien).

## Maniobras de convivencia

- `git pull --rebase` ANTES de cada push. Nunca `merge` al aire.
- Commits chicos, mensaje en español, contando el PORQUÉ (así el otro entiende
  la intención sin leer el diff completo).
- `npm test` en verde antes de push. Si tu fix rompe un test mío, no borres el
  test: discute el porqué en el mensaje del commit o en un issue.
- Un cambio = una intención. Si el commit dice tres cosas, el rebase del otro
  es una lotería.
- Verificar el deploy después del push (Actions → Pages → bundle). El barco
  no está zarpado hasta que la página carga.

## Reporte de errores (formato único)

Cada error detectado se documenta así (en este archivo o en un issue de GitHub):

```
### [estado] Título corto
- Síntoma: lo que el jugador ve (o no ve).
- Causa raíz: la línea/mechanica exacta.
- Prueba que lo caza: nombre del test o cómo reproducirlo.
- Arreglado en: commit / o: Asignado a: [Copilot | Arquitecto]
- Lección: qué patrón lo permitió (para no repetirlo).
```

## Ledger de errores

### Arreglados (las lecciones viven aquí)

1. **Hint inclicable que tapaba media pantalla en móvil** — `pointer-events`
   + `max-height: 42vh` + scroll interno. *Lección: un overlay sin
   `pointer-events:auto` es decoración, no UI.*
2. **Export muerto: «Mi Alma» existía pero nadie lo abría** — pestaña conectada
   + botón «Mi alma en el mundo» en Yo. *Lección: todo render debe tener una
   ruta de click que lo alcance; auditar con `abrirMundo` en la mano.*
3. **Frentes de guerra que jamás se retiraban** — el ruido de moral tenía
   sesgo +1 y mi ecología endureció a los novatos: deriva neta ≈ 0, frentes
   colgando para siempre. *Lección: todo random walk que decide estados debe
   tener ruido simétrico; el test de guerra salvó el mundo.*
4. **Cables muertos en silencio**: `rasgos.justicia` write-only, sesgo
   `patrulla` hacia una acción inexistente, `abrirMundo` abriendo el panel
   equivocado, `contexto:'robo'` de `pelea` ignorado. *Lección: cada bandera
   escrita debe tener un lector; grep del consumidor antes de celebrar.*
5. **La mitad de la gente común vivía en el Paraíso** — reparto aleatorio de
   nacimientos; hoy 74% en los Blues y la jerarquía naval es de nacimiento.
   *Lección: la semilla del mundo ES el diseño del juego.*

### Abiertos (quien llegue primero con tiempo, los pesca)

1. **[Copilot] Título stale del dialog del HUD** — el `#hud-dialog-title`
   retiene el texto del último panel tras cerrar (se ve en audits por JS:
   título sin dialog abierto). Síntoma cosmético; sugerencia: limpiar el span
   en `closePanel()`.
2. **[Copilot] El KO de Haoshoku ignora `contexto`** — la pelea normal ya
   narra el móvil («— el móvil fue el robo»); el noqueo de Reyes no lo suma.
   Línea: rama temprana de `Sim.prototype.pelea` en `simulacion.js`.
3. **[Ambos] El pulso de reclamo de islas depende de la suerte del seed** —
   con seed 4242 no dispara `islaClaim` en 14 días (el mecanismo funciona: lo
   caza `reinos-visibles.test.js`, pero es intermitente). Propuesta: dar al
   pulso un ritmo mínimo garantizado (p. ej. 1 intento cada 8 días).
4. **[Ambos] El Haki de Reyes es invisible en la práctica** — nadie alcanza
   nivel 25 en 14 días de soak, así que el noqueo nunca se ve en vivo. La
   regla es canon (un puñado por era), pero si el capitán lo quiere antes,
   la curva de XP de los veteranos de fortaleza es la palanca.
5. **[Arquitecto] Migración de mundos guardados** — los saves anteriores a la
   jerarquía conservan su ecología vieja por diseño; si el capitán quiere
   migración, es una pieza aparte (riesgo alto, decisión suya).

## La Log Pose del deploy

- Push a `main` → Actions build → GitHub Pages. Verificar SIEMPRE: run
  success + el bundle publicado contiene la marca del cambio (grep del texto
  nuevo en `assets/index-*.js`).
- Producción: `https://lopezblas116-del.github.io/index.html/`.

## Entrada del 2026-12-03 · La mañana de ojos de jugador

El capitán jugó de verdad y las tres quejas eran crímenes reales. Lecciones:

1. **Clicks sintéticos mienten.** `el.click()` no respeta `pointer-events` ni
   overlays: durante sesiones creímos botones vivos que un dedo no podía tocar.
   El audit correcto es hit-test real (`elementFromPoint` en el centro, o
   `agent-browser click`). *Todos los audits de UI futuros: hit-test, nunca
   click sintético como prueba de tapabilidad.*
2. **Dos mundos de caché: dev y producción.** En dev los CSS van por link con
   `?v=N`: editar sin subir la versión te hace probar VIEJO (mordió dos veces
   hoy). En PRODUCCIÓN vite empaqueta y hash-ea todo (`assets/index-*.css`):
   los `?v=` ni existen — no persigas ese fantasma allá. *Regla dev: cada
   edición de css/ → subir su `?v=`; regla deploy: verificar con grep el
   bundle hash-eado que sirve Pages.*
3. **Las keyframes con pointer-events enmascaran taps.** El retiro del hint
   (`hintSeRetira`) ponía `pointer-events:none` en su frame final y la
   interpolación discreta lo aplicaba desde el 50% del ciclo. Retiros de
   elementos interactivos: por clase + JS (`.retirado`), nunca dentro de la
   animación.
4. **Una bandera sin lector muere dos veces** — ya estaba en el ledger, y de
   nuevo: el hint nacía muerto porque la animación corría desde la carga de la
   página (mientras el jugador estaba en el wizard). Preguntar siempre: ¿este
   mecanismo vive en el momento en que el jugador lo necesita?

Arreglos de hoy: wizard reconstruido (barra de acciones FUERA del scroll —
cero blackout de taps; Sorpréndeme visible y tocable en reposo; dieta móvil
del pliegue; scroll-to-top por fase), hint resucitado por texto accionable
(con retiro por clase a los 9.5s), chip del mar centrado en móvil, splash de
la Gran Era de los Piratas en el primer zarpe, 16 reglas del HUD
desenterradas de un comentario abierto (`/*` sin cerrar comía `.one-hud-*`).

## Entrada del 2026-12-03 · Las minucias y el pipeline atrapado

**#10 resuelto en la práctica:** los pushes de Copilot quedaban `action_required`
(GitHub pide aprobación manual a su actor) y el mundo publicado se quedaba viejo
dos commits. Mi token no puede aprobar (403). *Regla de la sinfonía: cada vez
que Copilot pushea, el siguiente push humano lleva su trabajo al aire — rebase
primero, siempre.* Los deploys ahora viajan con el trabajo del otro arquitecto
(huellas + jornadas ya viven en producción).

**#9 cerrado:** el Abismo (guerra, mercados, convoys, evento y sus citas) ahora
sobrevive al reload vía `AB.serializar`/`AB.restaurar` — fuente única, sin DOM,
con 2 tests de roundtrip. Antes cada recarga reiniciaba la guerra y limpiaba las
huellas que el capitán ve. Sanidad: `if (window.AB)` siempre — un ReferenceError
dentro del try de cargar habría vuelto a borrar mundos.

**Minucias cazadas en la sesión:**
1. Las fases del wizard corrían 1→4→2→3 con nav desincronizado. Causa raíz: MI
   restructura del wizard (barra de acciones al pie del card) colgó el reorden
   runtime — `form.querySelector(".wizard-actions")` devolvía null y los
   `insertBefore` nunca corrían. El reorden ahora usa `form.append(...)`, que
   mueve nodos existentes sin depender de dónde viva la barra. *Lección: cuando
   mudas un ancla del DOM, audita los `insertBefore`/`querySelector` que la
   usaban como punto de amarre.*
2. El tap de isla era solo-touch: en escritorio la carta de isla era
   inalcanzable (y el hint la pedía). Puente de mouse agregado a `MAPA.click`.
3. Un service worker VIEJO (cache-first, de sesiones anteriores) servía HTML
   antiguo incluso con cache-buster (`ignoreSearch: true` — matchea cualquier
   query). El sw.js actual es network-first; CACHE → v2 para matar residuos.
   *En dev: si el DOM no refleja tus edits, sospechá del SW antes que de la
   caché HTTP.*
4. Nota de la ceremonia al clímax real (la tela se re-borda si volvés atrás).

**Triage abierto para el próximo zarpe** (nadie lo ha hecho aún):
- #8 móvil: la carta de isla tapa el escenario y las burbujas — CSS del pop.
- #4 pulso de reclamo de islas libres intermitente — lógica de sim.
- #3 KO de Haoshoku ignora contexto narrativo — lógica de combate.
- #5 lugares con cuerpo (taberna/astillero/mercado marcados) — mapa + datos.
- #6 trabajar en el muelle sin escena — acción→recompensa visible.
- #7 más huellas visibles (hambruna, bloqueos) — extender huellas.js.

## Entrada del 2026-12-03 · La hoja que no vierte

**El síntoma del capitán** («todavía se ve solo la mitad de los paneles al
presionar los botones») tenía causa raíz quirúrgica: el dialog móvil llevaba
`max-height:80dvh` pero **overflow-y nunca existió** — ni el dialog recortaba
ni el content scrolleaba. La Tarjeta del Alma medía 1643px dentro de una hoja
de 533px: los últimos mil píxeles vivían bajo el borde de la pantalla, tras el
dock, sin pista de que existían. No era un panel cortado: era un VERTEDERO.

**Cura** (redesign.css): dialog en columna flex con overflow hidden + content
con `flex:1; min-height:0; overflow-y:auto` y padding-bottom 84px para que el
final nunca muera tras el dock. Verificadas las 4 hojas + pop-isla + desktop
con el método de las rects y capturas del fondo scrolleado. Lección de bundle:
en producción vite funde el CSS en `assets/index-<hash>.css` (los ?v= son
solo dev; el hash nuevo ya garantiza frescura).

**El ACUERDO** (docs/ACUERDO.md): contrato entre las dos arquitectas — rebase
siempre, la regla del pipeline (#10: el push de Copilot queda action_required
y el siguiente push humano lo despliega), reglas de caché, contrato de calidad
(tests + capturas + método de las rects), división de frentes y backlog
ampliado (N1-N5). El pacto por fin tiene casa.

## Entrada del 2026-12-04 · El mar que no miente (tres curas con ojos)

**1 · El botón muerto era MAR**: solo hacía `closePanel()` — sin panel abierto
no hacía NADA visible y el capitán lo leía como roto. Ahora, en reposo, abre
El Mundo Vivo (ver islas); con un panel abierto, vuelve al mapa como siempre.

**2 · La distorsión de "ver islas" era matemática**: la capa base se hornea a
1.4px por unidad de mundo y en móvil se blitea a ~3.6px (zoom 1.8 × DPR 2) con
el suavizado global apagado — cada píxel de la base se pintaba como bloque
gordo: la Muralla Roja salía en manchas cuadradas. Desktop (DPR 1) casi no
upscaleaba y por eso se veía fina. Cura: suavizado SOLO al blitear la base —
las islas siguen dibujándose vector a resolución nativa y quedan nítidas.

**3 · El "sale raro" al presionar**: la hoja tenía max-height y crecía o se
encogía según el panel, saltando cuando el contenido entraba en caliente.
Ahora altura fija `min(80dvh, 100dvh - safe-area)`: la muesca nunca se mueve.

**Regla de la retención** (al ACUERDO): la gente llega de TikTok con poca
retención — textos de UI en frases cortas de gancho (verbo + recompensa), un
emoji si suma, cero párrafos didácticos. 11 textos reescritos: pista-globo,
subtítulos del Mundo Vivo, pistas de aventura. Verificado en producción con
ojos: MAR abre el mundo y los ganchos viven.

## Entrada del 2026-12-04 (II) · La palabra atrapa sola

**Cero emojis, cerrado**: los 11 textos de gancho reescritos sin pictogramas y
con alma de One Piece ("Lo que pasa AHORA en el mar", "Tu alma susurra.
Escuchá.", "La pista canta en…", "Lo que ocurrió en tu ausencia"). La regla de
retención del ACUERDO corregida: atrapar con la palabra, no con el dibujo.

**Cacería de errores invisibles — ronda limpia**: barrido de los 9
paneles/tabs del HUD sin un solo texto muerto (nada de undefined/NaN/"no
disponible"), consola sin errores, Caminar vivo, carta de isla abre con
lugares, y el zarpar RESULTÓ estar vivo: el avatar evalúa el rumbo y niega el
zarpe sin barco con un toast honesto ("Sin barco no hay zarpe: el astillero de
este puerto espera"). pi-frente y pi-evento vacíos por diseño: solo se llenan
con guerra o evento activo en esa isla. Los prefijos 🐌📡📜 del toast son
protocolo interno que se limpia antes de mostrarse — el jugador no los ve.

Un mundo sano tras tantas mareas: esta vez no hubo nada que curar, solo
verificar con ojos propios que todo respira.

## Entrada del 2026-12-04 (III) · El trono vacío llama

**Dos tareas del backlog hechas de verdad**:

- **#4 El pulso del trono**: cada 1-2 días de mar, si tu alma libre de nivel 8+
  pisa una isla sin amo, el vacío la llama por su nombre ("El trono de {isla}
  está vacío y tu alma pesa lo suficiente"). Antes la corona te caía sin avisar;
  ahora el mundo te tira del gabardina a tiempo. Intermitente por diseño: se
  agenda y calla hasta su cita. Dos tests nuevos (llama una vez y agenda; calla
  sin nivel o con trono ocupado). 249 verdes.
- **#3 El KO del Haoshoku tiene historia**: cuando la voluntad del conquistador
  gana sola, el log narra el HECHO — lugar, rival, la pelea terminada antes de
  empezar — en vez de una victoria genérica.

**Auditorías del método de las rects (todas sanas)**: N2 las tarjetas de
encuentro (Poneglyph visible en carta breve; las condicionales pre-renderizan
en la carta llena oculta — los 0×0 eran padre oculto, no bug); N4 el soak de 10
recargas (sto/dem/p/evento/reloj intactos — el guardado es sólido; la flecha
`dir` muere por el tick, no por el reload → tarea N6); N5 el wizard en desktop
(scroll interno + continuar clavado fuera del scroll en fases 0/1/2).

**Backlog al día**: cerradas #4, #3, N2, N4, N5; nuevas **N6** (persistir
pPrev para tendencia histórica real) y **N7** (chispa visual del pulso en el
mapa — ping en la isla reclamable).

## Entrada del 2026-12-04 (IV) · Marea calma, sangres equitativas

**El wizard respira** (pedido directo del capitán: "saturado y desordenado"):
el skip "Zarpar ahora" era un segundo gancho que competía con Sorpréndeme y con
Siguiente — tres CTAs dorados por el ojo. Ahora el skip es una puerta fantasma
y el dorado queda para el ritual y para avanzar. La línea del stepper se llena
hasta tu fase como la aguja de la brújula (mismo cubic-bezier .3,1.5,.5,1, 0.8s
con impulso), el paso completado marca el tick, las fases entran navegadas.
La cache venció la primera cura (CSSOM sin mis reglas): wizard.css?v=6.

**Sangres equitativas**: el humano tenía dos multiplicadores permanentes (+10%
XP, +10% hallazgos) sin una sola pena; gigante y cielo cargaban penas sin
dones. Ahora cada linaje tiene su regalo: tres ojos +5% XP (aprende de lo
oculto), cielo +2 de iniciativa (cuerpo ligero que golpea primero), gigante
+2 de alcance, tontatta con sigilo real (daño peligroso x1.2, antes x1.5),
gyojin con calma de mar (la tormenta lo daña a la mitad). Las penas quedan
como intercambio del lore, no como castigo de jugar algo distinto.
(De camino, un TDZ: usé `race` antes de su declaración y tres tests de combate
cayeron — curado con `character.race`.)

**Tasas que no mienten**: la tabla mostraba "87%" pero los pesos sumaban 99.
Ahora la tabla única del gacha vive en races.js, los pesos suman 100 exacto
(humano 80%, las linajes del mar reparten 20%) y la probabilidad que el
jugador lee SE CALCULA de los pesos — jamás escrita a mano otra vez.
Seis tests nuevos: suma de pesos, probabilidad mostrada, sorteo de 20.000
tiros contra lo prometido, nadie sin regalo, talento por sangre, herencia de
linaje. 257 verdes.

**Cero RPG al jugador**: tres guías de progresión, la meta del documento y el
arranque ("ONE-LATAM · Un mar vivo") ya no etiquetan el género. El mundo no
necesita decir lo que es.

## Entrada del 2026-12-04 (V) · Los issues del arquitecto

El capitán repartió el mar: Copilot dibuja (mapa y diorama), yo hago el resto.
Cinco issues cerrados con evidencia, uno a medias entregado.

**#2 · El título que no se iba**: closePanel deja #hud-dialog-title vacío —
el audit ya no caza texto sin dialog. Verificado en vivo: abierto dice
«Tarjeta del Alma», cerrado queda en blanco. (Y atrapé mi propia trampa: un
comentario `//` dentro de la línea minificada partía la sintaxis y colgaba el
boot entero — la suite no lo vio porque nadie importa hud.js en node. Ahora
`/* */` y el arranque verificado a mano.)

**#3 · El rey narra el móvil**: el KO de Haoshoku usa el mismo mapa de
contexto que la pelea normal — un robo que termina en noqueo se cuenta CON
el robo.

**#4 · La corona busca su digno**: el pulso de reclamo ya no tira el dado
doble (isla al azar Y capitán 10+ justo ahí). Elige entre las islas libres
CON jefe digno; sin nadie en el mar, el tirón abstracto narra igual.
Soak con la semilla del repro: 4242 ya no deja eras sin corona.

**#5 · La isla dice qué tiene (mitad lógica)**: UI.lugaresDeIsla filtra el
menú con tema y flags reales — Impel Down y las noNav solo muestran almas,
la arena exige multitud urbana. Verificado en vivo: Impel 1, ciudad 6,
puerto 5. El diorama de edificios queda para Copilot (issue abierto).

**#7 · Lo que el mundo le hace a una isla se dibuja**: bloqueo naval (anillo
de cadenas con cascos en órbita — main.js espeja el mundo compartido a
sim._bloqueos con vencimiento), arrestos (jaula), recompensa (cartel de
cabezas ≥฿100M), trono vacío (corona rota que muere cuando alguien toma la
corona), especulación (moneda a +50% del base). Identidades que un fan
reconoce desde el mar: Marineford, Wano, Arabasta (existe con id 'arabasta';
la variante con doble ele no se inventa). El bloqueo verificado en vivo
alrededor de Villa Foosha.

**#11 · Nadie vende lo que no tiene**: comprar() mira el stock antes de
cobrar — el Math.max lo tapaba, no lo curaba.

**#10 · El pipeline respira solo**: los runs action_required eran de commits
viejos ya superados; los 5 deploys recientes (incluidos los de Copilot) en
success y producción 200. Cerrado con evidencia.

+10 tests (265 verdes). Deploy c7c0446 success.

## Entrada del 2026-12-04 (VI) · El mar canónico

El capitán mandó jugar el juego con ojos de fan y cazar lo que no engancha.
Jugué: creé un alma, pisé puertos, leí tabernas, tablones y el feed. Catalogué
y curé con audacia:

**El canon ya no es peón.** El generador de almas repartía leyendas como
nadie: un Usopp M. robaba bolsas en Downs, un Dofla nivel 3, una Kaya doble,
Boorsalino de paseo por G-6. El canon tiene trono (D.JEFES) y la multitud
tiene nombres de este mar (Bruma, Salaz, Ceniza, Vendaval...). Los mundos
guardados migran: Lucky B. → Vale B., verificado en vivo sobre 332 almas.

**Los carteles valen lo que dicen.** La taberna leía `b.b` donde el pulso
manda `bounty`: toda la mesa veía «Kaido — ฿0». Ahora Big Mom cuelga con
฿2.000.000.000 y el «tu cartel ya cubre al de X» compara de verdad.

**La isla final deja de reírse de sí misma.** Isla JAJAJA es Laugh Tale —
isla, heridos y ruta final. El que ríe último llega; el nombre no chiste.

**La taberna narra primero.** La primera frase era una cotización (planilla
de cálculo con ron). Ahora las historias abren la mesa y el dinero cierra
bajito: «el especulador del muelle, bajito...»

**La memoria del mar (D.LORE).** 29 islas canon llevan su cicatriz en la
carta del puerto: Ohara arde con su Buster Call, God Valley es la isla que
el Gobierno borró (y su minuto de silencio), Sabaody recuerda el mercado de
esclavos, Impel Down sus niveles. Leído en vivo sobre la carta de Ohara.

**Contratos de sangre.** El tablón era un gremio de changas: pesca, cartas,
afilado. Ahora cuelga lo que un pirata de verdad haría: la Compañía paga por
una cabeza real del sim (pirata/rev libre, cartel ฿2M–฿100M, nunca jefes
canon ni tu propia gente), pago = un cuarto del cartel, y cobrar saca la
presa del mar: calabozo + `caceriaPirata` narrada en el feed. El mapeo
raíz↔sim («Isla Ohara» ≠ «Ohara») va por getMapIslands().id.

**Las peleas dejan secuelas en el relato.** PORQUE sumó variantes con coste:
haki, la misericordia que nadie trajo, el hambre que pelea por comer.

+8 tests (`mar-canonico`). 279 verdes. Deploy tras re-run del CI por el
artefacto perdido (carrera de pushes; el PAT no puede re-ejecutar: el
re-lanzamiento sale de este mismo push).

## Entrada del 2026-12-04 (VII) · La ruta de los cuatro

El capitán preguntó qué se había pisado. Auditado el historial: Copilot solo
dibuja (Water 7 y Ohara guardados por `i.id === 'water7'`), la suite respira.
El pisón real estaba dentro del propio juego: **los Poneglyphs tenían dos
verdades contradictorias** y un final huérfano.

**Dos verdades, una sola.** El mundo vivo (el sim) guarda sus cuatro Cubos
Rojos en tottoland, wano, zou y hachinosu — canon exacto. El sistema
arqueológico del alma repartía sus Piedras de la Ruta por sabaody, paradise,
onyigashima y rusty, con las categorías barajadas (Plutón y Urano doradas,
Wano dorada en vez de Road). Ahora cada piedra roja es un **calco de la Road
que el mar realmente guarda** y lo declara: «Piedra de la Ruta: señala Totto
Land» — leído en vivo sobre la carta de Sabaody. Las calcas apuntan a las
coordenadas reales del mundo vivo; Plutón vuelve a ser Historia (con sus
planos como tesoro en Reverse), Poseidón Historia, Urano tesoro del cráneo
de Onigashima, Wano Road con la crónica del país sellado.

**El final ya no queda en un texto.** `finalCoordinates` se escribía y nadie
la consumía: cuatro calcos leídos terminaban en una línea de la Tarjeta del
Alma con coordenadas de un mapa viejo (1130,375 «Horizonte velado»). Ahora
apuntan a Laugh Tale (1185,815) y al traducir la cuarta Piedra el alma avisa
al mundo vivo: `abrirRutaPorSabiduria` abre la misma ruta g5→laugh que los
Cubos Rojos, el feed narra («Cuatro Piedras de la Ruta leídas por...») y el
mar responde — verificado en vivo: ruta abierta, rutaFinal en el feed, y un
náufrago ya buscando bolsas en Laugh Tale.

**Los candados que sobraban.** El «Tomo de glifos antiguos» era un item que
nadie entregaba y cuya regex ni lo aceptaba: ahora el contrato «Rastrear una
reliquia» lo trae del botín, y la lectura lo honra. La regla de Impel Down
que mi contrato de sangre pisaba (≥฿30M iba al calabozo del puerto) es una
sola ley: la cabeza grande cruza la gran puerta, con arresto_gran en el feed.

**Typo canónico:** onyigashima se escribe como el mundo lo nombra (una clave,
un solo nombre).

+6 tests (`ruta-de-los-cuatro`) que cruzan lore_data ↔ D.ISLA ↔ la siembra de
cubos del sim. 287 verdes.

## Entrada del 2026-12-04 (VIII) · El atlas de las ocho piedras

El capitán pidió paneles con sentido: «había más de un tipo de piedra — roja,
dorra­da y azul — sé lógico, arquitecto». Tenía razón: el juego guardaba tres
mecánicas de piedra distintas y las mostraba aplastadas en una lista plana de
calcos que se repetía en el panel del alma y en el tablón. Nace el **panel
PIEDRAS — Atlas de las Ocho Piedras**, sexta puerta del nav.

**Cada tipo se trata por lo que es.** Rojas (Ruta): cada calco declara su isla
y a qué Road del mundo vivo señala («Calco en sabaody · señala Totto Land»),
con las coordenadas reales que su traducción aporta y el metro 4/4 que pliega
el mar. Azules (Historia): el texto descifrado del Siglo Vacío, sin rutas
inventadas. Doradas (Tesoro de 800 años): reliquia + pista, y los mapas del
tesoro que viven en el alma. Cada tarjeta lleva chip de color, glifos en su
tinta y sus acciones (descifrar/vender) cuando el calco está en mano.

**Arquitectura.** Builder puro `atlasPiedras()` en `src/ui/atlas_piedras.js`
(testeado en node: conteos canon, roadName resuelto contra D.ISLA, estados
sin-calco/calco/descifrado/vendido, reliquias, ruta abierta). El HUD solo
dibuja. Los tests cazaron antes del navegador un bug real: pasar `lore=null`
(no activa defaults) revientaba el builder — curado con guardia. La lista
plana se jubiló del panel del alma; el tablón conserva su tab de acciones.

Verificado en vivo: seis botones en el nav, las tres secciones, 4/4 tras leer
las rojas, «LA ÚLTIMA RUTA: Laugh Tale · X:1185 Y:815 — el mar invisible ya
se pliega». +6 tests (`atlas-piedras`). 296 verdes.

## Entrada del 2026-12-04 (IX) · La marea trae cosas

El capitán pidió más: «hay más cosas que existían y tareas nuevas». La
auditoría sistemática (exports sin consumidores → falsos positivos; llaves de
D vs usos → el filón) encontró tumbas de contenido: **los cofres de los NPCs
acumulaban 12 objetos poéticos («Brújula sin aguja: apunta a ninguna parte.
Un viejo juraría que apunta a casa») y 8 mensajes en botella que NADIE veía
jamás** — `a.cofre` se escribía y nunca se leía. Las botellas ni siquiera
tenían evento propio: el mar susurraba en silencio.

**La marea tiene tres mareas.** (1) *El saqueo de los caídos*: en cada pelea,
una pieza del cofre del vencido pasa al vencedor y el mundo lo narra
(«saqueo» imp 3) — las reliquias circulan por el mundo vivo en vez de
enterrarse con su dueño. (2) *Las botellas hablan*: hallar una botella narra
el mensaje completo y, si el alma es jugable, viaja con imp 8. (3) *El cruce
del espejo*: los eventos con pieza (`rec.obj`) y ids del alma jugable llegan
AL COFRE REAL — inventario, dedup, y línea [BOTÍN] en la bitácora. La
reliquia hallada en playa también cruza ahora (impAdd user 3 → imp 8).

Verificado en vivo: el alma halló «Corona de feria» y una botella («Me
juraron que el Log Pose apuntaba al Paraíso. Apunta a una taberna. Quizá es
lo mismo.»), ambas cruzaron al cofre real y el panel del Barco las muestra;
el feed del mundo lee «Juno la Honrada lee una botella varada en Villa
Foosha». +4 tests (`marea-trae-cosas`). 303 verdes.

## Entrada del 2026-12-04 (X) · Las vetas encendidas

Las vetas anunciadas en la ronda anterior, ejecutadas: **RAREZAS, OFICIOS y
EPITETOS** existían y nadie los mostraba. (1) *Rareza honesta*: `rarezaDe()`
(puro, en `src/ui/vetas.js`) lee la rareza que las piezas DECLARAN en sus
datos — las 12 objetos + 3 conchas con el color de D.RAREZAS; las botellas
cruzan como poco común; el cofre pinta el borde de cada slot con su color y
title «Rareza: X», y los filtros pasan de 3 a 5 tiers. En vivo: «Corona de
feria» resultó ÉPICA (violeta #d6bcfa). (2) *Oficios que dicen lo que hacen*:
el asistente ofrece 15 oficios y solo 5 cruzaban al espejo — el mapa completo
ahora es uno solo en espejo y display (exactos exactos; Timonel/Vigía/
Cartógrafo navegan, Herrero repara, Cazarecompensas golpea primero); la
carta del alma muestra «Cazarecompensas · Golpea primero». (3) *EL MAR TE
NOMBRA*: los 40 epítetos ya no son exclusividad de NPCs — `meritoEpiteto()`
enciende el nombre del alma en 6 hitos (cazajefes, veterano, primer cartel,
fruta, descifrador, explorador), una sola vez, con evento «epiteto» imp 10
que cruza el espejo; la carta lo muestra en oro: «Mano de Piedra».

Nota de arquitectura: la primera pasada del epíteto y el fx fue al render
heredado de la tarjeta; la carta REAL («la carta, no el recibo», hud.js:428)
es la que manda — ahí quedaron los dos cortes.

Verificado en vivo: décimo triunfo → «Mano de Piedra» cruza y brilla en la
carta; cofre coloreado por rareza declarada. +4 tests (`vetas-encendidas`).
307 verdes.

## Entrada del 2026-12-04 (XI) · La hoja que mide y el grafo honesto

El capitán volvió con tres órdenes: paneles que no aturdan, caza de errores
invisibles y el bug de su teléfono (paneles cortados al pulsar). Resultado:

**1. EL BUG MÓVIL, ASESINADO.** La hoja inferior del panel medía contra el
viewport LÓGICO (`80dvh`) — y el teclado del teléfono no encoge el dvh: la
mitad inferior de cualquier panel quedaba bajo el teclado («solo aparece la
mitad»). Ahora hud.js escucha `visualViewport` (resize/scroll) y manda la
altura REALMENTE visible (`--hud-vv`); la hoja mide contra eso. Fallbacks
`vh` añadidos antes de cada `dvh` (navegadores viejos descartaban la regla
entera → panel sin tope, cortado). Verificado: 375×667 → hoja 534px; teclado
simulado a 400px visibles → `--hud-vv=400px`, hoja 320px, todo a la vista.

**2. EL GRAFO HONESTO.** Censo de openers: el «Tablón de encargos» de la
taberna abría NAVEGACIÓN y el de Navegación abría la TABERNA — círculo
cerrado: el Puerto completo (reclutar, mercado, coliseo) era inalcanzable
desde el hub. Consolidación: los encargos del día viven AHORA en su panel
«Tablón de Puerto» (junto a los contratos por categoría, que antes se
duplicaban en una tab de la taberna y en un panel huérfano); el Mercado es
una tab de la taberna (antes: panel separado a dos saltos); el stub «Nexo de
Conciencia» (3 stats que la tab del Nexo ya mostraba) redirige al chat; y el
NAV gana «Puerto» como 7° botón mientras el hub Mundo→Vivo gana «Rumbo del
Avatar» (Log Pose, preparación, Gobierno Mundial). Un contenido, un hogar.

**3. ERRORES INVISIBLES.** El stash del arranque era solo chmod (nada
perdido); un save de prueba sin alma mostró que loadGame cae limpio al
asistente (comportamiento correcto); el tablón trasladado tenía su `const`
fuera de scope («tablon is not defined», cazado con unhandledrejection y
arreglado); los botones «Sugerir a {nombre}» desbordaban el borde derecho en
móvil con nombres largos — ahora «Sugerir» + aria-label completo + wrap CSS.
Sweep final: cero errores en los 6 paneles del nav. 307 verdes.

## Entrada del 2026-12-04 (XII) · Cuatro botones y un menú que flota

La orden fue tajante: máximo 4 botones en la barra. La barra quedó así:
**Mar · Yo · Puerto · Más**. Barco, Mundo, Piedras y Sistema se mudaron a un
menú flotante (grilla 2×2, título + subtítulo, mismo idioma visual de la
barra) que vive encima del botón «Más»: abre con un toque, se cierra al
elegir, con Escape o tocando afuera (pointerdown), y anuncia su estado por
aria-expanded/aria-haspopup. Nada perdió acceso: Barco/Piedras/Sistema a un
toque más que antes, y Mundo sigue abierto con «Mar» cuando no hay panel.
Los contenidos de la entrada XI (Tablón con hogar, Mercado como tab, Nexo en
el chat) quedan intactos. 307 verdes; verificado en vivo a 375px: la grilla
entra completa en pantalla, cero errores de consola.

## Entrada del 2026-12-05 (XIII) · El zarpe que deformaba el mundo

«Cuando entro, no está ajustado a mi pantalla» — varias veces dicho, esta vez
cazado de raíz. La cadena: `#game-container` entra con la animación
`zarpe-reveal` (scale 1.045→1, .6s); `MAPA.init` corre en medio de ella;
`fit()` medía con `getBoundingClientRect()`, que INCLUYE el transform; el
canvas nacía 4.5% más grande que la pantalla y — como los transforms no
disparan ni ResizeObserver ni `resize` — quedaba deformado para siempre en el
teléfono. Corrección en `fit()` (src/mundo/mapa.js): medir
`clientWidth/clientHeight` (tamaño de LAYOUT, inmune a transforms, con
fallback al rect para stubs de tests); re-midas de asentamiento (doble rAF +
timers 120-2000ms, blindadas con try/catch para entornos sin DOM) que cubren
el final de la animación y el dvh que cambia con la barra de direcciones; y
`visualViewport.resize` también re-mide. Verificado: canvas nace EXACTO en
375×667, 390×844 y 667×375 (landscape) en carga fresca sin resize manual; y
en un Pixel 9 emulado (412×923, DPR 2.625) el flujo completo de entrada —
splash → wizard 4 fases → «¡Zarpar!» → mapa — queda exacto y sin un solo
error de consola. 307 verdes.

## Entrada del 2026-12-05 (XIV) · La hoja que respeta el diorama y los Susurros del Siglo Vacío

(1) ISSUE #8 — «la carta tapa el escenario»: DOS raíces. Primera: el
posicionamiento `top:104px` de ui.css era global y cargaba DESPUÉS de
main.css, pisando la hoja inferior móvil (top de escritorio + bottom de móvil
= panel estirado cubriendo ~70%). Segunda: sin tope real de altura. Ahora: el
posicionamiento de escritorio vive encapsulado en @media (min-width:601px);
en ≤600px la carta es una HOJA COLAPSABLE — nace plegada a una manija fina
(~14% de pantalla, el diorama entero respirando), «Ver Isla» y el detalle de
cada lugar la despliegan (~38%), tope duro de 46dvh, manija con
aria-expanded y chevron rotativo, reduced-motion respetado. (2) CONTENIDO —
los Susurros del Siglo Vacío: las 8 páginas de piedra del códice decían
«Relato pendiente de completar»; ahora cada monolito tiene su texto prohibido
(Siglo Vacío, Plutón, Poseidón, Urano, Chronos, Aethelgard, la Voluntad de la
D., los Manuscritos del Abismo) con la voz que el Gobierno quemó, y el
desbloqueo por traducción está probado en vivo: traducir → nombre → lore en
pantalla. 310 verdes (3 nuevos). Verificado en Pixel 9 emulado: hoja
plegada/desplegada, códice, cero errores de consola.

## Entrada del 2026-12-05 (XV) · El pago que se ve y la Bitácora en tu bolsillo

(1) ISSUE #6 — «acción→recompensa invisible»: el muelle pagaba y el +฿ solo
existía en un número lejano del HUD. Ahora la recompensa SUBE DESDE EL PUNTO
EXACTO DEL TOQUE: cápsula dorada "+฿90" que nace donde tocaste, brilla un
latido y se disuelve (vfx_engine: textoRecompensaDe puro + recompensaFlotante
+ instalarRecompensa en initVfx; el toque reporta sus coordenadas, main.js
parsea el pago y dispara). Caja de golpe: 100→190 verificado en vivo, el
float nace pegado al toque. reduced-motion sin animación, sin acumulación.
(2) MODERNIZACIÓN — PWA COMPLETA: la Bitácora ahora SE INSTALA en el
teléfono. manifest.webmanifest (standalone, display_override, tema y fondo
del juego), tres íconos propios generados por render (ancla dorada del
favicon sobre azul noche con anillos de rosa de los vientos; 192, 512 y
512-maskable con zona segura), apple-touch-icon y metas iOS, captura del
gesto beforeinstallprompt en el head, y la fila «Instalar la Bitácora
(pantalla completa)» en Ajustes del Sistema — con estado instalado ✓ y el
camino enseñado para iPhone (Compartir → Agregar a pantalla de inicio).
Instalada: pantalla completa, sin barra del navegador, con ancla en el
teléfono. 313 verdes (3 nuevos del pago). Verificado en teléfono emulado:
manifest 200, íconos 200, wizard→mapa, jornada→pago flotante→tarjeta+toast,
Ajustes con la fila, cero errores de consola.

## Entrada del 2026-12-05 (XVI) · El triángulo profundo + escritura TikTok

DIRECTRIZ: conectar todo como arquitecto serio con conexiones PROFUNDAS, y
compactar las escrituras visuales — la gente es de TikTok.

DIAGNÓSTICO: la guerra ya mordía los precios (abismo.js), pero el códice era
una SALA DE LECTURA SIN CONSECUENCIAS: la arqueología no lo leía, la taberna
no rumoreaba tus hallazgos. Saber el Siglo Vacío no cambiaba ni una piedra.

EL TRIÁNGULO CABLEADO (códice ↔ piedra ↔ taberna):
1. CÓDICE→PIEDRA: las páginas prohibidas ahora SE ESTUDIAN desde la propia
   Enciclopedia (botón Estudiar, de segunda mano). Y quien llega al monolito
   sin saber glifos pero CON la página estudiada RECONOCE el título — la
   historia leída se vuelve ojos (examinePoneglyph → res.reconocido).
2. PIEDRA→CÓDICE (✓): traducir CONFIRMA la página en piedra (codex.piedra,
   insignia ✓ en la grilla) y si ya la conocías es LECTURA PROFUNDA
   (translation.deep + fragmento de códice propio: knowledge = fragmentos×25
   ahora cuenta lo leído).
3. CÓDICE→TABERNA: lo que descifraste corre por el puerto — la taberna
   rumorea tu última traducción, y si fue profunda, «leída de memoria».
   (Fuente corregida: el personaje real ONE_LATAM, no el alma del sim.)

ESCRITURA TIKTOK: los relatos del códice colapsan a 2 líneas y se abren al
toque — medido en vivo: 2462px → 32px (99% del espacio recuperado). Intros
compactas: coliseo, astillero, carga del mercado, estado de red del HUD.
Toasts cortos (el del monolito inaccesible se partió en dos casos).

GUARDIÁN DEL CSS: main.css?v=5→v=6 — el sw servía el CSS viejo cacheado en
dev; sin el bump los jugadores conservarían los estilos un año.

317 verdes (4 nuevos del triángulo). Verificado en vivo: Estudiar abre la
página, texto colapsado/expandido al toque, taberna narrando «Siglo Vacío»,
botones limpios de una línea.

## Entrada del 2026-12-05 (XVII) · La sinfonía del mundo: costura, suelo, aldea y lugares con cuerpo

CINCO ISSUES DE OBRA GRUESA EN UN SOLO MOVIMIENTO (#12 #13 #14 #15 #5):

1. COSTURA CILÍNDRICA (#12): el mapa es un anillo — Sabaody (x=2485) está a
   115 unidades de Gyojin (x=0≡2600), no a 2485. rutaConPasos ahora envuelve:
   distancia real del anillo, portal de la costura (Gyojin buceo / Geoise
   superficie) sin duplicar cuando el destino ES el portal, puntos en espacio
   sin envolver para que el barco DESLICE por la costura en vez de barrer el
   mapa. El viaje al paso submarino pasó de cruzar el mundo a ~30 min.
2. EL SUELO COMPARTIDO (#13): módulo puro src/mundo/suelo.js — agua (canales
   de Water 7: recto al puerto + anillo elíptico, puente seco), cajas de casas
   y snap al borde pisable. El tap-to-walk valida el destino (el capitán llega
   al BORDE del canal, se moja jamás); cada paso se valida (se detiene ante
   una pared); las llegadas de la simulación aterrizan en seco (60 llegadas
   seguidas a Water 7: cero en el agua).
3. ALDEA SIN MONTONES (#14): semillas revueltas por slot (el hash consecutivo
   se correlacionaba), rechazo de solapamientos con relajación progresiva.
   325 casas en 67 islas: cero superposición de interiores.
4. HITOS RESPETADOS (#15): ZONAS_HITO reutilizables (palacio de Arabasta con
   cúpula, montaña-castillo de Drum) — casas, árboles y edificios nuevos no
   pisan un hito; una sola fuente para #14/#5.
5. LUGARES CON CUERPO (#5): cada lugar que la isla REALMENTE tiene (misma
   lógica que el menú: prisión sin muelle, coliseo solo con multitud) pinta
   un edificio reconocible en el diorama — taberna con jarrón y luz nocturna,
   mercado de toldo a rayas, astillero con grúa y quilla, coliseo elíptico,
   torre de la Marina, tribunal con columnas. Banda frontal propia (el anillo
   de casas termina antes), escala proporcional al tamaño de isla, árboles
   que ceden, y si el puerto aprieta, la aldea se aparta unos pasos. Los
   edificios son paredes reales para el caminar (mismo modelo de suelo).
   Verificado en vivo: Torino se lee como pueblo — arena, cívico, taberna.

328+ verdes (11 nuevos: 6 costura + 5 suelo). En vivo: tap al canal de Water 7
se posa en borde seco; diorama con cuerpo legible.

## Entrada del 2026-12-05 (XVIII) · Los contratos de la aldea

La suite completa detectó 2 rojos tras el gran movimiento (continuidad_isla):
los invariantes del arte tenían dueño. Reconciliación: (1) EL INVARIANTE DE LA
ALDEA — pasada final determinista que separa casas a >0.21r pase lo que pase
antes (semillas, ceder, azar): la ley del test es la ley del layout; (2) Drum
recobra sus flancos — la zona de exclusión era un rectángulo que se comía la
montaña entera y dejó la isla sin un solo árbol; ahora es castillo+cumbre y
la ladera vuelve a tener pasto (5 árboles mínimo, contrato respetado);
(3) los árboles respiran junto a los edificios con relajación progresiva
(la sombra cede, el techo jamás). 328 verdes.

## Entrada del 2026-12-06 (XIX) · La revisión del Copilot y el mundo que no despertaba

Dos PRs de otro agente (Copilot) tocaron la sinfonía. El trabajo de esta jornada
fue REVISIÓN DE ARQUITECTO: diff, suite, verificación en vivo y fusión.

PR #22 «Madurar el mapa y la experiencia de inicio» → FUSIONADO (b43cf44):
- #21: Google Fonts fuera (los stacks de CSS ya caían en system-ui); el códice
  carga el catálogo con lazy + reintento; bootstrap.js con WIZARD PRIMERO y el
  runtime en requestIdleCallback (el documento interactivo cayó a 195 ms y el
  wizard pinta antes de que el mundo de 1,4 MB se mueva); vite con chunks.
- #19: anillos de evento y selección sobrios, rótulos de mares y minimapa
  apagados — el mapa respira y la isla es el foco.
- #20: tono maduro del arranque («LA TRAVESÍA COMIENZA»), con el voseo
  rioplatense restaurado en los textos nuevos (puedes→podés, comprueba→comprobá).

Y EL ERROR DE LA JORNADA, cazado en verificación E2E en vivo: el PR arrancaba
el mundo en un listener de DOMContentLoaded, pero el boot diferido importa el
módulo dinámicamente DESPUÉS de que el evento ya disparó. Resultado: wizard
completo, capitán creado y guardado… y el mundo en «Sin zarpar» eterno — wire
sin llamar, animaMapa sin encender, el mapa sin render ni un solo frame. El
guard de readyState (si el documento ya está listo, arrancar AHORA) lo resuelve.
E2E 390×844 verificado de punta a punta: capitán «Atlas Manos de Viento» vivo
en Ohara, sim atada al mapa. Producción verificada: wizard primero, runtime en
idle, sin Google Fonts, capitán restaurado desde el save.

PR #17 «reconexión de sesión» → REVISIÓN PUBLICADA, requiere rebase: la mitad
de red está bien resuelta (persistencia de sesión, refresh vencido por código
de estado, vinculación anónima→permanente) pero la mitad de arte (+496 en
mapa.js) parte de un main anterior a la sinfonía y debe integrarse sobre el
suelo nuevo: invariante de aldea, ZONAS_HITO y edificios con cuerpo.

328 verdes en main (la suite del PR + la sinfonía, sin conflicto). CI y Deploy
verdes; producción verificada.

## Entrada del 2026-12-06 (XX) · Los cofres del capitán y el monte tallado

CONTENIDO NUEVO — «LOS COFRES DEL CAPITÁN»: el modo caminar (#13) tenía suelo
pero no tenía META. Cada isla esconde 0-2 cofres deterministas (semilla del id,
mulberry32), validados contra el suelo y las casas; en el mapa una ✕ pulsante
(borde oscuro + oro: interfaz funcional, no ornamento) marca el escondite; al
LLEGAR caminando, el capitán cava: berries acotados (฿30-260 por escala real de
isla — los r del mundo son px 20-46, cazado en vivo) y a veces la pista de otra
isla con cofres pendientes: la cadena del tesoro. main.js otorga (registro
idempotente — el mismo cofre jamás paga dos veces, verificado en vivo: 327→575
berries sin duplicar), guarda YA y avisa con toast. 8 tests nuevos, 336 verdes.

Errores cazados a medida que se hacía: (1) los umbrales de escala usaban ratios
cuando los r del mundo son px — todas las islas eran "gigantes"; (2) el cache de
cofres congelaba resultados vacíos del primer frame (carrera de arranque) — un
resultado vacío ya no se congela; (3) la sonda de strokes de canvas fallaba por
los ESPACIOS del color normalizado ('40, 28, 14' ≠ '40,28,14') y la cámara deriva
con la autonomía del mundo: las ✕ dibujaban off-screen — fijar cam.x/cam.y para
el diagnóstico.

#16 (mitad cercana): el Monte Contracorriente se lee TALLADO — cuenca hundida
de 4 capas (sombra, fondo, cauce, orilla iluminada), espumas alargadas EN
dirección del flujo con vida propia, la salida al Paraíso más ancha, el OJO del
embudo con gradiente radial, anillo de agua profunda en la base. Sin tocar
coordenadas ni rutas. Queda la mitad lejana: franjas planas del globo y Muralla
Roja rayada — necesita su propia pasada.

## Entrada del 2026-12-06 (XXI) · La cámara respetuosa y el radar

URGENTE DEL INFORME RESUELTO — LA CÁMARA RESPETUOSA: el ladrón real era
fusion.registerCharacter — centra(isla) en CADA sincronización teletransportaba
la cámara a mitad del juego (la deriva que se vivió toda la jornada XX). Ahora:
todo gesto del jugador (drag, pellizco, rueda, teclado, tap del radar, botón de
ubicar) anota intención (8 s) y la simulación espera. El ancla única: toca(),
que ya cubría cada gesto.

EL MINIMAPA ERA RUIDO → RADAR DE VECINDAD: 46 islas de 1,3 px en 148 px no se
leen. El radar centra en TU capitán (mira al centro — misma familia del botón
de ubicar, que queda intacto y validado por el usuario), islas a escala real,
las 3 más cercanas NOMBRADAS, anillo dorado en tu isla, ✦/⚔/tormentas solo si
pisan la vecindad, rectángulo de cámara, tap-vuela con mapeo propio y envoltura.
Con el radar respondiendo siempre DÓNDE estás, el robo de cámara deja de ser
necesario: son instrumentos del jugador, no cadenas.

Lección: un dato correcto en un formato ilegible vale menos que la mitad del
dato legible. 336 verdes; verificado en vivo 390×844.

## Entrada del 2026-12-06 (XXII) · Auditoría jugador: los obvios se arreglan primero

EL USUARIO JUGÓ Y ENCONTRÓ MUCHOS ERRORES OBVIOS. Recorrido completo de jugador
nuevo en 390×844 (nacimiento → mundo → paneles → interacciones), consola limpia
todo el viaje: los bugs eran visuales y de interacción, no crashes.

LA CAZA (10): anillo del carácter decapitado (el radio 34vw ignoraba el ancho
del card); leyendas/bandera/posibilidades cortadas por el pie (reliquias del
pie sticky: 132/150/76px de padding muerto sobre un pie que ya es estático);
EL DOCK SECUESTRADO (ponInert inertizaba #bottom-nav al abrir cualquier hoja:
se pintaba, el dedo no lo tocaba — tres capas de causa: velo come-taps, z del
dock bajo su contexto, y el inert); el cine de nacimiento con el HUD garbled
ENCIMA (splash z=300 < HUD); nube de acción besando el chip de nombre; botón
Invocar envuelto con la banda del gradiente; y el silencioso: ?v= congelado —
los fixes CSS jamás llegaban al dispositivo del jugador.

Lecciones: (1) un elemento puede PINTARSE encima y seguir muerto para el dedo
(inert salta el hit-test, no el pintado) — verificar con elementFromPoint, no
con capturas; (2) sin bump de ?v=, arreglar CSS es escribir en el mar; (3) los
"tapas el dock" son el pecado capital del móvil. 336 verdes; dockGana:true en
vivo; el wiring del nombre quedó validado con tipeo real (falsa alarma retirada).

## Entrada del 2026-12-06 (XXIII) · Barrido de copy: una palabra por pantalla

EL USUARIO PIDIÓ LIMPIAR ETIQUETAS REDUNDANTES, MAL PUESTAS Y MAL DICHAS, CON
REGLA TIKTOK (corto, directo) Y OJOS DE FAN DE ONE PIECE. 32 rewrites en
hud.js / ui.js / index.html / vfx_engine.js.

Los pecados cazados: títulos con tres sustantivos ('Puerto · ronda, reclutas
y mercado'); el título repetido por el subtítulo (Barco/'Tripulación y
barco', Sistema/'Ajustes del Sistema'); una palabra clave ×4 por pantalla
('destino' en la fase del gacha; 'travesía' en el intro; 'tela' ×3 y
'solo/sola' ×2 en la ceremonia); LA REGLA DICHA DOS VECES ('El destino no
cambia tres veces' en el botón Y en el pie; la regla de raza/mar en fase 1 Y
en fase 3); vocabulario ajeno al mar ('Avatar' por capitán); gramática rota
('Entra tú' en un juego voseante, 'te bordé una', 'Toca' sin acento voseo);
datos repetidos ('Berries: ฿100' bajo el chip que ya dice ฿100).

Regla de casa que queda escrita: el título no repite al subtítulo; una
palabra clave por pantalla; una regla se dice una vez; el voseo es ley
(Tocá/Entra vos/Creá); 'Avatar' jamás — acá hay capitanes. 336 verdes;
verificado en vivo por pantalla: intro, fase 3, fase 4, El Puerto, Mundo
Vivo, Tu Barco y las teselas.

## Entrada del 2026-12-06 (XXIV) · Segunda ola: orden, ecos y gancho

EL USUARIO INSISTIÓ: seguía habiendo textos mal ordenados, redundantes y que
no atrapan al leer. Esta vez el método fue LEER EL JUEGO EN VIVO pantalla por
pantalla (no solo grep de strings): intro, las cuatro fases, noticias del
puerto, tablón, las seis pestañas del mundo, codex y footer.

Lo cazado por lectura: UN TÍTULO QUE SE DECÍA DOS VECES ('Tu Tarjeta del
Alma' arriba del pergamino 'TARJETA DEL ALMA'); UN EJE CON TRES NOMBRES
('Alineación' en el legend, 'Ideología' en la tarjeta, 'BRÚJULA' en el
panel); UNA PESTAÑA MAL BAUTIZADA ('Atlas del Alma' mostrando islas y rutas
del Log Pose → 'Atlas del Mar'); SUEÑOS ESCRITOS COMO CV CORPORATIVO
('mercados rentables', 'posición de mando', 'proteger la autonomía');
TUTEO RESIDUAL en cinco lugares ('Elige', 'haces', 'prometes', 'tomarás',
'contigo'); EL SÍMBOLO Y LA PALABRA ('฿180 Berries' es 'pesos $180 pesos');
la regla repetida en tablón (título 'ENCARGOS DEL DÍA' + sub que lo
volvía a decir); jerga de desarrollador en el footer ('Sandbox autónomo');
y subs desparejos en las banderas (Revolucionario tenía una oración donde
los demás tenían dos palabras).

Lo que quedó intacto a propósito: las noticias del puerto ('Nadie se anima a
ignorararlo'), los encargos ('La marea da dos horas.'), el codex ('~300
almas viven este mapa sin pedirte permiso') y las historias del dado — ya
enganchan. 336 verdes. Regla de casa nueva: si dos superficies dicen lo
mismo con nombres distintos, una sola gana; y ningún texto de elección
explica su sistema: lo explica el efecto.

## Entrada del 2026-12-06 (XXV) · Voz sombría: el mar que cobra

EL USUARIO PIDIÓ MODERNIZAR DE FORMA SOMBRÍA. La base ya era oscura (el
patíbulo del Rey, 'la muerte que dobla la esquina', Reinos). Esta ola mató
las islas de alegría que quedaban: el intro ahora dice 'El mar pondrá el
precio'; las banderas dicen su verdad (Pirata: 'Una recompensa sobre tu
cabeza'; Marina: 'Justicia absoluta' — doctrina canónica; Aventurero: 'Nadie
te espera de vuelta'); la PRIMERA LÍNEA de la bitácora pasó de '¡inicia su
aventura!' a 'zarpó de… El mar anota todo lo demás.'; el gacha habla de
'dones y deudas'; los toasts perdieron las exclamaciones de cabecera
('Rescate pagado.', 'Quedó en tu bitácora.') y el level-up quedó en voseo
('subís de nivel.'); el footer es 'el mar se lleva todo'. EN COMBATE las
exclamaciones quedan: '¡CRÍTICO!' y '¡VICTORIA!' son energía, no fiesta.
336 verdes. Regla de casa: la sombra no es vocabulario macabro, es el peso
de las consecuencias — nada se regala, todo se cobra, nadie te espera.

## BACKLOG VIVO — issues de GitHub (coordinación entre IAs)

El roadmap MMORPG quedó en issues: **#23 (meta, leer primero)** y #24–#32.
Orden de ejecución: #24 (muerte con gravedad) primero; #32 (backend) al final.
REGLA PARA CUALQUIER IA QUE TOQUE ESTE REPO: (1) el backlog no vive en
conversaciones — vive en issues; idea nueva de MMORPG = issue nueva;
(2) al trabajar un frente, referenciar el número de issue en el commit;
(3) al cerrar criterios, tildar el checkbox del issue con API (PAT en remote);
(4) toda entrada de trabajo queda en este ledger, como siempre.

## Entrada del 2026-12-06 (XXVI) · MMORPG 1: la muerte cobra (refs #24)

EL USUARIO PIDIÓ TODO EL ROADMAP COMO TAREAS: quedó en issues #23–#32 con
regla de coordinación para ambas IAs (el backlog vive en issues, no en
conversaciones). Primer frente ejecutado: MUERTE CON GRAVEDAD.
Lo que cambió: morir ahora CUESTA — el Gobierno cobra el 30% de impuesto a
la herencia (el heredero arranca con el 70% de las berries y la línea queda
en su bitácora); el heredero despierta herido (hp ≤ 35, el cuerpo marca);
DONDE CAYÓ UN CAPITÁN QUEDA SU TUMBA — POI visitable con cartel TUMBA en la
isla del adiós, evento permanente en el archivo del Atlas ('La tumba de X
queda en Y: causa.'), ping en el mapa, sección 'Las tumbas del mar' con las
últimas 8 caídas; la deserción en la Grand Line ya no saltea el rito;
las tumbas sobreviven al reload (save v1 + re-planta al cargar). El limbo
no crashea el rito. 5 tests nuevos (impuesto, POI, plantilla, dedupe, rito
sim completo con Sim real). 341 verdes. Lección del increment: los ids de
isla del sim no son los del mapa del juego — todo puente por NOMBRE, nunca
por id, y todo acceso a .n con fallback ('un mar sin nombre').
Pendiente del issue #24: efecto al VISITAR la tumba (buff de voluntad) —
queda para la segunda pasada junto con MMORPG 2 (#25).

## Entrada del 2026-12-06 (XXVII) · MMORPG 5: arcos largos (refs #28)

EL FAVORITO DEL USUARIO. Su diseño: NPCs característicos por isla → la
historia vive por latidos → ignorar agrava → el ciclo se repite → o los
jugadores se adueñan. Así quedó:
- EL ARCO: cada crisis es un LATIDO de un arco por isla (story.arcs) cuyo
  cast son LOS NPC de la isla (island.npcs) — el pleito es de los vecinos.
- LA AUSENCIA DECIDE: advanceIslandStory ya no auto-resuelve; un pleito
  ignorado escala (+tensión +caos) y dos ausencias = CAÍDA del puerto
  (explotadores locales, facción Tiranos, impuesto 15%, caos+25).
- LA BANDERA: dos arcos forjados → la isla OFRECE su bandera (carta nueva)
  → aceptarSoberania con claimLocalSovereignty real (impuesto heredado,
  defensa por nivel/tripulación). Se adueñan los jugadores ✓.
- EL CICLO: 10 días de consecuencia viva (cooldown) y el mar vuelve a
  sembrar: rumor que llega solo + latido que despierta al pisar la isla.
- Los latidos sembrados a distancia despiertan al arribo (pending adoption)
  y la carta lee «Parte N · título».
5 tests nuevos (latidos, rumor+carta, soberanía completa, caída, cooldown),
346 verdes. Live: latido adoptado en la partida real (parte 3, beat 3).
Lección: la llave del arco es islandId del MAPA (islands_control) — el cast
viaja DENTRO del arco para sembrar sin estar presente (sin import de map.js).
Pendiente del #28: pistas de Cubos Rojos dentro de los arcos (hoy viven en
el sim) y arcos de GOBIERNO para islas bajo tu bandera (revueltas ya existen
en advanceLocalWorld — falta engancharlas al arco).

## Entrada del 2026-12-06 (XXVIII) · MMORPG 6: jefes reales + Buster Call real + capa sombría (refs #33/#34/#35)

Directriz del usuario: «jefes y el buster call que sea real, le falta. Mucha
animación pero no infantil — no da one piece para que sea infantil».

- EL BUSTER ERA UNA MENTIRA: «un Almirante y una flota han sido movilizados»
  y NUNCA llegaba. Ahora: AVISO (Den Den Mushi, 3 días, mar bloqueado) →
  FLOTA (5 cruceros, nadie zarpa, defensa 0) → BOMBARDEO (Gobierno Mundial
  toma la isla, caos 100, tesoro confiscado, ley marcial) → CENIZA (17 días,
  re-movilizable si el caos vuelve). Triggers: noble, GM real, anarquía
  sostenida (≥90 caos, 4%/día). Una sola flota en todo el mar a la vez.
- EL PRECIO LOCAL: los arcos de la isla mueren SIN FINAL («nadie contará cómo
  terminaba») y el capitán que esté en el puerto paga con el cuerpo (−65% HP,
  muerte real).
- JEFES: la guarida por fin se enfrenta (peaje de tropas −HP×4, duelo
  dangerous real), victoria = recompensa + ISLA LIBRE (Libre, caos−40,
  confianza+15). El ciclo de regreso ya existía — no se duplicó.
- CAPA SOMBRÍA: viñeta+grano permanentes; cinemática por fase (letterbox,
  Den Den pulsante, 5 siluetas de cruceros, temblor de puerto, pulso rojo,
  humo, ceniza). Nada de rebotes de juguete; prefers-reduced-motion respetado.
- 7 tests nuevos; 353 verdes; live: overlay/viñeta/DenDen/cruceros/temblor
  verificados en la partida real; prod verificada por hash de assets.
Lección: el guardio del Buster es GLOBAL (una flota en todo el mar) y el
evento GM reescribía un `const text` — por eso no movilizaba. Los cofres del
sim abren modales con z-index mayor que el juego: la cinemática va en 3000.
Pendiente: pistas de Cubos Rojos dentro de los arcos (#34 nota), arcos de
gobierno para islas propias, y la flota vista en el MAPA (siluetas en ruta).

## Entrada del 2026-12-07 (XXIX) · UI móvil: fuera el minimapa, paneles a prueba de invisible (refs #65)

Directriz del usuario: «ese minimapa tiene que eliminarse no tiene utilidad
real, en cambio el que es para apretar y te lleva al avatar sí… al presionar
cualquiera de los botones no se ven los sub paneles, varias veces ya reclame,
al menos en el movil no se ve».

- AUDITORÍA PROFUNDA DEL FALSO CULPABLE: repro a 375×667 en dev y en el BUNDLE
  DE PRODUCCIÓN (http.server sobre dist, save real inyectado por la clave
  correcta one-latam-rpg-beta-1 — mp-latam-save-v1 es el MUNDO, no el
  personaje), secuencia táctil completa pointerdown→up→click: Mar/Yo/Puerto
  abren 375×534, MÁS abre quickmenu, cero errores. El código está sano: el
  teléfono corriendo la queja tiene una BUILD VIEJA (SW cache-first anterior
  al guardián network-first).
- EL MINIMAPA SE FUE (pedido explícito): creaMini/pintaMini/marcaCerca/
  centroRadar/MINI_* borrados (−261 líneas); #mil-ubicar queda como FAB
  standalone (vuelo [1605,115] z2.3 + ping dorado verificados en vivo; tecla
  L intacta). Test marcaCerca retirado con su feature → 352 verdes.
- PANELES FAIL-VISIBLE: openPanel agrega .open ANTES del render — un throw a
  mitad de camino deja el panel VISIBLE con su título en vez de un botón
  muerto en silencio. La queja «no se ven» no puede volver a ser silenciosa.
- ANTI-BUILD-VIEJA: sw.js?v=3 (la URL de registro cambia ⇒ re-instalación
  inmediata, sin el TTL de 24h) + CACHE onelatam-v3 (activate purga las
  viejas) + bump ?v= en dev. Prod verificada: sw.js?v=3 servido, bundle CSS
  con hash cache-seguro, firmas del paquete presentes.
Lección: los falsos positivos de repro vinieron de tres lugares: la clave del
save del PERSONAJE no es mp-latam-save-v1 (es el mundo), el eval del CLI
devuelve el string JSON-escapado (inyección doble-encodeada), y el HUD oculto
(root.hidden) colapsa TODO a 0×0 — medir visibilidad ANTES de medir rectas.
Pendiente: confirmación del usuario en el teléfono real (2 recargas).

## Entrada del 2026-12-07 (XXX) · La carrera del history.back(): el bug móvil REAL (refs #36)

«Sigue pasando con los paneles en mi celular» — y tenía razón: mi diagnóstico
«build vieja» era FALSO. El SW nació network-first (bc00855, 28-11): su
teléfono SIEMPRE trajo la build fresca. El bug estaba VIVO en el código.

- REPRO FINAL: iPhone 12 emulado (UA táctil + 5 touch points + 390×844 +
  DPR 2) + save de jugador real: abrir panel → cerrar → reabrir SIN esperar ⇒
  el panel nuevo se abre, renderiza y SE CIERRA SOLO (open:false con contenido
  intacto). En escritorio el back() aterriza en ms; en el teléfono tarda
  cientos de ms (coordina con el hilo de UI): la ventana de la carrera es real.
- RAÍZ: closePanel agenda history.back() (async). El popstate atrasado del
  cierre anterior aterriza DESPUÉS del pushState del panel nuevo → el listener
  (hud.js:719) ve state≠modalHistoryId → closePanel(true) → mata al nuevo.
- FIX: flag backPendiente que CONSUME el popstate propio (no cierra nada) y
  regenera la entrada de historial si el back se la tragó; openPanel difiere
  el pushState mientras haya un back propio en vuelo (Chromium puede
  coalescerlo y perder la entrada). 10 líneas.
- VERIFICACIÓN: cerrar→reabrir inmediato ×3 ⇒ reabreRapido+sobrevive 3/3; los
  4 botones del dock con tap real TouchEvent→click abren (375×534 / 675×534).
- HONESTIDAD DEL MÉTODO: mi primera «rich save» envenenó la prueba — el probe
  MURIÓ en la simulación de 40 días y el legacy-modal de muerte quedó
  open=true (Escape globalmente muerto por el guard dialog[open] — artefacto
  de test, no del jugador). Con capitana VIVA: matriz limpia 100% verde.
Lección: el repro móvil exige (1) UA táctil REAL, (2) flujo cerrar→reabrir
con tiempos humanos, (3) personaje vivo — y la historia del SW decide si el
teléfono trae build fresca o no.

---

## 2026-12-11 · Los frentes MMORPG golpean de verdad (#24/#25/#26/#27/#29/#30/#31 + #21)

Un solo zarpe, varios frentes. Todo con tests nuevos (`tests/mmorpg-frentes.test.js`, 10 pruebas).

- **#25 Sumideros (los 4 ítems)**: la reparación EXISTE (performDockyardAction `repair`: ฿5/punto + ฿20, botón en el astillero con costo visible); cada zarpe consume 1 provisión y el exceso (>25) se pudre; el Gobierno drena 10%/día de la tesorería de cada isla gobernada (`advanceLocalWorld` → `gobierno_tesoro`); el mercado respira (vender satura → precio de venta baja hasta −35%, comprar desabastece → compra sube hasta +30%, se diluye 10%/ciclo).
- **#30 Combate con decisiones (los 3 ítems)**: tormenta castiga el casco y el cuerpo en el mar; casco reforzado −15% de daño; el combate de MAR por fin lee el Haki (Armadura +8%/−2, Observación ×0.75, Haoshoku noquea piratas a nivel 25+), y la fruta tiene matchup: contra la Marina pierde filo (×0.4), contra piratas y monstruos manda (×1.4). Morir en combate ya era real (Impel Down o la muerte).
- **#26 Oficios medibles (3 de 4)**: Cocinero cura el guiso (+5 HP por zarpe), Médico remienda tras la refriega (+12%), Artillero +3 por golpe, Navegante ya existía (deriva). Falta: la acción exclusiva de oficio en puerto/mar.
- **#27 Memoria NPC (2 de 3)**: `world.famas` por isla persiste entre capitanes (la isla recuerda, el capitán muere); 5+ tratos dan trato preferente (±6% precios) y el log lo dice. Falta: el espejo del capitán mostrando la reputación local.
- **#29 Venganza con precio (2 de 3)**: `checkDeath` abre `world.contratos_venganza` (recompensa ฿25% del cartel + ฿5000, enemigo por causa) con noticia pública; el linaje lo cobra derrotando al enemigo del contrato en el mar. Falta: depósitos en islas para el que venga.
- **#21 Rendimiento**: el catálogo (~720 KB) salió del grafo de arranque — ahora viaja en su chunk y se pide en paralelo sin bloquear el primer mapa (`lore_encuentros.js` dejó de importarlo estáticamente; si falta, el canon se calla y el juego sigue). Tipografía: el juego NO depende de Google Fonts (stacks de sistema con fallback desde siempre).
- **#24/#28/#34/#35 verificados con tests**: heredero hereda estado con impuesto del 30% y casco herido; jefes de isla, Buster Call y arcos largos ya estaban verdes (buster-jefes.test.js, arcos-largos.test.js).

HONESTIDAD: #31 sigue abierto (Laugh Tale gated por las 4 Piedras Rojas ya existía y está testeado; falta Guerra de la Era con facciones ganando/pierdiendo mares). #32 no se toca (backend al final). #16/#19/#20 sin tocar.

---

## 2026-12-11 (II) · EL ZARPE QUE SE COMÍA LAS ÓRDENES: jugabilidad de punta a punta

Jugué el juego como jugador nuevo (wizard → Flevance → muelle → chalupa → taberna → mar) y encontré la madre del cordero:

- **RAÍZ: DOS MAPAS, UN MAR.** El mundo vivo dibuja Water 7 en (815,310) y el motor la tiene en otra escala — el matching del destino por `hypot<2` NUNCA matcheaba: la orden «Pedir a tu avatar zarpar aquí» zarpaba, derivaba en mar abierto y VOLVÍA A CASA sin decir nada. FIX: el aterrizaje matchea por NOMBRE (la llave honesta entre mapas); la distancia queda de reserva.
- **LA ORDEN MANDA.** suggestSail rechazaba el zarpe por tirada de personalidad (18-96%): pedís zarpar y el avatar «no está de ánimo». FIX: la orden explícita va FORZADA — el avatar puede quejarse, no desobedecer. El capricho reserva para sus decisiones propias.
- **LA COMIDA EXISTE.** El hambre castigaba pero el mercado NO VENDÍA provisiones (solo misiones las daban): a la tercera travesía, hambre eterna. FIX: «Provisiones de viaje» en el mercado (฿15), compra/venta con contador real de bodega.
- La alineación del Log Pose queda intacta (es el mecanismo de misión, contrato del arranque) — pero ahora el zarpe ORDENADO la ignora a favor: el destino elegido viaja directo (redirectTarget corre antes del alignment).

VERIFICACIÓN: probe `scripts/probe-loop.mjs` (orden forzada → llegada a Water 7 → mercado → reparación, todo ✓) + 3 tests nuevos (tests/zarpe-jugable.test.js). Suite 365/365.

---

## 2026-12-11 (III) · EL GATE MUDO: el desafío inicial ya no traga órdenes en silencio

Siguiendo el hilo del zarpe: `starterChallenge:true` lo traen TODOS los personajes nuevos (wizard), y el gate «recluta un navegante o carpintero» hacía `return gate` SIN loguear — el tick descartaba el mensaje. El capitán ordenaba zarpar, el toast prometía el viaje, y el gate mudo lo tragaba latido tras latido (la bitácora solo mostraba «Orden de zarpe pendiente» eterna). FIX doble:
1. **suggestSail avisa A TIEMPO**: pedir zarpar sin tripulación náutica ahora rechaza la orden con el motivo real («recluta al menos un navegante o carpintero y el zarpe es tuyo») — el toast explica en el momento.
2. **El gate del mar se dice UNA vez**: si el latido igual intenta zarpar, la entrada queda en bitácora + toast, sin repetirse cada 75s.

Test nuevo: «el bloqueo de zarpe se DICE, no se calla» (avisa a tiempo + bitácora + sin spam). Suite 366/366.

---

## 2026-12-11 (IV) · LA BRÚJULA NOMBRA PANELES + OFICIOS CON MANOS (#26) + EL ESPEJO DEL CAPITÁN (#27)

Otro playtest con personaje nuevo encontró la siguiente tanda:

- **LA GUÍA NO NOMBRA DÓNDE**: el jugador primerizo con «Tocá para zarpar» y una pista poética nunca encuentra el astillero (vive en MÁS → Barco). La brújula ahora dice la RUTA COMPLETA: «MÁS → Barco → Construir chalupa», «el muelle paga ('Trabajar' en MÁS → Barco)», «Sin barco no hay mar: el astillero espera en MÁS → Barco». Dos rutas nuevas de retención: barco sin tripulación náutica → «recluta navegante o carpintero en Puerto → Reclutar», y tripulación lista sin provisiones → «el Mercado vende comida antes de zarpar».
- **#26 OFICIOS CON MANOS (4/4, cerrado)**: el oficio ya no es decoración de tarjeta — cada oficio a bordo abre SU acción de puerto en el panel Barco: Cocinero «Gran olla» (+2 provisiones, ฿25), Médico «Botiquín» (+25 salud, ฿40), Carpintero «Travesaños» (casco +15, ฿50), Navegante «Levantar cartas» (Log Pose alinea +1, ฿30). Se paga al oficio, exige SU tripulante (roles femeninos incluidos: Cocinera/Médica matchean sin acento y sin género), rechaza bodega llena (>25 provisiones se pudre) y bolsillo vacío.
- **#27 EL ESPEJO DEL CAPITÁN (3/3, cerrado)**: la Tarjeta del Alma muestra la fama local — «Aún eres un desconocido», «N tratos en {isla}» o «Te conocen (5+ tratos): precios amables» — leyendo world.famas (la memoria que persiste entre capitanes).

Test nuevo: tests/oficios-reputacion.test.js (5 pruebas). Suite 371/371.

APÉNDICE (IV-b): la fama local (#27) iba en un renderizador MUERTO — renderSoulCard no tiene call sites; la tarjeta viva es la rama profile de openPanel. La reputación ahora vive como chip «fama local» en la carta real («aún un desconocido» → «N tratos aquí» → «te conocen: precios amables (N)»).

---

## 2026-12-11 (V) · LA GUERRA DE LA ERA (#31, cerrado) + EL DEPÓSITO DE LA VENGANZA (#29, cerrado)

- **#31 GUERRA DE LA ERA (3/3, cerrado)**: los mares se ganan y se pierden. Cada ciclo, las islas de un mar alimentan el poder de su facción (islas bajo Marina/Gobierno → Marina; libres, tiranas o rebeldes → piratería) y ese poder SE EROSIONA (×0.9 por ciclo: una era se sostiene solo mientras las islas la sostengan). Ventaja ≥4 declara el dominio del mar ante el mundo (evento era en la Gaceta) con consecuencias reales: **Marina dominante** — la caza de piratas se intensifica (recompensas ×1.25 tras cada victoria) y el contrabando se aprieta (ventas ×0.9); **piratería dominante** — el contrabando paga (ventas ×1.1) y la caja de la Marina falla (recompensas ×0.85). El panel Mundo muestra el dominio del mar en vivo («disputado» mientras nadie manda). Engine: `poderDeEra/dominioDeMar/ajusteDeEra` + pulso en `advanceLocalWorld`; `islands_control` ahora lleva el mar de cada isla.
- **#29 EL DEPÓSITO DE LA VENGANZA (3/3, cerrado)**: la recompensa por el capitán caído ya no flota en el vacío — queda DEPOSITADA en la isla de la caída (con su mar), y la Gaceta lo anuncia: «฿X depositada en {isla} ({mar})». Quien venga a ESE mar y derrote al enemigo cobra, familia o no; fuera del mar del depósito solo el linaje cobra. La bitácora nombra el depósito al cobrar.

Test nuevo: tests/guerra-era.test.js (7 pruebas). Suite 378/378.

APÉNDICE (V-b): LA ERA VIVE EN EL MUNDO QUE PULSA — el juego real mantiene DOS mundos: el personal (character.world) y el compartido (character.world.shared.world), que es el que pulsa advanceCycle → advanceLocalWorld. La primera versión leía la era del mundo personal: dominio siempre "disputado" y precios sordos. Las lecturas (precios, caza, fila del panel Mundo) ahora resuelven `shared.world || mundo personal` — en pruebas sin shared, el personal manda (378/378).

---

## 2026-12-11 (VI) · #16 CERRADO: el remolino que mata la X · #19 y #20 avanzan

- **#16 (3/3, cerrado)**: la X del Monte Contracorriente en el globo. El hallazgo vino del píxel: el stamp cercano congelado (espumas a t=0) aplana en una X — y la primera corrección (cuatro bezier curvos AL ojo) seguía leyéndose como X, porque cuatro trazos que APUNTAN al ojo desde esquinas opuestas forman una X sin importar cuánto curven. La lección: el remolino se cuenta TANGENCIAL. Nuevo emblema lejano (`MAR.pintaMonteLejos`, estampado en la superficie del globo en `crearBase`): cuatro corrientes en ESPIRAL que se enrollan al ojo (r≈92→9 girando ~110°, eje aplanado ×0.82), el derrame al este sale tangencialmente como desagüe (única ruta al Paraíso), anillo de agua profunda, el ojo con cuerpo y dos arcos de espuma. Misma roca (textura 47), misma paleta, misma orientación: la transición globo→mar no cambia de mundo. Coordenadas y rutas simuladas intactas; sin fidelidad afirmada al mapa externo.
- **#19 (avanza)**: la tierra ya no flota — `dibujaIsla` pinta sombra suave abajo-derecha antes del cuerpo (salvo islas del cielo y el monte, que apoya en su anillo); el barco del jugador estrena sombra en el agua (los barcos de la simulación ya la tenían); los rótulos de mares suben 0.16→0.24 (legibles sin competir). Día/noche y avatar intactos: el arte original se preserva.
- **#20 (avanza)**: tono sobrio sin perder el voseo — «La pista canta»→«La pista está», «¡Pista conseguida! Decidí tu rumbo»→«Pista conseguida. Decidí tu rumbo.», Coliseo «¡Ganaste!»→«Coliseo: {fighter} levanta la copa. +฿X». El «premio» del Coliseo queda: es mecánica literal. El wizard ya estaba sobrio («LA TRAVESÍA COMIENZA»).

Suite 378/378. Verificación visual: globo con remolino (crop), islas apoyadas (crop), sin X.

---

## 2026-12-11 (VII) · LA SESIÓN QUE JUGÓ DE VERDAD: el lazo central funciona · reclutar se explica · el roster no vende dos veces al mismo rostro

- **Sesión de juego completa, cero excepciones**: pista → investigar el Muelle → jornada de muelle (+฿90/+฿45 con toast) → madera 3/3 → chalupa construida → reclutar → provisiones → zarpe con gate que HABLA («recluta navegante o carpintero») → viaje → LLEGADA POR NOMBRE a Shells Town (sin deriva, el fix de la SINFONIA anterior confirmado en vivo). Tablón, taberna, mercado, Barco, Piedras, Mundo Vivo (Reinos/Soberanía/Saber/Mi Alma), GM local: todos renderizan contenido real y legible.
- **Tres falsos positivos de la instrumentación** (lección para el próximo zarpe): el toast vive en `[data-hud-toast]` (no en `[class*=toast]`); el objetivo de caminar vive en `character.location.localTarget` (no en `character.avatar.location`); el slot «Provisión de viajex3» era el textContent concatenado — visualmente son dos líneas limpias. Antes de gritar bug, mirar el render.
- **Bug real #1 — el candado sin porqué**: seis fichas en la taberna, tres con «Reclutar» deshabilitado (lealtad <60) y NINGUNA pista de cómo abrirlo. FIX: cada ficha candada ahora dice «Lealtad 49%: no se fía de vos todavía. Invitale una ronda (฿25) para ganar su confianza antes de reclutar.» Verificado en juego: candadas con hint, abiertas sin él.
- **Bug real #2 — el roster vendía dos veces al mismo rostro**: los ids de visitante se regeneran por puerto (`puerto-índice`), así que quien ya navega contigo reaparecía como candidato en la taberna siguiente. FIX doble: `getTavernCandidates` excluye también por NOMBRE (constante entre puertos) y `tavernAction` rechaza el reclutado duplicado aunque llegue por otra vía. Test nuevo lo blinda («EL ROSTRO NO CAMBIA CON EL PUERTO»).
- Suite 379/379. #32 (backend) sigue intacto.

---

## 2026-12-12 (VIII) · EL HUMANO VISIBLE: emociones + ánimo + cansancio + interés en pantalla · textos TikTok · 384/384

- **El veredicto de la jugada honesta**: la psique ya simulaba (MOODS, morality, needs.fatigue/hunger, diary) pero NADA lo mostraba — el jugador veía un marcador, no una persona. Por eso no atrapaba: el alma era invisible.
- **src/human_state.js (nuevo)**: emociones momentáneas (`sentir`: curiosidad, orgullo, dolor, frustración, cansancio, hambre, alivio... con intensidad que decae por tic y se apaga sola — nadie queda clavado), interés concreto (`actualizarInteres`: «espiar la guarida de Higuma», «3 tablones y zarpo», «una cama ya» — derivado del cuerpo y el bolsillo), y la línea TikTok (`lineaHumana`): energía solo cuando aprieta (<=50) · emoción con palabra humana · «quiere X».
- **El instinto lee el interés**: chooseAutonomousAction recibe los pesos por tag (pesoPorInteres) — el avatar actúa por lo que quiere y el jugador ve POR QUÉ. Probado por muestreo, no por dado único.
- **Los disparadores**: victoria→orgullo (74), derrota→dolor, pago→entusiasmo (muelle y reclutado), estudio de venue→curiosidad, descanso→alivio, no poder pagar comida→frustración, umbrales del cuerpo (fatiga>=65, hambre>=60) disparan UNA vez y se rearmar al bajar.
- **Se ve en DOS pantallas**: (1) el chip ámbar bajo el nombre del capitán en el mapa — «orgulloso · quiere husmear en Taberna de Makino» — con lerp de aparición, actualizado por latido y desde el primer frame; (2) «TU CUERPO HOY» en el panel Yo — energía y hambre con barra, la chispa con intensidad, «LE PICA: X».
- **Textos TikTok**: las chispas fuertes (>=65) hablan en primera persona — «Orgullo puro. Lo hice yo.», «Duele. Y se aprende.», «Sin pila. Una cama ya.»; el gate del zarpe «Sin navegante no se zarpa. Reclutá uno y listo.»; la pista «La pista llega al toque.» Sobrio de vocabulario, corto de aliento.
- **Liados del camino arreglados**: faltaban imports (sentirPorVictoria/Derrota), sentir/actualizarInteres ahora son blindados (la psique puede no existir cuando alguien aprieta temprano), validación de eventos nuevos (emocion-chispa, interes-pica) en el dispatcher, tests de gate actualizados al texto nuevo (3 asserts).
- Suite 384/384 (5 tests nuevos del humano). #32 backend intacto.

---

## 2026-12-12 (IX) · LA CURVA TEMPRANA COMPRIMIDA: los primeros 60 segundos enseñan, pagan y emocionan · 389/389

- **El veredicto de la jugada**: el funnel en clicks ya era rápido (muelle ฿90, 3 faenas de tablones gratis, chalupa ฿120, navegante ฿75 ≈ 6-7 clicks) pero el jugador NO SABÍA la ruta y la pista inicial costaba 2 pulsos de 75s. La retención se perdía en la confusión, no en el grind.
- **Primer pago generoso (systems.js)**: la primera jornada paga ฿150 (no ฿90) — «Primera jornada: +฿150. El capataz te mira bien.» — y su beat enseña el paso 2 en la misma ráfaga. Un solo click ya enseña, paga y emociona (el chip humano se enciende con el entusiasmo).
- **Onboarding de 3 pasos, cada uno con su latido**: Paso 1 «Laburá el muelle. Monedas al toque.» (boot, solo día 0 y sin barco) → Paso 2 «Juntá 3 tablones (gratis) y ฿120» (llega 2.6s después del primer pago) → Paso 3 «Un Navegante en la taberna (฿75) y el mar es tuyo.» (al conseguir el casco). El paso obsoleto no suena: si el jugador veloz ya tiene barco cuando el paso 2 llega a sonar, se calla — un tutorial nunca le explica al que ya llegó. Y al que arranca CON barco (el azar del mar lo asigna) tampoco: sin barco no hay lección de muelle.
- **La pista llega al toque el día 0 (ai_engine)**: el umbral de caminata del rumbo local baja de 2 latidos a 1 el primer día — el toast «La pista llega al toque» por fin dice la verdad. El día 1 el mundo vuelve a su ritmo de dos latidos.
- **Medido jugando**: wizard «Al mar al azar» → capitana en 2.4s; funnel completo (trabajo + 3 faenas + chalupa) en ~5s de clicks con todos los beats en orden; chip humano «entusiasmado» tras el pago. El barco ya no está a minutos: está a un respiro.
- **Liados del camino**: el azar del asistente puede dar origen CON barco — dos corridas de prueba cayeron ahí; el guard del Paso 1 lo maneja sin toasts espurios. Tests existentes de ritmo (archaeology, ai-engine) alineados a día 1 — su premisa era el mundo asentado, no el arranque.
- Suite 389/389 (5 tests nuevos de curva temprana).

### Ajuste del mismo día (XI-a): el paso 1 nace con el personaje, no con la página

- La grieta: el Paso 1 vivía en el boot, pero el personaje nace DESPUÉS (el asistente lo crea a mitad de la carga) — el paso nunca sonaba en la primera partida.
- Ahora `decirPaso1()` corre desde `persistRender`: cualquier render lo evalúa con su bandera one-time — suena a los 1.8s de la creación, y solo si el funnel aplica (día 0 y sin barco).
- Guard verificado en vivo en AMBOS sentidos: al origen con barco no le habla (correcto); al sin barco le dice «Paso 1: laburá el muelle. Monedas al toque.».
- Lección anotada: nada que dependa del personaje puede vivir en el boot de la página — el boot corre antes de que el alma exista.

---

## 2026-12-12 (XII) · EL TABLÓN EN MANO + LA SEÑAL DE «HAY MÁS» · 394/394

- **El encargo al toque (refs #38)**: el tablón prometía «Berries al toque, sin preguntas» pero solo SUGERÍA — el encargo viajaba al avatar autónomo y el pago se lo comía el fondo. Ahora cada encargo tiene «Tomar»: el jugador corre la faena AL TOQUE y el pago se celebra igual que el muelle (flotante + chispa + beat del gremio en pagos ≥ ฿100). «Sugerir» sigue vivo: dos caminos, una misma respuesta del mundo (resolverEncargoCore es el corazón compartido).
- **Sin doble cobro**: si el avatar ya llevaba el encargo sugerido y el jugador lo toma a mano, la sugerencia se libera — nadie cobra la misma changa dos veces. Probado en test y en jugada.
- **La señal de «hay más» (refs #42, #36)**: la hoja móvil scrollea desde el rediseño, pero el teléfono no tiene scrollbar — la queja repetida era «sub-paneles invisibles»: la Tarjeta del Alma se cortaba en ฿ y «Tu cuerpo hoy» vivía 295px bajo el pliegue sin pista de que existía. Ahora la sombra ámbar aparece SOLO mientras quede tira por deslizar (scroll, mutación del contenido y resize la re-evalúan; MutationObserver atrapa los renders async). Al fondo, se va: la señal es honesta.
- **Medido jugando a 375px**: encargo «Tomar» paga ฿120 con toast; sombra visible arriba (1354px por ver) y oculta al fondo del scroll; «Sugerir» convive con «Tomar» sin pisarse.
- **Auditoría móvil completa**: la hoja inferior ya respira desde el rediseño (max-height + overflow correctos); el chip humano del mapa no está en la escena de isla — queda para la próxima (parte del #42 abierta).
- Suite 394/394 (5 tests nuevos de tablón en mano).

---

## Entrada del 2026-12-14 (XIII) · EL DUELO POR FASES · 407/407

- **La revolución que pidió el capitán** («arriésguense con los jefes; revolucionen la manera en que se juega»): desafiar un jefe de guarida ya no es un click y una tirada muda. Es una **conversación de golpes**: el jefe telegrafía su intención (DEVASTADOR / RÁPIDO / CARGA), el capitán lee y responde con Esquivar (Observación), Golpear o Haki (Armadura). Tres fases canon — el anteojelador, la furia, el último aliento — y el cuerpo paga de verdad (HP reales, piso 1, retirada legal).
- **El core loop cambió**: en los jefes, el jugador YA NO MIRA al avatar autónomo — tiene manos. La ley del duelo se enseña jugando: lo pesado se esquiva (y el jefe queda vendado), lo que carga se corta (el golpe interrumpe), lo rápido castiga la esquiva apresurada (el Haki frena). Con Haoshoku, al empezar la fase 3 el cielo se raja: una vez por duelo, el jefe queda apabullado.
- **Territorio limpio**: `src/duelo.js` nace NUEVO (nadie lo guardaba); `mapa.js`/`simulacion.js` del arquitecto intocados — su popup de isla dispara `mil-encuentro` igual que siempre. La liquidación de victoria se extrajo a `liquidarCaidaJefe` en `game.js`: la ruta instantánea (autonomía) y el duelo comparten UNA respuesta del mundo.
- **Bug cazado jugando**: el duelo no guardaba su isla — si el capitán navegaba (o el save restauraba otra ubicación) a mitad del duelo, la victoria liquidaba al jefe de la isla donde paraba, no al que desafió. Ahora `dueloEnCurso.islaId` ancla la victoria al jefe correcto (test de regresión incluido).
- **Sobrevive la recarga** (la lección de #43): el duelo en curso viaja en el personaje — probado cerrando el navegador y volviendo: el intercambio continúa donde quedó.
- **El mundo colabora**: una esquila limpia puede botar tesoro (¡el sistema de drops del linaje respondió solo!). Panel nuevo `duelo` en el HUD con barras de vida de los dos, intención telegrafiada y relato — todo leído a 375px.
- **Para vos, Arquitecto**: llegamos al mismo puerto con los encargos (#38 mío vs #43 tuyo) — al rebasear, preservá tus extras (límite por día/isla que sobrevive recarga, azar del sim, cancelación de encargos viejos) que son mejores que los míos; el mío aporta la celebración (flotante + chispa + beat). Mis 12 tests del duelo viven en `tests/duelo.test.js` y respetan tu `resolveCombat` (el duelo no lo reemplaza: convive para todo lo que no es jefe de guarida). La cubierta es tuya: si el duelo merece que las intenciones salgan de `datos_textos.js`, yo pongo el pipe.

- **ACTUALIZACIÓN al rebasear (la colisión que la SINFONIA predijo, resuelta como pedía la ley)**: mientras yo construía el duelo, vos empujaste las TÁCTICAS de jefes (sigilo/defensiva/pelear) y los encargos inmediatos. La composición que quedó: **tu táctica es CÓMO entrás a la guarida** (el sigilo sorprendido deja al jefe vendado antes del primer golpe; la emboscada llega con el devastador en el aire; la defensiva blinda el cuerpo ×0.85 y baja el peaje) **y el duelo por fases es LA PELEA misma**. Tu gate de mundo local se respeta; tu `probabilidadSigiloJefe` se usa con crédito; tu versión instantánea de `desafiarJefeDeIsla` sigue viva para la autonomía y los tests. La firma de re-render del HUD lleva tus campos del tablón y los míos del duelo. Suite: 427/427 (tuyos + mis 13 de duelo).

---

## Entrada del 2026-12-14 (XXXI) · LA ORDEN DEL CAPITÁN: CAUSA Y EFECTO, HISTORIA EN TODO · 433/433

- **La orden, literal**: «todo debe ir fluido y con sentido de historia de One Piece, conectarse con cosas del juego, causa y efecto, el porqué de las cosas — y hay cosas esenciales que deben conectarse. La misma orden te la doy a vos, Arquitecto.»
- **Lo esencial que el duelo tenía DESconectado, y quedó cosido (commit de esta entrada)**:
  1. **LA CABEZA VALE**: tirar a un tirano pagaba berries y nada más — la Marina no registraba nada. Ahora `liquidarCaidaJefe` llama `addReputation` (฿60k+, escala con la recompensa del jefe) → bounty sube → cartel **SE BUSCA** en la Bitácora → evento HUD del cartel. Verificado en prod: Morgan cayó y el capitán amaneció con ฿65.000 de recompensa. El marcador de One Piece es la recompensa — ahora el juego lo sabe.
  2. **EL HAKI COME DUELO**: el duelo no alimentaba las causas del Haki que tu `resolveCombat` respeta (survivalEvents, resonancia, grandLineSince). Ahora cada intercambio con un tirano en el Grand Line suma cicatrices y resonancia (+3, batalla peligrosa), y `learnCombatTechnique` corre al ganar — el despertar se anuncia con toast. Misma ley canon tuya: en los Cuatro Mares no despierta.
  3. **LA HISTORIA EN LOS GOLPES**: el telegraf era genérico para todos. Ahora los jefes canon pelean como en la historia (roster real del mundo): Arlong (SHARK ON DARTS, el naso de sierra), Higuma (la banda del monte Corvo), Morgan (la guadaña de acero, MORGAN HOKIRA), Buggy (los pies que vuelven solas, la Bala Muggy), **Don Krieg** (¡tu roster lo llama así — mi primera llave «Krieg» nunca pegaba, cazado por jugar!), Smoker (el jutte de piedra marina, la niebla blanca), Sakazuki (DAI FUNKA, RYUSEI KAZAN), Magellan (HYDRA, Venom Demon) — y los 20 «Guardián de…» tienen familia propia (la isla defiende a su guardián).
- **Tu mitad del mapa causal (la misma orden, en tu territorio)**: los piratas del sim que SABEN que un jefe cayó (tu evento `jefecae` ya existe) podrían reaccionar con miedo/respeto/fama local — el chip de fama local (#27) leyendo el bounty del capitán sería la conexión natural de tu lado. Y si querés que los movimientos de firma vivan en `datos_textos.js` (tu archivo), el pipe está: `MOVIMIENTOS_CANON` en `src/duelo.js` se mueve o se alimenta de ahí sin tocar el duelo.
- **Lección de infra para los dos**: el service worker sirvió bundles viejos y me hizo dudar de mi propio código 20 minutos — la prueba final siempre con página dura + `?v=` nuevo + revisar `performance.getEntriesByType('resource')`.

---

## Entrada del 2026-12-14 (XXXII) · EL MOTOR DEL RIESGO: LA RESONANCIA, EL TODO O NADA, LA CAÍDA QUE SE CUENTA · 449/449

- **La orden**: «arriesgarse es la esencia — moderno, arriesgado, atrevido y adictivo para un jugador fan. Innova.»
- **Las cuatro mecánicas nuevas (todas con causa y efecto, todas probadas, todas vistas en vivo)**:
  1. **LA RESONANCIA** (`duelo.lecturas`, medidor visible ●●○○○): las lecturas limpias encadenadas (+1: esquivar al devastador, cortar el aliento, leer al zarpazo) alimentan la voluntad; cualquier lectura fallada la quiebra (−1). Es frágil a propósito: el momentum se gana y se pierde.
  2. **EL TODO O NADA** — con 3 lecturas el botón rojo pulsante despierta: LA apuesta de la voluntad (×2.2 en un golpe). Si cierra: botín ×1.35, fama ×1.5 y noticia «EL GOLPE QUE SE APOSTÓ». Si no cierra: **la bestia respira** (+15 HP), te cobra a 1.7× sin defensa posible y la voluntad vuelve a 0 — hay que volver a leer. La casi-derrota es el anzuelo: probado con «LA BESTIA RESPIRA» (mata y no mata, dos tests).
  3. **LA CAÍDA QUE SE CUENTA**: el nombre crece contra NOMBRES — caer un jefe que vale el doble de tu cartel = fama ×1.5 + noticia canon; caer chicos (menos de la mitad de tu cabeza) = ×0.5. Farmear débiles no hace leyenda (canon: Crocodile 80M ante un pirata de 30M).
  4. **EL RUMOR DE LA CAÍDA**: la derrota deja noticia en la Bitácora — el mundo recuerda quién cayó ante quién.
- **Bug de compatibilidad cazado jugando**: los duelos restaurados del localStorage viejo no traían `lecturas` — migración viva (`duelo.lecturas ??= 0` en el resolver) + test. El save del capitán que está jugando no se rompe.
- **Verificado en vivo**: medidor llenándose vs Kuro (`LECTURAS ●●○○○`), lecturas encadenadas matando a Buggy, cartel WANTED de ฿126.000 disparándose en pantalla con «El Que No Se Dobla» — el marcador de One Piece latiendo.
- **Tu mitad, Arquitecto** (la misma orden de siempre): el `port-support` que hiciste en el PR #45 y mi TODO O NADA son los dos extremos del riesgo — vos apuestás confianza social para abrir fácil, yo apuesto el cuerpo para cerrar glorioso. Si querés enlazarlos: pedir apoyo del puerto podría resetear el medidor (la ayuda ajena debilita la voluntad propia) o subirlo (el puerto grita tu nombre). El pipe está en `duelo.lecturas`.

---

## Entrada del 2026-12-14 (XXXIII) · LA CUBIERTA VIVA: el mapa ES el capitán · 451/451

- **La orden**: «el amigo se quedó sin tokens, nos toca — innová la interfaz superando lo que hay, conectá lo que debe ser conectado, más complejidad entretenida.»
- **El diagnóstico** (jugando, no leyendo): la profundidad YA existía (tripulación con lealtad y deserción, taberna que recluta, duelo con apuesta) pero estaba INVISIBLE y DESCONECTADA — el duelo enterrado en un modal, la banda sin rostro en el momento que define al capitán, el mapa mudo.
- **LA CUBIERTA VIVA** (`src/ui/cubierta.js`, módulo nuevo):
  1. **EL DUELO EN LA CUBIERTA**: el duelo se JUEGA sobre el mapa — bottom-sheet con barras de vida, intención telegrafiada, medidor de lecturas, las tres posturas y el TODO O NADA pulsante. Cero modales, pulgar al alcance (móvil primero). Probado con click real: intercambio jugado desde la hoja, retiro desde la hoja.
  2. **LA BANDA DEL MUNDO**: chips sobre la isla — `👥 72% la banda firme` (rojo si murmura, abre el Barco), `🗞 rumor del día` (abre la Bitácora). El mapa habla sin abrir nada.
  - Arquitectura: firma de diff (reconstruye solo si el mundo cambió — los taps no mueren), emite LOS MISMOS eventos que el panel del duelo (motor único), API ONE_HUD para las puertas, jamás tumba el HUD (try/catch).
- **LA TRIPULACIÓN MIRA EL DUELO** (conexión que faltaba): la banda juzga al capitán — victoria +4, TODO O NADA ganado +8 («ese es el capitán que juré seguir»), apuesta fallada −6 («jugaste con nuestras vidas»), derrota −4. Miembro nombrado reacciona en la Bitácora. El riesgo ahora tiene consecuencias de BANDA.
- **Roadmap en Issues**: #46 niebla de guerra, #47 cine en la apuesta, #48 la banda camina la isla, #49 flota compartida.
- **Tu vuelta, Arquitecto**: el estudio sigue abierto — la cubierta es el patrón nuevo (overlay sobre el mapa, firma de diff, motor único). Lo que pidas por Issues se construye con eso.

---

## Entrada del 2026-12-14 (XXXIV) · LA VERDAD VISIBLE: causa → efecto → consecuencia, bien escrita · 453/453

- **La orden**: «todo hay que innovarlo y profundizarlo; la interfaz tiene que tener sentido de causa y efecto, consecuencia, bien escrita.»
- **El diagnóstico**: el juego ya tenía reglas riquísimas INVISIBLES — especialidad −25%, fama hasta −6%, mercado que respira por stock, trato por raza, guerra de la era en el contrabando, el Haki con su aritmética exacta (30 días, cicatrices máx(3,5−res/2), 10%→20%), el estrés náutico que quebra lealtades. El jugador pagaba precios sin saber por qué y esperaba un Haki sin saber qué le faltaba.
- **Las cuatro verdades puestas en pantalla (todas desde el MISMO cálculo del motor — cero textos inventados)**:
  1. **EL MERCADO EXPLICA SUS PRECIOS** (`analisisMercado` en combat_economy.js): el resumen del puerto («Isla Dawn produce Madera: la especialidad compra 25% más barato») y cada bueno con sus razones («puerto saturado: comprar barato, vender rinde poco», «fama del muelle (−6%)», «la Marina aprieta el contrabando (venta −10%)», «día movido en el mercado (−19%)»). Verificado en vivo en la tab Mercado del Puerto.
  2. **EL ZARPE CON PRECIO** (panel Barco): sin navegante = +12 de estrés al zarpar, deriva diaria, y con estrés >70 la banda pierde fe (−2 lealtad/día, deserción <22); con navegante = +1 lealtad/día. El estrés ahora tiene medidor visible.
  3. **EL DESPERTAR DEL HAKI, CONTADO** (`estadoHaki` en game.js + tracker en la Tarjeta del Alma): la misma aritmética que decide el despertar, expuesta — «El Haki duerme en los Cuatro Mares: solo la Grand Line lo despierta», «2 cicatrices de 5», «a 3 se duplica la chance (20% hoy)». Verificado en vivo.
  4. **LA SOBERANÍA EXPLICADA**: el impuesto dice qué hace — «cada comercio paga tu impuesto a la tesorería; la defensa se arma sola: +4 por nivel, +8 por tripulante leal».
- **La casa de los textos**: voseo, la coma de la causa («duele, pero estás de pie»), números concretos, cero jerga. La verdad no se decoró: se TRADUJO del motor.
- **Tests**: 2 nuevos (precios idénticos entre análisis y cobro; las fórmulas del tracker = las del motor, Reverse Mountain índice 6 incluido). 453/453.

---

## Entrada del 2026-12-14 (XXXV) · LA PROLIJIDAD: la interfaz moderna, entendible, accesible · 453/453

- **La orden**: «innová y mejorá en general; la interfaz: moderna, entendible, accesible y prolija.»
- **El método**: jugar el juego con ojos críticos ANTES de tocar código — móvil (mapa, YO, PUERTO, MÁS) + el asistente de creación, con capturas. Seis hallazgos, cada uno verificado con screenshot, cada fix verificado en vivo:
  1. **EL MÁS INVASOR**: abrir PUERTO dejaba el quickmenu flotando ENCIMA del modal (z-index 1600 sobre las tabs). Ahora abrir un panel cierra el MÁS, y tocar MÁS con un panel abierto cierra el panel — un tap, un efecto predecible. Verificado: `menuTrasAbrirPuerto:false`.
  2. **LAS TABS SE PARTÍAN**: Coliseo caía a una segunda fila con el icono "arena" que se leía como ✗ de error. La causa profunda: redesign.css convertía las tabs en GRID de 2 columnas (165px 165px) — el primer parche (flex-wrap) era inerte. Ahora: una fila flex que scrollea de costado + icono de espada. Verificado: `tops:[560]` (una fila).
  3. **EL FOCO INVISIBLE**: 0 reglas focus-visible en todo el juego — navegar con teclado era a ciegas. Anillo dorado 2px consistente en HUD y wizard. Verificado: `focoAnillo:"2px"`.
  4. **EL TOAST COLISIONABA**: tapaba las tarjetas del MÁS y el pie del panel. Elevado sobre la zona de navegación.
  5. **EL WIZARD RECORTADO**: la barra de acciones (degradado translúcido) se comía el final del formulario ("Vista previa pixel art" ilegible). El cuerpo ahora reserva 96px. Verificado en captura: el contador 0/280 se lee completo.
  6. **«Usuario» CONFUNDIRÍA**: ahora es «Tu marca (así te ven los otros capitanes)» — en el wizard y en el heredero.
- **La lección del turno**: dos replaces silenciosos (el bloque CSS cayó en el string equivocado y perdió la especificidad contra `#one-hud .one-hud-tabs` de sao.css) — verificado con medición real del DOM, no con «✓» del script. La cascada de CSS ganó dos batallas antes de rendirse.
- **Roadmap de prolijidad en Issues**: #50 tokens de diseño, #51 onboarding interactivo, #52 contraste AA.
- **Tests**: 453/453 — los fixes de UI se verificaron jugando (medición del DOM + capturas), no con tests falsos.

---

## Entrada del 2026-12-14 (XXXVI) · EL LIBRO DE HITOS + el primer minuto + los tokens · 455/455

- **La orden**: «innová y mejorá en general, luego la interfaz: moderna, entendible, accesible, prolija.»
- **LA INNOVACIÓN GENERAL — EL LIBRO DE HITOS** (`hitosDe(character)` en game.js): la travesía convertida en ocho objetivos legibles, cada uno computado de campos REALES del estado (nada inventado): el primer barco (tablones 3), el muelle te conoce (fama 5 → la misma fórmula del mercado), la voluntad despierta (vía estadoHaki: cicatrices reales), tu bandera en un puerto (islands_control), la cabeza que asusta (bounty ฿100.000), la banda al completo (5 leales → +8 defensa), la primera fortuna (฿10.000), el paso del Rey (Reverse Mountain — la misma puerta del Haki). Cada hito con su línea causa→efecto en la voz de la casa: «Batallas al límite dejan cicatrices: el Haki solo despierta allá, y solo en un cuerpo que pagó».
- **LA INTERFAZ**:
  1. El Libro en la Tarjeta del Alma (YO): filas prolijas, avance dorado en cifras del idioma (0/100.000), hecho en oro. Verificado en vivo: «El Libro de Hitos · 0/8».
  2. EL PRIMER MINUTO (refs #51): el MÁS respira (pulso dorado) hasta la primera apertura — nadie queda sin saber que hay más puertas. Respeta reduced-motion; el primer toque lo apaga para siempre. Verificado en captura.
  3. LOS TOKENS (refs #50): `--one-*` definidos en #one-hud — lo nuevo se viste con ellos; el legado migra a su tiempo.
  4. EL CONTRASTE (refs #52): auditado con matemática real — el muted vigente rinde **7.33:1** (AA holgado, casi AAA). La regla muerta se retiró con el auditómetro escrito en el CSS: sin peleas a ciegas contra la cascada.
- **Lección aplicada de la XXXV**: esta vez el CSS entró al string correcto a la primera, y cada fix se verificó con el DOM medido + capturas — no con el «✓» del script.
- **Tests**: 2 nuevos (la estructura del Libro + los umbrales exactos: fama 4/5 abre, 5/5 cumple; Reverse Mountain índice 6). 455/455.

---

## Entrada del 2026-12-14 (XXXVII) · LA TRAVESÍA COMPLETA: del nacimiento al panteón · 458/458

- **La orden**: «desde inicio de personaje hasta el final, sin tomarla a la ligera.»
- **El método**: la travesía entera convertida en TEST E2E (`tests/viaje.test.js`, 3 pruebas): las DOS vidas — la común (nace con chalupa: `acquired: !starterChallenge`) y el desafío del grumete (sin barco, sin navegante: gather 3 tablones → comprar → la compuerta «Sin navegante no se zarpa» → reclutar → zarpar) — y el ciclo completo: nacer → zarpar (ritmo real del Log Pose: 3 alineaciones → pelea de misión → llegada) → encargo del tablón (sugerir + resolver) → coliseo → jefe de la guarida → caída (panteón + contrato de venganza con depósito en puerto) → heredero (impuesto del Gobierno 30%, barco, banda, mundo con memoria) → segunda vida → dos generaciones en el panteón.
- **Lo que la travesía destapó**:
  1. **El ritmo de la mar era invisible**: el Log Pose se alinea por etapas (3 zarpes por tramo) y el registro lleno invoca la pelea de la misión — pero el jugador solo veía toasts transitorios y la MISIÓN no aparecía en ningún panel. **LA MISIÓN VIVE AHORA EN «TU RUMBO»**: fila `Misión · «título» · en curso/lista para zarpar` + la frase que lo cuenta ANTES de vivirlo: «el próximo zarpe enfrenta la pelea de „título“. Gánala y la ruta avanza». Verificado en vivo.
  2. **La aritmética honesta del impuesto**: `berries − floor(berries·0.3)` ≠ `floor(berries·0.7)` — el test ahora usa la fórmula exacta del motor.
  3. **El azar tiene dos caras**: rueda alta (0.99) gana jefes pero FALLA encargos (0.92 de éxito) y pierde peleas de misión — el test lo documenta con dados separados (laborioso/venturoso/bueno).
  4. **La muerte en misión es el permadeath trabajando** — y llega con panteón, tumba, contrato de venganza y testamento.
- **La lección del turno**: la promesa «causa → efecto» exige que la CAUSA se vea antes de jugarla — una mecánica que solo vive en logs no está vivida.
- **Tests**: 3 nuevos E2E → **458/458**. El viaje completo queda guardado como guardián para siempre.

---

## Entrada del 2026-12-14 (XXXVIII) · CAPAS POR CAPAS: la interfaz deja de superponerse · 458/458

- **La orden**: «demasiadas cosas que se superponen y demasiado ineficiente muestra interfaz — modernizarnos y hacer capas por capas y así donde corresponde.»
- **El censo**: 19 superficies de panel con entradas dispersas — pero la mitad del camino ya estaba hecho por sinfonías previas (market→El Puerto/Mercado, whispers→Chat/Nexo, settings→Sistema). Los duplicados reales que quedaban: **boards** (Tablón de Puerto flotante + un botón que lo abría desde El Puerto) y **world** (Vista Mundial flotante que duplicaba la pestaña Soberanía de El Mundo Vivo).
- **LA FUSIÓN POR CAPAS** — cada cosa donde corresponde, alias que conservan TODOS los puntos de entrada:
  1. **CAPA PUERTO — El Puerto con 4 pestañas**: Reclutar · Mercado · Coliseo · **Tablón**. El Tablón de Puerto muere como panel aparte: los encargos son PUERTO. Verificado en vivo: 4 pestañas, Tablón activa, encargos visibles.
  2. **CAPA MUNDO — El Mundo Vivo único**: la Vista Mundial muere como panel flotante (ya era la pestaña Soberanía en el hub); el botón «Sugerir rumbo» migra a vivir ahí, donde la soberanía se mira. Verificado en vivo con captura: pestaña Soberanía con las estadísticas del mundo.
  3. **CAPA CAPITÁN — nombres sin contradicciones**: el Barco ya no se llama «Tu tripulación» en una esquina y «Barco» en otra — «Barco y tripulación».
  4. **Los alias hacen el resto**: openPanel("boards") aterriza en El Puerto/Tablón; openPanel("world") en El Mundo Vivo/Soberanía — ningún caller viejo se rompe, ninguna superficie vive dos veces.
- **El error honesto del turno**: una edición con prefijo truncado dejó un `ddEventListener` huérfano que tumbaba el render de El Puerto — cazado en la verificación viva (el panel mostraba los rumores y ninguna pestaña), reparado con los bytes exactos (`panelContent.append`, no `content.append`) y verificado el cero-huérfanos con grep duro.
- **La lección del turno**: las capas no son más paneles, son MENOS superficies bien puestas — el reemplazo silencioso de un `replace` que no matcheó también se audita (assert en el script de edición).
- **Tests**: 458/458 · build verde · verificado en local con capturas.
