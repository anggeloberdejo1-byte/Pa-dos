// Sonidos sintetizados con Web Audio (sin archivos) y vibración.
// La paleta es percusión latina: conga, tambora, clave, güira, campana y metales.
import { leer, guardar } from './almacen.js';

let contexto = null;
let salida = null;
let silenciado = leer('silencio', false);

// ---------- Mezcla: todo pasa por un compresor y un poco de eco de sala ----------
export function crearSalida(c) {
  const entrada = c.createGain();
  const compresor = c.createDynamicsCompressor();
  compresor.threshold.value = -16;
  compresor.ratio.value = 5;
  const volumen = c.createGain();
  volumen.gain.value = 0.8;

  const largo = Math.floor(c.sampleRate * 0.7);
  const sala = c.createBuffer(2, largo, c.sampleRate);
  for (let canal = 0; canal < 2; canal++) {
    const d = sala.getChannelData(canal);
    for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / largo) ** 3;
  }
  const eco = c.createConvolver();
  eco.buffer = sala;
  const nivelEco = c.createGain();
  nivelEco.gain.value = 0.16;

  entrada.connect(compresor);
  entrada.connect(eco).connect(nivelEco).connect(compresor);
  compresor.connect(volumen).connect(c.destination);

  const ruido = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const r = ruido.getChannelData(0);
  for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
  return { c, entrada, ruido };
}

