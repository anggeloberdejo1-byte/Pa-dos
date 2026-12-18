// Piezas comunes a los juegos por turnos: cargar cartas, configurar, sortear
// quién empieza, escena de turno con reloj y pantalla final con premio.
import { crear, emoji, alAzar } from '../nucleo/dom.js';
import { guardar, registrarPartida, registrarRecord } from '../nucleo/almacen.js';
import { sonido } from '../nucleo/sonido.js';
import { ir, irACasa } from '../nucleo/navegacion.js';
import { mantenerEncendida, permitirApagar } from '../nucleo/pantalla-activa.js';
import { crearBarra } from './barra.js';
import { crearSelector, NIVELES } from './selector.js';
import { crearTemporizador } from './temporizador.js';
import { crearTarjeta } from './tarjeta.js';
import { crearRuleta } from './ruleta.js';
import { crearPuntaje } from './puntaje.js';
import { confirmar } from './dialogo.js';
import { lanzarConfeti, quitarConfeti } from './confeti.js';

const RUTA_PREMIOS = new URL('../../juegos/premios.json', import.meta.url);

// ---------- Fases ----------
/**
 * Maneja el cambio de fases dentro de un juego, la pausa automática y la salida.
 *  - enCurso():     true si hay una partida que se perdería al salir
 *  - alAbandonar(): qué mostrar si confirman que quieren salir
 *  - textoSalida:   { titulo, texto, si, no } para cambiar la pregunta (opcional)
 * El juego debe devolver `ciclo` a la navegación.
 */
export function crearEscenario({ contenedor, enCurso, alAbandonar, textoSalida }) {
  const escenario = {
    vivo: true,
    limpiar: null, // detiene lo que esté corriendo en la fase actual
    pausar: null,  // pausa la fase actual, si se puede
    volver: null,  // qué hace "atrás" en esta fase, si es distinto a lo normal
    /** Cambia de fase limpiando la anterior. Admite nodos condicionales (false/null). */
    fase(...nodos) {
      escenario.limpiar?.();
      escenario.limpiar = null;
      escenario.pausar = null;
      escenario.volver = null;
      quitarConfeti();
      contenedor.replaceChildren(...nodos.filter(Boolean));
      scrollTo(0, 0);
    },
  };
  const alOcultar = () => { if (document.visibilityState === 'hidden') escenario.pausar?.(); };
  document.addEventListener('visibilitychange', alOcultar);

  async function confirmarSalida() {
    escenario.pausar?.();
    const salir = await confirmar({
      titulo: '¿Salir de la partida?',
      texto: 'Se pierden los puntos de esta partida.',
      si: 'Salir', no: 'Seguir jugando', ...textoSalida,
    });
    return salir && escenario.vivo;
  }

  escenario.ciclo = {
    alSalir() {
      escenario.vivo = false;
      escenario.limpiar?.();
      document.removeEventListener('visibilitychange', alOcultar);
    },
    async alVolver() {
      if (escenario.volver) escenario.volver();
      else if (!enCurso()) ir('inicio');
      else if (await confirmarSalida()) alAbandonar();
    },
    /** Botón 🏠: sale del juego directo al menú principal. */
    async alCasa() {
      if (!enCurso() || await confirmarSalida()) ir('inicio');
    },
  };
  return escenario;
}

// ---------- Cartas ----------
async function leerJSON(url) {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`${url}: ${respuesta.status}`);
  return respuesta.json();
}

/** "Título | pista" → { id, texto, pista, partes, categoria, nivel } */
function aplanar(datos) {
  return datos.categorias.flatMap((categoria) =>
    Object.entries(datos.cartas[categoria.id]).flatMap(([nivel, lista]) =>
      lista.map((linea) => {
        const partes = linea.split('|').map((t) => t.trim());
        const [texto, pista] = partes;
        return { id: `${categoria.id}:${texto}`, texto, pista, partes, categoria, nivel };
      })));
}

