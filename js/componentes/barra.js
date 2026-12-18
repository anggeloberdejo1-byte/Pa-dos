// Barra superior: volver, título y botón para silenciar.
import { crear } from '../nucleo/dom.js';
import { volver } from '../nucleo/navegacion.js';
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

export function crearBarra(titulo, { extra } = {}) {
  return crear('header.barra', {},
    crear('button.boton-icono', { type: 'button', 'aria-label': 'Volver', onclick: volver }, '←'),
    titulo instanceof Node ? titulo : crear('h1.barra-titulo', {}, titulo),
    extra, botonSilencio());
}
