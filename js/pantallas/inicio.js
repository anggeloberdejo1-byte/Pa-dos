// Menú principal: marcador global + catálogo de juegos.
import { crear, emoji } from '../nucleo/dom.js';
import { leer, guardar, leerJugadores, totales } from '../nucleo/almacen.js';
import { sonido } from '../nucleo/sonido.js';
import { ir } from '../nucleo/navegacion.js';
import { NOMBRE_APP } from '../config.js';
import { botonSilencio } from '../componentes/barra.js';
import { crearPuntaje } from '../componentes/puntaje.js';
import { SECCIONES, JUEGOS } from '../../juegos/catalogo.js';

/** Oscuro por defecto; el claro solo si lo eligen. */
export function aplicarTema() {
  const claro = leer('tema', 'oscuro') === 'claro';
  document.documentElement.dataset.tema = claro ? 'claro' : 'oscuro';
  document.querySelector('meta[name=theme-color]').content = claro ? '#fff0e8' : '#1b0725';
  return claro;
}

function botonTema() {
  const boton = crear('button.boton-icono', {
    type: 'button', 'aria-label': 'Modo claro',
    onclick: () => {
      guardar('tema', leer('tema', 'oscuro') === 'claro' ? 'oscuro' : 'claro');
      sonido.toque();
      pintar();
    },
  });
  function pintar() {
    const claro = aplicarTema();
    boton.textContent = claro ? '🌙' : '☀️';
    boton.setAttribute('aria-pressed', String(claro));
  }
  pintar();
  return boton;
}

export function inicio(contenedor) {
  const listos = JUEGOS.filter((j) => j.cargar);

  const jugables = listos.map((j) => crear('button.juego-listo', {
    type: 'button', estilo: { '--color': j.color },
    onclick: () => { sonido.toque(); ir('juego', j); },
  }, crear('span.juego-icono', { 'aria-hidden': 'true' }, j.emoji),
  crear('span.juego-textos', {},
    crear('span.juego-nombre', {}, j.nombre),
    crear('span', {}, j.lema)),
  crear('span.juego-ir', { 'aria-hidden': 'true' }, '▶')));

  const secciones = SECCIONES.map((s) => {
    const pendientes = s.juegos.filter((j) => !j.cargar);
    return pendientes.length > 0 && crear('section.seccion', {},
      crear('h3', {}, emoji(s.emoji), s.nombre),
      crear('ul.proximos', {}, pendientes.map((j) => crear('li', { estilo: { '--color': j.color } },
        crear('span.proximo-icono', { 'aria-hidden': 'true' }, j.emoji), j.nombre))));
  });

  contenedor.append(
    crear('header.barra', {}, crear('h1.logo', {}, NOMBRE_APP), botonTema(), botonSilencio()),
    crear('button.marcador-inicio', {
      type: 'button', 'aria-describedby': 'ver-marcador',
      onclick: () => { sonido.toque(); ir('marcador'); },
    }, crearPuntaje({ jugadores: leerJugadores(), puntos: totales() }),
    crear('span.marcador-pie', { id: 'ver-marcador' }, 'Partidas ganadas · ver marcador')),
    crear('section.seccion', {}, crear('h2', {}, 'Listos para jugar'), jugables),
    crear('h2.titulo-proximos', {}, 'Próximamente'),
    ...secciones.filter(Boolean),
  );
}
