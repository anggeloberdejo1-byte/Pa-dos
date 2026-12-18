# Pa' Dos — juegos para parejas

App web (PWA) sin internet, sin cuentas, sin anuncios y sin rastreo.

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
Los premios del final están en `juegos/premios.json` y los comparten todos los juegos.

## Agregar un juego
1. Crear `juegos/<juego>/` con su módulo, estilos y JSON.
2. Añadir `cargar` y `lema` a su ficha en `juegos/catalogo.js`.
3. Enlazar su CSS en `index.html`.
4. Sumar los archivos a `ARCHIVOS` en `sw.js` y subir `VERSION`.

## Charadas: lo que se puede editar

En `juegos/charadas/cartas.json`:

- `categorias` y `cartas`: para una categoría nueva, agréguenla en las dos partes con el mismo `id`.
- `retos`: formas locas de actuar ("En cámara lenta").
- `doradas`: cartas difíciles que salen de sorpresa y valen 2 puntos.

Las cartas que escriben ustedes desde la app ("Nuestras cartas") se guardan solo en ese teléfono.
