// Mazo reutilizable: nunca repite una carta en la misma partida y, entre
// partidas, deja para el final las que ya salieron hace poco.
import { leer, guardar } from './almacen.js';
import { mezclar } from './dom.js';

/** cartas: objetos con un "id" único. */
export function crearMazo(idJuego, cartas) {
  const clave = `vistas.${idJuego}`;
  let vistas = new Set(leer(clave, []));

  // Si ya vieron todas las de esta selección, empezamos de cero con ellas.
  if (cartas.every((c) => vistas.has(c.id))) {
    cartas.forEach((c) => vistas.delete(c.id));
  }
  const pila = [
    ...mezclar(cartas.filter((c) => !vistas.has(c.id))),
    ...mezclar(cartas.filter((c) => vistas.has(c.id))),
  ];

  return {
    /** Devuelve la siguiente carta, o null si ya no quedan. */
    sacar() {
      const carta = pila.shift() ?? null;
      if (carta) {
        vistas.add(carta.id);
        guardar(clave, [...vistas]);
      }
      return carta;
    },
    get quedan() { return pila.length; },
  };
}
