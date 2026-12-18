// 🃏 MEMORIA DE PAREJA: encontrar las parejas, con emojis o con fotos propias.
import { crear, emoji, mezclar } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearBarra } from '../../js/componentes/barra.js';
import { crearPuntaje } from '../../js/componentes/puntaje.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';
import { leerFotos, pantallaFotos } from './fotos.js';

const VER_FALLO = 1100; // ms que se quedan a la vista dos cartas distintas

/** Toda la partida es una sola "ronda": un tablero. */
function jugarRonda(ctx) {
  const { partida, jugadores, escenario } = ctx;
  const parejas = partida.tamano / 2;
  const fotos = partida.dibujos === 'fotos' ? mezclar(leerFotos()).slice(0, parejas) : [];
  // Si faltan fotos, se completa con emojis.
  const figuras = [
    ...fotos.map((foto) => ({ foto })),
    ...Array.from({ length: parejas - fotos.length }, () => ({ texto: partida.mazo.sacar().texto })),
  ];
  let turno = partida.primero;
  let abiertas = [];
  let encontradas = 0;
  let reloj = null;

  const cabeza = crear('div');
  const aviso = crear('p.turno-de', { role: 'status' });
  const cartas = mezclar(figuras.flatMap((f, pareja) => [0, 1].map(() => ({ ...f, pareja })))).map((c, i) => {
    const frente = c.foto ? crear('img', { src: c.foto, alt: '' }) : emoji(c.texto);
    const boton = crear('button.memo', { type: 'button', 'aria-label': `Carta ${i + 1}`, onclick: () => voltear(carta) },
      crear('span.memo-dentro', {}, crear('span.memo-dorso'), crear('span.memo-frente', {}, frente)));
    const carta = { ...c, boton };
    return carta;
  });

  function pintarTurno(texto) {
    cabeza.replaceChildren(crearPuntaje({ jugadores, puntos: partida.puntos, activo: turno }));
    aviso.textContent = texto ?? `Juega ${jugadores[turno].nombre}`;
  }
  function voltear(carta) {
    if (abiertas.length === 2 || carta.boton.classList.contains('abierta')) return;
    carta.boton.classList.add('abierta');
    carta.boton.setAttribute('aria-label', carta.texto ?? `Foto ${carta.pareja + 1}`);
    sonido.voltear();
    abiertas.push(carta);
    if (abiertas.length < 2) return;

    const [a, b] = abiertas;
    if (a.pareja === b.pareja) {
      abiertas = [];
      encontradas++;
      partida.puntos[turno]++;
      [a, b].forEach((c) => { c.boton.classList.add(`de-${turno}`); c.boton.disabled = true; });
      sonido.acierto();
      pintarTurno(`¡Pareja! Sigue ${jugadores[turno].nombre}`);
      if (encontradas === parejas) reloj = setTimeout(ctx.seguir, 1200);
    } else {
      reloj = setTimeout(() => {
        abiertas.forEach((c, i) => {
          c.boton.classList.remove('abierta');
          c.boton.setAttribute('aria-label', `Carta ${cartas.indexOf(abiertas[i]) + 1}`);
        });
        abiertas = [];
        turno = 1 - turno;
        sonido.pasar();
        pintarTurno();
      }, VER_FALLO);
    }
  }

  pintarTurno();
  ctx.fase(
    crearBarra('', { casa: true }), cabeza, aviso,
    crear('div.memo-tablero', { estilo: { '--columnas': partida.tamano === 12 ? '3' : '4' } }, cartas.map((c) => c.boton)));
  escenario.limpiar = () => clearTimeout(reloj);
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { dibujos: 'emojis', tamano: 16, niveles: ['suave', 'romantico'] },
  modo: 'duelo',
  niveles: null,
  opciones: [
    {
      clave: 'dibujos', titulo: 'Jugar con',
      opciones: [
        { id: 'emojis', nombre: 'Emojis', emoji: '😍', detalle: 'Listo para jugar' },
        { id: 'fotos', nombre: 'Fotos nuestras', emoji: '📷', detalle: 'Las que ustedes pongan' },
      ],
    },
    { clave: 'tamano', titulo: 'Cartas en la mesa', opciones: [12, 16, 20, 24].map((n) => ({ id: n, nombre: String(n) })) },
  ],
  reglas: [
    'En tu turno volteas dos cartas.',
    'Si son iguales, ganas 1 punto y sigues jugando. Si no, le toca a tu pareja.',
    'Con fotos nuestras: si no alcanzan para el tablero, se completa con emojis.',
  ],
  nombreCartas: 'emojis',
  necesita: (c) => c.tamano / 2,
  total: () => 1,
  pregunta: '¿Quién empieza?',
  unidad: ['pareja', 'parejas'],
  nodoExtra: ({ escenario, configurar }) => {
    const n = leerFotos().length;
    return crear('button.bloque-extra', {
      type: 'button',
      onclick: () => { escenario.fase(...pantallaFotos({ alTerminar: configurar })); escenario.volver = configurar; },
    }, emoji('📷'),
    crear('span', {}, crear('strong', {}, 'Nuestras fotos'), n ? `${n} ${n === 1 ? 'foto guardada' : 'fotos guardadas'} en este teléfono` : 'Agreguen fotos de los dos para jugar con ellas'),
    crear('span', { 'aria-hidden': 'true' }, '✏️'));
  },
  jugarRonda,
});
