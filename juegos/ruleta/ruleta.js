// 🎡 RULETA DE RETOS: gira, mira qué tipo de reto te tocó y cúmplelo.
import { crear } from '../../js/nucleo/dom.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearRuleta } from '../../js/componentes/ruleta.js';
import { crearJuegoDeRondas, cartaGrande, botonesReto } from '../../js/componentes/juego-rondas.js';

const COLORES = ['#ff5c94', '#ffa63d', '#c084fc', '#ffd23f', '#6fe0d0', '#ff7a5c', '#b8f23c', '#8fb4ff'];

function jugarRonda(ctx) {
  const { partida, jugadores, actor } = ctx;
  // Solo entran a la ruleta los tipos de reto que todavía tienen cartas.
  const tipos = partida.tipos.filter((t) => t.mazo.quedan > 0);
  const ruleta = crearRuleta({ opciones: tipos.map((t) => t.categoria.nombre), colores: COLORES });
  const boton = crear('button.boton.boton-principal', {
    type: 'button',
    onclick: async () => {
      boton.disabled = true;
      const i = await ruleta.girar();
      if (i === null || !boton.isConnected) return;
      sonido.acierto();
      mostrar(tipos[i]);
    },
  }, 'Girar');

  ctx.fase(...ctx.cabecera(),
    crear('p.turno-de', {}, `Gira ${jugadores[actor].nombre}`),
    ruleta.elemento,
    crear('div.al-fondo', {}, boton));

  function mostrar({ categoria, mazo }) {
    ctx.fase(...ctx.cabecera(),
      crear('p.turno-de', {}, `Reto para ${jugadores[actor].nombre}`),
      cartaGrande({ dorso: categoria.emoji, categoria: `${categoria.emoji} ${categoria.nombre}`, texto: mazo.sacar().texto }),
      botonesReto({ ctx }));
  }
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { rondas: 5, niveles: ['suave', 'romantico'] },
  modo: 'duelo',
  elegirCategorias: false,
  reglas: [
    'En tu turno giras la ruleta y te toca un tipo de reto.',
    'Si lo cumples, ganas 1 punto. Si no te atreves, el punto es para tu pareja.',
    'Tu pareja decide si el reto quedó bien hecho. Sin trampas.',
  ],
  rondas: [3, 5, 8], ayudaRondas: 'Giros por persona',
  nombreCartas: 'retos',
  necesita: (c) => c.rondas * 2,
  total: (p) => p.rondas * 2,
  pregunta: '¿Quién gira primero?',
  preparar: (p, cartas, contenido) => {
    p.tipos = contenido.categorias.map((categoria) => ({
      categoria, mazo: crearMazo(`ruleta.${categoria.id}`, cartas.filter((c) => c.categoria.id === categoria.id)),
    }));
  },
  jugarRonda,
});
