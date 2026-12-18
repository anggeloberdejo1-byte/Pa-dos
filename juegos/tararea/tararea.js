// 🎶 TARAREA LA CANCIÓN: uno tararea sin letra, el otro adivina.
// Título = 1 punto; título y artista = 2. El flujo está en js/componentes/juego-cartas.js
import { crear, emoji, alAzar } from '../../js/nucleo/dom.js';
import { crearJuegoDeCartas } from '../../js/componentes/juego-cartas.js';

const PASES = 5; // más que en Charadas: nadie se sabe todas las canciones

export default (contenedor, ficha) => crearJuegoDeCartas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: {
    modo: 'duelo', segundos: 60, rondas: 2, voz: 'normal', niveles: ['suave', 'romantico'],
    categorias: ['salsa', 'merengue', 'bachata', 'pop', 'clasicos', 'cumbia', 'urbano', 'ingles'],
  },
  opciones: [{
    clave: 'voz', titulo: 'Voz',
    opciones: [
      { id: 'normal', nombre: 'Normal', emoji: '🎤', detalle: 'Como te salga' },
      { id: 'loca', nombre: 'Voz loca', emoji: '🤪', detalle: 'Con reto en cada una' },
    ],
  }],
  reglas: [
    'Quien tiene el teléfono ve la canción y la tararea. No vale cantar la letra ni decir pistas.',
    'La otra persona adivina: 1 punto por el título, 2 si también dice el artista.',
    `¿No te la sabes? Cámbiala, hasta ${PASES} veces por turno.`,
    'Con Voz loca, cada canción trae una forma distinta de tararearla.',
  ],
  pregunta: '¿Quién tararea primero?',
  mensajeTapa: (adivina) => `Te toca tararear, sin decir la letra. ${adivina} adivina, así que no puede ver la pantalla.`,
  pases: PASES,
  textoPasar: 'No me la sé',
  segundosPorCarta: 8,
  respuestas: [
    { puntos: 1, boton: 'Título', detalle: '+1 punto' },
    { puntos: 2, boton: 'Con artista', detalle: '+2 puntos' },
  ],
  unidad: ['punto', 'puntos'],
  extraCarta: (contenido, partida) => partida.voz === 'loca'
    && crear('span.reto-carta', {}, emoji('🤪'), alAzar(contenido.datos.voces)),
});
