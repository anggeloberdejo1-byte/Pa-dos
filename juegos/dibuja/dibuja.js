// 🎨 DIBUJA Y ADIVINA
// Flujo: configurar → ruleta → [tapa → palabra secreta → 3-2-1 → dibujo → resultado] → final
import { crear, emoji, esperar } from '../../js/nucleo/dom.js';
import { leer, leerJugadores } from '../../js/nucleo/almacen.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { cuentaRegresiva } from '../../js/componentes/temporizador.js';
import { crearTarjeta, tamanoTexto } from '../../js/componentes/tarjeta.js';
import { crearBarra } from '../../js/componentes/barra.js';
import { crearPuntaje } from '../../js/componentes/puntaje.js';
import { crearHerramientas, exposicion } from './herramientas.js';
import { tapa } from '../../js/componentes/tapa.js';
import {
  crearEscenario, cargarContenido, cartasElegidas, nodosConfiguracion, nodosSorteo,
  textoRonda, textoTurno, crearEscenaTurno, prepararFinal,
} from '../../js/componentes/partida.js';

const CAMBIOS = 2;               // veces que se puede cambiar la palabra por turno
const CONFIG_INICIAL = {
  modo: 'duelo', segundos: 60, rondas: 2, niveles: ['suave'],
  categorias: ['animales', 'cosas', 'comida', 'lugares', 'escenas', 'latino'],
};
const REGLAS = [
  'Quien dibuja ve la palabra en secreto. Puede cambiarla hasta dos veces.',
  'Luego pone el teléfono donde los dos lo vean y dibuja con el dedo. No vale hablar ni escribir letras.',
  'Quien adivina gana 3, 2 o 1 puntos: mientras más rápido, más puntos.',
  'Quien dibuja gana 1 punto si le adivinan, así que conviene dibujar bien.',
];
/** Puntos para quien adivina, según la fracción de tiempo que queda. */
const puntosPorRapidez = (fraccion) => (fraccion > 2 / 3 ? 3 : fraccion > 1 / 3 ? 2 : 1);

