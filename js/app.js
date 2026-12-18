// Punto de entrada: registra pantallas, carga juegos y activa el modo sin internet.
import { crear } from './nucleo/dom.js';
import { leerJugadores } from './nucleo/almacen.js';
import { registrarPantalla, iniciarNavegacion, ir } from './nucleo/navegacion.js';
import { NOMBRE_APP } from './config.js';
import { bienvenida } from './pantallas/bienvenida.js';
import { inicio, aplicarTema } from './pantallas/inicio.js';
import { marcador } from './pantallas/marcador.js';
import { dos } from './pantallas/dos.js';
import { crearBarra } from './componentes/barra.js';

/** Carga el módulo del juego solo cuando se abre. */
function juego(contenedor, ficha) {
  let ciclo = null;
  let vigente = true;
  contenedor.style.setProperty('--color', ficha.color);
  ficha.cargar()
    .then((m) => { if (vigente) ciclo = m.default(contenedor, ficha); })
    .catch((error) => {
      console.error(error);
      if (!vigente) return;
      contenedor.replaceChildren(crearBarra(ficha.nombre),
        crear('p.frase', {}, 'No se pudo abrir este juego. Vuelve al menú e inténtalo otra vez.'));
    });
  return {
    alSalir() { vigente = false; ciclo?.alSalir?.(); },
    alCasa() { if (ciclo?.alCasa) ciclo.alCasa(); else ir('inicio'); },
    alVolver() { if (ciclo?.alVolver) ciclo.alVolver(); else ir('inicio'); },
  };
}

document.title = NOMBRE_APP;
aplicarTema();
iniciarNavegacion(document.querySelector('#app'));
registrarPantalla('bienvenida', bienvenida);
registrarPantalla('inicio', inicio);
registrarPantalla('marcador', marcador);
registrarPantalla('dos', dos);
registrarPantalla('juego', juego);
ir(leerJugadores() ? 'inicio' : 'bienvenida');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Sin modo offline:', e));
}
