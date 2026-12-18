# Pa' Dos — juegos para parejas

App web (PWA) sin internet, sin cuentas, sin anuncios y sin rastreo.
Solo el modo "dos celulares" necesita internet.

## Probar en la computadora
```
python3 -m http.server 8080
```
Abrir http://localhost:8080 (abrir `index.html` con doble clic no funciona: los módulos necesitan un servidor).

## Estructura
- `js/config.js` — nombre de la app, lema y avatares
- `js/nucleo/` — navegación, guardado, sonido, mazo sin repeticiones
- `js/componentes/` — tarjeta, temporizador, ruleta, selector, tapa, puntaje, confeti, diálogo, lienzo y flujo común de partida (`partida.js`)
- `js/pantallas/` — bienvenida, inicio, marcador
- `juegos/catalogo.js` — lista de juegos del menú
- `juegos/<juego>/` — código, estilos y contenido (JSON) de cada juego

## Editar cartas
Abrir `juegos/<juego>/cartas.json` y agregar textos a la lista que corresponda.
Arriba de cada archivo, `_ayuda` explica el formato (la barra `|` separa las partes de una carta).
Los premios del final están en `juegos/premios.json` y los comparten todos los juegos.

## Qué motor usa cada juego
- Cartas contra reloj (`js/componentes/juego-cartas.js`): Charadas, Tararea, Palabra prohibida.
- Por rondas (`js/componentes/juego-rondas.js`): Conoces, Probable, Prefieres, Preguntas, Verdad o reto, Yo nunca, Baja un dedo, Piropos, Ruleta de retos, Reflejos, Memoria, Trivia.
- Pantalla partida en dos (`js/componentes/mitades.js`): Prefieres, Yo nunca, Baja un dedo, Reflejos.
- Con flujo propio: Dibuja, Ruleta de citas, Frasco de deseos, Retos de la semana.

## Dos celulares
- `js/nucleo/red.js` — conexión directa entre los teléfonos a partir del código
- `js/pantallas/dos.js` — sala, turnos y pantallas (manda quien creó la sala)
- `js/dos/juegos.js` — los juegos de responder a la vez y la lista del menú; para sumar uno, agregarlo a esa lista
- `js/dos/vivos.js` — los que se juegan en vivo (Dibuja, Reflejos, Memoria, Palabra prohibida y Piropos)

Usa servicios públicos ajenos: PeerJS para presentar los teléfonos, y Google y Cloudflare para que se encuentren. Si cambian los mensajes entre teléfonos, subir `PROTOCOLO` en `dos.js`.

## Agregar un juego
1. Crear `juegos/<juego>/` con su módulo, estilos y JSON.
2. Añadir `cargar` a su ficha en `juegos/catalogo.js`.
3. Enlazar su CSS en `index.html`.
4. Sumar los archivos a `ARCHIVOS` en `sw.js` y subir `VERSION`.

## Charadas: lo que se puede editar

En `juegos/charadas/cartas.json`:

- `categorias` y `cartas`: para una categoría nueva, agréguenla en las dos partes con el mismo `id`.
- `retos`: formas locas de actuar ("En cámara lenta").
- `doradas`: cartas difíciles que salen de sorpresa y valen 2 puntos.

Las cartas que escriben ustedes desde la app ("Nuestras cartas") se guardan solo en ese teléfono.
