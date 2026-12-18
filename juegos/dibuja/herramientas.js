// Lienzo con sus herramientas (colores, trazos, borrador…) y la exposición del
// final. Lo usan Dibuja y adivina y el modo de dos celulares.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearLienzo, guardarImagen } from '../../js/componentes/lienzo.js';

const COLORES = [
  ['Negro', '#22082e'], ['Rojo', '#e5252a'], ['Naranja', '#ff8a2b'], ['Amarillo', '#ffc914'],
  ['Verde', '#2fa84f'], ['Azul', '#2470e8'], ['Rosado', '#ff5ca8'], ['Marrón', '#8a5230'],
];
const GROSORES = [['fino', 0.012, 7], ['medio', 0.026, 13], ['grueso', 0.06, 21]];

/** Devuelve { lienzo, elemento }: el lienzo y su barra de herramientas. */
export function crearHerramientas({ alEvento } = {}) {
  const lienzo = crearLienzo({ color: COLORES[0][1], grosor: GROSORES[1][1], alCambiar: pintarUtiles, alEvento });
  const colores = COLORES.map(([nombre, tono], i) => crear('button.color', {
    type: 'button', 'aria-label': nombre, 'aria-pressed': String(i === 0), estilo: { '--tono': tono },
    onclick: () => { lienzo.usarColor(tono); elegir(colores, i); borrador.setAttribute('aria-pressed', 'false'); },
  }));
  const grosores = GROSORES.map(([nombre, valorGrosor, px], i) => crear('button.util', {
    type: 'button', 'aria-label': `Trazo ${nombre}`, 'aria-pressed': String(i === 1),
    onclick: () => { lienzo.usarGrosor(valorGrosor); elegir(grosores, i); },
  }, crear('span.punto-grosor', { estilo: { width: `${px}px`, height: `${px}px` } })));
  const borrador = crear('button.util', {
    type: 'button', 'aria-label': 'Borrador', 'aria-pressed': 'false',
    onclick: () => { lienzo.usarBorrador(); elegir(colores, -1); borrador.setAttribute('aria-pressed', 'true'); },
  }, icono('M8 20h12M5 15l9-10 6 5-9 10H8z'));
  const deshacer = crear('button.util', { type: 'button', 'aria-label': 'Deshacer', onclick: () => lienzo.deshacer() },
    icono('M8 5L3 10l5 5M3 10h11a6 6 0 010 12h-3'));
  const limpiar = crear('button.util', { type: 'button', 'aria-label': 'Limpiar todo', onclick: () => lienzo.limpiar() },
    icono('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'));

  function elegir(grupo, i) {
    grupo.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    sonido.toque();
  }
  function pintarUtiles(vacio) {
    deshacer.disabled = !lienzo.hayQueDeshacer;
    limpiar.disabled = vacio;
  }
  pintarUtiles(true);
  return {
    lienzo,
    elemento: crear('div.herramientas', {},
      crear('div.colores', { role: 'group', 'aria-label': 'Color' }, colores),
      crear('div.utiles', { role: 'group', 'aria-label': 'Trazo' }, grosores, borrador, deshacer, limpiar)),
  };
}

/** Todos los dibujos de la partida: [{ imagen, texto, autor }]. */
export const exposicion = (dibujos) => crear('section.exposicion', {},
  crear('h2', {}, 'La exposición'),
  crear('p.suave', {}, 'Toca un dibujo para guardarlo.'),
  dibujos.map((d, i) => crear('button', {
    type: 'button', 'aria-label': `Guardar el dibujo ${d.texto}`,
    onclick: () => guardarImagen(d.imagen, `dibujo-${i + 1}.jpg`),
  }, crear('figure.cuadro', {},
    crear('img', { src: d.imagen, alt: '' }),
    crear('figcaption', {}, d.texto, crear('small', {}, `Por ${d.autor}`))))));

/** Ícono de línea en SVG a partir de un trazado de 24×24. */
function icono(trazado) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const linea = document.createElementNS(ns, 'path');
  linea.setAttribute('d', trazado);
  svg.append(linea);
  return svg;
}
