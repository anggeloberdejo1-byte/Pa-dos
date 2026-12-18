// Juegos "en vivo" del modo dos celulares: cada uno ve una pantalla distinta o
// los dos actúan al mismo tiempo. La sala y la conexión están en pantallas/dos.js.
//
// Además de lo que se explica en juegos.js, cada juego tiene:
//  - vivo: lo que decide el anfitrión. `mesa` trae est, v (estado de la ronda),
//    config, contenido, sacar(), despues(ms, f), fraccion() y terminarRonda().
//      iniciar(mesa) → v, con v.paso = primera pantalla de la ronda
//      accion(mesa, quien, m): alguien tocó algo (hay que validar quién fue)
//      tiempo(mesa): se acabó el reloj (solo si alguna pantalla lo usa)
//  - ver: una función por cada v.paso, más `resultado`. Dibujan con ctx.fase() y
//    usan ctx.alActualizar para refrescar cuando cambia algo sin cambiar de paso.
import { crear, emoji, mezclar, alAzar } from '../nucleo/dom.js';
import { crearMazo } from '../nucleo/mazo.js';
import { sonido } from '../nucleo/sonido.js';
import { botonCasa } from '../componentes/barra.js';
import { tamanoTexto } from '../componentes/tarjeta.js';
import { crearLienzo } from '../componentes/lienzo.js';
import { crearHerramientas, exposicion } from '../../juegos/dibuja/herramientas.js';

// ---------- Piezas comunes ----------
const simple = (c) => c && { texto: c.texto, pista: c.pista ?? '', categoria: { emoji: c.categoria.emoji, nombre: c.categoria.nombre } };
const actorDe = (est) => (est.primero + est.ronda) % 2;

/** Botón de un solo uso: evita que un doble toque mande la acción dos veces. */
function boton(ctx, clase, texto, accion) {
  const b = crear(`button.boton${clase}`, { type: 'button', onclick: () => { b.disabled = true; sonido.toque(); ctx.enviar(accion); } }, texto);
  return b;
}
/** Pantalla a todo color con el reloj, igual que cuando juegan con un solo celular. */
function escena(ctx, { insignia, cuerpo, pie = [], clase = '' }) {
  const elemento = crear(`section.turno${clase}`, {}, crear('div.turno-nivel', { 'aria-hidden': 'true' }));
  const reloj = ctx.reloj(elemento);
  elemento.append(crear('div.turno-cabeza', {}, botonCasa(), reloj.elemento, insignia ?? crear('span')), cuerpo, ...pie);
  ctx.fase(elemento);
  reloj.iniciar();
  return elemento;
}
const cartaSuelta = (arriba, texto, ...abajo) => crear('div.carta.carta-suelta', {},
  crear('span.carta-categoria', {}, arriba),
  crear('p.carta-texto', { estilo: { 'font-size': `${tamanoTexto(texto, Math.min(innerWidth, 480) - 92)}px` } }, texto), ...abajo);
const mensaje = (icono, titulo, detalle) => crear('div.enunciado.mensaje-vivo', { role: 'status' },
  crear('div.buscando', { 'aria-hidden': 'true' }, icono), crear('h1.titular.titular-corto', {}, titulo), detalle);

