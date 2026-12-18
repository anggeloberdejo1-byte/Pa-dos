// Pantalla "tapa": se muestra entre turnos para pasar el teléfono
// sin que nadie vea lo que no debe.
import { crear, emoji } from '../nucleo/dom.js';
import { sonido } from '../nucleo/sonido.js';
import { botonCasa } from './barra.js';

/**
 * tapa(contenedor, { jugador, indice, mensaje, boton, alListo })
 *  - jugador: { nombre, avatar } de quien recibe el teléfono
 *  - indice: 0 o 1 (define el color)
 */
export function tapa(contenedor, { jugador, indice, mensaje, boton, alListo, extra }) {
  contenedor.replaceChildren(
    crear(`section.tapa.jugador-${indice}`, {},
      botonCasa(),
      crear('p.tapa-pase', {}, 'Pásale el teléfono a'),
      crear('div.tapa-avatar', { 'aria-hidden': 'true' }, jugador.avatar),
      crear('h1.titular', {}, jugador.nombre),
      crear('p.tapa-mensaje', {}, mensaje),
      extra,
      crear('button.boton.boton-claro', {
        type: 'button',
        onclick: () => { sonido.toque(); alListo(); },
      }, boton ?? 'Ya lo tengo', emoji('👉')),
    ),
  );
}
