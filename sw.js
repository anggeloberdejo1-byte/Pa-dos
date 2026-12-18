// Service worker: guarda la app completa en el teléfono para jugar sin internet.
// Estrategia: responde siempre desde lo guardado y, si hay conexión, actualiza
// en segundo plano. Un cambio publicado se ve la SEGUNDA vez que se abre la app.
//
// Al agregar un juego: suma sus archivos a ARCHIVOS y sube el número de VERSION.
const VERSION = 10;
const PREFIJO = 'padedos-';
const CACHE = `${PREFIJO}v${VERSION}`;

const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/componentes.css',
  'fuentes/baloo2-500.woff', 'fuentes/baloo2-800.woff',
  'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-maskable-512.png', 'iconos/apple-touch-icon.png',
  'js/app.js', 'js/config.js',
  'js/nucleo/almacen.js', 'js/nucleo/dom.js', 'js/nucleo/mazo.js', 'js/nucleo/inclinacion.js', 'js/nucleo/navegacion.js',
  'js/nucleo/pantalla-activa.js', 'js/nucleo/red.js', 'js/nucleo/sonido.js',
  'js/componentes/barra.js', 'js/componentes/confeti.js', 'js/componentes/dialogo.js', 'js/componentes/puntaje.js',
  'js/componentes/lienzo.js', 'js/componentes/juego-cartas.js', 'js/componentes/frente.js', 'js/componentes/partida.js',
  'js/componentes/juego-rondas.js', 'js/componentes/mitades.js',
  'js/componentes/ruleta.js', 'js/componentes/selector.js', 'js/componentes/tapa.js', 'js/componentes/tarjeta.js',
  'js/componentes/temporizador.js',
  'js/pantallas/bienvenida.js', 'js/pantallas/inicio.js', 'js/pantallas/marcador.js', 'js/pantallas/dos.js', 'js/dos/juegos.js', 'js/dos/vivos.js',
  'juegos/catalogo.js', 'juegos/premios.json',
  'juegos/charadas/charadas.js', 'juegos/charadas/propias.js', 'juegos/charadas/charadas.css', 'juegos/charadas/cartas.json',
  'juegos/dibuja/dibuja.js', 'juegos/dibuja/herramientas.js', 'juegos/dibuja/dibuja.css', 'juegos/dibuja/cartas.json',
  'juegos/tararea/tararea.js', 'juegos/tararea/cartas.json',
  'juegos/prohibida/prohibida.js', 'juegos/prohibida/prohibida.css', 'juegos/prohibida/cartas.json',
  'juegos/conoces/conoces.js', 'juegos/conoces/cartas.json',
  'juegos/probable/probable.js', 'juegos/probable/cartas.json',
  'juegos/prefieres/prefieres.js', 'juegos/prefieres/cartas.json',
  'juegos/preguntas/preguntas.js', 'juegos/preguntas/cartas.json',
  'juegos/verdad/verdad.js', 'juegos/verdad/cartas.json',
  'juegos/yonunca/yonunca.js', 'juegos/yonunca/cartas.json',
  'juegos/dedo/dedo.js', 'juegos/dedo/cartas.json',
  'juegos/piropos/piropos.js', 'juegos/piropos/cartas.json',
  'juegos/ruleta/ruleta.js', 'juegos/ruleta/cartas.json',
  'juegos/reflejos/reflejos.js', 'juegos/reflejos/reflejos.css', 'juegos/reflejos/cartas.json',
  'juegos/memoria/memoria.js', 'juegos/memoria/fotos.js', 'juegos/memoria/memoria.css', 'juegos/memoria/cartas.json',
  'juegos/trivia/trivia.js', 'juegos/trivia/trivia.css', 'juegos/trivia/cartas.json',
  'juegos/citas/citas.js', 'juegos/citas/cartas.json',
  'juegos/frasco/frasco.js', 'juegos/frasco/frasco.css', 'juegos/frasco/cartas.json',
  'juegos/semana/semana.js', 'juegos/semana/cartas.json',
];

self.addEventListener('install', (e) => {
  // Set: con un archivo repetido, addAll rechaza la instalación completa.
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll([...new Set(ARCHIVOS)].map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Solo borra versiones viejas de ESTA app (el dominio puede alojar otras).
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves
      .filter((c) => c.startsWith(PREFIJO) && c !== CACHE).map((c) => caches.delete(c))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = await cache.match(request, { ignoreSearch: true });
    const red = fetch(request.url, { cache: 'no-cache' }).then((r) => {
      if (r.ok) return cache.put(request.url.split('?')[0], r.clone()).then(() => r);
      return r;
    });
    if (!guardada) return red;
    e.waitUntil(red.catch(() => {})); // sin internet: nos quedamos con lo guardado
    return guardada;
  })());
});
