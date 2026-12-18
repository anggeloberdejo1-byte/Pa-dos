// 🙈 YO NUNCA NUNCA: los dos confiesan a la vez, cada uno en su lado.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { elegirALaVez } from '../../js/componentes/mitades.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

function jugarRonda(ctx) {
  const { partida, jugadores } = ctx;
  const mitades = elegirALaVez({
    jugadores, progreso: ctx.progreso,
    antetitulo: 'Yo nunca nunca…', titulo: `…${partida.mazo.sacar().texto}.`,
    opciones: [{ id: 'si', texto: 'Yo sí 🙈' }, { id: 'no', texto: 'Yo nunca 😇' }],
    alTocar: sonido.toque,
    alListo: (respuestas, { centro }) => {
      respuestas.forEach((r, i) => { if (r === 'si') partida.puntos[i]++; });
      const culpables = respuestas.filter((r) => r === 'si').length;
      if (culpables) sonido.acierto(); else sonido.pasar();
      centro.replaceChildren(crear('button.boton.boton-principal', { type: 'button', onclick: ctx.seguir },
        ['Dos angelitos. Seguir', '¡Cuenta la historia! Seguir', '¡Los dos! Seguir'][culpables]));
    },
  });
  ctx.fase(mitades.elemento);
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { rondas: 10, niveles: ['suave', 'romantico'], categorias: ['todo'] },
  reglas: [
    'Pongan el teléfono entre los dos: cada uno tiene su mitad de la pantalla.',
    'Lean la frase y respondan a la vez: "Yo sí" si lo han hecho, "Yo nunca" si no.',
    'Quien diga "Yo sí" cuenta la historia. Si quieren, también toma un trago de lo que haya.',
  ],
  rondas: [10, 15, 20], tituloRondas: 'Frases', ayudaRondas: null,
  necesita: (c) => c.rondas,
  jugarRonda,
  finalPropio: ({ puntos, total }, jugadores) => ({
    titulo: puntos[0] === puntos[1] ? 'Igual de vividos' : `${jugadores[puntos[0] > puntos[1] ? 0 : 1].nombre} ha vivido más`,
    detalle: `De ${total} frases, estas fueron las veces que cada uno dijo "Yo sí":`,
    puntaje: true,
  }),
});
