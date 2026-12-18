// 🎭 CHARADAS
// Flujo: configurar → ruleta (quién empieza) → [tapa → 3-2-1 → turno → resumen] → final
import { crear, emoji, esperar } from '../../js/nucleo/dom.js';
import { leer, leerJugadores } from '../../js/nucleo/almacen.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { cuentaRegresiva } from '../../js/componentes/temporizador.js';
import { crearTarjeta, tamanoTexto } from '../../js/componentes/tarjeta.js';
import { crearPuntaje } from '../../js/componentes/puntaje.js';
import { tapa } from '../../js/componentes/tapa.js';
import {
  crearEscenario, cargarContenido, cartasElegidas, nodosConfiguracion, nodosSorteo,
  textoRonda, crearEscenaTurno, prepararFinal,
} from '../../js/componentes/partida.js';

const PASES = 3;                 // pases permitidos por turno
const SEGUNDOS_POR_CARTA = 10;   // ritmo estimado, para saber si alcanzan las cartas
const CONFIG_INICIAL = {
  modo: 'duelo', segundos: 60, rondas: 2, niveles: ['suave'],
  categorias: ['pantalla', 'canciones', 'personajes', 'situaciones', 'latino', 'refranes'],
};
const REGLAS = [
  'Quien tiene el teléfono ve la carta y la actúa sin hablar ni hacer sonidos.',
  'La otra persona adivina en voz alta antes de que se acabe el tiempo.',
  `Si acierta, toquen Acierto. Pueden pasar hasta ${PASES} cartas por turno.`,
  'En duelo, el punto es para quien adivina. En equipo, suman juntos para romper su récord.',
];

