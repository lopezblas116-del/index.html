# Dirección visual · Atlas náutico sombrío

El juego debe sentirse como un atlas de aventuras que cobra vida, no como una
planilla ni como una colección de iconos. La referencia es la energía de una
aventura pirata: horizonte, peligro, descubrimiento y lugares con personalidad.
La paleta prioriza mar profundo, roca gastada, sombras y luz contenida sobre
colores infantiles; la aventura sigue siendo legible, no oscura por ocultación. El arte
es original y se construye con el motor 2D actual; no se presenta como 3D real.

## Lenguaje común

- **Mar:** azul verdoso profundo y espuma clara, sin anillos decorativos repetidos
  alrededor de cada costa. Las olas acompañan al escenario sin competir con
  barcos o nombres.
- **Islas:** silueta irregular, playa cálida y borde con profundidad. Su
  vegetación y arquitectura expresan el clima; el hito principal se reconoce
  antes que los adornos. La tierra no flota; las islas del cielo son excepción.
- **Personajes y barcos:** formas simples, contrastadas y reconocibles a escala
  de juego. La apariencia, bandera y posición deben corresponder al personaje
  y a la navegación reales, no a una animación inventada.
- **Interfaz:** tinta marina oscura, papel claro y acentos cálidos reservados
  para acciones o información importante. No cubrir el protagonista ni usar
  adornos que parezcan botones. Mantener el trabajo del frente de interfaz.
- **Profundidad:** luz desde arriba a la izquierda, sombra suave abajo a la
  derecha y orden de capas consistente; el mapa, el globo y el diorama deben
  parecer distintas distancias del mismo mundo.
- **Movimiento:** olas, velas y vida ambiental discretas; respetar la
  preferencia de movimiento reducido. No simular sucesos que no ocurrieron.

## Etapas

1. **Base del mundo:** costa menos cargada, vegetación diferenciada por clima,
   capas de árboles, barcos legibles y una silueta protagonista en Ohara. Hecho
   en `src/mundo/mapa.js`; el globo y la selección se corrigieron previamente.
   El relieve rojo de la cordillera y el Monte Contracorriente comparte textura;
   las aldeas genéricas se distribuyen de forma determinista y los sprites lejanos
   distinguen día y noche. Es una base común, no un rediseño individual de cada isla.
   El globo proyecta la misma superficie del mapa sobre una esfera y usa las
   mismas miniaturas de isla; no es una malla 3D con relieve físico. Los rótulos
   giran con sus posiciones geográficas, sin alterar la selección ni las rutas.
2. **Islas con identidad:** dar más presencia al acercarse sin cambiar radios
   de navegación; rediseñar progresivamente siluetas y puertos
   emblemáticos; conectar los edificios interactivos con lugares existentes.
   El atlas ahora declara un perfil explícito para cada isla registrada en
   `src/mundo/datos_mundo.js`: motivo, asentamiento y presencia de muelle. El
   mapa usa esa decisión en la vista media y en el sprite de detalle; las
   composiciones originales comparten luz, escala y formas, en vez de copiar
   una aldea y un puerto a cada lugar. No es una ilustración individual de cada
   edificio y aún falta revisar visualmente todas las islas y sus transiciones.
   Water 7 se reconoce por sus canales, barrios escalonados, fuente y astillero.
   El astillero es paisaje: sus acciones siguen disponibles en el menú de lugares,
   no al tocar el dibujo. No prometer acciones inexistentes.
   Arabasta reserva espacio al palacio y Drum dispone su pueblo al pie del
   castillo; el arbolado delantero evita tapar casas y los árboles no se apilan.
   En el mapa principal Baratie se presenta como restaurante flotante, sin costa
   terrestre; Skypiea destaca su campana, Little Garden su paisaje prehistórico
   y Zou se apoya sobre Zunesha. Estas cuatro vistas omiten la aldea, plaza y
   muelle genéricos, no los lugares o acciones del juego; son composiciones
   simplificadas, no una afirmación de que Skypiea o Zou carezcan de poblaciones.
   En Ohara se despeja el primer plano del Árbol del Conocimiento. La Isla
   Gyojin ya no recibe el casco de restaurante solo por compartir tema marítimo.
   Se mantiene el sprite compartido entre zooms y cachés de día y noche.
   Otros hitos todavía necesitan su propia composición y conexión con los lugares.
3. **Personajes:** mejorar silueta, escala y animaciones de las actividades
   reales, conservando las elecciones de apariencia y la lectura en móvil.
4. **Continuidad:** acercamiento globo-mar-isla y llegada a lugares, sin
   cambios bruscos, cortes de pantalla o pérdida de orientación. El Monte
   Contracorriente muestra cuatro corrientes que convergen y una salida al
   Paraíso; es una representación visual, no modifica las rutas simuladas.
5. **Interfaz coordinada:** el otro frente adapta paneles y wizard a este
   lenguaje, verificando legibilidad y uso en móvil y escritorio.

En cada etapa comprobar vistas de día y noche, 375×667 y 1280×800, zoom lejano
y cercano, estados reales de la simulación y el costo de render en móviles.
