// 🤐 PALABRA PROHIBIDA: describir una palabra sin decir las de la lista.
import { crear } from '../../js/nucleo/dom.js';
import { crearJuegoDeCartas } from '../../js/componentes/juego-cartas.js';

const PASES = 3;
const prohibidas = (carta) => carta.pista.split(',').map((p) => p.trim());

export default (contenedor, ficha) => crearJuegoDeCartas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: {
    modo: 'duelo', segundos: 60, rondas: 2, niveles: ['suave', 'romantico'],
    categorias: ['cosas', 'personas', 'comida', 'acciones'],
  },
  reglas: [
    'Quien tiene el teléfono describe la palabra grande hablando, sin señas.',
    'No puede decir las palabras prohibidas, ni la palabra misma, ni partes de ella.',
    'Si se le escapa una, toquen La dije: resta 1 punto.',
    `Pueden pasar hasta ${PASES} cartas. En el resumen salen las prohibidas, por si hay que reclamar.`,
  ],
  pregunta: '¿Quién describe primero?',
  mensajeTapa: (adivina) => `Te toca describir sin decir las palabras prohibidas. ${adivina} adivina, así que no puede ver la pantalla.`,
  pases: PASES,
  textoPasar: 'Pasar',
  segundosPorCarta: 10,
  respuestas: [
    { puntos: 1, boton: 'Acierto', detalle: '+1 punto' },
    { puntos: -1, boton: 'La dije', detalle: '−1 punto' },
  ],
  unidad: ['punto', 'puntos'],
  sinPista: true,
  notaResumen: (carta) => `Sin decir: ${carta.pista}`,
  extraCarta: (contenido, partida, carta) => crear('ul.prohibidas', { 'aria-label': 'Palabras prohibidas' },
    prohibidas(carta).map((p) => crear('li', {}, p))),
});
