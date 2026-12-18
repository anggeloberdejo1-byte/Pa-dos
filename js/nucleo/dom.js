// Utilidades mínimas para crear elementos. Siempre usamos textContent,
// así los nombres que escriben los jugadores nunca se interpretan como HTML.

/** crear('button.boton.grande', { onclick }, 'Texto', otroNodo) */
export function crear(selector, props = {}, ...hijos) {
  const [etiqueta, ...clases] = selector.split('.');
  const nodo = document.createElement(etiqueta || 'div');
  if (clases.length) nodo.className = clases.join(' ');
  for (const [clave, valor] of Object.entries(props)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (clave.startsWith('on')) nodo.addEventListener(clave.slice(2), valor);
    else if (clave === 'estilo') {
      for (const [p, v] of Object.entries(valor)) nodo.style.setProperty(p, v);
    } else nodo.setAttribute(clave, valor === true ? '' : valor);
  }
  nodo.append(...hijos.flat().filter((h) => h !== null && h !== undefined && h !== false));
  return nodo;
}

/** Ícono decorativo (emoji) que los lectores de pantalla ignoran. */
export const emoji = (simbolo) => crear('span.emoji', { 'aria-hidden': 'true' }, simbolo);

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Mezcla Fisher-Yates; devuelve una copia. */
export function mezclar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
