// Todo lo que la app recuerda vive aquí, en localStorage del propio teléfono.
import { PREFIJO } from '../config.js';

const memoria = {}; // respaldo si el navegador bloquea localStorage (modo privado)

export function leer(clave, porDefecto) {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave);
    return crudo === null ? (memoria[clave] ?? porDefecto) : JSON.parse(crudo);
  } catch {
    return memoria[clave] ?? porDefecto;
  }
}

export function guardar(clave, valor) {
  memoria[clave] = valor;
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  } catch { /* sin espacio o bloqueado: seguimos con la copia en memoria */ }
}

// ---------- Jugadores ----------
export const leerJugadores = () => leer('jugadores', null);
export const guardarJugadores = (jugadores) => guardar('jugadores', jugadores);

// ---------- Marcador histórico: { charadas: { victorias: [3, 2], empates: 1 } } ----------
export const leerMarcador = () => leer('marcador', {});
export const borrarMarcador = () => guardar('marcador', {});

/** ganador: 0, 1 o null si hubo empate. */
export function registrarPartida(idJuego, ganador) {
  const marcador = leerMarcador();
  const fila = marcador[idJuego] ?? { victorias: [0, 0], empates: 0 };
  if (ganador === null) fila.empates++;
  else fila.victorias[ganador]++;
  marcador[idJuego] = fila;
  guardar('marcador', marcador);
}

/** Suma de victorias de los dos en todos los juegos. */
export function totales() {
  return Object.values(leerMarcador()).reduce(
    (t, f) => [t[0] + f.victorias[0], t[1] + f.victorias[1]], [0, 0]);
}

// ---------- Récords en equipo ----------
/** Guarda el récord si lo supera. Devuelve { anterior, esNuevo }. */
export function registrarRecord(clave, puntos) {
  const records = leer('records', {});
  const anterior = records[clave] ?? 0;
  const esNuevo = puntos > anterior;
  if (esNuevo) guardar('records', { ...records, [clave]: puntos });
  return { anterior, esNuevo };
}
