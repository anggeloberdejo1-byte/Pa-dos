// Selector de opciones tipo ficha. Sirve para categorías, niveles, tiempo, etc.
import { crear, emoji } from '../nucleo/dom.js';
import { sonido } from '../nucleo/sonido.js';

/**
 * crearSelector({ titulo, ayuda, opciones, valor, multiple, columnas, alCambiar })
 *  - opciones: [{ id, nombre, emoji?, detalle? }]
 *  - valor: id elegido, o lista de ids si multiple es true (siempre queda al menos uno)
 */
export function crearSelector({ titulo, ayuda, opciones, valor, multiple = false, columnas, alCambiar }) {
  const elegidos = new Set(multiple ? valor : [valor]);
  const botones = opciones.map((o) => crear('button.ficha', {
    type: 'button',
    'data-id': o.id,
    onclick: () => {
      if (multiple) {
        if (!elegidos.has(o.id)) elegidos.add(o.id);
        else if (elegidos.size > 1) elegidos.delete(o.id);
      } else { elegidos.clear(); elegidos.add(o.id); }
      sonido.toque();
      pintar();
      alCambiar(multiple ? [...elegidos] : o.id);
    },
  }, o.emoji && emoji(o.emoji), crear('span.ficha-textos', {},
    crear('span.ficha-nombre', {}, o.nombre),
    o.detalle && crear('span.ficha-detalle', {}, o.detalle))));

  function pintar() {
    botones.forEach((b, i) => b.setAttribute('aria-pressed', String(elegidos.has(opciones[i].id))));
  }
  pintar();
  return crear('div.selector', { role: 'group', 'aria-label': titulo },
    crear('div.selector-cabeza', {},
      crear('h2', {}, titulo), ayuda && crear('span.suave', {}, ayuda)),
    crear(`div.fichas${(columnas ?? opciones.length) > 2 ? '.compactas' : ''}`, { estilo: { '--columnas': String(columnas ?? opciones.length) } }, botones));
}

/** Niveles comunes a todos los juegos. */
export const NIVELES = [
  { id: 'suave', nombre: 'Suave', emoji: '😊' },
  { id: 'romantico', nombre: 'Romántico', emoji: '💘' },
  { id: 'picante', nombre: 'Picante', emoji: '🌶️' },
];