// ---------- ⚡ Duelo de reflejos ----------
// Cada celular da la señal y mide su propio toque: así la demora de la conexión
// no le quita tiempo a nadie. El anfitrión compara las dos marcas.
const CADA_EMOJI = 850, AVISO_EMOJI = 2000, LIMITE_SENAL = 4000, LIMITE_EMOJI = 1400;
const reflejos = {
  id: 'reflejos', modo: 'duelo', unidad: ['punto', 'puntos'],
  explica: 'Toquen la pantalla apenas salga la señal. Quien se adelante le regala el punto al otro.',
  configuracion: {
    niveles: null, elegirCategorias: false, nombreCartas: 'emojis',
    opciones: [
      {
        clave: 'prueba', titulo: 'Prueba',
        opciones: [
          { id: 'senal', nombre: 'La señal', emoji: '🚦', detalle: 'Toca cuando diga ¡YA!' },
          { id: 'emoji', nombre: 'El emoji', emoji: '🎯', detalle: 'Toca solo el correcto' },
        ],
      },
      { clave: 'meta', titulo: 'Gana quien llegue a', opciones: [3, 5, 10].map((n) => ({ id: n, nombre: String(n) })) },
    ],
    configInicial: { prueba: 'senal', meta: 5, niveles: ['suave', 'romantico'] },
  },
  necesita: () => 1,
  total: () => null,
  terminado: (est) => Math.max(...est.puntos) >= est.config.meta,
  conteo: (est) => `Llega a ${est.config.meta}`,
  vivo: {
    iniciar(mesa) {
      const base = { paso: 'toca', toques: [null, null], gana: null };
      if (mesa.config.prueba !== 'emoji') return { ...base, espera: Math.round(1500 + Math.random() * 3500) };
      const todos = mesa.contenido.cartas.map((c) => c.texto);
      const objetivo = mesa.sacar()?.texto ?? alAzar(todos);
      return { ...base, objetivo, secuencia: mezclar(todos.filter((t) => t !== objetivo)).slice(0, 2 + Math.floor(Math.random() * 6)) };
    },
    accion(mesa, quien, m) {
      const { v, est } = mesa;
      if (est.fase !== 'vivo' || v.toques[quien]) return;
      v.toques[quien] = { antes: m.antes === true, ms: Number.isFinite(m.ms) ? Math.round(m.ms) : null };
      if (v.toques[quien].antes) v.gana = 1 - quien;
      else if (v.toques[1 - quien]) {
        const [a, b] = v.toques.map((t) => t.ms ?? Infinity);
        v.gana = a === b ? null : a < b ? 0 : 1;
      } else return;
      if (v.gana !== null) est.puntos[v.gana]++;
      const marcas = v.toques.filter((t) => t && !t.antes && t.ms !== null).map((t) => t.ms);
      if (marcas.length) est.mejor = Math.min(est.mejor ?? Infinity, ...marcas);
      mesa.terminarRonda();
    },
  },
  ver: {
    toca(ctx) {
      const { v } = ctx;
      const texto = crear('p.reflejos-mensaje');
      const zona = crear(`button.toque.jugador-${ctx.lado(ctx.yo)}`, { type: 'button', onpointerdown: tocar }, texto);
      let estado, reloj, desde = 0;
      const decir = (nuevo, t, grande) => {
        estado = nuevo;
        zona.dataset.estado = nuevo;
        texto.textContent = t;
        texto.classList.toggle('enorme', Boolean(grande));
      };
      const despues = (ms, f) => { clearTimeout(reloj); reloj = setTimeout(f, ms); };
      function mandar(datos) {
        clearTimeout(reloj);
        decir('fin', datos.antes ? '¡Te adelantaste!' : datos.ms === null ? 'No tocaste…' : `${Math.round(datos.ms)} ms`);
        ctx.enviar(datos);
      }
      function senal() {
        // Con emojis no cambia el color: hay que reconocerlo.
        decir('ya', v.objetivo ?? '¡YA!', true);
        if (v.objetivo) zona.dataset.estado = 'espera'; else sonido.ya();
        desde = performance.now();
        despues(v.objetivo ? LIMITE_EMOJI : LIMITE_SENAL, () => mandar({ ms: null }));
      }
      function emojis(i) {
        if (i === v.secuencia.length) { senal(); return; }
        decir('espera', v.secuencia[i], true);
        despues(CADA_EMOJI, () => emojis(i + 1));
      }
      function tocar() {
        if (estado === 'espera') mandar({ antes: true });
        else if (estado === 'ya') mandar({ ms: performance.now() - desde });
      }
      ctx.fase(ctx.barra(), ctx.puntaje(), zona);
      ctx.escenario.limpiar = () => clearTimeout(reloj);
      if (v.objetivo) { decir('aviso', `Toca cuando salga ${v.objetivo}`); despues(AVISO_EMOJI, () => emojis(0)); }
      else { decir('espera', 'Espera…'); despues(v.espera, senal); }
    },
    resultado(ctx) {
      const { v } = ctx;
      if (v.gana === ctx.yo) sonido.acierto(); else sonido.pasar();
      const marca = (t) => (!t ? 'Sin tocar' : t.antes ? 'Se adelantó' : t.ms === null ? 'No tocó' : `${t.ms} ms`);
      ctx.fase(ctx.barra(), ctx.puntaje(),
        mensaje(v.gana === null ? '🤝' : '⚡', v.gana === null ? 'Sin punto' : `¡Punto para ${ctx.nombre(v.gana)}!`),
        crear('ul.lista', {}, ctx.est.jugadores.map((j, i) => crear('li', {},
          crear('span.crece', {}, `${j.avatar} ${j.nombre}`), crear('strong', {}, marca(v.toques[i]))))),
        ctx.botonListo('Otra'));
    },
  },
  extraFinal: (ctx) => ctx.est.mejor && crear('p.frase', {}, `⚡ Reflejo más rápido: ${ctx.est.mejor} milésimas de segundo`),
};

