// 📅 RETOS DE LA SEMANA: cinco retos que cambian solos cada lunes, con racha.
import { crear } from '../../js/nucleo/dom.js';
import { leer, guardar } from '../../js/nucleo/almacen.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearBarra } from '../../js/componentes/barra.js';
import { lanzarConfeti } from '../../js/componentes/confeti.js';
import { crearEscenario, cargarContenido } from '../../js/componentes/partida.js';

const POR_NIVEL = { suave: 2, romantico: 2, picante: 1 }; // retos de cada semana
const CAMBIOS = 3;                                        // cambios permitidos por semana
const CLAVE = 'semana'; // { numero, ids, hechos, cambios, completas: [números de semana] }
const DIA = 86400000;

/** Semanas completas desde el lunes 5 de enero de 1970, con la fecha de este teléfono. */
export function numeroDeSemana(fecha = new Date()) {
  const dias = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / DIA;
  return Math.floor((dias - 4) / 7);
}

/** Mezcla siempre igual, para que la misma semana dé los mismos retos. */
function mezclaFija(lista, semilla) {
  const copia = [...lista];
  let s = semilla;
  for (let i = copia.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Va recorriendo el mazo, así tarda meses en repetir un reto. */
export function retosDeSemana(cartas, numero) {
  return Object.entries(POR_NIVEL).flatMap(([nivel, cuantos]) => {
    const mazo = mezclaFija(cartas.filter((c) => c.nivel === nivel), 7);
    return Array.from({ length: cuantos }, (_, i) => mazo[(numero * cuantos + i) % mazo.length].id);
  });
}

/** Semanas seguidas completas hasta hoy. La actual cuenta si ya la terminaron. */
export function calcularRacha(completas, numero) {
  const hechas = new Set(completas);
  let n = hechas.has(numero) ? numero : numero - 1;
  let racha = 0;
  while (hechas.has(n--)) racha++;
  return racha;
}

export default (contenedor, ficha) => {
  const escenario = crearEscenario({ contenedor, enCurso: () => false, alAbandonar: () => {} });
  let cartas = null;
  cargarContenido({ url: new URL('./cartas.json', import.meta.url), escenario, ficha, alListo: (c) => { cartas = c.cartas; pintar(); } });

  function estado() {
    const numero = numeroDeSemana();
    const guardado = leer(CLAVE, { completas: [] });
    const existen = guardado.ids?.every((id) => cartas.some((c) => c.id === id));
    if (guardado.numero === numero && existen) return guardado;
    const nuevo = { numero, ids: retosDeSemana(cartas, numero), hechos: [], cambios: CAMBIOS, completas: guardado.completas };
    guardar(CLAVE, nuevo);
    return nuevo;
  }

  function marcar(id) {
    const e = estado();
    if (!e.ids.includes(id)) { pintar(); return; } // cambió la semana con la app abierta
    const ya = e.hechos.includes(id);
    const estaba = e.completas.includes(e.numero);
    e.hechos = ya ? e.hechos.filter((h) => h !== id) : [...e.hechos, id];
    const completa = e.hechos.length === e.ids.length;
    e.completas = e.completas.filter((n) => n !== e.numero);
    if (completa) e.completas.push(e.numero);
    guardar(CLAVE, e);
    pintar();
    if (completa && !estaba) { sonido.ganar(); lanzarConfeti(); } else if (ya) sonido.pasar(); else sonido.acierto();
  }

  function cambiar(id) {
    const e = estado();
    if (!e.ids.includes(id) || e.cambios === 0) { pintar(); return; }
    const { nivel } = cartas.find((c) => c.id === id);
    const opciones = cartas.filter((c) => c.nivel === nivel && !e.ids.includes(c.id));
    e.ids = e.ids.map((x) => (x === id ? opciones[Math.floor(Math.random() * opciones.length)].id : x));
    e.cambios--;
    guardar(CLAVE, e);
    sonido.voltear();
    pintar();
  }

  function pintar() {
    const e = estado();
    const racha = calcularRacha(e.completas, e.numero);
    const faltan = e.ids.length - e.hechos.length;
    const dias = 7 - ((new Date().getDay() + 6) % 7); // hasta el próximo lunes
    escenario.fase(crearBarra(ficha.nombre),
      crear('div.semana-racha', {}, crear('strong', {}, `🔥 ${racha}`),
        crear('span', {}, racha === 1 ? 'semana completa' : racha ? 'semanas seguidas' : 'Completen los cinco y empiecen su racha')),
      crear('p.turno-de.juego-abierto', { role: 'status' }, faltan === 0 ? '¡Semana completa!' : faltan === 1 ? 'Falta 1 reto' : `Faltan ${faltan} retos`),
      crear('ul.lista', {}, e.ids.map((id) => {
        const { texto } = cartas.find((c) => c.id === id);
        const hecho = e.hechos.includes(id);
        return crear('li', {},
          crear('button.boton-icono', {
            type: 'button', 'aria-pressed': String(hecho), 'aria-label': `${hecho ? 'Desmarcar' : 'Marcar como hecho'}: ${texto}`, onclick: () => marcar(id),
          }, hecho ? '✅' : '⬜'),
          crear(`span.crece${hecho ? '.hecho' : ''}`, {}, texto),
          !hecho && e.cambios > 0 && crear('button.boton-icono', {
            type: 'button', 'aria-label': `Cambiar reto: ${texto}`, onclick: () => cambiar(id),
          }, '🔄'));
      })),
      crear('p.frase.suave', {}, `Les quedan ${e.cambios} ${e.cambios === 1 ? 'cambio' : 'cambios'} 🔄. Los retos nuevos llegan ${dias === 1 ? 'mañana' : `en ${dias} días`}.`));
  }

  return escenario.ciclo;
};
