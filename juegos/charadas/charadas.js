// 🎭 CHARADAS: uno actúa sin hablar, el otro adivina contra reloj.
// El flujo completo está en js/componentes/juego-cartas.js; aquí van las reglas
// y lo propio de Charadas: modo en la frente, retos, cartas doradas y propias.
import { alAzar } from '../../js/nucleo/dom.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { crearJuegoDeCartas } from '../../js/componentes/juego-cartas.js';
import { CATEGORIA, cartasPropias, pantallaPropias, bloquePropias } from './propias.js';

const PASES = 3;               // pases permitidos por turno
const PROB_DORADA = 0.14;      // más o menos una de cada siete
const PROB_PROPIA = 0.3;       // para que las cartas de la pareja salgan seguido

export default (contenedor, ficha) => crearJuegoDeCartas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: {
    forma: 'actuar', retos: 'no', modo: 'duelo', segundos: 60, rondas: 2, niveles: ['suave'],
    categorias: [],
  },
  opciones: [
    {
      clave: 'forma', titulo: 'Forma de jugar',
      opciones: [
        { id: 'actuar', nombre: 'Clásico', emoji: '🎭', detalle: 'Ves la carta y actúas' },
        { id: 'frente', nombre: 'En la frente', emoji: '📱', detalle: 'Inclinas y adivinas' },
      ],
    },
    {
      clave: 'retos', titulo: 'Retos al actuar',
      opciones: [
        { id: 'no', nombre: 'Normal', emoji: '🙂', detalle: 'Como te salga' },
        { id: 'si', nombre: 'Locos', emoji: '🤪', detalle: 'Cada carta con reto' },
      ],
    },
  ],
  reglas: [
    'Clásico: quien tiene el teléfono ve la carta y la actúa sin hablar. La otra persona adivina.',
    'En la frente: te pones el teléfono de lado en la frente y tu pareja actúa. Inclínalo hacia abajo si acertaste o hacia arriba para pasar.',
    `Cada acierto es 1 punto para quien adivina. Las cartas doradas valen 2. Hay ${PASES} pases por turno.`,
    'Con retos locos, hay que actuar cada carta de una forma distinta.',
  ],
  pregunta: '¿Quién empieza con el teléfono?',
  enFrente: (partida) => partida.forma === 'frente',
  mensajeTapa: (otro, partida) => (partida.forma === 'frente'
    ? `Te toca adivinar con el teléfono en la frente. ${otro} actúa lo que salga.`
    : `Te toca actuar. ${otro} adivina, así que no puede ver la pantalla.`),
  pases: PASES,
  textoPasar: 'Pasar',
  segundosPorCarta: 10,
  respuestas: [{ puntos: 1, boton: 'Acierto' }],
  unidad: ['punto', 'puntos'],

  /** Agrega las cartas escritas por la pareja como una categoría más. */
  alConfigurar(contenido, config) {
    const propias = cartasPropias();
    contenido.cartas = [...contenido.cartas.filter((c) => c.categoria.id !== CATEGORIA.id), ...propias];
    contenido.categorias = [...contenido.categorias.filter((c) => c.id !== CATEGORIA.id), ...(propias.length ? [CATEGORIA] : [])];
    // Al escribir las primeras se agregan solas; si luego las quitan, se respeta.
    if (propias.length && !config.conPropias) config.categorias = [...new Set([...config.categorias, CATEGORIA.id])];
    config.conPropias = propias.length > 0;
  },
  nodoExtra: ({ escenario, configurar }) => bloquePropias(() => {
    escenario.fase(...pantallaPropias({ alTerminar: configurar }));
    escenario.volver = configurar;
  }),

  /** Mezcla el mazo normal con las cartas propias y, de sorpresa, las doradas. */
  prepararMazo(partida, cartas, contenido) {
    const propias = cartas.filter((c) => c.categoria.id === CATEGORIA.id);
    const normales = cartas.filter((c) => c.categoria.id !== CATEGORIA.id);
    const mazoNormal = crearMazo(ficha.id, normales);
    const mazoPropio = crearMazo(`${ficha.id}.propias`, propias);
    const doradas = !normales.length ? [] : contenido.datos.doradas
      .map((texto) => ({ id: `dorada:${texto}`, texto, categoria: { nombre: 'Carta dorada', emoji: '🌟' }, valor: 2 }));
    const mazoDorado = crearMazo(`${ficha.id}.doradas`, doradas);
    let ultimaDorada = true; // ni la primera carta ni dos seguidas

    return {
      sacar() {
        let carta = null;
        if (!ultimaDorada && Math.random() < PROB_DORADA) carta = mazoDorado.sacar();
        ultimaDorada = carta !== null;
        if (!carta && Math.random() < PROB_PROPIA) carta = mazoPropio.sacar();
        carta ??= mazoNormal.sacar() ?? mazoPropio.sacar();
        return carta && partida.retos === 'si' ? { ...carta, reto: alAzar(contenido.datos.retos) } : carta;
      },
    };
  },
});