// ---------- 🃏 Memoria de pareja ----------
const VER_FALLO = 1300;
const memoria = {
  id: 'memoria', modo: 'duelo', unidad: ['pareja', 'parejas'],
  explica: 'El mismo tablero en los dos celulares. Si encuentras una pareja, sigues jugando.',
  configuracion: {
    niveles: null, nombreCartas: 'emojis',
    opciones: [{ clave: 'tamano', titulo: 'Cartas en la mesa', opciones: [12, 16, 20, 24].map((n) => ({ id: n, nombre: String(n) })) }],
    configInicial: { tamano: 16, niveles: ['suave', 'romantico'] },
  },
  necesita: (c) => c.tamano / 2,
  total: () => 1,
  conteo: () => 'Memoria',
  vivo: {
    iniciar(mesa) {
      const figuras = Array.from({ length: mesa.config.tamano / 2 }, () => mesa.sacar().texto);
      const cartas = mezclar([...figuras, ...figuras]);
      return { paso: 'tablero', cartas, duenos: cartas.map(() => null), abiertas: [], turno: actorDe(mesa.est), aviso: '' };
    },
    accion(mesa, quien, { i }) {
      const { v, est } = mesa;
      if (quien !== v.turno || v.abiertas.length > 1 || !Number.isInteger(i) || !v.cartas[i] || v.duenos[i] !== null || v.abiertas.includes(i)) return;
      v.abiertas.push(i);
      v.aviso = '';
      if (v.abiertas.length < 2) return;
      const [a, b] = v.abiertas;
      if (v.cartas[a] === v.cartas[b]) {
        v.duenos[a] = v.duenos[b] = quien;
        v.abiertas = [];
        v.aviso = 'pareja';
        est.puntos[quien]++;
        if (v.duenos.every((d) => d !== null)) mesa.despues(1200, mesa.terminarPartida);
      } else {
        mesa.despues(VER_FALLO, () => { v.abiertas = []; v.turno = 1 - v.turno; });
      }
    },
  },
  ver: {
    tablero(ctx) {
      const cabeza = crear('div');
      const aviso = crear('p.turno-de', { role: 'status' });
      const botones = ctx.v.cartas.map((texto, i) => crear('button.memo', { type: 'button', onclick: () => ctx.enviar({ i }) },
        crear('span.memo-dentro', {}, crear('span.memo-dorso'), crear('span.memo-frente', {}, emoji(texto)))));
      let antes = null;
      function refrescar() {
        const { v } = ctx;
        const mio = v.turno === ctx.yo;
        cabeza.replaceChildren(ctx.puntaje(v.turno));
        aviso.textContent = `${v.aviso ? '¡Pareja! ' : ''}${mio ? (v.aviso ? 'Sigues tú' : 'Te toca') : `${v.aviso ? 'Sigue' : 'Juega'} ${ctx.nombre(v.turno)}`}`;
        botones.forEach((b, i) => {
          const dueno = v.duenos[i];
          const abierta = dueno !== null || v.abiertas.includes(i);
          b.classList.toggle('abierta', abierta);
          if (dueno !== null) b.classList.add(`de-${ctx.lado(dueno)}`);
          b.disabled = !mio || dueno !== null;
          b.setAttribute('aria-label', abierta ? v.cartas[i] : `Carta ${i + 1}`);
        });
        const ahora = { abiertas: v.abiertas.length, hechas: v.duenos.filter((d) => d !== null).length };
        if (antes) {
          if (ahora.hechas > antes.hechas) sonido.acierto();
          else if (ahora.abiertas > antes.abiertas) sonido.voltear();
          else if (ahora.abiertas < antes.abiertas) sonido.pasar();
        }
        antes = ahora;
      }
      ctx.alActualizar = refrescar;
      refrescar();
      ctx.fase(ctx.barra(), cabeza, aviso,
        crear('div.memo-tablero', { estilo: { '--columnas': botones.length === 12 ? '3' : '4' } }, botones));
    },
  },
};

