// 💬 PREGUNTAS PARA CONVERSAR: sin puntos, de ligeras a profundas.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearJuegoDeRondas, cartaGrande } from '../../js/componentes/juego-rondas.js';

const NIVELES = [
  { id: 'ligera', nombre: 'Ligeras', emoji: '🎈' },
  { id: 'media', nombre: 'Medianas', emoji: '☕' },
  { id: 'profunda', nombre: 'Profundas', emoji: '🌊' },
  { id: 'coqueta', nombre: 'Coquetas', emoji: '😏' },
];

function jugarRonda(ctx) {
  const { partida, jugadores, actor } = ctx;
  (function mostrar(carta) {
    const nivel = NIVELES.find((n) => n.id === carta.nivel);
    ctx.fase(...ctx.cabecera(),
      crear('p.turno-de', {}, `Responde primero ${jugadores[actor].nombre}`),
      cartaGrande({ dorso: '💬', categoria: `${nivel.emoji} ${nivel.nombre}`, texto: carta.texto }),
      crear('div.acciones.al-fondo', {},
        crear('button.boton', {
          type: 'button', disabled: partida.mazo.quedan === 0,
          onclick: () => { sonido.pasar(); mostrar(partida.mazo.sacar()); },
        }, 'Otra pregunta'),
        crear('button.boton.boton-principal', { type: 'button', onclick: ctx.seguir }, 'Siguiente')));
  }(partida.ordenadas.shift() ?? partida.mazo.sacar()));
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { rondas: 10, niveles: ['ligera', 'media'], categorias: ['todo'] },
  niveles: NIVELES,
  reglas: [
    'Lean la pregunta y contesten los dos: primero la persona que sale arriba.',
    'Aquí no hay puntos ni respuestas malas. Si una no les provoca, cámbienla.',
    'Las preguntas empiezan ligeras y van subiendo de profundidad.',
  ],
  rondas: [5, 10, 20], tituloRondas: 'Preguntas', ayudaRondas: null,
  necesita: (c) => c.rondas,
  // Saca todas las de la partida y las ordena de ligeras a profundas.
  preparar: (p) => {
    const orden = NIVELES.map((n) => n.id);
    p.ordenadas = Array.from({ length: p.rondas }, () => p.mazo.sacar()).filter(Boolean)
      .sort((x, y) => orden.indexOf(x.nivel) - orden.indexOf(y.nivel));
  },
  jugarRonda,
  finalPropio: () => ({ titulo: 'Qué buena charla', detalle: 'Digan una cosa nueva que aprendieron del otro esta noche.' }),
});
