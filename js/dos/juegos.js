// Juegos del modo "dos celulares": solo las reglas. La sala, los turnos y la
// conexión están en js/pantallas/dos.js. Aquí están los de responder a la vez;
// los que se juegan en vivo (dibujo, reflejos…) están en vivos.js.
//
// Cada juego tiene:
//  - id, modo ('duelo' | 'equipo'), unidad, explica (una línea para los dos)
//  - configuracion: opciones para nodosConfiguracion
//  - total(config, cartas): cuántas rondas; necesita(config): cuántas cartas gasta
//  - crearRonda(carta, numero, jugadores) → { pregunta, opciones, categoria?, actor?, secreto? }
//      `secreto` no se envía hasta que los dos contestaron
//  - guia(ronda, yo, jugadores): qué tiene que hacer cada uno
//  - puntuar(ronda, respuestas, puntos): suma los puntos (0 = anfitrión, 1 = invitado)
//  - veredicto(ronda, respuestas, jugadores): título del resultado
//  - correcta(ronda, respuestas): la opción en verde, o null si no hay
// Opcionales: puntosIniciales(config), terminado(est), conteo(est), festeja(respuestas),
// puntajeSiempre, extraFinal(ctx) y finalPropio(est) para los que no tienen ganador.
import { mezclar } from '../nucleo/dom.js';
import { JUEGOS_VIVOS } from './vivos.js';

const { reflejos, memoria, prohibida, piropos, dibuja } = JUEGOS_VIVOS;
const cuantos = (respuestas, valor) => respuestas.filter((x) => x.valor === valor).length;
const frases = (rondas) => ({
  rondas, tituloRondas: 'Frases', ayudaRondas: null, nombreCartas: 'frases',
  configInicial: { rondas: 10, niveles: ['suave', 'romantico'] },
});

