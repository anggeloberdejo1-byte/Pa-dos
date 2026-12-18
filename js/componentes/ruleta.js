// Ruleta animada reutilizable.
import { crear, sinMovimiento } from '../nucleo/dom.js';
import { sonido } from '../nucleo/sonido.js';

const COLORES = ['#ff3d81', '#ff8a2b', '#8b3dff', '#ffd23f', '#e0348f', '#ff6a3d'];

/**
 * crearRuleta({ opciones, colores }) — opciones: lista de textos cortos.
 * girar() devuelve una promesa con el índice ganador.
 */
export function crearRuleta({ opciones, colores = COLORES }) {
  const n = opciones.length;
  const angulo = 360 / n;
  const TAM = 600, R = TAM / 2;
  const lienzo = crear('canvas.ruleta-disco', { width: TAM, height: TAM });
  const elemento = crear('div.ruleta', {
    role: 'img', 'aria-label': `Ruleta con: ${[...new Set(opciones)].join(', ')}`,
  }, crear('div.ruleta-marco', {}, lienzo), crear('div.ruleta-flecha'), crear('div.ruleta-centro'));

  function dibujar() {
    const ctx = lienzo.getContext('2d');
    ctx.clearRect(0, 0, TAM, TAM);
    opciones.forEach((texto, i) => {
      // El gajo 0 arranca arriba y avanzan en sentido horario.
      const desde = ((i * angulo - 90) * Math.PI) / 180;
      const hasta = desde + (angulo * Math.PI) / 180;
      const color = colores[i % colores.length];
      ctx.beginPath();
      ctx.moveTo(R, R);
      ctx.arc(R, R, R - 4, desde, hasta);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.translate(R, R);
      ctx.rotate((desde + hasta) / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#22082e';
      let tam = 44;
      do { ctx.font = `800 ${tam}px "Baloo 2", system-ui`; tam -= 2; }
      while (tam > 16 && ctx.measureText(texto).width > R - 150);
      ctx.fillText(texto, R - 72, 4);
      ctx.restore();
    });
  }
  dibujar();
  document.fonts?.ready.then(dibujar); // redibuja con la tipografía ya cargada

  let acumulado = 0;
  return {
    elemento,
    async girar() {
      const ganador = Math.floor(Math.random() * n);
      const dentro = (0.2 + Math.random() * 0.6) * angulo; // nunca cae en la raya
      const destino = 360 - (ganador * angulo + dentro);
      const desde = acumulado;
      acumulado = desde + 360 * 5 + ((destino - (desde % 360)) + 360) % 360;
      const duracion = sinMovimiento() ? 10 : 3200;

      const animacion = lienzo.animate(
        [{ transform: `rotate(${desde}deg)` }, { transform: `rotate(${acumulado}deg)` }],
        { duration: duracion, easing: 'cubic-bezier(.12,.75,.16,1)', fill: 'forwards' });
      // Tictac que se va frenando junto con la ruleta.
      const tics = [];
      if (duracion > 100) for (let i = 0; i < 22; i++) tics.push(setTimeout(sonido.tic, 2700 * (i / 22) ** 2));
      try { await animacion.finished; } catch { tics.forEach(clearTimeout); return null; }
      return ganador;
    },
  };
}
