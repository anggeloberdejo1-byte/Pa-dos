// Navegación entre pantallas, incluido el botón "atrás" del teléfono.
//
// Cada pantalla es una función (contenedor, datos) que dibuja su contenido y
// puede devolver { alSalir(), alVolver() }:
//   - alSalir:  limpiar temporizadores, etc.
//   - alVolver: qué hacer al tocar "atrás". Si no existe, se regresa al inicio.

import { cerrarDialogo } from '../componentes/dialogo.js';
import { quitarConfeti } from '../componentes/confeti.js';

const pantallas = {};
let contenedor = null;
let actual = { nombre: null };
let hayGuardia = false;   // hay una entrada extra en el historial para atrapar "atrás"
let ignorarPop = false;

export function registrarPantalla(nombre, funcion) { pantallas[nombre] = funcion; }

export function iniciarNavegacion(elemento) {
  contenedor = elemento;
  addEventListener('popstate', () => {
    if (ignorarPop) { ignorarPop = false; return; }
    hayGuardia = false;
    if (actual.nombre === 'inicio') return;
    if (!cerrarDialogo()) volver(); // con una ventana abierta, "atrás" solo la cierra
    // Si seguimos en una pantalla interna, hay que volver a poner la guardia.
    if (actual.nombre !== 'inicio') ponerGuardia();
  });
}

function ponerGuardia() {
  if (!hayGuardia) { history.pushState({ guardia: true }, ''); hayGuardia = true; }
}

/** Lo mismo que el botón "atrás" del teléfono. */
export function volver() {
  if (actual.alVolver) actual.alVolver();
  else ir('inicio');
}

export function ir(nombre, datos) {
  actual.alSalir?.();
  quitarConfeti();
  contenedor.replaceChildren();
  contenedor.className = `pantalla pantalla-${nombre}`;
  scrollTo(0, 0);
  actual = { nombre };
  const ciclo = pantallas[nombre](contenedor, datos);
  if (actual.nombre === nombre) Object.assign(actual, ciclo);
  if (nombre === 'inicio') {
    if (hayGuardia) { hayGuardia = false; ignorarPop = true; history.back(); }
  } else ponerGuardia();
}
