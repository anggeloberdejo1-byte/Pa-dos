// Pantalla partida en dos: cada quien juega de su lado del teléfono.
// El jugador 1 (índice 0) queda abajo; el otro, arriba y de cabeza.
import { crear } from '../nucleo/dom.js';
import { volver } from '../nucleo/navegacion.js';
import { botonCasa } from './barra.js';

/** crearMitades({ jugadores }) → { elemento, lados: [nodo, nodo], centro } */
export function crearMitades({ jugadores }) {
  const lados = [0, 1].map((i) => crear(`div.mitad.jugador-${i}`, { role: 'group', 'aria-label': jugadores[i].nombre }));
  const centro = crear('div.mitades-centro-texto', { role: 'status' });
  const elemento = crear('section.mitades', {},
    lados[1],
    crear('div.mitades-centro', {},
      crear('button.boton-icono', { type: 'button', 'aria-label': 'Volver', onclick: volver }, '←'),
      centro, botonCasa()),
    lados[0]);
  return { elemento, lados, centro };
}

/**
 * Los dos responden a la vez, cada uno en su mitad. Nadie ve la respuesta del
 * otro hasta que ambos eligieron.
 *  - titulo:    texto que ambos leen
 *  - opciones:  [{ id, texto }]
 *  - alListo([idJugador0, idJugador1])
 */
export function elegirALaVez({ jugadores, titulo, antetitulo, opciones, progreso, alTocar, alListo }) {
  const mitades = crearMitades({ jugadores });
  const elegido = [null, null];
  const botones = [0, 1].map((i) => opciones.map((o) => crear('button.boton.opcion-mitad', {
    type: 'button',
    onclick: () => {
      if (elegido[i] !== null) return;
      elegido[i] = o.id;
      alTocar?.();
      mitades.lados[i].classList.add('listo');
      botones[i].forEach((b) => { b.disabled = true; });
      estados[i].textContent = 'Listo. Falta tu pareja…';
      if (elegido.every((e) => e !== null)) {
        [0, 1].forEach((k) => {
          mitades.lados[k].classList.remove('listo');
          mitades.lados[k].classList.add('revelado');
          estados[k].textContent = `${jugadores[1 - k].nombre}: ${opciones.find((x) => x.id === elegido[1 - k]).texto}`;
          botones[k].forEach((b, n) => b.setAttribute('aria-pressed', String(opciones[n].id === elegido[k])));
        });
        alListo(elegido, mitades);
      }
    },
  }, o.texto)));
  const estados = [0, 1].map(() => crear('p.mitad-estado', { role: 'status' }));
  mitades.lados.forEach((lado, i) => lado.append(
    crear('p.mitad-nombre', {}, `${jugadores[i].avatar} ${jugadores[i].nombre}`),
    crear('div.mitad-texto', {}, antetitulo && crear('span', {}, antetitulo), crear('p', {}, titulo)),
    crear('div.mitad-opciones', {}, botones[i]),
    estados[i]));
  mitades.centro.textContent = progreso ?? '';
  return mitades;
}