// ---------- Instrumentos: (s = salida, t = segundo en que suena) ----------
function envolvente(s, t, volumen, duracion, ataque = 0.003) {
  const g = s.c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volumen, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  g.connect(s.entrada);
  return g;
}
function tono(s, t, { f, hasta, caida = 0.05, dur, vol, tipo = 'sine', ataque }) {
  const o = s.c.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(f, t);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + caida);
  o.connect(envolvente(s, t, vol, dur, ataque));
  o.start(t);
  o.stop(t + dur + 0.02);
}
function soplo(s, t, { f, hasta, q = 1, dur, vol, ataque, filtro = 'bandpass' }) {
  const n = s.c.createBufferSource();
  n.buffer = s.ruido;
  n.loop = true;
  const b = s.c.createBiquadFilter();
  b.type = filtro;
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  if (hasta) b.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  n.connect(b).connect(envolvente(s, t, vol, dur, ataque));
  n.start(t, Math.random() * 0.5);
  n.stop(t + dur + 0.02);
}
const conga = (s, t, f = 210, vol = 0.6) => {
  tono(s, t, { f: f * 1.55, hasta: f, caida: 0.035, dur: 0.26, vol });
  soplo(s, t, { f: 1500, q: 0.8, dur: 0.03, vol: vol * 0.5 });
};
const tambora = (s, t, vol = 0.7) => {
  tono(s, t, { f: 150, hasta: 72, caida: 0.07, dur: 0.32, vol });
  soplo(s, t, { f: 500, q: 0.7, dur: 0.04, vol: vol * 0.4 });
};
const clave = (s, t, f = 2350, vol = 0.3) => {
  tono(s, t, { f, dur: 0.07, vol });
  tono(s, t, { f: f * 1.51, dur: 0.035, vol: vol * 0.4 });
};
const guira = (s, t, vol = 0.14, dur = 0.06) => soplo(s, t, { f: 6800, q: 1.4, dur, vol, ataque: dur * 0.4 });
const cencerro = (s, t, vol = 0.16) => {
  tono(s, t, { f: 562, dur: 0.16, vol, tipo: 'square' });
  tono(s, t, { f: 845, dur: 0.12, vol: vol * 0.8, tipo: 'square' });
};
const marimba = (s, t, f, vol = 0.34) => {
  tono(s, t, { f, dur: 0.42, vol });
  tono(s, t, { f: f * 3.93, dur: 0.09, vol: vol * 0.35 });
};
const campanita = (s, t, f, vol = 0.16) => {
  tono(s, t, { f, dur: 0.9, vol });
  tono(s, t, { f: f * 2.76, dur: 0.45, vol: vol * 0.4 });
  tono(s, t, { f: f * 5.4, dur: 0.2, vol: vol * 0.2 });
};
/** Sección de metales: sierras desafinadas con un filtro que se abre. */
function metales(s, t, notas, dur = 0.2, vol = 0.13, caida) {
  for (const f of [notas].flat()) {
    const filtro = s.c.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.value = 2;
    filtro.frequency.setValueAtTime(f * 1.5, t);
    filtro.frequency.exponentialRampToValueAtTime(f * 7, t + 0.04);
    filtro.frequency.exponentialRampToValueAtTime(f * 2.5, t + dur);
    const g = s.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.018);
    g.gain.setValueAtTime(vol, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filtro.connect(g).connect(s.entrada);
    for (const desafine of [-7, 6]) {
      const o = s.c.createOscillator();
      o.type = 'sawtooth';
      o.detune.value = desafine;
      o.frequency.setValueAtTime(f, t);
      if (caida) o.frequency.linearRampToValueAtTime(f * caida, t + dur);
      o.connect(filtro);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }
}

// ---------- Efectos ----------
const DO = 523.25, MI = 659.25, SOL = 783.99, LA = 880, DO2 = 1046.5, MI2 = 1318.5, SOL2 = 1568;

export const EFECTOS = {
  toque: (s, t) => clave(s, t, 1900, 0.5),
  voltear: (s, t) => soplo(s, t, { f: 700, hasta: 4200, q: 1.1, dur: 0.2, vol: 0.6, ataque: 0.09 }),
  acierto: (s, t) => {
    conga(s, t, 260, 0.4);
    marimba(s, t, SOL); marimba(s, t + 0.08, DO2); marimba(s, t + 0.16, MI2);
    cencerro(s, t + 0.16, 0.07);
  },
  dorada: (s, t) => [DO2, MI2, SOL2, DO2 * 2, MI2 * 2].forEach((f, i) => campanita(s, t + i * 0.07, f)),
  pasar: (s, t) => {
    guira(s, t, 0.16, 0.13);
    conga(s, t + 0.06, 200, 0.45); conga(s, t + 0.18, 140, 0.5);
  },
  cuenta: (s, t) => { conga(s, t, 230, 1); clave(s, t, 2350, 0.6); },
  ya: (s, t) => { metales(s, t, [DO, MI, SOL], 0.42); tambora(s, t); cencerro(s, t, 0.12); },
  tic: (s, t) => clave(s, t, 2350, 0.55),
  apuro: (s, t) => { clave(s, t, 2750, 0.8); conga(s, t, 170, 0.7); conga(s, t + 0.16, 170, 0.28); },
  final: (s, t) => {
    // "Uah, uah, uaaah" de trompetas
    metales(s, t, [392, 494], 0.2, 0.15, 0.97);
    metales(s, t + 0.24, [370, 466], 0.2, 0.15, 0.97);
    metales(s, t + 0.48, [349, 440], 0.75, 0.16, 0.84);
    tambora(s, t); tambora(s, t + 0.24); tambora(s, t + 0.48, 0.9);
  },
  ganar: (s, t) => {
    // Remate de merengue: güira corrida, tambora y metales
    const c = 0.105; // semicorchea
    for (let i = 0; i < 16; i++) guira(s, t + i * c, i % 4 === 0 ? 0.16 : 0.08);
    [0, 4, 8, 10, 12, 14].forEach((i) => tambora(s, t + i * c, 0.5));
    [2, 6, 11, 13, 15].forEach((i) => conga(s, t + i * c, 290, 0.32));
    [[0, DO], [2, MI], [4, SOL], [6, DO2], [8, LA], [10, SOL], [12, LA]].forEach(([i, f]) => metales(s, t + i * c, [f, f / 2], 0.16));
    metales(s, t + 16 * c, [DO, MI, SOL, DO2], 0.75, 0.11);
    tambora(s, t + 16 * c, 0.9);
    [DO2, MI2, SOL2, DO2 * 2].forEach((f, i) => campanita(s, t + 16 * c + i * 0.06, f, 0.1));
  },
};

const VIBRACIONES = {
  acierto: 40, dorada: [30, 40, 30, 40, 90], pasar: 20, cuenta: 25, ya: 80, apuro: 30,
  final: [120, 60, 120, 60, 260], ganar: [60, 40, 60, 40, 60, 40, 200],
};

// Los navegadores solo permiten audio después de un toque.
function despertar() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (!contexto) { contexto = new Audio(); salida = crearSalida(contexto); }
  if (contexto.state !== 'running') contexto.resume().catch(() => {});
}
addEventListener('pointerdown', despertar, { passive: true });
addEventListener('pointerup', despertar, { passive: true });
addEventListener('keydown', despertar);

/** sonido.acierto(), sonido.final(), etc. */
export const sonido = Object.fromEntries(Object.entries(EFECTOS).map(([nombre, efecto]) => [nombre, () => {
  if (silenciado) return;
  if (contexto?.state === 'running') efecto(salida, contexto.currentTime + 0.005);
  if (VIBRACIONES[nombre]) navigator.vibrate?.(VIBRACIONES[nombre]);
}]));

export const estaSilenciado = () => silenciado;
export function alternarSilencio() {
  silenciado = !silenciado;
  guardar('silencio', silenciado);
  if (silenciado) navigator.vibrate?.(0);
  else sonido.acierto();
  return silenciado;
}
