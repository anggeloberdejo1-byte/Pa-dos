// Modo "teléfono en la frente": el texto sale de lado y grande para que lo lea
// la otra persona. Inclinar hacia abajo = acierto; hacia arriba = pasar.
import { crear, emoji } from '../nucleo/dom.js';
import { escucharPostura, postura } from '../nucleo/inclinacion.js';

const ABAJO = -0.5, ARRIBA = 0.6, DERECHO = 0.32;

function crearRotor(...hijos) {
  const rotor = crear('div.rotor', {}, ...hijos);
  let previa = null;
  const girar = ({ rotacion }) => {
    if (rotacion === previa) return;
    previa = rotacion;
    rotor.style.setProperty('--giro', `${rotacion}deg`);
    rotor.classList.toggle('de-lado', Math.abs(rotacion) === 90);
  };
  girar(postura());
  return { rotor, girar };
}

/** Letra que llena la carta horizontal sin salirse (en px). */
export function tamanoFrente(texto, ancho, alto) {
  const masLarga = Math.max(...texto.split(/\s+/).map((p) => p.length));
  return Math.round(Math.max(22, Math.min(112, ancho / (masLarga * 0.62), Math.sqrt((ancho * alto) / (texto.length * 1.05)))));
}

/**
 * Espera a que el teléfono esté de lado y vertical sobre la frente.
 * Devuelve { nodo, cancelar }. Siempre hay un botón por si no hay sensor.
 */
export function esperarEnFrente({ companero, permitido, alListo }) {
  let desde = null, hecho = false;
  const listo = () => { if (hecho) return; hecho = true; dejar(); alListo(); };
  const aviso = crear('p', { role: 'status' }, permitido
    ? `Inclina hacia abajo si acertaste y hacia arriba para pasar.`
    : `No tengo permiso para sentir el movimiento. ${companero} tocará Acierto o Pasar en la pantalla.`);
  const dejar = permitido ? escucharPostura((p) => {
    const quieto = p.deLado && Math.abs(p.inclinacion) < DERECHO;
    if (!quieto) desde = null;
    else if (desde === null) desde = performance.now();
    else if (performance.now() - desde > 700) listo();
  }) : () => {};
  const nodo = crear('section.frente-espera', {},
    crear('div.frente-dibujo', { 'aria-hidden': 'true' }, '📱'),
    crear('h1.titular', {}, 'Ponlo de lado en tu frente'),
    crear('p', {}, `Con la pantalla hacia ${companero}. Empieza solo cuando esté en su lugar.`),
    aviso,
    crear('button.boton.boton-claro', { type: 'button', onclick: listo }, permitido ? 'Empezar sin esperar' : 'Empezar'));
  return { nodo, cancelar() { hecho = true; dejar(); } };
}

/**
 * Vista del turno. alResponder(true|false) debe devolver:
 *   'acierto' | 'pasar' → muestra el veredicto y luego llama a alSeguir()
 *   'sin-pases'         → avisa y deja la misma carta
 *   null                → no pasa nada (en pausa, etc.)
 */
export function crearVistaFrente({ mesa, alResponder, alSeguir }) {
  mesa.classList.add('mesa-frente');
  const contenido = crear('div.frente-contenido');
  const controles = crear('div.frente-controles', { hidden: true },
    crear('button.boton.boton-pasar', { type: 'button', onclick: () => intentar(false) }, 'Pasar'),
    crear('button.boton.boton-acierto', { type: 'button', onclick: () => intentar(true) }, 'Acierto'));
  const { rotor, girar } = crearRotor(contenido, controles);
  mesa.append(rotor);
  let armado = false;      // hay que volver a la posición recta entre una carta y otra
  let esperando = false;   // se está mostrando un veredicto
  let reloj = null;

  function intentar(acierto) {
    if (esperando) return;
    const veredicto = alResponder(acierto);
    if (!veredicto) return;
    armado = false;
    esperando = true;
    rotor.dataset.veredicto = veredicto;
    if (veredicto !== 'sin-pases') contenido.replaceChildren(crear('p.frente-veredicto', {}, veredicto === 'acierto' ? '¡Acierto!' : 'Pasa'));
    else contenido.append(crear('p.frente-sin-pases', {}, 'Ya no quedan pases'));
    const conSensor = postura().hayDatos;
    reloj = setTimeout(() => { reloj = null; if (!conSensor || armado) continuar(); }, 650);
  }
  function continuar() {
    if (!esperando || reloj) return;
    esperando = false;
    const repetir = rotor.dataset.veredicto === 'sin-pases';
    delete rotor.dataset.veredicto;
    if (repetir) contenido.querySelector('.frente-sin-pases')?.remove();
    else alSeguir();
  }
  const dejar = escucharPostura((p) => {
    controles.hidden = true;
    girar(p);
    if (Math.abs(p.inclinacion) < DERECHO) { armado = true; if (esperando) continuar(); }
    else if (armado && !esperando && p.inclinacion < ABAJO) intentar(true);
    else if (armado && !esperando && p.inclinacion > ARRIBA) intentar(false);
  });
  // Sin sensor, la pareja responde con botones.
  const revision = setTimeout(() => { controles.hidden = postura().hayDatos; }, 500);

  return {
    mostrar(carta) {
      const caja = [mesa.clientWidth, mesa.clientHeight].sort((a, b) => b - a);
      const nodo = crear(`div.frente-carta${carta.valor > 1 ? '.dorada' : ''}`, {},
        crear('span.carta-categoria', {}, emoji(carta.categoria.emoji), carta.categoria.nombre, carta.valor > 1 && ' · vale 2'),
        crear('div', {},
          crear('p.carta-texto', { estilo: { 'font-size': `${tamanoFrente(carta.texto, caja[0] - 48, Math.max(90, caja[1] - 190))}px` } }, carta.texto),
          carta.pista && crear('p.carta-pista', {}, carta.pista)),
        carta.reto ? crear('span.reto-carta', {}, emoji('🤪'), carta.reto) : crear('span'));
      contenido.replaceChildren(nodo);
    },
    destruir() { dejar(); clearTimeout(reloj); clearTimeout(revision); },
  };
}
