// 🌃 RULETA DE CITAS: la suerte elige el próximo plan. Los que gusten se guardan.
import { crear, emoji } from '../../js/nucleo/dom.js';
import { leer, guardar } from '../../js/nucleo/almacen.js';
import { crearMazo } from '../../js/nucleo/mazo.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearBarra } from '../../js/componentes/barra.js';
import { crearRuleta } from '../../js/componentes/ruleta.js';
import { cartaGrande } from '../../js/componentes/juego-rondas.js';
import { crearEscenario, cargarContenido, cartasElegidas, nodosConfiguracion } from '../../js/componentes/partida.js';

const EN_RULETA = 8;          // planes por giro
const CLAVE = 'citas.guardadas'; // [{ nombre, plan, hecha }]
const guardadas = () => leer(CLAVE, []);

export default (contenedor, ficha) => {
  const config = { niveles: ['suave', 'romantico'], ...leer(`config.${ficha.id}`, {}) };
  const escenario = crearEscenario({ contenedor, enCurso: () => false, alAbandonar: () => {} });
  let contenido = null;
  cargarContenido({ url: new URL('./cartas.json', import.meta.url), escenario, ficha, alListo: (c) => { contenido = c; configurar(); } });

  function configurar() {
    const n = guardadas().filter((g) => !g.hecha).length;
    escenario.fase(...nodosConfiguracion({
      ficha, contenido, config, nombreCartas: 'planes', textoEmpezar: 'A la ruleta',
      necesita: () => EN_RULETA,
      reglas: [
        'Elijan el ánimo y si quieren quedarse en casa o salir.',
        `La ruleta se llena con ${EN_RULETA} planes al azar. Giren y dejen que decida la suerte.`,
        'Si el plan les gusta, guárdenlo. Cuando lo hagan, márquenlo como cumplido.',
      ],
      nodoExtra: () => crear('button.bloque-extra', { type: 'button', onclick: verGuardadas }, emoji('💾'),
        crear('span', {}, crear('strong', {}, 'Planes guardados'), n ? `${n} por hacer` : 'Aquí quedan los que les gusten'),
        crear('span', { 'aria-hidden': 'true' }, '👉')),
      alEmpezar: () => girar(),
    }));
  }

  function girar() {
    const mazo = crearMazo(ficha.id, cartasElegidas(contenido.cartas, config));
    const planes = Array.from({ length: EN_RULETA }, () => mazo.sacar());
    const ruleta = crearRuleta({ opciones: planes.map((p) => p.texto) });
    const boton = crear('button.boton.boton-principal', {
      type: 'button',
      onclick: async () => {
        boton.disabled = true;
        otros.disabled = true;
        const i = await ruleta.girar();
        if (i === null || !boton.isConnected) return;
        sonido.ganar();
        mostrar(planes[i]);
      },
    }, 'Girar');
    const otros = crear('button.boton', { type: 'button', onclick: girar }, 'Cambiar los planes');
    escenario.fase(crearBarra('¿Qué hacemos?', { casa: true }), ruleta.elemento,
      crear('div.acciones.al-fondo', {}, otros, boton));
    escenario.volver = configurar;
  }

  function mostrar(plan) {
    const ya = guardadas().some((g) => g.nombre === plan.texto && !g.hecha);
    const guardarlo = crear('button.boton.boton-acierto', {
      type: 'button', disabled: ya,
      onclick: () => {
        guardar(CLAVE, [{ nombre: plan.texto, plan: plan.pista, hecha: false }, ...guardadas()]);
        sonido.acierto();
        guardarlo.disabled = true;
        guardarlo.textContent = 'Guardado ✓';
      },
    }, ya ? 'Ya está guardado ✓' : 'Guardar este plan');
    escenario.fase(crearBarra('Su próxima cita', { casa: true }),
      cartaGrande({
        dorso: '🌃', categoria: `${plan.categoria.emoji} ${plan.categoria.nombre}`, texto: plan.texto,
        extra: crear('p.carta-pista', {}, plan.pista),
      }),
      crear('div.acciones.al-fondo', {}, guardarlo,
        crear('button.boton', { type: 'button', onclick: girar }, 'Girar otra vez')));
    escenario.volver = configurar;
  }

  function verGuardadas() {
    const lista = guardadas();
    const cambiar = (nuevas, son) => { guardar(CLAVE, nuevas); son(); verGuardadas(); };
    escenario.fase(crearBarra('Planes guardados', { casa: true }),
      !lista.length && crear('p.frase.suave', {}, 'Todavía no hay planes. Giren la ruleta y guarden el que más les guste.'),
      crear('ul.lista', {}, lista.map((g, i) => crear('li', {},
        crear('button.boton-icono', {
          type: 'button', 'aria-pressed': String(g.hecha), 'aria-label': g.hecha ? `${g.nombre}: marcar como pendiente` : `${g.nombre}: marcar como cumplido`,
          onclick: () => cambiar(lista.map((x, k) => (k === i ? { ...x, hecha: !x.hecha } : x)), g.hecha ? sonido.toque : sonido.acierto),
        }, g.hecha ? '✅' : '⬜'),
        crear('div.crece', {}, crear(`strong${g.hecha ? '.hecho' : ''}`, {}, g.nombre), crear('p.suave', {}, g.plan)),
        crear('button.boton-icono', {
          type: 'button', 'aria-label': `Borrar ${g.nombre}`,
          onclick: () => cambiar(lista.filter((_, k) => k !== i), sonido.pasar),
        }, '✕')))),
      crear('div.pie-fijo', {}, crear('button.boton.boton-principal', { type: 'button', onclick: configurar }, 'Volver')));
    escenario.volver = configurar;
  }

  return escenario.ciclo;
};
