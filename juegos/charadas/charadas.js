// 🎭 CHARADAS: uno actúa sin hablar, el otro adivina contra reloj.
// El flujo completo está en js/componentes/juego-cartas.js
import { crearJuegoDeCartas } from '../../js/componentes/juego-cartas.js';

const PASES = 3; // pases permitidos por turno

export default (contenedor, ficha) => crearJuegoDeCartas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: {
    modo: 'duelo', segundos: 60, rondas: 2, niveles: ['suave'],
    categorias: ['pantalla', 'canciones', 'personajes', 'situaciones', 'latino', 'refranes'],
  },
  reglas: [
    'Quien tiene el teléfono ve la carta y la actúa sin hablar ni hacer sonidos.',
    'La otra persona adivina en voz alta antes de que se acabe el tiempo.',
    `Si acierta, toquen Acierto. Pueden pasar hasta ${PASES} cartas por turno.`,
    'En duelo, el punto es para quien adivina. En equipo, suman juntos para romper su récord.',
  ],
  pregunta: '¿Quién actúa primero?',
  mensajeTapa: (adivina) => `Te toca actuar. ${adivina} adivina, así que no puede ver la pantalla.`,
  pases: PASES,
  textoPasar: 'Pasar',
  segundosPorCarta: 10,
  respuestas: [{ puntos: 1, boton: 'Acierto' }],
  unidad: ['acierto', 'aciertos'],
});
