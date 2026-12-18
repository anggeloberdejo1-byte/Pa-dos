// Motor de los juegos "una carta tras otra contra reloj": Charadas, Tararea…
// Flujo: configurar → ruleta → [tapa → 3-2-1 → turno → resumen] → final
import { crear, emoji, esperar } from '../nucleo/dom.js';
import { leer, leerJugadores } from '../nucleo/almacen.js';
import { sonido } from '../nucleo/sonido.js';
import { crearMazo } from '../nucleo/mazo.js';
import { cuentaRegresiva } from './temporizador.js';
import { crearTarjeta, tamanoTexto } from './tarjeta.js';
import { crearPuntaje } from './puntaje.js';
import { tapa } from './tapa.js';
import { crearBarra } from './barra.js';
import { crearVistaFrente, esperarEnFrente } from './frente.js';
import { pedirPermiso } from '../nucleo/inclinacion.js';
import {
  crearEscenario, cargarContenido, cartasElegidas, nodosConfiguracion, nodosSorteo,
  textoRonda, textoTurno, crearEscenaTurno, prepararFinal,
} from './partida.js';

/** Suma de un turno; las faltas restan, pero nunca deja el turno bajo cero. */
const sumar = (jugadas) => Math.max(0, jugadas.reduce((s, j) => s + j.puntos, 0));

/**
 * Crea un juego completo. Opciones:
 *  - url:               dirección del cartas.json
 *  - configInicial:     modo, segundos, rondas, niveles, categorias y lo que añada `opciones`
 *  - opciones:          selectores extra para la pantalla de configuración
 *  - reglas:            textos de "¿Cómo se juega?"
 *  - pregunta:          título de la ruleta ("¿Quién actúa primero?")
 *  - mensajeTapa(otro, partida): instrucción para quien recibe el teléfono
 *  - pases, textoPasar: cuántas cartas se pueden pasar y cómo se llama el botón
 *  - segundosPorCarta:  ritmo estimado, para saber si alcanzan las cartas
 *  - respuestas:        [{ puntos, boton, detalle }] de menor a mayor puntaje
 *  - unidad:            ['acierto', 'aciertos']
 *  - alConfigurar(contenido, config): ajustar contenido antes de mostrar la configuración (opcional)
 *  - nodoExtra({ escenario, configurar }): bloque propio en la configuración (opcional)
 *  - prepararMazo(partida, cartas, contenido): mazo propio con sacar() (opcional).
 *                       Cada carta puede traer `valor` (2 = vale doble) y `reto` (texto)
 *  - enFrente(partida): true si se juega con el teléfono en la frente (opcional)
 *  - notaResumen(carta): texto pequeño bajo cada carta en el resumen (opcional)
 *  - sinPista:          no mostrar la segunda parte de la carta como pista
 *  - extraCarta(contenido, partida, carta): nodo opcional dentro de cada carta
 */