/** Carga las cartas del juego y los premios; si algo falla, lo explica en pantalla. */
export async function cargarContenido({ url, escenario, ficha, alListo }) {
  try {
    const [datos, premios] = await Promise.all([leerJSON(url), leerJSON(RUTA_PREMIOS)]);
    if (escenario.vivo) alListo({ datos, categorias: datos.categorias, cartas: aplanar(datos), premios });
  } catch (error) {
    console.error(error);
    if (escenario.vivo) escenario.fase(crearBarra(ficha.nombre),
      crear('p.frase', {}, 'No se pudieron cargar las cartas. Revisa que los archivos .json estén bien escritos y vuelve a entrar.'));
  }
}

export const cartasElegidas = (cartas, config) => cartas.filter((c) =>
  config.categorias.includes(c.categoria.id) && (c.nivel === 'propia' || config.niveles.includes(c.nivel)));

// ---------- Configuración ----------
export const MODOS = [
  { id: 'duelo', nombre: 'Duelo', emoji: '⚔️', detalle: 'Uno contra otro' },
  { id: 'equipo', nombre: 'En equipo', emoji: '🤝', detalle: 'Contra su récord' },
];

/**
 * Devuelve los nodos de la pantalla de configuración.
 *  - config:     objeto que se actualiza y se recuerda para la próxima vez
 *  - elegirModo: mostrar Duelo / En equipo
 *  - elegirCategorias: false si el juego usa todas siempre
 *  - opciones:   selectores extra del juego, cada uno con su `clave`
 *  - niveles:    lista de niveles; null para no mostrarlos
 *  - tiempos:    segundos por turno (opcional)
 *  - rondas:     números a elegir (opcional), con tituloRondas y ayudaRondas
 *  - necesita(config): cuántas cartas puede gastar la partida (opcional)
 *  - nodoExtra(): contenido propio del juego antes del botón (opcional)
 */
export function nodosConfiguracion({
  ficha, reglas, contenido, config, tiempos, rondas, necesita, alEmpezar, opciones = [],
  elegirModo = false, elegirCategorias = true, niveles = NIVELES, tituloRondas = 'Rondas', ayudaRondas = 'Un turno cada uno',
  nombreCartas = 'cartas', textoEmpezar = 'Empezar', nodoExtra,
}) {
  const conteo = crear('p.partida-conteo', { role: 'status' });
  const empezar = crear('button.boton.boton-principal', { type: 'button', onclick: alEmpezar }, textoEmpezar);

  // "Todas" incluye también las categorías que se agreguen más adelante.
  const idsCategorias = contenido.categorias.map((c) => c.id);
  config.categorias = config.todas === false ? config.categorias.filter((c) => idsCategorias.includes(c)) : idsCategorias;
  if (!config.categorias.length) { config.categorias = idsCategorias; config.todas = true; }

  /** Dice claramente con qué van a jugar: "todas las categorías", "solo Animales"… */
  function textoCategorias() {
    const n = config.categorias.length;
    if (!elegirCategorias || idsCategorias.length < 2) return '';
    if (n === idsCategorias.length) return ' · todas las categorías';
    if (n === 1) return ` · solo ${contenido.categorias.find((c) => c.id === config.categorias[0]).nombre}`;
    return ` · ${n} categorías`;
  }

  function revisar() {
    const hay = cartasElegidas(contenido.cartas, config).length;
    const minimo = necesita?.(config) ?? 1;
    const alcanzan = hay >= minimo;
    empezar.disabled = !alcanzan;
    conteo.classList.toggle('falta', !alcanzan);
    conteo.textContent = alcanzan
      ? `${hay} ${nombreCartas}${textoCategorias()}`
      : `Hay ${hay} cartas y esta partida usa hasta ${minimo}. Agrega otra categoría o nivel, o baja las rondas.`;
  }
  const opcion = (clave, resto) => crearSelector({
    ...resto, valor: config[clave],
    alCambiar: (valor) => {
      config[clave] = valor;
      if (clave === 'categorias') config.todas = valor.length === idsCategorias.length;
      guardar(`config.${ficha.id}`, config);
      revisar();
    },
  });
  revisar();

  return [
    crearBarra(ficha.nombre),
    crear('details.reglas', {},
      crear('summary', {}, '¿Cómo se juega?'),
      crear('ol', {}, reglas.map((r) => crear('li', {}, r)))),
    elegirModo && opcion('modo', { titulo: 'Modo', opciones: MODOS }),
    ...opciones.map(({ clave, ...resto }) => opcion(clave, resto)),
    niveles && opcion('niveles', { titulo: 'Nivel', ayuda: 'Pueden combinar', multiple: true, opciones: niveles }),
    elegirCategorias && contenido.categorias.length > 1 && opcion('categorias', { titulo: 'Categorías', ayuda: 'Todas, o toquen las que quieran', multiple: true, todas: { nombre: 'Todas al azar', emoji: '🎲' }, columnas: 2, opciones: contenido.categorias }),
    tiempos && opcion('segundos', { titulo: 'Tiempo por turno', opciones: tiempos.map((s) => ({ id: s, nombre: `${s} s` })) }),
    rondas && opcion('rondas', { titulo: tituloRondas, ayuda: ayudaRondas, opciones: rondas.map((r) => ({ id: r, nombre: String(r) })) }),
    nodoExtra?.(),
    crear('div.pie-fijo', {}, conteo, empezar),
  ];
}

