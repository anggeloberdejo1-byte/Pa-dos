// 🤔 ¿QUÉ PREFIERES?: los dos eligen a la vez, cada uno en su lado.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { elegirALaVez } from '../../js/componentes/mitades.js';
import { crearJuegoDeRondas } from '../../js/componentes/juego-rondas.js';

function jugarRonda(ctx) {
  const { partida, jugadores } = ctx;
  const [a, b] = partida.mazo.sacar().partes;
  const mitades = elegirALaVez({
    jugadores, titulo: '¿Qué prefieres?', progreso: ctx.progreso,
    opciones: [{ id: 'a', texto: a }, { id: 'b', texto: b }],
    alTocar: sonido.toque,
    alListo: ([x, y], { centro }) => {
      const iguales = x === y;
      if (iguales) { partida.puntos[0]++; sonido.acierto(); } else sonido.pasar();
      centro.replaceChildren(crear('button.boton.boton-principal', { type: 'button', onclick: ctx.seguir },
        iguales ? '¡Coinciden! Seguir' : 'Distintos. ¡Defiéndanse! Seguir'));
    },
  });
  mitades.elemento.classList.add('en-columna');
  ctx.fase(mitades.elemento);
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { rondas: 10, niveles: ['suave', 'romantico'], categorias: ['todo'] },
  modo: 'equipo',
  reglas: [
    'Pongan el teléfono entre los dos: cada uno tiene su mitad de la pantalla.',
    'Elijan a la vez. La respuesta del otro se ve cuando ambos tocaron.',
    'Cada coincidencia suma 1 para los dos. Si no coinciden, a defender su elección.',
  ],
  rondas: [5, 10, 15, 20], tituloRondas: 'Dilemas', ayudaRondas: null,
  necesita: (c) => c.rondas,
  unidad: ['coincidencia', 'coincidencias'],
  jugarRonda,
});
