// Selector de opciones tipo ficha. Sirve para categorías, niveles, tiempo, etc.
import { crear, emoji } from '../nucleo/dom.js';
import { sonido } from '../nucleo/sonido.js';

/**
 * crearSelector({ titulo, ayuda, opciones, valor, multiple, columnas, alCambiar })
 *  - opciones: [{ id, nombre, emoji?, detalle? }]
 *  - todas: { nombre, emoji } agrega un botón que equivale a elegir todo. Mientras está
 *    puesto, las demás salen apagadas; al tocar una, queda solo esa y se van sumando.
 *  - valor: id elegido, o lista de ids si multiple es true (siempre queda al menos uno)
 */
export function crearSelector({ titulo, ayuda, opciones, valor, multiple = false, columnas, todas, alCambiar }) {
  const elegidos = new Set(multiple ? valor : [valor]);
  const todo = () => opciones.forEach((o) => elegidos.add(o.id));
  const estanTodas = () => elegidos.size === opciones.length;
  const avisar = () => { sonido.toque(); pintar(); alCambiar(multiple ? [...elegidos] : [...elegidos][0]); };
  const botonTodas = todas && crear('button.ficha.ficha-todas', {
    type: 'button', onclick: () => { todo(); avisar(); },
  }, emoji(todas.emoji), crear('span.ficha-nombre', {}, todas.nombre));
  const botones = opciones.map((o) => crear('button.ficha', {
    type: 'button',
    'data-id': o.id,
    onclick: () => {
      if (todas && estanTodas()) { elegidos.clear(); elegidos.add(o.id); }
      else if (multiple) {
        if (!elegidos.has(o.id)) elegidos.add(o.id);
        else if (elegidos.size > 1) elegidos.delete(o.id);
        else if (todas) todo(); // sin ninguna elegida, vuelve a "todas"
      } else { elegidos.clear(); elegidos.add(o.id); }
      avisar();
    },
  }, o.emoji && emoji(o.emoji), crear('span.ficha-textos', {},
    crear('span.ficha-nombre', {}, o.nombre),
    o.detalle && crear('span.ficha-detalle', {}, o.detalle))));

  function pintar() {
    const completo = Boolean(todas) && estanTodas();
    botonTodas?.setAttribute('aria-pressed', String(completo));
    botones.forEach((b, i) => b.setAttribute('aria-pressed', String(!completo && elegidos.has(opciones[i].id))));
  }
  pintar();
  return crear('div.selector', { role: 'group', 'aria-label': titulo },
    crear('div.selector-cabeza', {},
      crear('h2', {}, titulo), ayuda && crear('span.suave', {}, ayuda)),
    crear(`div.fichas${(columnas ?? opciones.length) > 2 ? '.compactas' : ''}`, { estilo: { '--columnas': String(columnas ?? opciones.length) } }, botonTodas, botones));
}

/** Niveles comunes a todos los juegos. */
export const NIVELES = [
  { id: 'suave', nombre: 'Suave', emoji: '😊' },
  { id: 'romantico', nombre: 'Romántico', emoji: '💘' },
  { id: 'picante', nombre: 'Picante', emoji: '🌶️' },
];
