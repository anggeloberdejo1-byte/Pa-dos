// 🌹 BATALLA DE PIROPOS: inventa un piropo con la palabra y el estilo que toquen.
import { crear, emoji } from '../../js/nucleo/dom.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { tamanoTexto } from '../../js/componentes/tarjeta.js';
import { crearEscenaTurno } from '../../js/componentes/partida.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

const NOTAS = ['Ay, no', 'Flojito', 'Me gustó', 'Qué lindo', '¡Me derretí!'];

function jugarRonda(ctx) {
  const { partida, jugadores, actor, escenario } = ctx;
  const yo = jugadores[actor];
  const juez = jugadores[1 - actor];

  ctx.fase(...ctx.cabecera(),
    crear('div.enunciado', {}, crear('h1.titular', {}, yo.nombre),
      `Vas a enamorar a ${juez.nombre}. Te salen una palabra y un estilo, y el reloj corre.`),
    crear('button.boton.boton-principal.al-fondo', { type: 'button', onclick: improvisar }, 'Ver mi palabra'));

  function improvisar() {
    const palabra = partida.mazo.sacar().texto;
    const estilo = partida.estilos.sacar().texto;
    const escena = crearEscenaTurno({
      segundos: partida.segundos, insignia: crear('span'),
      cuerpo: crear('div.turno-mesa', {}, crear('div.carta.carta-suelta', {},
        crear('span.carta-categoria', {}, 'Tu piropo debe decir'),
        crear('p.carta-texto', { estilo: { 'font-size': `${tamanoTexto(palabra, 260)}px` } }, palabra),
        crear('span.reto-carta', {}, emoji('🎙️'), estilo))),
      pie: [crear('button.boton.boton-acierto', { type: 'button', onclick: () => calificar(palabra) }, '¡Ya lo dije!')],
      notaPausa: 'Sin pensar el piropo mientras tanto, ¿eh?',
      alTerminar: () => calificar(palabra),
    });
    ctx.fase(escena.elemento);
    escenario.limpiar = escena.detener;
    escenario.pausar = escena.pausar;
    sonido.voltear();
    escena.iniciar();
  }

  function calificar(palabra) {
    ctx.fase(...ctx.cabecera(),
      crear('div.enunciado', {}, crear('h1.titular', {}, juez.nombre), `¿Qué tan bueno estuvo el piropo con "${palabra}"?`),
      crear('div.respuestas.al-fondo', {}, NOTAS.map((nota, i) => crear('button.boton.respuesta', {
        type: 'button',
        onclick: () => {
          partida.puntos[actor] += i + 1;
          if (i > 1) sonido.acierto(); else sonido.pasar();
          ctx.seguir();
        },
      }, crear('span.crece', {}, nota), crear('span', { 'aria-label': `${i + 1} de 5 corazones` }, '❤️'.repeat(i + 1)))).reverse()));
  }
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { segundos: 30, rondas: 3, niveles: ['suave', 'romantico'], categorias: ['todo'] },
  modo: 'duelo',
  reglas: [
    'En tu turno te salen una palabra y un estilo. Inventa un piropo que use los dos.',
    'Tienes poco tiempo: no hace falta que sea perfecto, hace falta que enamore o haga reír.',
    'Tu pareja lo califica de 1 a 5 corazones. Gana quien junte más.',
  ],
  tiempos: [20, 30, 45], rondas: [2, 3, 5], ayudaRondas: 'Piropos por persona',
  nombreCartas: 'palabras',
  necesita: (c) => c.rondas * 2,
  total: (p) => p.rondas * 2,
  pregunta: '¿Quién enamora primero?',
  preparar: (p, cartas, contenido) => {
    p.estilos = crearMazo('piropos.estilos', contenido.datos.estilos.map((texto) => ({ id: texto, texto })));
  },
  unidad: ['corazón', 'corazones'],
  jugarRonda,
});
