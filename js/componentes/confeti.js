// Lluvia de confeti sobre toda la pantalla. Se limpia sola.
import { crear, sinMovimiento, alAzar } from '../nucleo/dom.js';

const COLORES = ['#ff3d81', '#ff8a2b', '#ffd23f', '#a855ff', '#b8f23c', '#fff6ec'];

/** Corta el confeti al cambiar de pantalla. */
export const quitarConfeti = () => document.querySelectorAll('.confeti').forEach((c) => c.remove());

export function lanzarConfeti(cantidad = 130) {
  if (sinMovimiento()) return;
  const lienzo = crear('canvas.confeti', { 'aria-hidden': 'true' });
  document.body.append(lienzo);
  const ctx = lienzo.getContext('2d');
  const escala = Math.min(devicePixelRatio || 1, 2);
  const ancho = innerWidth, alto = innerHeight;
  lienzo.width = ancho * escala;
  lienzo.height = alto * escala;
  ctx.scale(escala, escala);

  // Dos cañones, uno en cada esquina inferior: uno por jugador.
  const piezas = Array.from({ length: cantidad }, (_, i) => {
    const lado = i % 2;
    const fuerza = 0.55 + Math.random() * 0.6;
    return {
      x: lado ? ancho : 0, y: alto * 0.85,
      vx: (lado ? -1 : 1) * Math.random() * ancho * 0.9 * fuerza,
      vy: -alto * 1.15 * fuerza,
      giro: Math.random() * 6, vGiro: (Math.random() - 0.5) * 14,
      an: 6 + Math.random() * 7, al: 9 + Math.random() * 9,
      color: alAzar(COLORES),
    };
  });

  const inicio = performance.now();
  let previo = inicio;
  (function cuadro(ahora) {
    const dt = Math.min(Math.max(ahora - previo, 0) / 1000, 0.05);
    previo = ahora;
    ctx.clearRect(0, 0, ancho, alto);
    for (const p of piezas) {
      p.vy += alto * 1.3 * dt;
      p.vx *= 1 - 0.9 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vGiro * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.giro);
      ctx.scale(1, Math.cos(p.giro * 1.7)); // simula el papelito girando en 3D
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.an / 2, -p.al / 2, p.an, p.al);
      ctx.restore();
    }
    if (!lienzo.isConnected) return;
    if (ahora - inicio < 3800) requestAnimationFrame(cuadro);
    else lienzo.remove();
  })(inicio);
}
