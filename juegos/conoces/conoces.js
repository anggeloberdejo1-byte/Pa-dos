// 🕵️ ¿QUÉ TANTO ME CONOCES?: uno responde en secreto y el otro adivina.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { tapa } from '../../js/componentes/tapa.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

/** Lista de opciones; alElegir recibe el índice. */
function listaOpciones(opciones, alElegir) {
  return crear('div.respuestas', {}, opciones.map((o, i) => crear('button.boton.respuesta', {
    type: 'button', onclick: () => alElegir(i),
  }, o)));
}

function jugarRonda(ctx) {
  const { contenedor, jugadores, actor, partida, carta = partida.mazo.sacar() } = ctx;
  const yo = jugadores[actor];
  const otro = jugadores[1 - actor];
  const [frase, ...opciones] = carta.partes;

  ctx.fase();
  tapa(contenedor, {
    jugador: yo, indice: actor, boton: 'Responder en secreto',
    mensaje: `Responde con la verdad sobre ti. ${otro.nombre} no puede mirar.`,
    extra: crear('p.partida-ronda', {}, `Pregunta ${ctx.progreso}`),
    alListo: () => ctx.fase(...ctx.cabecera(false),
      crear('p.turno-de', {}, `${yo.nombre}, completa la frase`),
      crear('p.enunciado', {}, frase),
      listaOpciones(opciones, (secreta) => { sonido.toque(); adivinar(secreta); })),
  });

  function adivinar(secreta) {
    ctx.fase();
    tapa(contenedor, {
      jugador: otro, indice: 1 - actor, boton: 'Adivinar',
      mensaje: `${yo.nombre} ya respondió. ¿Sabes qué eligió?`,
      alListo: () => ctx.fase(...ctx.cabecera(false),
        crear('p.turno-de', {}, `${yo.nombre} dice:`),
        crear('p.enunciado', {}, frase),
        listaOpciones(opciones, (intento) => revelar(secreta, intento))),
    });
  }

  function revelar(secreta, intento) {
    const bien = secreta === intento;
    if (bien) { partida.puntos[1 - actor]++; sonido.acierto(); } else sonido.pasar();
    ctx.fase(...ctx.cabecera(),
      crear('div.partida-resumen', {}, crear('h1.titular', { role: 'status' }, bien ? '¡Me conoces!' : '¡Casi!')),
      crear('p.enunciado', {}, frase),
      crear('div.respuestas', {}, opciones.map((o, i) => crear(
        `button.boton.respuesta${i === secreta ? '.bien' : i === intento ? '.mal' : ''}`, { type: 'button', disabled: true },
        i === secreta ? `${o} ✓` : o))),
      crear('button.boton.boton-principal.al-fondo', { type: 'button', onclick: ctx.seguir }, 'Seguir'));
  }
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { modo: 'duelo', rondas: 5, niveles: ['suave', 'romantico'], categorias: ['gustos', 'personalidad', 'vida', 'situaciones'] },
  elegirModo: true,
  reglas: [
    'Uno responde en secreto una pregunta sobre sí mismo.',
    'Pasan el teléfono y la otra persona adivina qué eligió.',
    'Cada acierto es 1 punto para quien adivina. Luego cambian.',
  ],
  rondas: [3, 5, 10], ayudaRondas: 'Preguntas por persona',
  necesita: (c) => c.rondas * 2,
  total: (p) => p.rondas * 2,
  pregunta: '¿Quién responde primero?',
  unidad: ['acierto', 'aciertos'],
  jugarRonda,
});