export default function charadas(contenedor, ficha) {
  const jugadores = leerJugadores();
  const config = { ...CONFIG_INICIAL, ...leer(`config.${ficha.id}`, {}) };
  let contenido = null;
  let partida = null;       // null cuando no hay partida en curso
  const escenario = crearEscenario({ contenedor, enCurso: () => partida !== null, alAbandonar: configurar });
  const { fase } = escenario;

  cargarContenido({
    url: new URL('./cartas.json', import.meta.url), escenario, ficha,
    alListo: (c) => { contenido = c; configurar(); },
  });

  // ---------- 1. Configurar ----------
  function configurar() {
    partida = null;
    fase(...nodosConfiguracion({
      ficha, contenido, config, reglas: REGLAS, tiempos: [30, 60, 90], rondas: [1, 2, 3, 5],
      necesita: (c) => Math.ceil((c.rondas * 2 * c.segundos) / SEGUNDOS_POR_CARTA),
      alEmpezar: () => iniciar(),
    }));
  }

  /** primero: quién actúa primero (0 o 1); si no se indica, lo decide la ruleta. */
  function iniciar(primero = null) {
    partida = {
      ...config,
      mazo: crearMazo(ficha.id, cartasElegidas(contenido.cartas, config)),
      primero,
      turno: 0,              // 0 … rondas*2 - 1
      puntos: [0, 0],        // puntos como adivinador de cada jugador
      sinCartas: false,
    };
    if (primero === null) sortear();
    else pasarTelefono();
  }

  // ---------- 2. Ruleta: quién actúa primero ----------
  function sortear() {
    fase(...nodosSorteo({
      jugadores, pregunta: '¿Quién actúa primero?',
      alListo: (i) => { partida.primero = i; pasarTelefono(); },
    }));
  }

  // ---------- 3. Tapa ----------
  const actorActual = () => (partida.primero + partida.turno) % 2;

  function pasarTelefono() {
    const actor = actorActual();
    fase();
    tapa(contenedor, {
      jugador: jugadores[actor],
      indice: actor,
      mensaje: `Te toca actuar. ${jugadores[1 - actor].nombre} adivina, así que no puede ver la pantalla.`,
      extra: textoRonda(partida),
      boton: 'Tengo el teléfono',
      alListo: () => {
        fase();
        const cuenta = cuentaRegresiva(contenedor);
        escenario.limpiar = cuenta.cancelar;
        // Si salen o cambian de app durante la cuenta, se regresa a la tapa.
        escenario.pausar = pasarTelefono;
        cuenta.promesa.then(jugarTurno);
      },
    });
  }

  // ---------- 4. Turno ----------
  function jugarTurno() {
    const jugadas = [];       // [{ carta, acierto }]
    let carta = null, tarjeta = null, pases = PASES, listoDesde = 0, terminado = false;

    const mesa = crear('div.turno-mesa', { 'aria-live': 'polite' });
    const aciertos = crear('span.turno-aciertos', { 'aria-label': 'Aciertos' }, '0');
    const botonPasar = crear('button.boton.boton-pasar', { type: 'button', onclick: () => responder(false) });
    const botonAcierto = crear('button.boton.boton-acierto', { type: 'button', onclick: () => responder(true) }, 'Acierto');
    const escena = crearEscenaTurno({
      segundos: partida.segundos, insignia: aciertos, cuerpo: mesa,
      pie: [crear('div.turno-botones', {}, botonPasar, botonAcierto)],
      notaPausa: 'La carta está tapada para que nadie haga trampa.',
      alTerminar: () => terminar(),
    });

    function pintarPases() {
      botonPasar.replaceChildren('Pasar', crear('span.turno-pases', {}, pases ? `quedan ${pases}` : 'no quedan'));
      botonPasar.disabled = pases === 0;
    }

    function siguiente() {
      carta = partida.mazo.sacar();
      if (!carta) { partida.sinCartas = true; terminar(); return; }
      const ancho = mesa.clientWidth - 48;
      tarjeta = crearTarjeta({
        dorso: emoji('🎭'),
        frente: crear('div.carta', {},
          crear('span.carta-categoria', {}, emoji(carta.categoria.emoji), carta.categoria.nombre),
          crear('p.carta-texto', { estilo: { 'font-size': `${tamanoTexto(carta.texto, ancho)}px` } }, carta.texto),
          crear('span.carta-pista', {}, carta.pista ?? '')),
      });
      mesa.append(tarjeta.elemento);
      tarjeta.voltear();
      listoDesde = performance.now() + 350; // ignora toques dobles accidentales
    }

    function responder(acierto) {
      if (terminado || !escena.corriendo || performance.now() < listoDesde) return;
      if (!acierto && pases === 0) return;
      jugadas.push({ carta, acierto });
      if (acierto) {
        sonido.acierto();
        aciertos.textContent = String(jugadas.filter((j) => j.acierto).length);
      } else { pases--; sonido.pasar(); pintarPases(); }
      tarjeta.salir(acierto ? 'arriba' : 'lado');
      siguiente();
    }

    async function terminar() {
      if (terminado) return;
      terminado = true;
      escena.detener();
      escenario.pausar = null;
      botonPasar.disabled = botonAcierto.disabled = true;
      // La última carta queda en la lista por si la adivinaron justo al final.
      if (carta) jugadas.push({ carta, acierto: false, ultima: true });
      escena.elemento.classList.add('terminado');
      await esperar(1100);
      if (escena.elemento.isConnected) resumir(jugadas);
    }

    fase(escena.elemento);
    escenario.limpiar = () => { terminado = true; escena.detener(); };
    escenario.pausar = escena.pausar;
    pintarPases();
    siguiente();
    if (!terminado) escena.iniciar();
  }

  // ---------- 5. Resumen del turno ----------
  function resumir(jugadas) {
    const adivina = 1 - actorActual();
    const base = [...partida.puntos];
    const titulo = crear('h1.titular', { role: 'status' });
    const marcador = crear('div');
    const ultimo = partida.turno + 1 >= partida.rondas * 2 || partida.sinCartas;

    function recalcular() {
      const n = jugadas.filter((j) => j.acierto).length;
      partida.puntos = [...base];
      partida.puntos[adivina] += n;
      titulo.textContent = n === 0 ? 'Ninguna…' : n === 1 ? '¡1 acierto!' : `¡${n} aciertos!`;
      marcador.replaceChildren(partida.modo === 'duelo'
        ? crearPuntaje({ jugadores, puntos: partida.puntos })
        : crear('p.partida-equipo', {}, 'Van ', crear('strong', {}, String(partida.puntos[0] + partida.puntos[1])), ' en equipo'));
    }

    const filas = jugadas.map((j) => {
      const boton = crear('button.jugada', {
        type: 'button', 'aria-pressed': String(j.acierto),
        onclick: () => {
          j.acierto = !j.acierto;
          boton.setAttribute('aria-pressed', String(j.acierto));
          sonido.toque();
          recalcular();
        },
      }, crear('span.jugada-texto', {}, j.carta.texto,
        j.ultima && crear('span.jugada-nota', {}, 'Se acabó el tiempo')),
      crear('span.jugada-marca', { 'aria-hidden': 'true' }));
      return crear('li', {}, boton);
    });

    recalcular();
    fase(
      crear('div.partida-resumen', {}, titulo,
        crear('p.suave', {}, partida.modo === 'duelo' ? `Puntos para ${jugadores[adivina].nombre}` : `${jugadores[adivina].nombre} adivinó`)),
      marcador,
      filas.length > 0 && crear('p.suave.charadas-ayuda', {}, '¿Algo quedó mal? Toca la carta para corregirla.'),
      crear('ul.jugadas', {}, filas),
      partida.sinCartas && crear('p.frase', {}, 'Se acabaron las cartas: vieron todo el mazo.'),
      crear('div.pie-fijo', {}, crear('button.boton.boton-principal', {
        type: 'button',
        onclick: () => {
          if (ultimo) { terminarPartida(); return; }
          partida.turno++;
          pasarTelefono();
        },
      }, ultimo ? 'Ver resultado' : 'Siguiente turno')),
    );
  }

  // ---------- 6. Final ----------
  function terminarPartida() {
    const terminada = partida;
    partida = null; // a partir de aquí, "atrás" ya no pide confirmación
    const final = prepararFinal({
      ficha, jugadores, partida: terminada, premios: contenido.premios,
      unidad: ['acierto', 'aciertos'],
      alRevancha: () => iniciar(1 - terminada.primero), alConfigurar: configurar,
    });
    fase(...final.nodos);
    final.celebrar();
  }

  return escenario.ciclo;
}
