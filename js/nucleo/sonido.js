// Sonidos sintetizados con Web Audio (sin archivos) y vibración.
import { leer, guardar } from './almacen.js';

let contexto = null;
let silenciado = leer('silencio', false);

// Los navegadores solo permiten audio después de un toque.
function despertar() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  contexto ??= new Audio();
  if (contexto.state !== 'running') contexto.resume().catch(() => {});
}
addEventListener('pointerdown', despertar, { passive: true });
addEventListener('keydown', despertar);

function nota(frecuencia, inicio, duracion, { tipo = 'triangle', volumen = 0.2, hasta } = {}) {
  if (silenciado || contexto?.state !== 'running') return;
  const t = contexto.currentTime + inicio;
  const osc = contexto.createOscillator();
  const vol = contexto.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(frecuencia, t);
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + duracion);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(volumen, t + 0.012);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  osc.connect(vol).connect(contexto.destination);
  osc.start(t);
  osc.stop(t + duracion + 0.03);
}

function vibrar(patron) {
  if (!silenciado) navigator.vibrate?.(patron);
}

export const sonido = {
  toque: () => nota(420, 0, 0.06, { volumen: 0.08 }),
  voltear: () => nota(260, 0, 0.12, { hasta: 620, volumen: 0.1 }),
  acierto: () => { nota(660, 0, 0.11); nota(990, 0.08, 0.2); vibrar(40); },
  pasar: () => { nota(330, 0, 0.16, { hasta: 190, volumen: 0.14 }); vibrar(20); },
  cuenta: () => { nota(520, 0, 0.14); vibrar(25); },
  ya: () => { nota(1040, 0, 0.32); vibrar(80); },
  tic: () => nota(1250, 0, 0.045, { tipo: 'square', volumen: 0.05 }),
  apuro: () => { nota(880, 0, 0.09, { tipo: 'square', volumen: 0.09 }); vibrar(30); },
  final: () => {
    [0, 0.2, 0.4].forEach((t) => nota(250, t, 0.17, { tipo: 'sawtooth', volumen: 0.14 }));
    nota(170, 0.6, 0.5, { tipo: 'sawtooth', volumen: 0.16 });
    vibrar([120, 60, 120, 60, 260]);
  },
  ganar: () => {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => nota(f, i * 0.12, 0.24));
    vibrar([60, 40, 60, 40, 60, 40, 200]);
  },
};

export const estaSilenciado = () => silenciado;
export function alternarSilencio() {
  silenciado = !silenciado;
  guardar('silencio', silenciado);
  if (silenciado) navigator.vibrate?.(0);
  else sonido.acierto();
  return silenciado;
}
