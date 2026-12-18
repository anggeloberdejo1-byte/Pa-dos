// 😈 VERDAD O RETO: elige, cumple o regala el punto.
import { crear, emoji } from '../../js/nucleo/dom.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearJuegoDeRondas, cartaGrande, botonesReto } from '../../js/componentes/juego-rondas.js';

const MAX_VERDADES = 2; // seguidas, por persona
const TIPOS = {
  verdad: { nombre: 'Verdad', emoji: '🤫', siCumple: 'Dije la verdad', noCumple: 'Prefiero callar' },
  reto: { nombre: 'Reto', emoji: '🔥', siCumple: '¡Cumplido!', noCumple: 'No me atrevo' },
};

function jugarRonda(ctx) {
  const { partida, jugadores, actor } = ctx;
  const tocaReto = partida.verdades[actor] >= MAX_VERDADES;

  function elegir(tipo) {
    partida.verdades[actor] = tipo === 'verdad' ? partida.verdades[actor] + 1 : 0;
    const t = TIPOS[tipo];
    ctx.fase(...ctx.cabecera(),
      crear('p.turno-de', {}, `${t.nombre} para ${jugadores[actor].nombre}`),
      cartaGrande({ dorso: t.emoji, categoria: `${t.emoji} ${t.nombre}`, texto: partida.mazos[tipo].sacar().texto }),
      botonesReto({ ctx, siCumple: t.siCumple, noCumple: t.noCumple }));
  }
  const boton = (tipo, bloqueado) => crear(`button.boton.boton-alto.boton-${tipo}`, {
    type: 'button', disabled: bloqueado, onclick: () => { sonido.toque(); elegir(tipo); },
  }, emoji(TIPOS[tipo].emoji), TIPOS[tipo].nombre);

  ctx.fase(...ctx.cabecera(),
    crear('div.enunciado', {}, crear('h1.titular', {}, jugadores[actor].nombre), '¿Verdad o reto?'),
    tocaReto && crear('p.frase', {}, `Ya van ${MAX_VERDADES} verdades seguidas. ¡Ahora toca reto!`),
    crear('div.fila-botones.al-fondo', {}, boton('verdad', tocaReto), boton('reto', false)));
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { rondas: 5, niveles: ['suave', 'romantico'] },
  modo: 'duelo',
  elegirCategorias: false,
  reglas: [
    'En tu turno eliges verdad o reto antes de ver la carta.',
    'Si cumples, ganas 1 punto. Si no te atreves, el punto es para tu pareja.',
    `No se puede elegir verdad más de ${MAX_VERDADES} veces seguidas.`,
    'Lo que se dice aquí se queda aquí. Nadie está obligado a nada.',
  ],
  rondas: [3, 5, 8], ayudaRondas: 'Turnos por persona',
  total: (p) => p.rondas * 2,
  pregunta: '¿Quién empieza?',
  preparar: (p, cartas) => {
    const de = (tipo) => crearMazo(`verdad.${tipo}`, cartas.filter((c) => c.categoria.id === tipo));
    p.mazos = { verdad: de('verdad'), reto: de('reto') };
    p.verdades = [0, 0];
  },
  jugarRonda,
});
