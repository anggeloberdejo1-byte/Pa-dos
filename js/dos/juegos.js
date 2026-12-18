// Juegos del modo "dos celulares": solo las reglas. La sala, los turnos y la
// conexión están en js/pantallas/dos.js.
//
// Cada juego tiene:
//  - id, modo ('duelo' | 'equipo'), unidad, explica (una línea para los dos)
//  - configuracion: opciones para nodosConfiguracion
//  - crearRonda(carta, numero) → { pregunta, opciones, categoria?, actor?, secreto? }
//      `secreto` no se envía hasta que los dos contestaron
//  - guia(ronda, yo, jugadores): qué tiene que hacer cada uno
//  - puntuar(ronda, respuestas, puntos): suma los puntos (0 = anfitrión, 1 = invitado)
//  - veredicto(ronda, respuestas, jugadores): título del resultado
import { mezclar } from '../nucleo/dom.js';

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
];