// ---------- Sorteo ----------
/** Ruleta para decidir quién empieza. alListo(indice) recibe 0 o 1. */
export function nodosSorteo({ jugadores, pregunta, alListo }) {
  const nombres = jugadores.map((j) => j.nombre);
  const ruleta = crearRuleta({
    opciones: [...nombres, ...nombres, ...nombres],
    colores: ['#ff5c94', '#ffa63d'],
  });
  const titulo = crear('h1.titular', { role: 'status' }, pregunta);
  const boton = crear('button.boton.boton-principal', {
    type: 'button',
    onclick: async () => {
      boton.disabled = true;
      const salio = await ruleta.girar();
      if (salio === null || !boton.isConnected) return;
      const primero = salio % 2;
      sonido.ganar();
      titulo.textContent = `¡Empieza ${nombres[primero]}!`;
      boton.replaceWith(crear('button.boton.boton-principal', {
        type: 'button', onclick: () => alListo(primero),
      }, 'Vamos'));
    },
  }, 'Girar la ruleta');
  return [crearBarra('', { casa: true }), crear('div.partida-sorteo', {}, titulo, ruleta.elemento), crear('div.al-fondo', {}, boton)];
}

/** Título corto para la barra del resumen. */
export const textoTurno = (partida) => `Ronda ${Math.floor(partida.turno / 2) + 1} de ${partida.rondas}`;

/** Línea "Ronda 1 de 3 · 60 segundos" para la tapa. */
export const textoRonda = (partida) => crear('p.partida-ronda', {},
  `Ronda ${Math.floor(partida.turno / 2) + 1} de ${partida.rondas} · ${partida.segundos} segundos`);

// ---------- Escena de turno ----------
/**
 * Escena a pantalla completa donde el fondo es el reloj: se vacía con el tiempo.
 *  - insignia: nodo arriba a la derecha
 *  - cuerpo:   lo principal; se esconde al pausar
 *  - pie:      nodos debajo del cuerpo (botones)
 */
export function crearEscenaTurno({ segundos, insignia, cuerpo, pie, notaPausa, alTerminar, alCambiar }) {
  const pausa = crear('div.turno-pausa', { hidden: true },
    crear('h2.titular', {}, 'En pausa'),
    crear('p', {}, notaPausa),
    crear('button.boton.boton-claro', { type: 'button', onclick: reanudar }, 'Seguir'),
    crear('button.boton.boton-salida', { type: 'button', onclick: irACasa }, emoji('🏠'), 'Ir al inicio'));
  const elemento = crear('section.turno', {}, crear('div.turno-nivel', { 'aria-hidden': 'true' }));
  const reloj = crearTemporizador({ segundos, fondo: elemento, alTerminar, alCambiar });
  elemento.append(
    crear('div.turno-cabeza', {},
      crear('button.boton-icono', { type: 'button', 'aria-label': 'Pausar', onclick: pausar }, '⏸'),
      reloj.elemento, insignia),
    cuerpo, ...pie, pausa);

  function pausar() {
    if (!reloj.corriendo) return;
    reloj.pausar();
    pausa.hidden = false;
    cuerpo.style.visibility = 'hidden';
    pausa.querySelector('button').focus();
  }
  function reanudar() {
    pausa.hidden = true;
    cuerpo.style.visibility = '';
    reloj.iniciar();
  }
  return {
    elemento,
    pausar,
    iniciar() { mantenerEncendida(); reloj.iniciar(); },
    detener() { reloj.detener(); permitirApagar(); },
    get corriendo() { return reloj.corriendo; },
  };
}

