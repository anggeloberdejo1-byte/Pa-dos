// Ventana de confirmación con <dialog> nativo. Resuelve true o false.
import { crear } from '../nucleo/dom.js';

export function confirmar({ titulo, texto, si = 'Sí', no = 'Cancelar' }) {
  return new Promise((resolver) => {
    const cerrar = (v) => { dialogo.close(); dialogo.remove(); resolver(v); };
    const dialogo = crear('dialog.dialogo', {
      'aria-label': titulo,
      oncancel: (e) => { e.preventDefault(); cerrar(false); },
    },
      crear('h2', {}, titulo),
      texto && crear('p', {}, texto),
      crear('div.dialogo-botones', {},
        crear('button.boton', { type: 'button', onclick: () => cerrar(false) }, no),
        crear('button.boton.boton-plano', { type: 'button', onclick: () => cerrar(true) }, si)));
    document.body.append(dialogo);
    dialogo.showModal();
  });
}
/** Cierra cualquier ventana abierta como si tocaran "Cancelar". */
export function cerrarDialogo() {
  const abierto = document.querySelector('dialog[open]');
  abierto?.dispatchEvent(new Event('cancel', { cancelable: true }));
  return Boolean(abierto);
}