export default function dibuja(contenedor, ficha) {
  const jugadores = leerJugadores();
  const config = { ...CONFIG_INICIAL, ...leer(`config.${ficha.id}`, {}) };
  let contenido = null;
  let partida = null;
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
      ficha, contenido, config, elegirModo: true, reglas: REGLAS, tiempos: [45, 60, 90], rondas: [1, 2, 3, 5],
      necesita: (c) => c.rondas * 2 * (1 + CAMBIOS),
      alEmpezar: () => iniciar(),
    }));
  }

  function iniciar(primero = null) {
    partida = {
      ...config,
      mazo: crearMazo(ficha.id, cartasElegidas(contenido.cartas, config)),
      primero,
      turno: 0,
      puntos: [0, 0],
      dibujos: [],           // [{ imagen, texto, autor }] para la exposición final
    };
    if (primero === null) sortear();
    else pasarTelefono();
  }

  function sortear() {
    fase(...nodosSorteo({
      jugadores, pregunta: '¿Quién dibuja primero?',
      alListo: (i) => { partida.primero = i; pasarTelefono(); },
    }));
  }

  const artistaActual = () => (partida.primero + partida.turno) % 2;

  // ---------- 2. Tapa ----------
  function pasarTelefono() {
    const artista = artistaActual();
    fase();
    tapa(contenedor, {
      jugador: jugadores[artista],
      indice: artista,
      mensaje: `Te toca dibujar. Vas a ver una palabra secreta: que ${jugadores[1 - artista].nombre} no mire todavía.`,
      extra: textoRonda(partida),
      boton: 'Ver mi palabra',
      alListo: () => verPalabra(partida.mazo.sacar(), CAMBIOS),
    });
  }

  // ---------- 3. Palabra secreta ----------
  function verPalabra(carta, cambios) {
    const mesa = crear('div.palabra-secreta', { 'aria-live': 'polite' });
    const otra = crear('button.boton', { type: 'button', onclick: cambiar });
    let tarjeta = null;

    function mostrar() {
      const ancho = Math.min(contenedor.clientWidth, 480) - 84;
      tarjeta = crearTarjeta({
        dorso: emoji('🎨'),
        frente: crear('div.carta', {},
          crear('span.carta-categoria', {}, emoji(carta.categoria.emoji), carta.categoria.nombre),
          crear('p.carta-texto', { estilo: { 'font-size': `${tamanoTexto(carta.texto, ancho)}px` } }, carta.texto),
          crear('span.carta-pista', {}, carta.pista ?? '')),
      });
      mesa.append(tarjeta.elemento);
      tarjeta.voltear();
      otra.textContent = cambios ? `Otra palabra (quedan ${cambios})` : 'Sin más cambios';
      otra.disabled = cambios === 0;
    }
    function cambiar() {
      cambios--;
      tarjeta.salir('lado');
      carta = partida.mazo.sacar();
      mostrar();
    }

    fase(
      crearBarra('Tu palabra secreta', { casa: true }),
      mesa,
      crear('p.frase', {}, 'Memorízala. Al empezar, pon el teléfono donde los dos lo vean.'),
      crear('div.acciones.al-fondo', {}, otra,
        crear('button.boton.boton-principal', {
          type: 'button',
          onclick: () => {
            fase();
            const cuenta = cuentaRegresiva(contenedor);
            escenario.limpiar = cuenta.cancelar;
            // Si salen durante la cuenta, se regresa a la misma palabra.
            escenario.pausar = () => verPalabra(carta, cambios);
            cuenta.promesa.then(() => dibujar(carta));
          },
        }, 'Empezar a dibujar')),
    );
    mostrar();
  }

  // ---------- 4. Dibujo ----------
  function dibujar(carta) {
    let valor = 3, terminado = false;

    const { lienzo, elemento: herramientas } = crearHerramientas();
    const etiquetaPuntos = crear('span', {}, '+3 puntos');
    const adivino = crear('button.boton.boton-acierto', { type: 'button', onclick: () => terminar('adivino') }, '¡Adivinó!', etiquetaPuntos);
    const rendirse = crear('button.boton.boton-pasar', { type: 'button', onclick: () => terminar('rendidos') }, 'Nos rendimos');

    const escena = crearEscenaTurno({
      segundos: partida.segundos,
      insignia: crear('span.insignia-dibuja', { 'aria-hidden': 'true' }, jugadores[artistaActual()].avatar),
      cuerpo: lienzo.elemento,
      pie: [
        herramientas,
        crear('div.turno-botones', {}, rendirse, adivino),
      ],
      notaPausa: 'El dibujo los espera tal como quedó.',
      alCambiar: (fraccion) => {
        valor = puntosPorRapidez(fraccion);
        etiquetaPuntos.textContent = valor === 1 ? '+1 punto' : `+${valor} puntos`;
      },
      alTerminar: () => terminar('tiempo'),
    });
    escena.elemento.classList.add('estudio');

    async function terminar(motivo) {
      if (terminado || (motivo !== 'tiempo' && !escena.corriendo)) return;
      terminado = true;
      escena.detener();
      escenario.pausar = null;
      lienzo.bloquear();
      adivino.disabled = rendirse.disabled = true;
      const imagen = lienzo.imagen();
      if (motivo === 'adivino') sonido.acierto();
      else if (motivo === 'rendidos') sonido.pasar();
      else { escena.elemento.classList.add('terminado'); await esperar(1100); }
      if (escena.elemento.isConnected) mostrarResultado({ carta, imagen, motivo, valor });
    }

    fase(escena.elemento);
    escenario.limpiar = () => { terminado = true; escena.detener(); lienzo.destruir(); };
    escenario.pausar = escena.pausar;
    escena.iniciar();
  }

  // ---------- 5. Resultado del turno ----------
  function mostrarResultado({ carta, imagen, motivo, valor }) {
    const artista = artistaActual();
    const adivina = 1 - artista;
    const base = [...partida.puntos];
    const ultimo = partida.turno + 1 >= partida.rondas * 2;
    let acertado = motivo === 'adivino';

    partida.dibujos.push({ imagen, texto: carta.texto, autor: jugadores[artista].nombre });

    const titulo = crear('h1.titular', { role: 'status' });
    const detalle = crear('p.puntos-ganados');
    const marcador = crear('div');
    const corregir = crear('button.boton.boton-plano', {
      type: 'button', onclick: () => { acertado = !acertado; sonido.toque(); recalcular(); },
    });

    function recalcular() {
      partida.puntos = [...base];
      if (acertado) { partida.puntos[adivina] += valor; partida.puntos[artista] += 1; }
      titulo.textContent = acertado ? '¡Adivinó!' : motivo === 'rendidos' ? 'Se rindieron' : '¡Tiempo!';
      detalle.textContent = acertado
        ? `${jugadores[adivina].nombre} +${valor} · ${jugadores[artista].nombre} +1`
        : 'Nadie suma puntos en este turno.';
      corregir.textContent = acertado ? 'Corregir: no adivinó' : 'Corregir: sí adivinó';
      marcador.replaceChildren(partida.modo === 'duelo'
        ? crearPuntaje({ jugadores, puntos: partida.puntos })
        : crear('p.partida-equipo', {}, 'Van ', crear('strong', {}, String(partida.puntos[0] + partida.puntos[1])), ' en equipo'));
    }
    recalcular();

    fase(
      crearBarra(textoTurno(partida), { casa: true }),
      crear('div.partida-resumen', {}, titulo, detalle),
      crear('figure.cuadro.cuadro-resultado', {},
        crear('img', { src: imagen, alt: `Dibujo de ${carta.texto}` }),
        crear('figcaption', {}, carta.texto)),
      marcador,
      corregir,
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

  // ---------- 6. Final con exposición ----------
  function terminarPartida() {
    const terminada = partida;
    partida = null;
    const final = prepararFinal({
      ficha, jugadores, partida: terminada, premios: contenido.premios,
      unidad: ['punto', 'puntos'], extra: exposicion(terminada.dibujos),
      alRevancha: () => iniciar(1 - terminada.primero), alConfigurar: configurar,
    });
    fase(...final.nodos);
    final.celebrar();
  }

  return escenario.ciclo;
}