export function crearJuegoDeCartas(contenedor, ficha, juego) {
  const jugadores = leerJugadores();
  const config = { ...juego.configInicial, ...leer(`config.${ficha.id}`, {}) };
  let contenido = null;
  let partida = null;       // null cuando no hay partida en curso
  const escenario = crearEscenario({ contenedor, enCurso: () => partida !== null, alAbandonar: configurar });
  const { fase } = escenario;

  cargarContenido({
    url: juego.url, escenario, ficha,
    alListo: (c) => { contenido = c; configurar(); },
  });

  // ---------- 1. Configurar ----------
  function configurar() {
    partida = null;
    juego.alConfigurar?.(contenido, config);
    fase(...nodosConfiguracion({
      ficha, contenido, config, elegirModo: true, reglas: juego.reglas, opciones: juego.opciones,
      tiempos: [30, 60, 90], rondas: [1, 2, 3, 5],
      necesita: (c) => Math.ceil((c.rondas * 2 * c.segundos) / juego.segundosPorCarta),
      nodoExtra: juego.nodoExtra && (() => juego.nodoExtra({ escenario, configurar })),
      alEmpezar: () => iniciar(),
    }));
  }

  /** primero: quién empieza (0 o 1); si no se indica, lo decide la ruleta. */
  function iniciar(primero = null) {
    partida = {
      ...config,
      primero,
      turno: 0,              // 0 … rondas*2 - 1
      puntos: [0, 0],        // puntos como adivinador de cada jugador
      sinCartas: false,
    };
    const cartas = cartasElegidas(contenido.cartas, config);
    partida.mazo = juego.prepararMazo?.(partida, cartas, contenido) ?? crearMazo(ficha.id, cartas);
    partida.frente = juego.enFrente?.(partida) ?? false;
    if (primero === null) sortear();
    else pasarTelefono();
  }

  // ---------- 2. Ruleta ----------
  function sortear() {
    fase(...nodosSorteo({
      jugadores, pregunta: juego.pregunta,
      alListo: (i) => { partida.primero = i; pasarTelefono(); },
    }));
  }

  // ---------- 3. Tapa ----------
  /** Quien tiene el teléfono en este turno. */
  const actorActual = () => (partida.primero + partida.turno) % 2;
  /** Quien adivina: en la frente, es quien tiene el teléfono. */
  const adivinaActual = () => (partida.frente ? actorActual() : 1 - actorActual());

  function pasarTelefono() {
    const actor = actorActual();
    fase();
    tapa(contenedor, {
      jugador: jugadores[actor],
      indice: actor,
      mensaje: juego.mensajeTapa(jugadores[1 - actor].nombre, partida),
      extra: textoRonda(partida),
      boton: 'Tengo el teléfono',
      alListo: () => (partida.frente ? ponerEnFrente() : contar()),
    });
  }

  function contar() {
    fase();
    const cuenta = cuentaRegresiva(contenedor);
    escenario.limpiar = cuenta.cancelar;
    // Si salen o cambian de app durante la cuenta, se regresa a la tapa.
    escenario.pausar = pasarTelefono;
    cuenta.promesa.then(jugarTurno);
  }

  async function ponerEnFrente() {
    const actual = partida;
    const permitido = await pedirPermiso(); // debe pedirse justo después del toque
    if (!escenario.vivo || partida !== actual) return;
    const espera = esperarEnFrente({
      companero: jugadores[1 - actorActual()].nombre, permitido, alListo: contar,
    });
    fase(espera.nodo);
    escenario.limpiar = espera.cancelar;
  }

  // ---------- 4. Turno ----------
  function jugarTurno() {
    const jugadas = [];       // [{ carta, puntos }] — 0 puntos = no la adivinó
    let carta = null, tarjeta = null, pases = juego.pases, listoDesde = 0, terminado = false;

    const mesa = crear('div.turno-mesa', { 'aria-live': 'polite' });
    const total = crear('span.turno-aciertos', { 'aria-label': `Van en ${juego.unidad[1]}` }, '0');
    const botonPasar = crear('button.boton.boton-pasar', { type: 'button', onclick: () => responder(0) });
    const botones = juego.respuestas.map((r, i) => crear(`button.boton.boton-acierto${r.puntos < 0 ? '.boton-falta' : i ? '.boton-extra' : ''}`, {
      type: 'button', onclick: () => responder(r.puntos),
    }, r.boton, r.detalle && crear('span.boton-detalle', {}, r.detalle)));
    const escena = crearEscenaTurno({
      segundos: partida.segundos, insignia: total, cuerpo: mesa,
      pie: partida.frente ? [] : [crear(`div.turno-botones${botones.length > 1 ? '.de-tres' : ''}`, {}, botonPasar, botones)],
      notaPausa: 'La carta está tapada para que nadie haga trampa.',
      alTerminar: () => terminar(),
    });

    const vista = partida.frente && crearVistaFrente({
      mesa,
      alResponder: (acierto) => {
        if (!acierto && pases === 0 && escena.corriendo) return 'sin-pases';
        return responder(acierto ? 1 : 0) ? (acierto ? 'acierto' : 'pasar') : null;
      },
      alSeguir: () => siguiente(),
    });

    function pintarPases() {
      botonPasar.replaceChildren(juego.textoPasar, crear('span.boton-detalle', {}, pases ? `quedan ${pases}` : 'no quedan'));
      botonPasar.disabled = pases === 0;
    }

    function siguiente() {
      if (terminado) return;
      carta = partida.mazo.sacar();
      if (!carta) { partida.sinCartas = true; terminar(); return; }
      listoDesde = performance.now() + 350; // ignora toques dobles accidentales
      const dorada = carta.valor > 1;
      if (dorada) sonido.dorada();
      if (vista) { vista.mostrar(carta); return; }
      const ancho = mesa.clientWidth - 48;
      tarjeta = crearTarjeta({
        dorso: emoji(ficha.emoji),
        frente: crear(`div.carta${dorada ? '.dorada' : ''}`, {},
          crear('span.carta-categoria', {}, emoji(carta.categoria.emoji), carta.categoria.nombre, dorada && ` · vale ${carta.valor}`),
          crear('div', {},
            crear('p.carta-texto', { estilo: { 'font-size': `${tamanoTexto(carta.texto, ancho)}px` } }, carta.texto),
            !juego.sinPista && carta.pista && crear('p.carta-pista', {}, carta.pista)),
          juego.extraCarta?.(contenido, partida, carta)
            || (carta.reto ? crear('span.reto-carta', {}, emoji('🤪'), carta.reto) : crear('span'))),
      });
      mesa.append(tarjeta.elemento);
      tarjeta.voltear();
    }

    /** base: puntos de la respuesta (0 = pasar). Devuelve true si se anotó. */
    function responder(base) {
      if (terminado || !carta || !escena.corriendo || performance.now() < listoDesde) return false;
      if (!base && pases === 0) return false;
      const puntos = base * (carta.valor ?? 1);
      jugadas.push({ carta, puntos });
      total.textContent = String(sumar(jugadas));
      if (puntos > 0) sonido.acierto();
      else if (puntos < 0) sonido.final();
      else { pases--; sonido.pasar(); pintarPases(); }
      if (vista) { carta = null; return true; } // la vista muestra el veredicto y luego sigue
      tarjeta.salir(puntos > 0 ? 'arriba' : 'lado');
      siguiente();
      return true;
    }

    async function terminar() {
      if (terminado) return;
      terminado = true;
      escena.detener();
      if (vista) vista.destruir();
      escenario.pausar = null;
      [botonPasar, ...botones].forEach((b) => { b.disabled = true; });
      // La última carta queda en la lista por si la adivinaron justo al final.
      if (carta) jugadas.push({ carta, puntos: 0, ultima: true });
      escena.elemento.classList.add('terminado');
      await esperar(1100);
      if (escena.elemento.isConnected) resumir(jugadas);
    }

    fase(escena.elemento);
    escenario.limpiar = () => { terminado = true; if (vista) vista.destruir(); escena.detener(); };
    escenario.pausar = escena.pausar;
    pintarPases();
    siguiente();
    if (!terminado) escena.iniciar();
  }

  // ---------- 5. Resumen del turno ----------
  function resumir(jugadas) {
    const adivina = adivinaActual();
    const base = [...partida.puntos];
    /** Puntajes posibles de una carta; al tocarla, rota entre ellos. */
    const valoresDe = (carta) => [0, ...juego.respuestas.map((r) => r.puntos * (carta.valor ?? 1))];
    const variosPuntos = juego.respuestas.length > 1;
    const titulo = crear('h1.titular', { role: 'status' });
    const detalle = crear('p.suave');
    const marcador = crear('div');
    const ultimo = partida.turno + 1 >= partida.rondas * 2 || partida.sinCartas;
    const { nombre } = jugadores[adivina];

    function recalcular() {
      const n = jugadas.filter((j) => j.puntos > 0).length;
      const suma = sumar(jugadas);
      partida.puntos = [...base];
      partida.puntos[adivina] += suma;
      titulo.textContent = n === 0 ? 'Ninguna…' : n === 1 ? '¡1 acierto!' : `¡${n} aciertos!`;
      if (variosPuntos) detalle.textContent = `${nombre} suma ${suma} ${suma === 1 ? 'punto' : 'puntos'}`;
      else detalle.textContent = partida.modo === 'duelo' ? `${suma} ${suma === 1 ? 'punto' : 'puntos'} para ${nombre}` : `${nombre} adivinó`;
      marcador.replaceChildren(partida.modo === 'duelo'
        ? crearPuntaje({ jugadores, puntos: partida.puntos })
        : crear('p.partida-equipo', {}, 'Van ', crear('strong', {}, String(partida.puntos[0] + partida.puntos[1])), ' en equipo'));
    }

    const filas = jugadas.map((j) => {
      const marca = crear('span.jugada-marca');
      const boton = crear('button.jugada', {
        type: 'button',
        onclick: () => {
          const valores = valoresDe(j.carta);
          j.puntos = valores[(valores.indexOf(j.puntos) + 1) % valores.length];
          sonido.toque();
          pintar();
          recalcular();
        },
      }, crear('span.jugada-texto', {}, j.carta.valor > 1 && emoji('🌟 '), j.carta.texto,
        juego.notaResumen && crear('span.jugada-nota', {}, juego.notaResumen(j.carta)),
        j.ultima && crear('span.jugada-nota', {}, 'Se acabó el tiempo')), marca);
      function pintar() {
        boton.setAttribute('aria-pressed', String(j.puntos > 0));
        boton.classList.toggle('falta', j.puntos < 0);
        marca.textContent = !j.puntos ? '' : j.puntos < 0 ? '−1' : variosPuntos || j.puntos > 1 ? `+${j.puntos}` : '✓';
      }
      pintar();
      return crear('li', {}, boton);
    });

    recalcular();
    fase(
      crearBarra(textoTurno(partida), { casa: true }),
      crear('div.partida-resumen', {}, titulo, detalle),
      marcador,
      filas.length > 0 && crear('p.suave.jugadas-ayuda', {}, '¿Algo quedó mal? Toca la carta para corregirla.'),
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
      ficha, jugadores, partida: terminada, premios: contenido.premios, unidad: juego.unidad,
      claveRecord: `${ficha.id}.${terminada.segundos}s.${terminada.rondas}r${terminada.frente ? '.frente' : ''}`,
      alRevancha: () => iniciar(1 - terminada.primero), alConfigurar: configurar,
    });
    fase(...final.nodos);
    final.celebrar();
  }

  return escenario.ciclo;
}
