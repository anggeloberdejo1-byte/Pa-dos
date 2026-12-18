// Tarjeta que se voltea en 3D.
import { crear } from '../nucleo/dom.js';
import { sonido } from '../nucleo/sonido.js';

/**
 * crearTarjeta({ frente, dorso }) — frente y dorso son nodos.
 * Empieza boca abajo. Devuelve { elemento, voltear(), salir(direccion) }.
 */
export function crearTarjeta({ frente, dorso }) {
  const caraFrente = crear('div.tarjeta-cara.tarjeta-frente', {}, frente);
  const caraDorso = crear('div.tarjeta-cara.tarjeta-dorso', { 'aria-hidden': 'true' }, dorso);
  const interior = crear('div.tarjeta-interior', {}, caraDorso, caraFrente);
  const elemento = crear('div.tarjeta', {}, interior);
  return {
    elemento,
    voltear() {
      void elemento.offsetWidth; // asegura que la animación arranque
      elemento.classList.add('volteada');
      sonido.voltear();
    },
    /** direccion: 'arriba' (acierto) o 'lado' (pasar). */
    salir(direccion) {
      elemento.classList.add(`sale-${direccion}`);
      elemento.setAttribute('aria-hidden', 'true');
      setTimeout(() => elemento.remove(), 320);
    },
  };
}

/**
 * Tamaño de letra (en px) para que un texto llene la tarjeta sin cortarse.
 * Considera la palabra más larga y el largo total.
 */
export function tamanoTexto(texto, ancho) {
  const masLarga = Math.max(...texto.split(/\s+/).map((p) => p.length));
  const porPalabra = ancho / (masLarga * 0.6);
  const porLargo = ancho / Math.sqrt(texto.length * 1.15);
  return Math.round(Math.max(20, Math.min(62, porPalabra, porLargo)));
}
