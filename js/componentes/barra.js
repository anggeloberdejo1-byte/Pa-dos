// Barra superior: volver, título y botón para silenciar.
import { crear } from '../nucleo/dom.js';
import { volver, irACasa } from '../nucleo/navegacion.js';
import { estaSilenciado, alternarSilencio } from '../nucleo/sonido.js';

export function botonSilencio() {
  const boton = crear('button.boton-icono', {
    type: 'button', 'aria-label': 'Silenciar sonidos y vibración',
    onclick: () => { alternarSilencio(); pintar(); },
  });
  function pintar() {
    boton.textContent = estaSilenciado() ? '🔇' : '🔊';
    boton.setAttribute('aria-pressed', String(estaSilenciado()));
  }
  pintar();
  return boton;
}

/** Botón 🏠 para salir del juego al menú principal. */
export const botonCasa = () => crear('button.boton-icono.boton-casa', {
  type: 'button', 'aria-label': 'Ir al inicio', onclick: irACasa,
}, '🏠');

export function crearBarra(titulo, { extra, casa = false } = {}) {
  return crear('header.barra', {},
    crear('button.boton-icono', { type: 'button', 'aria-label': 'Volver', onclick: volver }, '←'),
    titulo instanceof Node ? titulo : crear('h1.barra-titulo', {}, titulo),
    extra, casa && botonCasa(), botonSilencio());
}
