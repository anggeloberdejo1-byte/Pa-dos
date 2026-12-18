// 🖐️ BAJA UN DEDO: pierde quien se quede primero sin dedos.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { elegirALaVez } from '../../js/componentes/mitades.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

function jugarRonda(ctx) {
  const { partida, jugadores } = ctx;
  const mitades = elegirALaVez({
    jugadores, progreso: `Frase ${partida.turno + 1}`,
    antetitulo: 'Baja un dedo si…', titulo: `…${partida.mazo.sacar().texto}.`,
    opciones: [{ id: 'bajo', texto: 'Bajo un dedo' }, { id: 'salvo', texto: 'Me salvé' }],
    alTocar: sonido.toque,
    alListo: (respuestas, { centro }) => {
      respuestas.forEach((r, i) => { if (r === 'bajo') partida.puntos[i]--; });
      pintarDedos();
      const bajaron = respuestas.filter((r) => r === 'bajo').length;
      const fin = partida.puntos.includes(0);
      if (fin) sonido.final(); else if (bajaron) sonido.acierto(); else sonido.pasar();
      centro.replaceChildren(crear('button.boton.boton-principal', { type: 'button', onclick: ctx.seguir },
        fin ? '¡Sin dedos! Ver final' : ['Ninguno. Seguir', 'Uno menos. Seguir', '¡Los dos! Seguir'][bajaron]));
    },
  });
  // Los dedos que le quedan a cada uno, a la vista de su dueño.
  const dedos = jugadores.map(() => crear('p.dedos'));
  function pintarDedos() {
    dedos.forEach((d, i) => {
      const quedan = partida.puntos[i];
      d.setAttribute('aria-label', `Quedan ${quedan} dedos`);
      d.replaceChildren(...Array.from({ length: partida.dedos }, (_, n) => crear(`span${n < quedan ? '' : '.abajo'}`)));
    });
  }
  pintarDedos();
  mitades.lados.forEach((lado, i) => lado.firstChild.after(dedos[i]));
  ctx.fase(mitades.elemento);
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { dedos: 5, niveles: ['suave', 'romantico'], categorias: ['todo'] },
  modo: 'duelo',
  opciones: [{
    clave: 'dedos', titulo: 'Dedos para empezar',
    opciones: [
      { id: 5, nombre: '5 dedos', emoji: '🖐️', detalle: 'Partida rápida' },
      { id: 10, nombre: '10 dedos', emoji: '👐', detalle: 'Partida larga' },
    ],
  }],
  reglas: [
    'Pongan el teléfono entre los dos: cada uno tiene su mitad de la pantalla.',
    'Si la frase es verdad en tu caso, bajas un dedo. ¡Sin mentir!',
    'Pierde quien se quede primero sin dedos.',
  ],
  necesita: (c) => c.dedos * 2,
  preparar: (p, cartas) => { p.puntos = [p.dedos, p.dedos]; p.total = cartas.length; },
  terminado: (p) => p.puntos.includes(0),
  jugarRonda,
  unidad: ['dedo', 'dedos'],
});
