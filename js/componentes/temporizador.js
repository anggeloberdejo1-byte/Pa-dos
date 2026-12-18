// Temporizador con cuenta regresiva. Mide contra el reloj real (no suma
// intervalos), así no se atrasa aunque el teléfono vaya lento.
import { crear } from '../nucleo/dom.js';
import { sonido } from '../nucleo/sonido.js';

/**
 * crearTemporizador({ segundos, alTerminar, fondo })
 *  - alCambiar(fraccion): cada segundo, con lo que queda entre 1 y 0
 *  - fondo: elemento opcional que se "vacía" con el tiempo (variable CSS --queda).
 * Devuelve { elemento, iniciar, pausar, detener, ajustar, corriendo, restante }.
 * ajustar(ms) lo pone en hora (con dos celulares manda el reloj del anfitrión).
 */
export function crearTemporizador({ segundos, alTerminar, alCambiar, fondo }) {
  const numero = crear('span.reloj-numero', {}, String(segundos));
  const elemento = crear('div.reloj', { role: 'timer', 'aria-label': 'Segundos restantes' }, numero);
  const total = segundos * 1000;
  let restante = total;
  let limite = 0;
  let intervalo = null;
  let ultimo = segundos;

  function pintar() {
    const s = Math.ceil(restante / 1000);
    fondo?.style.setProperty('--queda', String(restante / total));
    if (s === ultimo) return;
    ultimo = s;
    numero.textContent = String(s);
    alCambiar?.(restante / total);
    elemento.classList.toggle('apuro', s <= 10);
    fondo?.classList.toggle('apuro', s <= 10);
    if (s > 0 && s <= 5) sonido.apuro();
    else if (s > 5 && s <= 10) sonido.tic();
  }
  function latido() {
    restante = Math.max(0, limite - performance.now());
    pintar();
    if (restante === 0) { detener(); sonido.final(); alTerminar?.(); }
  }
  function iniciar() {
    if (intervalo || restante === 0) return;
    limite = performance.now() + restante;
    intervalo = setInterval(latido, 100);
  }
  function detener() { clearInterval(intervalo); intervalo = null; }
  function pausar() {
    if (!intervalo) return;
    restante = Math.max(0, limite - performance.now());
    detener();
  }
  const queda = () => (intervalo ? Math.max(0, limite - performance.now()) : restante);
  function ajustar(ms) {
    if (Math.abs(ms - queda()) < 300) return; // diferencias que no se notan
    restante = Math.min(ms, total);
    limite = performance.now() + restante;
    pintar();
  }
  fondo?.style.setProperty('--queda', '1');
  return { elemento, iniciar, pausar, detener, ajustar, get corriendo() { return intervalo !== null; }, get restante() { return queda(); } };
}

/** Cuenta 3-2-1-¡Ya! a pantalla completa. Devuelve { promesa, cancelar }. */
export function cuentaRegresiva(contenedor, { pasos = ['3', '2', '1', '¡Ya!'], pausa = 750 } = {}) {
  const cifra = crear('div.cuenta-cifra', { role: 'status' });
  const capa = crear('div.cuenta', {}, cifra);
  contenedor.append(capa);
  let reloj;
  const promesa = new Promise((resolver) => {
    let i = 0;
    (function paso() {
      if (i === pasos.length) { capa.remove(); resolver(); return; }
      cifra.textContent = pasos[i];
      cifra.classList.remove('salta');
      void cifra.offsetWidth; // reinicia la animación
      cifra.classList.add('salta');
      if (i === pasos.length - 1) sonido.ya(); else sonido.cuenta();
      i++;
      reloj = setTimeout(paso, pausa);
    })();
  });
  return { promesa, cancelar() { clearTimeout(reloj); capa.remove(); } };
}