export const JUEGOS_DOS = [
  {
    id: 'conoces', modo: 'duelo', unidad: ['acierto', 'aciertos'],
    explica: 'Uno contesta sobre sí mismo y el otro adivina, a la vez. Luego cambian.',
    configuracion: {
      rondas: [3, 5, 10], ayudaRondas: 'Preguntas por persona', configInicial: { rondas: 5, niveles: ['suave', 'romantico'] },
    },
    total: (c) => c.rondas * 2,
    crearRonda: ({ partes: [pregunta, ...opciones] }, numero) => ({ pregunta, opciones, actor: numero % 2 }),
    guia: (r, yo, j) => (r.actor === yo ? 'Contesta la verdad sobre ti' : `¿Qué crees que contestó ${j[1 - yo].nombre}?`),
    puntuar(r, [a, b], puntos) { if (a.valor === b.valor) puntos[1 - r.actor]++; },
    veredicto: (r, [a, b], j) => (a.valor === b.valor ? `¡${j[1 - r.actor].nombre} acertó!` : '¡Casi!'),
    correcta: (r, respuestas) => respuestas[r.actor].valor,
  },
  {
    id: 'prefieres', modo: 'equipo', unidad: ['coincidencia', 'coincidencias'],
    explica: 'Cada uno elige en su celular. Suman cuando piensan igual.',
    configuracion: {
      rondas: [5, 10, 15, 20], tituloRondas: 'Dilemas', ayudaRondas: null, configInicial: { rondas: 10, niveles: ['suave', 'romantico'] },
    },
    total: (c) => c.rondas,
    crearRonda: ({ partes }) => ({ pregunta: '¿Qué prefieres?', opciones: partes }),
    guia: () => 'Elige sin decir nada',
    puntuar(r, [a, b], puntos) { if (a.valor === b.valor) puntos[0]++; },
    veredicto: (r, [a, b]) => (a.valor === b.valor ? '¡Coinciden!' : 'Distintos'),
    correcta: (r, [a, b]) => (a.valor === b.valor ? a.valor : null),
  },
  {
    id: 'trivia', modo: 'duelo', unidad: ['punto', 'puntos'],
    explica: 'La misma pregunta para los dos. Acertar vale 1 y, si aciertan los dos, el más rápido gana otro.',
    configuracion: {
      niveles: null, tiempos: [10, 20, 30], rondas: [5, 10, 15], tituloRondas: 'Preguntas', ayudaRondas: null,
      nombreCartas: 'preguntas', configInicial: { segundos: 20, rondas: 10, niveles: ['suave', 'romantico'] },
    },
    total: (c) => c.rondas,
    crearRonda({ partes: [pregunta, buena, ...malas], categoria }) {
      const opciones = mezclar([buena, ...malas]);
      return { pregunta, opciones, categoria: `${categoria.emoji} ${categoria.nombre}`, secreto: opciones.indexOf(buena) };
    },
    guia: () => 'Contesta antes que tu pareja',
    puntuar(r, respuestas, puntos) {
      const bien = respuestas.map((x) => x.valor === r.secreto);
      bien.forEach((b, i) => { if (b) puntos[i]++; });
      if (bien[0] && bien[1] && respuestas[0].ms !== respuestas[1].ms) puntos[respuestas[0].ms < respuestas[1].ms ? 0 : 1]++;
    },
    veredicto(r, respuestas, j) {
      const bien = respuestas.map((x) => x.valor === r.secreto);
      if (!bien[0] && !bien[1]) return 'Ninguno…';
      if (bien[0] !== bien[1]) return `¡${j[bien[0] ? 0 : 1].nombre}!`;
      if (respuestas[0].ms === respuestas[1].ms) return '¡Los dos!';
      return `¡Los dos! ${j[respuestas[0].ms < respuestas[1].ms ? 0 : 1].nombre} fue más rápido`;
    },
    correcta: (r) => r.secreto,
  },
  dibuja,
  reflejos,
  {
    id: 'yonunca', modo: 'duelo', unidad: ['vez', 'veces'],
    explica: 'Cada uno confiesa en su celular y las respuestas salen juntas. Quien diga "Yo sí" cuenta la historia.',
    configuracion: frases([10, 15, 20]),
    total: (c) => c.rondas,
    crearRonda: ({ texto }) => ({ pregunta: `Yo nunca nunca ${texto}.`, opciones: ['Yo sí 🙈', 'Yo nunca 😇'] }),
    guia: () => 'Contesta la verdad',
    puntuar(r, respuestas, puntos) { respuestas.forEach((x, i) => { if (x.valor === 0) puntos[i]++; }); },
    veredicto: (r, respuestas) => ['Dos angelitos', '¡Cuenta la historia!', '¡Los dos!'][cuantos(respuestas, 0)],
    correcta: () => null,
    festeja: (respuestas) => cuantos(respuestas, 0) > 0,
    finalPropio: ({ puntos, jugadores, total }) => ({
      titulo: puntos[0] === puntos[1] ? 'Igual de vividos' : `${jugadores[puntos[0] > puntos[1] ? 0 : 1].nombre} ha vivido más`,
      detalle: `De ${total} frases, estas fueron las veces que cada uno dijo "Yo sí":`,
      puntaje: true,
    }),
  },
  {
    id: 'dedo', modo: 'duelo', unidad: ['dedo', 'dedos'],
    explica: 'Si la frase es verdad en tu caso, bajas un dedo. Pierde quien se quede primero sin dedos.',
    configuracion: {
      nombreCartas: 'frases',
      opciones: [{
        clave: 'dedos', titulo: 'Dedos para empezar',
        opciones: [
          { id: 5, nombre: '5 dedos', emoji: '🖐️', detalle: 'Partida rápida' },
          { id: 10, nombre: '10 dedos', emoji: '👐', detalle: 'Partida larga' },
        ],
      }],
      configInicial: { dedos: 5, niveles: ['suave', 'romantico'] },
    },
    total: (c, cartas) => cartas.length,
    necesita: (c) => c.dedos * 2,
    puntosIniciales: (c) => [c.dedos, c.dedos],
    puntajeSiempre: true,
    terminado: (est) => est.puntos.includes(0) || est.ronda + 1 >= est.total,
    conteo: (est) => `Frase ${est.ronda + 1}`,
    crearRonda: ({ texto }) => ({ pregunta: `Baja un dedo si ${texto}.`, opciones: ['Bajo un dedo', 'Me salvé'] }),
    guia: () => '¡Sin mentir!',
    puntuar(r, respuestas, puntos) { respuestas.forEach((x, i) => { if (x.valor === 0) puntos[i]--; }); },
    veredicto: (r, respuestas) => ['Ninguno', 'Un dedo menos', '¡Los dos!'][cuantos(respuestas, 0)],
    correcta: () => null,
    festeja: (respuestas) => cuantos(respuestas, 0) > 0,
  },
  {
    id: 'probable', modo: 'duelo', unidad: ['vez', 'veces'],
    explica: 'Cada uno señala en secreto quién encaja más. ¿Piensan igual?',
    configuracion: frases([5, 10, 15, 20]),
    total: (c) => c.rondas,
    crearRonda: ({ texto }, numero, jugadores) => ({
      pregunta: `¿Quién es más probable que ${texto}?`, opciones: jugadores.map((j) => `${j.avatar} ${j.nombre}`),
    }),
    guia: () => 'Señala sin decir nada',
    puntuar(r, [a, b], puntos) { if (a.valor === b.valor) puntos[a.valor]++; },
    veredicto: (r, [a, b], j) => (a.valor === b.valor ? `Es ${j[a.valor].nombre}` : 'No coinciden'),
    correcta: (r, [a, b]) => (a.valor === b.valor ? a.valor : null),
    festeja: ([a, b]) => a.valor === b.valor,
    finalPropio: ({ puntos, jugadores, total }) => ({
      titulo: puntos[0] === puntos[1] ? 'Igual de culpables' : `${jugadores[puntos[0] > puntos[1] ? 0 : 1].nombre} es más probable`,
      detalle: `Coincidieron en ${puntos[0] + puntos[1]} de ${total}. Estas fueron las veces que señalaron a cada uno:`,
      puntaje: true,
    }),
  },
  memoria,
  prohibida,
  piropos,
];
