// Marcador de los dos jugadores (inicio, resumen de turno y final).
import { crear } from '../nucleo/dom.js';

/** crearPuntaje({ jugadores, puntos, activo }) */
export function crearPuntaje({ jugadores, puntos, activo = null }) {
  const lado = (i) => crear(`div.puntaje-lado.jugador-${i}${activo === i ? '.activo' : ''}`, {},
    crear('span.puntaje-avatar', { 'aria-hidden': 'true' }, jugadores[i].avatar),
    crear('span.puntaje-nombre', {}, jugadores[i].nombre),
    crear('span.puntaje-numero', {}, String(puntos[i])));
  return crear('div.puntaje', {}, lado(0), lado(1));
}