// ---------- 🤐 Palabra prohibida ----------
const PASES = 3;
const prohibida = {
  id: 'prohibida', modo: 'duelo', unidad: ['punto', 'puntos'],
  explica: 'La carta le sale solo a quien da las pistas. No puede decir las palabras prohibidas.',
  configuracion: {
    tiempos: [45, 60, 90], rondas: [1, 2, 3],
    configInicial: { segundos: 60, rondas: 2, niveles: ['suave', 'romantico'] },
  },
  necesita: (c) => c.rondas * 2 * Math.ceil(c.segundos / 10),
  total: (c) => c.rondas * 2,
  vivo: {
    iniciar: (mesa) => ({
      paso: 'listo', actor: actorDe(mesa.est), carta: simple(mesa.sacar()), pases: PASES, jugadas: [], base: [...mesa.est.puntos],
    }),
    accion(mesa, quien, m) {
      const { v, est } = mesa;
      if (est.fase === 'resultado') {
        const jugada = v.jugadas[m.corregir];
        if (jugada) jugada.puntos = { 1: -1, '-1': 0, 0: 1 }[jugada.puntos];
        sumar(mesa);
        return;
      }
      if (quien !== v.actor) return;
      if (v.paso === 'listo') { v.paso = 'turno'; return; }
      // m.num: con qué carta tocó, para que un doble toque no cuente la siguiente
      if (![1, 0, -1].includes(m.puntos) || m.num !== v.jugadas.length || (m.puntos === 0 && !v.pases)) return;
      if (m.puntos === 0) v.pases--;
      v.jugadas.push({ texto: v.carta.texto, pista: v.carta.pista, puntos: m.puntos });
      v.carta = simple(mesa.sacar());
      if (!v.carta) this.tiempo(mesa);
    },
    tiempo(mesa) {
      const { v } = mesa;
      // La última carta queda en la lista, por si la adivinaron justo al final.
      if (v.carta) v.jugadas.push({ texto: v.carta.texto, pista: v.carta.pista, puntos: 0 });
      sumar(mesa);
      mesa.terminarRonda();
    },
  },
  ver: {
    listo: (ctx) => {
      const mio = ctx.v.actor === ctx.yo;
      ctx.fase(ctx.barra(), ctx.puntaje(), mio
        ? mensaje('🤐', 'Das las pistas', `Que ${ctx.otro} no vea tu pantalla.`)
        : mensaje('👂', 'Te toca adivinar', `${ctx.otro} te va a describir palabras. Di en voz alta lo que creas.`),
      crear('div.al-fondo', {}, mio ? boton(ctx, '.boton-principal', 'Empezar', {}) : crear('p.turno-de', {}, `Esperando a ${ctx.otro}…`)));
    },
    turno(ctx) {
      const mio = ctx.v.actor === ctx.yo;
      const cuenta = crear('span.turno-aciertos');
      const mesa = crear('div.turno-mesa');
      let listoDesde = 0; // un doble toque no debe contar la carta siguiente
      const responder = (puntos) => () => { if (performance.now() >= listoDesde) ctx.enviar({ puntos, num: ctx.v.jugadas.length }); };
      const pasar = crear('button.boton.boton-pasar', { type: 'button', onclick: responder(0) });
      let vistas = null;
      function refrescar() {
        const { v } = ctx;
        if (vistas === v.jugadas.length) return;
        const ultima = v.jugadas.at(-1);
        if (vistas !== null && ultima) { if (ultima.puntos > 0) sonido.acierto(); else sonido.pasar(); }
        if (vistas !== null) listoDesde = performance.now() + 350;
        vistas = v.jugadas.length;
        cuenta.textContent = String(v.jugadas.reduce((s, j) => s + j.puntos, 0));
        pasar.textContent = `Pasar (${v.pases})`;
        pasar.disabled = !v.pases;
        mesa.replaceChildren(mio
          ? cartaSuelta(`${v.carta.categoria.emoji} ${v.carta.categoria.nombre}`, v.carta.texto,
            crear('ul.prohibidas', { 'aria-label': 'Palabras prohibidas' }, v.carta.pista.split(',').map((p) => crear('li', {}, p.trim()))))
          : mensaje('👂', '¡Adivina!', !ultima ? `Escucha a ${ctx.otro}`
            : `${ultima.texto}: ${ultima.puntos > 0 ? 'acierto' : ultima.puntos < 0 ? 'se le escapó una prohibida' : 'pasó'}`));
      }
      ctx.alActualizar = refrescar;
      refrescar();
      escena(ctx, {
        insignia: cuenta, cuerpo: mesa,
        pie: mio ? [crear('div.turno-botones.de-tres', {},
          crear('button.boton.boton-salida', { type: 'button', onclick: responder(-1) }, 'La dije'), pasar,
          crear('button.boton.boton-acierto', { type: 'button', onclick: responder(1) }, 'Acierto'))] : [],
      });
    },
    resultado(ctx) {
      const marcador = crear('div');
      const lista = crear('ul.jugadas');
      const titulo = crear('h1.titular.titular-corto', { role: 'status' });
      function refrescar() {
        const { v } = ctx;
        const suma = v.jugadas.reduce((s, j) => s + j.puntos, 0);
        titulo.textContent = `${ctx.nombre(1 - v.actor)} adivinó ${v.jugadas.filter((j) => j.puntos > 0).length}`;
        marcador.replaceChildren(ctx.puntaje(), crear('p.frase', {}, `${ctx.nombre(1 - v.actor)}: ${suma > 0 ? '+' : ''}${suma} ${Math.abs(suma) === 1 ? 'punto' : 'puntos'}`));
        lista.replaceChildren(...v.jugadas.map((j, i) => crear('li', {}, crear('button.jugada', {
          type: 'button', 'aria-pressed': String(j.puntos > 0), onclick: () => { sonido.toque(); ctx.enviar({ corregir: i }); },
        }, crear('span', {}, j.texto, crear('small.jugada-nota', {}, `Sin decir: ${j.pista}`)),
        crear('span.jugada-marca', {}, j.puntos > 0 ? '+1' : j.puntos < 0 ? '−1' : '0')))));
        ctx.refrescarListo();
      }
      sonido.ganar();
      ctx.fase(ctx.barra(), titulo, marcador,
        ctx.v.jugadas.length > 0 && crear('p.suave.jugadas-ayuda', {}, '¿Algo quedó mal? Toca la carta para corregirla.'),
        lista, ctx.botonListo());
      ctx.alActualizar = refrescar;
      refrescar();
    },
  },
};
/** Los puntos son de quien adivina, igual que con un solo celular. */
function sumar({ est, v }) {
  est.puntos = [...v.base];
  est.puntos[1 - v.actor] += v.jugadas.reduce((s, j) => s + j.puntos, 0);
}

