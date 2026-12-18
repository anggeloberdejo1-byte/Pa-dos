// Motor de los juegos por rondas sin cartas contra reloj: preguntas, retos, duelos…
// Flujo: configurar → (ruleta) → jugarRonda × N → final
import { crear, emoji } from '../nucleo/dom.js';
import { leer, leerJugadores } from '../nucleo/almacen.js';
import { crearMazo } from '../nucleo/mazo.js';
import { sonido } from '../nucleo/sonido.js';
import { mantenerEncendida, permitirApagar } from '../nucleo/pantalla-activa.js';
import { crearBarra } from './barra.js';
import { crearPuntaje } from './puntaje.js';
import { crearTarjeta, tamanoTexto } from './tarjeta.js';
import {
  crearEscenario, cargarContenido, cartasElegidas, nodosConfiguracion, nodosSorteo, prepararFinal,
} from './partida.js';

/**
 * Opciones del juego (además de las de nodosConfiguracion):
 *  - modo:        'duelo', 'equipo' o null (sin puntos). Si la config tiene `modo`, manda ella.
 *  - elegirModo:  true para mostrar el selector Duelo / En equipo
 *  - pregunta:    título de la ruleta; sin él no hay sorteo
 *  - total(config): cuántas rondas tiene la partida (por defecto, config.rondas)
 *  - preparar(partida, cartas, contenido): datos propios antes de empezar
 *  - jugarRonda(ctx): dibuja la ronda y llama a ctx.seguir() al terminar
 *  - terminado(partida): true para acabar antes de tiempo
 *  - extraFinal(partida, jugadores): nodo opcional en la pantalla final
 *  - finalPropio(partida, jugadores): { titulo, detalle } cuando no hay puntos
 */
export function crearJuegoDeRondas(contenedor, ficha, juego) {
  const jugadores = leerJugadores();
  const config = { ...juego.configInicial, ...leer(`config.${ficha.id}`, {}) };
  let contenido = null;
  let partida = null;
  const escenario = crearEscenario({ contenedor, enCurso: () => partida !== null, alAbandonar: configurar });

  mantenerEncendida();
  cargarContenido({ url: juego.url, escenario, ficha, alListo: (c) => { contenido = c; configurar(); } });

  function configurar() {
    partida = null;
    escenario.fase(...nodosConfiguracion({
      ...juego, ficha, contenido, config, alEmpezar: () => iniciar(),
      nodoExtra: juego.nodoExtra && (() => juego.nodoExtra({ escenario, configurar })),
    }));
  }

  function iniciar(primero = null) {
    const cartas = cartasElegidas(contenido.cartas, config);
    partida = {
      ...config,
      modo: juego.elegirModo ? config.modo : juego.modo ?? null,
      mazo: crearMazo(ficha.id, cartas),
      primero: primero ?? Math.floor(Math.random() * 2),
      turno: 0, puntos: [0, 0], historial: [],
    };
    partida.total = juego.total ? juego.total(partida) : partida.rondas;
    juego.preparar?.(partida, cartas, contenido);
    if (primero === null && juego.pregunta) {
      escenario.fase(...nodosSorteo({
        jugadores, pregunta: juego.pregunta, alListo: (i) => { partida.primero = i; ronda(); },
      }));
    } else ronda();
  }

  function ronda() {
    const actual = partida;
    const ctx = {
      contenido, partida, jugadores, escenario, contenedor, ficha,
      actor: (partida.primero + partida.turno) % 2,
      progreso: `${partida.turno + 1} de ${partida.total}`,
      fase: escenario.fase,
      /** Barra con progreso + marcador (si hay puntos). */
      cabecera: (conPuntaje = true) => [
        crearBarra(ctx.progreso, { casa: true }),
        conPuntaje && partida.modo === 'duelo' && crearPuntaje({ jugadores, puntos: partida.puntos, activo: ctx.actor }),
      ],
      /** Pasa a la siguiente ronda o al final. Ignora llamadas repetidas o de partidas viejas. */
      seguir() {
        if (partida !== actual || ctx.usado) return;
        ctx.usado = true;
        partida.turno++;
        if (partida.turno >= partida.total || juego.terminado?.(partida)) terminar();
        else ronda();
      },
    };
    juego.jugarRonda(ctx);
  }

  function terminar() {
    const terminada = partida;
    partida = null;
    const extra = juego.extraFinal?.(terminada, jugadores);
    const alRevancha = () => iniciar(1 - terminada.primero);
    const final = prepararFinal({
      ficha, jugadores, partida: terminada, premios: contenido.premios, unidad: juego.unidad ?? ['punto', 'puntos'],
      claveRecord: `${ficha.id}.${terminada.total}`, propio: juego.finalPropio?.(terminada, jugadores),
      extra, alRevancha, alConfigurar: configurar,
    });
    escenario.fase(...final.nodos);
    final.celebrar();
  }

  const { ciclo } = escenario;
  return { ...ciclo, alSalir() { ciclo.alSalir(); permitirApagar(); } };
}

/** Carta grande que se voltea sola. Devuelve el nodo listo para poner en pantalla. */
export function cartaGrande({ dorso, categoria, texto, extra }) {
  const tarjeta = crearTarjeta({
    dorso: emoji(dorso),
    frente: crear('div.carta', {},
      crear('span.carta-categoria', {}, categoria),
      crear('p.carta-texto.carta-frase', { estilo: { 'font-size': `${Math.min(40, tamanoTexto(texto, Math.min(270, innerWidth - 92)))}px` } }, texto),
      extra || crear('span')),
  });
  requestAnimationFrame(() => tarjeta.voltear());
  return crear('div.carta-grande', { 'aria-live': 'polite' }, tarjeta.elemento);
}

/** Botones de cumplir o rendirse, comunes a los juegos de retos. */
export function botonesReto({ ctx, siCumple = '¡Cumplido!', noCumple = 'No me atrevo' }) {
  const { partida, actor, jugadores } = ctx;
  const cerrar = (quien, son) => () => { partida.puntos[quien]++; son(); ctx.seguir(); };
  return crear('div.acciones.al-fondo', {},
    crear('button.boton.boton-acierto', { type: 'button', onclick: cerrar(actor, sonido.acierto) }, siCumple,
      crear('span.boton-detalle', {}, `+1 ${jugadores[actor].nombre}`)),
    crear('button.boton', { type: 'button', onclick: cerrar(1 - actor, sonido.pasar) }, noCumple,
      crear('span.boton-detalle', {}, `+1 ${jugadores[1 - actor].nombre}`)));
}
