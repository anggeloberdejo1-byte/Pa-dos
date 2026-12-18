// 🫵 ¿QUIÉN ES MÁS PROBABLE QUE…?: cuenta 3-2-1 y los dos señalan a la vez.
import { crear } from '../../js/nucleo/dom.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { cuentaRegresiva } from '../../js/componentes/temporizador.js';
import { crearJuegoDeRondas, cartaGrande } from '../../js/componentes/juego-rondas.js';

function jugarRonda(ctx) {
  const { jugadores, partida, escenario, contenedor } = ctx;
  const carta = partida.mazo.sacar();
  const texto = `…${carta.texto}?`;
  mostrar();

  function mostrar() {
    ctx.fase(...ctx.cabecera(),
      crear('p.turno-de', {}, '¿Quién es más probable que…'),
      cartaGrande({ dorso: '🫵', categoria: 'Léanla juntos', texto }),
      crear('button.boton.boton-principal.al-fondo', { type: 'button', onclick: contar }, '3, 2, 1… ¡señalar!'));
  }
  function contar() {
    const cuenta = cuentaRegresiva(contenedor, { pasos: ['3', '2', '1', '🫵'], pausa: 800 });
    escenario.limpiar = cuenta.cancelar;
    escenario.pausar = mostrar;
    cuenta.promesa.then(anotar);
  }
  function anotar() {
    const votar = (quien) => () => {
      partida.historial.push(quien);
      if (quien === null) sonido.pasar();
      else { partida.puntos[quien]++; sonido.acierto(); }
      ctx.seguir();
    };
    ctx.fase(...ctx.cabecera(),
      crear('p.enunciado', {}, `¿Quién es más probable que ${carta.texto}?`),
      crear('p.turno-de', {}, '¿A quién señalaron los dos?'),
      crear('div.fila-botones', {}, jugadores.map((j, i) => crear(`button.boton.boton-alto.boton-jugador.jugador-${i}`, {
        type: 'button', onclick: votar(i),
      }, crear('span.emoji', { 'aria-hidden': 'true' }, j.avatar), j.nombre))),
      crear('button.boton', { type: 'button', onclick: votar(null) }, 'No coincidimos'));
  }
}

export default (contenedor, ficha) => crearJuegoDeRondas(contenedor, ficha, {
  url: new URL('./cartas.json', import.meta.url),
  configInicial: { rondas: 10, niveles: ['suave', 'romantico'], categorias: ['todo'] },
  reglas: [
    'Lean la frase en voz alta y piensen en quién encaja más.',
    'Toquen el botón: al terminar la cuenta 3, 2, 1, los dos señalan a la vez.',
    'Si señalaron a la misma persona, anótenlo. Al final sale el veredicto.',
  ],
  rondas: [5, 10, 15, 20], tituloRondas: 'Frases', ayudaRondas: null,
  necesita: (c) => c.rondas,
  jugarRonda,
  finalPropio: ({ puntos, historial }, jugadores) => {
    const juntos = historial.filter((q) => q !== null).length;
    const empate = puntos[0] === puntos[1];
    return {
      titulo: empate ? 'Igual de culpables' : `${jugadores[puntos[0] > puntos[1] ? 0 : 1].nombre} es más probable`,
      detalle: `Coincidieron en ${juntos} de ${historial.length}. Estas fueron las veces que señalaron a cada uno:`,
      puntaje: true,
    };
  },
});