// ---------- 🌹 Batalla de piropos ----------
const NOTAS = ['Ay, no', 'Flojito', 'Me gustó', 'Qué lindo', '¡Me derretí!'];
const piropos = {
  id: 'piropos', modo: 'duelo', unidad: ['corazón', 'corazones'],
  explica: 'Te salen una palabra y un estilo: inventa un piropo y dilo. Tu pareja lo califica en su celular.',
  configuracion: {
    tiempos: [20, 30, 45], rondas: [2, 3, 5], ayudaRondas: 'Piropos por persona', nombreCartas: 'palabras',
    configInicial: { segundos: 30, rondas: 3, niveles: ['suave', 'romantico'] },
  },
  total: (c) => c.rondas * 2,
  preparar(mesa) { mesa.estilos = crearMazo('piropos.estilos', mesa.contenido.datos.estilos.map((texto) => ({ id: texto, texto }))); },
  vivo: {
    iniciar: (mesa) => ({ paso: 'listo', actor: actorDe(mesa.est), palabra: mesa.sacar().texto, estilo: mesa.estilos.sacar().texto, nota: null }),
    accion(mesa, quien, m) {
      const { v, est } = mesa;
      if (est.fase !== 'vivo') return;
      if (v.paso === 'nota') {
        if (quien === v.actor || !(m.nota in NOTAS)) return;
        v.nota = Number(m.nota);
        est.puntos[v.actor] += v.nota + 1;
        mesa.terminarRonda();
      } else if (quien === v.actor) v.paso = v.paso === 'listo' ? 'decir' : 'nota';
    },
    tiempo({ v }) { v.paso = 'nota'; },
  },
  ver: {
    listo(ctx) {
      const mio = ctx.v.actor === ctx.yo;
      ctx.fase(ctx.barra(), ctx.puntaje(), mio
        ? mensaje('🌹', 'Te toca', `Vas a enamorar a ${ctx.otro}. El reloj corre apenas veas tu palabra.`)
        : mensaje('😏', 'Prepárate', `${ctx.otro} te va a decir un piropo y tú lo calificas.`),
      crear('div.al-fondo', {}, mio ? boton(ctx, '.boton-principal', 'Ver mi palabra', {}) : crear('p.turno-de', {}, `Esperando a ${ctx.otro}…`)));
    },
    decir(ctx) {
      const { v } = ctx;
      const mio = v.actor === ctx.yo;
      escena(ctx, {
        cuerpo: crear('div.turno-mesa', {}, mio
          ? cartaSuelta('Tu piropo debe decir', v.palabra, crear('span.reto-carta', {}, emoji('🎙️'), v.estilo))
          : mensaje('👂', 'Escucha…', `${ctx.otro} está inventando tu piropo.`)),
        pie: mio ? [boton(ctx, '.boton-acierto', '¡Ya lo dije!', {})] : [],
      });
    },
    nota(ctx) {
      const { v } = ctx;
      if (v.actor === ctx.yo) {
        ctx.fase(ctx.barra(), ctx.puntaje(), mensaje('🤞', 'A ver…', `${ctx.otro} está calificando tu piropo.`));
        return;
      }
      ctx.fase(ctx.barra(), ctx.puntaje(),
        crear('div.enunciado', {}, `¿Qué tan bueno estuvo el piropo con "${v.palabra}"?`, crear('p.frase.suave', {}, v.estilo)),
        crear('div.respuestas.al-fondo', {}, NOTAS.map((nota, i) => {
          const b = boton(ctx, '.respuesta', '', { nota: i });
          b.append(crear('span.crece', {}, nota), crear('span', { 'aria-label': `${i + 1} de 5 corazones` }, '❤️'.repeat(i + 1)));
          return b;
        }).reverse()));
    },
    resultado(ctx) {
      const { v } = ctx;
      if (v.nota > 1) sonido.acierto(); else sonido.pasar();
      ctx.fase(ctx.barra(), ctx.puntaje(), mensaje('❤️'.repeat(v.nota + 1), NOTAS[v.nota], `El piropo de ${ctx.nombre(v.actor)} con "${v.palabra}"`),
        ctx.botonListo());
    },
  },
};

