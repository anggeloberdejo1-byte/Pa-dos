// Marcador histórico, juego por juego.
import { crear } from '../nucleo/dom.js';
import { leerJugadores, leerMarcador, borrarMarcador, totales } from '../nucleo/almacen.js';
import { ir } from '../nucleo/navegacion.js';
import { crearBarra } from '../componentes/barra.js';
import { crearPuntaje } from '../componentes/puntaje.js';
import { confirmar } from '../componentes/dialogo.js';
import { JUEGOS } from '../../juegos/catalogo.js';

export function marcador(contenedor) {
  const jugadores = leerJugadores();
  const datos = leerMarcador();
  const puntos = totales();
  const jugados = JUEGOS.filter((j) => datos[j.id]);
  const diferencia = Math.abs(puntos[0] - puntos[1]);
  const lider = jugadores[puntos[0] > puntos[1] ? 0 : 1].nombre;

  let frase;
  if (!jugados.length) frase = 'Todavía no hay partidas. ¡La primera vale doble en orgullo!';
  else if (!diferencia) frase = 'Van empatados. Esto hay que resolverlo hoy.';
  else frase = `${lider} lleva la ventaja por ${diferencia}. ¿Lo vas a permitir?`;

  async function borrar() {
    const si = await confirmar({
      titulo: '¿Borrar el marcador?',
      texto: 'Se pierden todas las victorias y empates. No se puede deshacer.',
      si: 'Borrar', no: 'Conservar',
    });
    if (si) { borrarMarcador(); ir('marcador'); }
  }

  contenedor.append(
    crearBarra('Marcador'),
    crearPuntaje({ jugadores, puntos }),
    crear('p.frase', {}, frase),
    jugados.length > 0 && crear('table.tabla', {},
      crear('thead', {}, crear('tr', {},
        crear('th', { scope: 'col' }, 'Juego'),
        ...jugadores.map((j) => crear('th', { scope: 'col' }, j.nombre)),
        crear('th', { scope: 'col' }, 'Empates'))),
      crear('tbody', {}, jugados.map((j) => crear('tr', {},
        crear('th', { scope: 'row' }, `${j.emoji} ${j.nombre}`),
        crear('td', {}, String(datos[j.id].victorias[0])),
        crear('td', {}, String(datos[j.id].victorias[1])),
        crear('td', {}, String(datos[j.id].empates)))))) || '',
    crear('div.acciones.al-fondo', {},
      jugados.length > 0 && crear('button.boton.boton-plano', { type: 'button', onclick: borrar }, 'Borrar marcador'),
      crear('button.boton', { type: 'button', onclick: () => ir('bienvenida') }, 'Cambiar nombres')),
  );
}