// ---------- Final ----------
/**
 * Registra el resultado y devuelve { nodos, celebrar }.
 *  - unidad: ['acierto', 'aciertos']
 *  - claveRecord: con qué opciones se compara el récord en equipo
 *  - propio: { titulo, detalle, puntaje } para juegos sin ganador ni premio
 *  - extra:  nodo opcional entre el premio y los botones
 *  - elegir(lista): cómo sortear el premio (con dos celulares debe salir el mismo)
 */
export function prepararFinal({ ficha, jugadores, partida, premios, unidad, extra, alRevancha, alConfigurar, claveRecord, propio, elegir = alAzar, textoConfigurar = 'Cambiar opciones' }) {
  const { puntos, modo, rondas, segundos, niveles } = partida;
  const total = puntos[0] + puntos[1];
  const nivelPremio = elegir(niveles);
  let encabezado, detalle, premio, festejar = true;

  if (propio) {
    encabezado = propio.titulo;
    detalle = propio.detalle;
  } else if (modo === 'duelo' && puntos[0] !== puntos[1]) {
    const gana = puntos[0] > puntos[1] ? 0 : 1;
    registrarPartida(ficha.id, gana);
    encabezado = `¡Ganó ${jugadores[gana].nombre}!`;
    premio = elegir(premios.ganador[nivelPremio])
      .replaceAll('{gana}', jugadores[gana].nombre)
      .replaceAll('{pierde}', jugadores[1 - gana].nombre);
  } else {
    premio = elegir(premios.juntos[nivelPremio]);
    if (modo === 'duelo') {
      registrarPartida(ficha.id, null);
      encabezado = '¡Empate!';
      detalle = 'Nadie gana, nadie lava los platos. ¿Desempatan?';
    } else {
      const { anterior, esNuevo } = registrarRecord(claveRecord ?? `${ficha.id}.${segundos}s.${rondas}r`, total);
      encabezado = esNuevo ? '¡Nuevo récord!' : 'Buen equipo';
      if (esNuevo) detalle = anterior ? `Superaron su marca anterior de ${anterior}.` : 'Es su primera marca con estas opciones.';
      else detalle = anterior ? `Su récord con estas opciones es ${anterior}.` : 'Todavía no tienen una marca con estas opciones.';
      festejar = esNuevo;
    }
  }

  const carta = crearTarjeta({
    dorso: crear('span.premio-dorso', {}, emoji('🎁'), 'Toca para ver el premio'),
    frente: crear('p.premio-texto', {}, premio ?? ''),
  });
  const botonPremio = crear('button.premio', {
    type: 'button', 'aria-label': 'Ver el premio',
    onclick: () => {
      if (carta.elemento.classList.contains('volteada')) return;
      carta.voltear();
      botonPremio.setAttribute('aria-label', premio);
    },
  }, carta.elemento);

  return {
    nodos: [
      crearBarra('', { casa: true }),
      crear('div.partida-resumen', {}, crear('h1.titular', { role: 'status' }, encabezado),
        detalle && crear('p.frase', {}, detalle)),
      modo === 'duelo' || propio?.puntaje
        ? crearPuntaje({ jugadores, puntos })
        : modo === 'equipo' && crear('p.partida-equipo', {}, crear('strong', {}, String(total)), ` ${unidad[total === 1 ? 0 : 1]} juntos`),
      !propio && botonPremio,
      extra,
      crear('div.acciones.al-fondo', {},
        crear('button.boton.boton-principal', { type: 'button', onclick: () => { sonido.toque(); alRevancha(); } }, propio ? 'Jugar otra vez' : 'Revancha'),
        crear('button.boton', { type: 'button', onclick: alConfigurar }, textoConfigurar),
        crear('button.boton.boton-plano', { type: 'button', onclick: () => ir('inicio') }, 'Volver al menú')),
    ],
    celebrar() { if (festejar) { sonido.ganar(); lanzarConfeti(); } },
  };
}