// ---------- 🎨 Dibuja y adivina ----------
const CAMBIOS = 2;
const puntosPorRapidez = (fraccion) => (fraccion > 2 / 3 ? 3 : fraccion > 1 / 3 ? 2 : 1);
const sumarDibujo = ({ est, v }) => {
  est.puntos = [...v.base];
  if (v.acertado) { est.puntos[1 - v.actor] += v.valor; est.puntos[v.actor] += 1; }
};
const dibuja = {
  id: 'dibuja', modo: 'duelo', unidad: ['punto', 'puntos'],
  explica: 'Uno dibuja en su celular y al otro le aparece en vivo. Mientras más rápido adivine, más puntos.',
  configuracion: {
    tiempos: [45, 60, 90], rondas: [1, 2, 3, 5], nombreCartas: 'palabras',
    configInicial: { segundos: 60, rondas: 2, niveles: ['suave'] },
  },
  necesita: (c) => c.rondas * 2 * (1 + CAMBIOS),
  total: (c) => c.rondas * 2,
  vivo: {
    iniciar: (mesa) => ({
      paso: 'palabra', actor: actorDe(mesa.est), carta: simple(mesa.sacar()), cambios: CAMBIOS,
      base: [...mesa.est.puntos], acertado: false, motivo: null, valor: 1,
    }),
    accion(mesa, quien, m) {
      const { v, est } = mesa;
      if (est.fase === 'resultado') { if (m.corregir) { v.acertado = !v.acertado; sumarDibujo(mesa); } return; }
      if (v.paso === 'palabra') {
        if (quien !== v.actor) return;
        if (m.otra) { if (v.cambios) { v.cambios--; v.carta = simple(mesa.sacar()); } } else v.paso = 'dibujo';
        return;
      }
      // Solo quien dibuja sabe si adivinaron; rendirse puede cualquiera.
      if (m.adivino && quien !== v.actor) return;
      v.acertado = m.adivino === true;
      v.motivo = v.acertado ? 'adivino' : 'rendidos';
      v.valor = puntosPorRapidez(mesa.fraccion());
      sumarDibujo(mesa);
      mesa.terminarRonda();
    },
    tiempo(mesa) { mesa.v.motivo = 'tiempo'; mesa.terminarRonda(); },
  },
  ver: {
    palabra(ctx) {
      if (ctx.v.actor !== ctx.yo) {
        ctx.fase(ctx.barra(), ctx.puntaje(), mensaje('👀', 'Te toca adivinar', `${ctx.otro} está viendo su palabra. El dibujo te va a salir aquí.`));
        return;
      }
      const mesa = crear('div.palabra-secreta', { 'aria-live': 'polite' });
      const otra = crear('button.boton', { type: 'button', onclick: () => { otra.disabled = true; sonido.voltear(); ctx.enviar({ otra: true }); } });
      ctx.alActualizar = () => {
        const { carta, cambios } = ctx.v;
        mesa.replaceChildren(cartaSuelta(`${carta.categoria.emoji} ${carta.categoria.nombre}`, carta.texto, crear('span.carta-pista', {}, carta.pista)));
        otra.textContent = cambios ? `Otra palabra (quedan ${cambios})` : 'Sin más cambios';
        otra.disabled = !cambios;
      };
      ctx.alActualizar();
      ctx.fase(ctx.barra(), crear('p.turno-de', {}, 'Tu palabra secreta'), mesa,
        crear('div.acciones.al-fondo', {}, otra, boton(ctx, '.boton-principal', 'Empezar a dibujar', {})));
    },
    dibujo(ctx) {
      const mio = ctx.v.actor === ctx.yo;
      const { carta, actor } = ctx.v;
      const { ronda } = ctx.est;
      const rendirse = boton(ctx, '.boton-pasar', mio ? 'Nos rendimos' : 'Me rindo', { rendirse: true });
      let lienzo, limpiar = () => {};

      if (mio) {
        // Los puntos del trazo se juntan unos milisegundos y viajan en grupo.
        let puntos = [], espera = null;
        const soltarPuntos = () => {
          clearTimeout(espera);
          espera = null;
          if (puntos.length) ctx.directo({ a: 'puntos', puntos: puntos.splice(0) });
        };
        const herramientas = crearHerramientas({
          alEvento(e) {
            if (e.a === 'punto') { puntos.push(e.punto); espera ??= setTimeout(soltarPuntos, 40); } else { soltarPuntos(); ctx.directo(e); }
          },
        });
        lienzo = herramientas.lienzo;
        limpiar = soltarPuntos;
        // Tras un corte se manda el dibujo completo, trazo por trazo.
        ctx.alReconectar = () => { puntos = []; lienzo.historia().forEach(ctx.directo); };
        const adivino = boton(ctx, '.boton-acierto', '¡Adivinó!', { adivino: true });
        escena(ctx, {
          clase: '.estudio', insignia: crear('span.insignia-dibuja', { 'aria-hidden': 'true' }, '🎨'), cuerpo: lienzo.elemento,
          pie: [crear('p.palabra-recordar', {}, carta.texto), herramientas.elemento, crear('div.turno-botones', {}, rendirse, adivino)],
        });
      } else {
        lienzo = crearLienzo({ soloVer: true });
        const marco = crear('div.marco-dibujo', {}, lienzo.elemento);
        // Misma forma que el lienzo de quien dibuja, aunque los celulares sean distintos.
        let proporcion = 1.2;
        const ajustar = () => {
          const ancho = Math.min(marco.clientWidth, marco.clientHeight / proporcion);
          lienzo.elemento.style.width = `${ancho}px`;
          lienzo.elemento.style.height = `${ancho * proporcion}px`;
        };
        const observador = new ResizeObserver(ajustar);
        observador.observe(marco);
        limpiar = () => observador.disconnect();
        ctx.alDirecto = (e) => {
          if (e.a === 'forma') { if (e.proporcion > 0.2 && e.proporcion < 5) { proporcion = e.proporcion; ajustar(); } } else lienzo.aplicar(e);
        };
        escena(ctx, {
          clase: '.estudio', insignia: crear('span.insignia-dibuja', { 'aria-hidden': 'true' }, '👀'), cuerpo: marco,
          pie: [crear('p.palabra-recordar', {}, '¿Qué es? Dilo en voz alta'), rendirse],
        });
      }
      ctx.escenario.limpiar = () => {
        limpiar();
        ctx.memoria.dibujos ??= [];
        ctx.memoria.dibujos[ronda] = { imagen: lienzo.imagen(), texto: carta.texto, autor: ctx.nombre(actor) };
        lienzo.destruir();
      };
    },
    resultado(ctx) {
      const { v } = ctx;
      const titulo = crear('h1.titular.titular-corto', { role: 'status' });
      const detalle = crear('p.puntos-ganados');
      const marcador = crear('div');
      const corregir = crear('button.boton.boton-plano', { type: 'button', onclick: () => { sonido.toque(); ctx.enviar({ corregir: true }); } });
      const hecho = ctx.memoria.dibujos?.[ctx.est.ronda];
      if (v.acertado) sonido.acierto(); else sonido.pasar();
      function refrescar() {
        const { acertado, motivo, valor, actor } = ctx.v;
        titulo.textContent = acertado ? '¡Adivinó!' : motivo === 'tiempo' ? '¡Tiempo!' : 'Se rindieron';
        detalle.textContent = acertado ? `${ctx.nombre(1 - actor)} +${valor} · ${ctx.nombre(actor)} +1` : 'Nadie suma puntos en este turno.';
        corregir.textContent = acertado ? 'Corregir: no adivinó' : 'Corregir: sí adivinó';
        marcador.replaceChildren(ctx.puntaje());
        ctx.refrescarListo();
      }
      ctx.fase(ctx.barra(), titulo, detalle,
        hecho && crear('figure.cuadro.cuadro-resultado', {}, crear('img', { src: hecho.imagen, alt: `Dibujo de ${v.carta.texto}` }), crear('figcaption', {}, v.carta.texto)),
        marcador, corregir, ctx.botonListo());
      ctx.alActualizar = refrescar;
      refrescar();
    },
  },
  extraFinal: (ctx) => ctx.memoria.dibujos?.length > 0 && exposicion(ctx.memoria.dibujos.filter(Boolean)),
};

export const JUEGOS_VIVOS = { reflejos, memoria, prohibida, piropos, dibuja };
