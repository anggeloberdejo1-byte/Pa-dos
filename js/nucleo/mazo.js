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
  const nuevas = mezclar(cartas.filter((c) => !vistas.has(c.id)));
  const repetidas = mezclar(cartas.filter((c) => vistas.has(c.id)));
  let ultima = null; // categoría de la carta anterior, para ir variando

  return {
    /** Devuelve la siguiente carta, o null si ya no quedan. */
    sacar() {
      const pila = nuevas.length ? nuevas : repetidas;
      const otra = pila.findIndex((c) => c.categoria?.id !== ultima);
      const carta = pila.splice(Math.max(otra, 0), 1)[0] ?? null;
      if (carta) {
        ultima = carta.categoria?.id ?? null;
        vistas.add(carta.id);
        guardar(clave, [...vistas]);
      }
      return carta;
    },
    get quedan() { return nuevas.length + repetidas.length; },
  };
}
