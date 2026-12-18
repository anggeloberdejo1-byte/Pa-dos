// 🫙 FRASCO DE DESEOS: cada uno mete papelitos y de vez en cuando sacan uno al azar.
import { crear, emoji, alAzar } from '../../js/nucleo/dom.js';
import { leer, guardar, leerJugadores } from '../../js/nucleo/almacen.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearBarra } from '../../js/componentes/barra.js';
import { lanzarConfeti } from '../../js/componentes/confeti.js';
import { crearSelector, NIVELES } from '../../js/componentes/selector.js';
import { confirmar } from '../../js/componentes/dialogo.js';
import { cartaGrande } from '../../js/componentes/juego-rondas.js';
import { crearEscenario, cargarContenido } from '../../js/componentes/partida.js';

const CLAVE = 'frasco'; // { pendientes: [{ texto, autor }], cumplidos: [{ texto, autor }] }
const leerFrasco = () => leer(CLAVE, { pendientes: [], cumplidos: [] });

export default (contenedor, ficha) => {
  const jugadores = leerJugadores();
  const escenario = crearEscenario({ contenedor, enCurso: () => false, alAbandonar: () => {} });
  const config = { niveles: ['suave', 'romantico'], ...leer('config.frasco', {}) };
  let contenido = null;
  let autor = 0;
  cargarContenido({ url: new URL('./cartas.json', import.meta.url), escenario, ficha, alListo: (c) => { contenido = c; frasco(); } });

  function frasco() {
    const { pendientes, cumplidos } = leerFrasco();
    const n = pendientes.length;
    // Cada papelito lleva el color de quien lo escribió. El texto no se ve hasta sacarlo.
    const papeles = pendientes.slice(-42).map((d, i) => crear(`span.papelito.jugador-${d.autor}`, { estilo: { '--giro': `${(i * 47) % 50 - 25}deg` } }));
    escenario.fase(crearBarra(ficha.nombre),
      crear('div.frasco', { 'aria-hidden': 'true' }, crear('div.frasco-tapa'), crear('div.frasco-vidrio', {}, papeles)),
      crear('p.turno-de.juego-abierto', { role: 'status' }, n ? `${n} ${n === 1 ? 'deseo' : 'deseos'} en el frasco` : 'El frasco está vacío'),
      crear('p.frase.suave', {}, n ? 'Nadie ve lo que hay adentro hasta que lo saquen.' : 'Metan cosas que les gustaría hacer juntos y saquen una cuando quieran.'),
      crear('div.acciones.al-fondo', {},
        cumplidos.length > 0 && crear('button.boton', { type: 'button', onclick: verCumplidos }, `Cumplidos (${cumplidos.length})`),
        crear('button.boton', { type: 'button', onclick: escribir }, 'Meter un deseo'),
        crear('button.boton.boton-principal', { type: 'button', disabled: n === 0, onclick: sacar }, 'Sacar uno al azar')));
  }

  function escribir() {
    const aviso = crear('p.aviso', { role: 'alert' });
    const campo = crear('textarea.campo.frasco-campo', {
      maxlength: 120, rows: 3, 'aria-label': 'Tu deseo', placeholder: 'Me gustaría que…',
      oninput: () => { aviso.textContent = ''; },
    });
    let ideas = null;
    function idea() {
      if (!ideas?.quedan) ideas = crearMazo('frasco', contenido.cartas.filter((c) => config.niveles.includes(c.nivel)));
      campo.value = ideas.sacar().texto;
      aviso.textContent = '';
      sonido.voltear();
    }
    function meter() {
      const texto = campo.value.trim().replace(/\s+/g, ' ');
      if (!texto) { aviso.textContent = 'Escribe un deseo o pide una idea.'; campo.focus(); return; }
      const f = leerFrasco();
      guardar(CLAVE, { ...f, pendientes: [...f.pendientes, { texto, autor }] });
      campo.value = '';
      sonido.acierto();
      aviso.textContent = '¡Adentro! Puedes meter otro.';
    }
    escenario.fase(crearBarra('Meter un deseo', { casa: true }),
      crearSelector({
        titulo: '¿De quién es?', valor: autor, alCambiar: (v) => { autor = v; },
        opciones: jugadores.map((j, i) => ({ id: i, nombre: j.nombre, emoji: j.avatar })),
      }),
      campo, aviso,
      crear('button.boton', { type: 'button', onclick: idea }, emoji('💡'), 'Dame una idea'),
      crearSelector({
        titulo: 'Ideas de nivel', ayuda: 'Pueden combinar', multiple: true, opciones: NIVELES, valor: config.niveles,
        alCambiar: (v) => { config.niveles = v; ideas = null; guardar('config.frasco', config); },
      }),
      crear('div.acciones.al-fondo', {},
        crear('button.boton', { type: 'button', onclick: frasco }, 'Ver el frasco'),
        crear('button.boton.boton-principal', { type: 'button', onclick: meter }, 'Meter al frasco')));
    escenario.volver = frasco;
  }

  function sacar() {
    const deseo = alAzar(leerFrasco().pendientes);
    /** Quita este deseo del frasco y, si se cumplió, lo pasa a la otra lista. */
    const quitar = (cumplido) => {
      const f = leerFrasco();
      const i = f.pendientes.findIndex((d) => d.texto === deseo.texto && d.autor === deseo.autor);
      f.pendientes.splice(i, 1);
      if (cumplido) f.cumplidos.unshift(deseo);
      guardar(CLAVE, f);
    };
    escenario.fase(crearBarra('Salió este', { casa: true }),
      cartaGrande({ dorso: '🫙', categoria: `Deseo de ${jugadores[deseo.autor].nombre} ${jugadores[deseo.autor].avatar}`, texto: deseo.texto }),
      crear('div.acciones.al-fondo', {},
        crear('button.boton.boton-acierto', {
          type: 'button', onclick: () => { quitar(true); sonido.ganar(); frasco(); lanzarConfeti(); },
        }, '¡Cumplido!'),
        crear('button.boton', { type: 'button', onclick: () => { sonido.pasar(); frasco(); } }, 'Devolver al frasco'),
        crear('button.boton.boton-plano', {
          type: 'button',
          onclick: async () => {
            if (await confirmar({ titulo: '¿Botar este deseo?', texto: 'Se borra del frasco.', si: 'Botar', no: 'Dejarlo' })) { quitar(false); frasco(); }
          },
        }, 'Botar este deseo')));
    escenario.volver = frasco;
  }

  function verCumplidos() {
    const { cumplidos } = leerFrasco();
    escenario.fase(crearBarra('Deseos cumplidos', { casa: true }),
      crear('ul.lista', {}, cumplidos.map((d, i) => crear('li', {},
        crear('span', {}, `${jugadores[d.autor].avatar} ${d.texto}`),
        crear('button.boton-icono', {
          type: 'button', 'aria-label': `Borrar ${d.texto}`,
          onclick: () => {
            const f = leerFrasco();
            f.cumplidos.splice(i, 1);
            guardar(CLAVE, f);
            sonido.pasar();
            if (f.cumplidos.length) verCumplidos(); else frasco();
          },
        }, '✕')))),
      crear('div.pie-fijo', {}, crear('button.boton.boton-principal', { type: 'button', onclick: frasco }, 'Volver al frasco')));
    escenario.volver = frasco;
  }

  return escenario.ciclo;
};
