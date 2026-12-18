// 🧠 TRIVIA: preguntas con cuatro opciones y contra reloj.
import { crear, emoji, mezclar } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearEscenaTurno } from '../../js/componentes/partida.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

function jugarRonda(ctx) {
  const { partida, jugadores, actor, escenario } = ctx;
  const { partes, categoria } = partida.mazo.sacar();
  const [pregunta, correcta, ...malas] = partes;

  ctx.fase(...ctx.cabecera(),
    crear('div.enunciado', {}, crear('h1.titular', {}, jugadores[actor].nombre),
      `Te toca una de ${categoria.nombre} ${categoria.emoji}`),
    crear('button.boton.boton-principal.al-fondo', { type: 'button', onclick: preguntar }, 'Ver la pregunta'));

  function preguntar() {
    let respondida = false;
    const resultado = crear('p.trivia-resultado', { role: 'status' });
    const seguir = crear('button.boton.boton-claro', { type: 'button', hidden: true, onclick: ctx.seguir }, 'Seguir');
    const botones = mezclar([correcta, ...malas]).map((texto) => ({
      texto, nodo: crear('button.boton.respuesta', { type: 'button', onclick: () => responder(texto) }, texto),
    }));
    const escena = crearEscenaTurno({
      segundos: partida.segundos,
      insignia: crear('span.turno-aciertos', { 'aria-label': 'Puntos' }, String(partida.puntos[actor])),
      cuerpo: crear('div.trivia', {},
        crear('p.trivia-categoria', {}, emoji(categoria.emoji), categoria.nombre),
        crear('p.enunciado', {}, pregunta),
        crear('div.respuestas', {}, botones.map((b) => b.nodo))),
      pie: [crear('div.trivia-pie', {}, resultado, seguir)],
      notaPausa: 'La pregunta está tapada. Sin buscar la respuesta, ¿eh?',
      alTerminar: () => responder(null),
    });

    function responder(texto) {
      if (respondida || (texto !== null && !escena.corriendo)) return;
      respondida = true;
      escena.detener();
      escenario.pausar = null;
      const bien = texto === correcta;
      botones.forEach((b) => {
        b.nodo.disabled = true;
        if (b.texto === correcta) b.nodo.classList.add('bien');
        else if (b.texto === texto) b.nodo.classList.add('mal');
      });
      if (bien) { partida.puntos[actor]++; sonido.acierto(); } else if (texto !== null) sonido.pasar();
      resultado.textContent = bien ? '¡Correcto! +1' : texto === null ? 'Se acabó el tiempo' : 'Era la otra…';
      seguir.hidden = false;
      seguir.focus();
    }

    ctx.fase(escena.elemento);
    escenario.limpiar = escena.detener;
    escenario.pausar = escena.pausar;
    escena.iniciar();
  }
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { modo: 'duelo', segundos: 20, rondas: 5, niveles: ['suave', 'romantico'] },
  elegirModo: true,
  niveles: null,
  reglas: [
    'Se turnan: en cada turno te sale una pregunta con cuatro opciones.',
    'Responde antes de que se acabe el tiempo. Cada acierto vale 1 punto.',
    'En equipo pueden pensarla juntos y tratar de romper su récord.',
  ],
  tiempos: [10, 20, 30], rondas: [3, 5, 10], ayudaRondas: 'Preguntas por persona', tituloRondas: 'Preguntas',
  nombreCartas: 'preguntas',
  necesita: (c) => c.rondas * 2,
  total: (p) => p.rondas * 2,
  pregunta: '¿Quién responde primero?',
  unidad: ['acierto', 'aciertos'],
  jugarRonda,
});
