// ⚡ DUELO DE REFLEJOS: cada quien en su mitad; gana quien toque primero… sin adelantarse.
import { crear, alAzar, mezclar } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearMitades } from '../../js/componentes/mitades.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

const ESPERA_MIN = 1500, ESPERA_MAX = 5000;  // ms antes de la señal
const CADA_EMOJI = 850;                      // ms que dura cada emoji en pantalla
const AVISO_EMOJI = 2000;                    // ms para memorizar el emoji que toca

function jugarRonda(ctx) {
  const { partida, jugadores, escenario } = ctx;
  const esEmoji = partida.prueba === 'emoji';
  const objetivo = esEmoji ? partida.mazo.sacar()?.texto ?? alAzar(ctx.contenido.cartas).texto : null;
  const otros = esEmoji && mezclar(ctx.contenido.cartas.map((c) => c.texto).filter((t) => t !== objetivo));
  let estado = 'listos'; // listos → espera → ya → fin
  let reloj = null, desde = 0;

  const mitades = crearMitades({ jugadores });
  mitades.elemento.classList.add('reflejos');
  mitades.elemento.dataset.prueba = partida.prueba;
  const mensajes = mitades.lados.map((lado, i) => {
    const mensaje = crear('p.reflejos-mensaje');
    lado.append(
      crear('p.mitad-nombre', {}, `${jugadores[i].avatar} ${jugadores[i].nombre} · ${partida.puntos[i]}`),
      mensaje, crear('p.mitad-estado'));
    lado.addEventListener('pointerdown', () => tocar(i));
    return mensaje;
  });
  const decir = (texto, clase = '') => mensajes.forEach((m) => { m.textContent = texto; m.className = `reflejos-mensaje ${clase}`; });
  const despues = (ms, f) => { clearTimeout(reloj); reloj = setTimeout(f, ms); };
  const pintar = (nuevo) => { estado = nuevo; mitades.elemento.dataset.estado = nuevo; };
  const botonCentro = (texto, alTocar) => mitades.centro.replaceChildren(
    crear('button.boton.boton-principal', { type: 'button', onclick: alTocar }, texto));

  function listos() {
    clearTimeout(reloj);
    pintar('listos');
    decir(esEmoji ? 'Pon el dedo cerca. Vas a tocar solo cuando salga un emoji.' : 'Pon el dedo cerca, pero no toques hasta la señal.');
    botonCentro('¡Listos!', empezar);
  }
  function empezar() {
    sonido.toque();
    mitades.centro.textContent = `Gana quien llegue a ${partida.meta}`;
    if (!esEmoji) {
      pintar('espera');
      decir('Espera…');
      despues(ESPERA_MIN + Math.random() * (ESPERA_MAX - ESPERA_MIN), senal);
      return;
    }
    pintar('aviso');
    decir(`Toca cuando salga ${objetivo}`);
    despues(AVISO_EMOJI, () => siguienteEmoji(2 + Math.floor(Math.random() * 6)));
  }
  function senal() {
    pintar('ya');
    decir(esEmoji ? objetivo : '¡YA!', 'enorme');
    desde = performance.now();
    if (!esEmoji) sonido.ya();
  }
  /** Muestra emojis cualquiera y, cuando `faltan` llega a 0, el bueno. */
  function siguienteEmoji(faltan) {
    if (faltan === 0) {
      senal();
      // Si nadie lo tocó, sigue la ronda y vuelve a salir más adelante.
      despues(CADA_EMOJI * 1.6, () => siguienteEmoji(1 + Math.floor(Math.random() * 5)));
      return;
    }
    pintar('espera');
    otros.push(otros.shift());
    decir(otros[0], 'enorme');
    despues(CADA_EMOJI, () => siguienteEmoji(faltan - 1));
  }

  function tocar(i) {
    if (estado !== 'espera' && estado !== 'ya') return;
    const bien = estado === 'ya';
    const gana = bien ? i : 1 - i;
    const ms = Math.round(performance.now() - desde);
    clearTimeout(reloj);
    pintar('fin');
    partida.puntos[gana]++;
    if (bien) partida.mejor = Math.min(partida.mejor, ms);
    if (bien) sonido.acierto(); else sonido.final();
    mitades.lados[gana].classList.add('gana');
    decir('');
    mensajes[gana].textContent = bien ? `¡Tuyo! ${ms} ms` : '¡Punto para ti!';
    mensajes[1 - gana].textContent = bien ? 'Te ganaron…' : '¡Te adelantaste!';
    mitades.lados.forEach((lado, k) => { lado.firstChild.textContent = `${jugadores[k].avatar} ${jugadores[k].nombre} · ${partida.puntos[k]}`; });
    botonCentro(partida.puntos[gana] >= partida.meta ? 'Ver quién ganó' : 'Otra', ctx.seguir);
  }

  ctx.fase(mitades.elemento);
  escenario.limpiar = () => { clearTimeout(reloj); estado = 'fin'; };
  escenario.pausar = () => { if (estado !== 'fin') listos(); };
  if (partida.turno === 0) listos(); else empezar();
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { prueba: 'senal', meta: 5, niveles: ['suave', 'romantico'] },
  modo: 'duelo',
  niveles: null,
  elegirCategorias: false,
  opciones: [
    {
      clave: 'prueba', titulo: 'Prueba',
      opciones: [
        { id: 'senal', nombre: 'La señal', emoji: '🚦', detalle: 'Toca cuando diga ¡YA!' },
        { id: 'emoji', nombre: 'El emoji', emoji: '🎯', detalle: 'Toca solo el correcto' },
      ],
    },
    { clave: 'meta', titulo: 'Gana quien llegue a', opciones: [3, 5, 10].map((n) => ({ id: n, nombre: String(n) })) },
  ],
  reglas: [
    'Pongan el teléfono entre los dos: cada uno tiene su mitad de la pantalla.',
    'La señal: cuando la pantalla diga ¡YA!, toca tu mitad antes que tu pareja.',
    'El emoji: memoriza el que sale al principio y toca solo cuando vuelva a aparecer.',
    'Si te adelantas, el punto es para tu pareja.',
  ],
  nombreCartas: 'emojis',
  total: () => Infinity,
  preparar: (p) => { p.mejor = Infinity; },
  terminado: (p) => Math.max(...p.puntos) >= p.meta,
  extraFinal: (p) => Number.isFinite(p.mejor) && crear('p.frase', {}, `⚡ Reflejo más rápido: ${p.mejor} milésimas de segundo`),
  jugarRonda,
});
