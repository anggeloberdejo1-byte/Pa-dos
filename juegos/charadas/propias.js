// Cartas propias de la pareja: chistes internos, amigos, lugares…
// Se guardan solo en este teléfono.
import { crear, emoji } from '../../js/nucleo/dom.js';
import { leer, guardar } from '../../js/nucleo/almacen.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearBarra } from '../../js/componentes/barra.js';

const CLAVE = 'propias.charadas';
export const CATEGORIA = { id: 'propias', nombre: 'Nuestras cartas', emoji: '💞' };

export const leerPropias = () => leer(CLAVE, []);
export const cartasPropias = () => leerPropias().map((texto) => ({
  id: `propias:${texto}`, texto, categoria: CATEGORIA, nivel: 'propia',
}));

/** Nodos de la pantalla para agregar y borrar cartas. */
export function pantallaPropias({ alTerminar }) {
  const aviso = crear('p.aviso', { role: 'alert' });
  const campo = crear('input.campo', {
    type: 'text', maxlength: 60, placeholder: 'Ej.: El día que nos perdimos', autocomplete: 'off',
    enterkeyhint: 'done', 'aria-label': 'Nueva carta', oninput: () => { aviso.textContent = ''; },
  });
  const lista = crear('ul.propias-lista');
  const vacio = crear('p.frase.suave', {}, 'Todavía no hay cartas. ¿Qué cosa solo entienden ustedes dos?');

  function pintar() {
    const cartas = leerPropias();
    vacio.hidden = cartas.length > 0;
    lista.replaceChildren(...cartas.map((texto) => crear('li', {},
      crear('span', {}, texto),
      crear('button.boton-icono', {
        type: 'button', 'aria-label': `Borrar ${texto}`,
        onclick: () => { guardar(CLAVE, leerPropias().filter((c) => c !== texto)); sonido.pasar(); pintar(); },
      }, '✕'))));
  }
  function agregar(e) {
    e.preventDefault();
    const texto = campo.value.trim().replace(/\s+/g, ' ');
    const cartas = leerPropias();
    if (!texto) { aviso.textContent = 'Escribe algo para la carta.'; return; }
    if (cartas.some((c) => c.toLowerCase() === texto.toLowerCase())) { aviso.textContent = 'Esa carta ya está.'; return; }
    guardar(CLAVE, [texto, ...cartas]);
    campo.value = '';
    sonido.acierto();
    pintar();
    campo.focus();
  }
  pintar();
  return [
    crearBarra('Nuestras cartas'),
    crear('p.suave', {}, 'Escriban chistes internos, amigos, lugares o anécdotas. Salen mezcladas en el juego y solo se guardan en este teléfono.'),
    crear('form.propias-forma', { onsubmit: agregar, novalidate: true }, campo,
      crear('button.boton.boton-acierto', { type: 'submit' }, 'Agregar')),
    aviso, vacio, lista,
    crear('div.pie-fijo', {}, crear('button.boton.boton-principal', { type: 'button', onclick: alTerminar }, 'Listo')),
  ];
}

/** Bloque para la pantalla de configuración. */
export function bloquePropias(alAbrir) {
  const n = leerPropias().length;
  return crear('button.propias-bloque', { type: 'button', onclick: alAbrir },
    emoji('💞'),
    crear('span', {}, crear('strong', {}, 'Nuestras cartas'),
      n ? `${n} ${n === 1 ? 'carta escrita' : 'cartas escritas'} por ustedes` : 'Escriban sus chistes internos y lugares'),
    crear('span', { 'aria-hidden': 'true' }, '✏️'));
}
