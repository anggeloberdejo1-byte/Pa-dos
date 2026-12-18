// Modo "dos celulares": crear o entrar a una sala y jugar cada uno en su pantalla.
//
// Manda el anfitrión (quien creó la sala): guarda la partida y envía una copia
// completa cada vez que algo cambia. El invitado solo manda lo que toca. Así,
// después de un corte basta con volver a enviar la copia para seguir igual.
import { crear } from '../nucleo/dom.js';
import { leer, guardar, leerJugadores } from '../nucleo/almacen.js';
import { crearMazo } from '../nucleo/mazo.js';
import { sonido } from '../nucleo/sonido.js';
import { conectar, codigoNuevo } from '../nucleo/red.js';
import { mantenerEncendida, permitirApagar } from '../nucleo/pantalla-activa.js';
import { crearBarra } from '../componentes/barra.js';
import { crearPuntaje } from '../componentes/puntaje.js';
import { crearSelector } from '../componentes/selector.js';
import { crearTemporizador } from '../componentes/temporizador.js';
import { crearEscenario, cargarContenido, cartasElegidas, nodosConfiguracion, prepararFinal } from '../componentes/partida.js';
import { JUEGOS } from '../../juegos/catalogo.js';
import { JUEGOS_DOS } from '../dos/juegos.js';

const PROTOCOLO = 1; // subir si cambia el formato de los mensajes
const ERRORES = {
  servicio: 'No pude conectarme. Revisa que tengas internet e inténtalo otra vez.',
  'no-existe': 'No encontré esa sala. Revisa el código y que tu pareja siga con la sala abierta.',
  llena: 'En esa sala ya hay dos personas.',
  'no-conecta': 'Los celulares no lograron conectarse. Pónganse los dos en el mismo wifi e inténtenlo otra vez.',
};
const fichaDe = (id) => JUEGOS.find((j) => j.id === id);
const juegoDe = (id) => JUEGOS_DOS.find((j) => j.id === id);
const urlCartas = (id) => new URL(`../../juegos/${id}/cartas.json`, import.meta.url);

export function dos(contenedor) {
  const locales = leerJugadores();
  let yoLocal = leer('dos.yo', 0); // cuál de los dos nombres guardados usa este celular
  let sala = null;                 // conexión
  let anfitrion = false;
  let yo = 0;                      // 0 = anfitrión, 1 = invitado
  let est = null;                  // copia de la partida que se pinta
  let pintado = null;              // qué pantalla está puesta
  let alActualizar = null;         // refresca la pantalla puesta sin redibujarla
  let contenido = null;            // cartas del juego (anfitrión) y premios
  // Solo del anfitrión:
  let mazo = null, ronda = null, respuestas = [null, null];
  // Última jugada de este celular, por si se perdió en un corte.
  let jugada = null;

  const escenario = crearEscenario({
    contenedor, enCurso: () => sala !== null && est !== null, alAbandonar: salirDeSala,
    textoSalida: { titulo: '¿Salir de la sala?', texto: 'Los dos celulares se desconectan.', no: 'Quedarme' },
  });
  const corte = crear('p.sin-conexion', { role: 'alert', hidden: true }, 'Se cortó la conexión. Reconectando…');
  document.body.append(corte);

  // ---------- Entrada ----------
  function entrada(error) {
    const campo = crear('input.campo.codigo-campo', {
      type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 7, placeholder: '000 000', 'aria-label': 'Código de la sala',
      oninput: () => { aviso.textContent = ''; },
    });
    const aviso = crear('p.aviso', { role: 'alert' }, error ?? '');
    function entrar(e) {
      e.preventDefault();
      const codigo = campo.value.replace(/\D/g, '');
      if (codigo.length !== 6) { aviso.textContent = 'El código tiene 6 números.'; campo.focus(); return; }
      unirse(codigo);
    }
    escenario.fase(
      crearBarra('Dos celulares'),
      crear('p.suave', {}, 'Cada uno abre la app en su celular. Uno crea la sala y el otro escribe el código. Necesitan internet, mejor en el mismo wifi.'),
      crearSelector({
        titulo: '¿De quién es este celular?', valor: yoLocal,
        opciones: locales.map((j, i) => ({ id: i, nombre: j.nombre, emoji: j.avatar })),
        alCambiar: (v) => { yoLocal = v; guardar('dos.yo', v); },
      }),
      aviso,
      crear('button.boton.boton-principal', { type: 'button', onclick: crearSala }, 'Crear una sala'),
      crear('p.turno-de', {}, 'o entra a la de tu pareja'),
      crear('form.codigo-forma', { onsubmit: entrar, novalidate: true }, campo,
        crear('button.boton.boton-acierto', { type: 'submit' }, 'Entrar')));
  }
  function esperando(titulo, ...resto) {
    escenario.fase(crearBarra('Dos celulares'),
      crear('div.enunciado', { role: 'status' }, crear('div.buscando', { 'aria-hidden': 'true' }, '📱', crear('span', {}, '💞'), '📱'), titulo), ...resto);
    escenario.volver = salirDeSala;
  }

  function crearSala() {
    const codigo = codigoNuevo();
    anfitrion = true;
    yo = 0;
    esperando('Abriendo la sala…');
    abrir(codigo, (estado, motivo) => {
      if (estado === 'error' && motivo === 'ocupado') { sala = null; crearSala(); return true; }
      if (estado !== 'esperando') return false;
      esperando('Dile este código a tu pareja',
        crear('p.codigo', { 'aria-label': codigo.split('').join(' ') }, `${codigo.slice(0, 3)} ${codigo.slice(3)}`),
        crear('p.frase.suave.al-fondo', {}, 'En su celular: Jugar con dos celulares → escribir el código. Deja esta pantalla abierta.'));
      return true;
    });
  }
  function unirse(codigo) {
    anfitrion = false;
    yo = 1;
    esperando('Buscando a tu pareja…');
    abrir(codigo, () => false);
  }

  /** antes(estado, motivo) devuelve true si ya se encargó de ese aviso. */
  function abrir(codigo, antes) {
    sonido.toque();
    mantenerEncendida();
    const esta = {};
    const mia = () => sala === esta && escenario.vivo;
    sala = esta;
    Object.assign(esta, conectar({
      codigo, anfitrion,
      alEstado(estado, motivo) {
        if (!mia() || antes(estado, motivo)) return;
        corte.hidden = estado !== 'perdido';
        if (estado === 'conectado') {
          if (!est) sonido.ganar();
          if (!anfitrion) sala.enviar({ t: 'hola', v: PROTOCOLO, nombre: locales[yoLocal].nombre, avatar: locales[yoLocal].avatar });
        } else if (estado === 'error') terminarSala(ERRORES[motivo]);
      },
      alMensaje: (m) => { if (mia()) recibir(m); },
    }));
  }
  function terminarSala(aviso) {
    sala?.cerrar();
    sala = est = pintado = alActualizar = jugada = null;
    corte.hidden = true;
    permitirApagar();
    entrada(aviso);
  }
  function salirDeSala() {
    sala?.enviar({ t: 'adios' });
    terminarSala();
  }

  // ---------- Mensajes ----------
  function recibir(m) {
    if (m.t === 'adios') { terminarSala(`${est?.jugadores[1 - yo].nombre ?? 'Tu pareja'} salió de la sala.`); return; }
    if (m.t === 'version') { terminarSala('Las apps no están iguales. Ciérrenla y ábranla otra vez en los dos celulares.'); return; }
    if (anfitrion) {
      if (m.t === 'hola') {
        if (m.v !== PROTOCOLO) { sala.enviar({ t: 'version' }); terminarSala('Las apps no están iguales. Ciérrenla y ábranla otra vez en los dos celulares.'); return; }
        const otro = { nombre: String(m.nombre).slice(0, 14) || 'Tu pareja', avatar: String(m.avatar).slice(0, 8) };
        if (est) est.jugadores[1] = otro;
        else est = { n: 0, fase: 'sala', jugadores: [locales[yoLocal], otro], listos: [false, false] };
        publicar();
      } else if (est) actuar(1, m);
    } else if (m.t === 'estado') { est = m.est; pintar(); reenviar(); }
  }
  /** Manda una jugada propia: el anfitrión la aplica aquí; el invitado la envía. */
  function jugar(accion) {
    const m = { ...accion, n: est.n, ronda: est.ronda, fase: est.fase };
    jugada = m;
    if (anfitrion) actuar(0, m);
    else { sala.enviar(m); alActualizar?.(); }
  }
  function reenviar() {
    if (jugada && jugada.n === est.n && jugada.ronda === est.ronda && jugada.fase === est.fase && !est.listos[yo]) sala.enviar(jugada);
  }
  const jugue = () => est.listos[yo] || Boolean(jugada && jugada.n === est.n && jugada.ronda === est.ronda && jugada.fase === est.fase);

  // ---------- Partida (solo el anfitrión) ----------
  function publicar() { sala.enviar({ t: 'estado', est }); pintar(); }

  function actuar(quien, m) {
    if (m.n !== est.n || m.fase !== est.fase || m.ronda !== est.ronda) return; // llegó tarde
    if (m.t === 'sala') { est = { ...est, n: est.n + 1, fase: 'sala', juego: null, listos: [false, false] }; publicar(); return; }
    if (m.t === 'revancha' && est.fase === 'final') { empezar(); return; }
    if (est.listos[quien]) return;
    if (m.t === 'respuesta' && est.fase === 'pregunta') {
      const valida = Number.isInteger(m.valor) && m.valor >= 0 && m.valor < est.carta.opciones.length;
      respuestas[quien] = { valor: valida ? m.valor : null, ms: Number.isFinite(m.ms) ? Math.round(m.ms) : 999999 };
    } else if (m.t !== 'seguir' || (est.fase !== 'previa' && est.fase !== 'resultado')) return;
    est.listos[quien] = true;
    if (est.listos.every(Boolean)) avanzar();
    publicar();
  }
  function avanzar() {
    const juego = juegoDe(est.juego);
    est.listos = [false, false];
    if (est.fase === 'pregunta') {
      juego.puntuar(ronda, respuestas, est.puntos);
      Object.assign(est, { fase: 'resultado', carta: ronda, respuestas });
    } else if (est.fase === 'resultado' && est.ronda + 1 >= est.total) {
      Object.assign(est, { fase: 'final', azar: [Math.random(), Math.random()] });
    } else {
      if (est.fase === 'resultado') est.ronda++;
      ronda = juego.crearRonda(mazo.sacar(), est.ronda);
      respuestas = [null, null];
      const { secreto, ...carta } = ronda;
      Object.assign(est, { fase: 'pregunta', carta, respuestas: null });
    }
  }
  let config = null;
  function empezar(juego = juegoDe(est.juego)) {
    mazo = crearMazo(juego.id, cartasElegidas(contenido.cartas, config));
    est = {
      n: est.n + 1, jugadores: est.jugadores, listos: [false, false], juego: juego.id, fase: 'previa', ronda: 0,
      total: juego.total(config), puntos: [0, 0], segundos: config.segundos ?? null, niveles: config.niveles,
    };
    publicar();
  }
  function configurar(juego) {
    cargarContenido({
      url: urlCartas(juego.id), escenario, ficha: fichaDe(juego.id),
      alListo(c) {
        if (est?.fase !== 'sala') return;
        contenido = c;
        const id = `dos.${juego.id}`;
        const { configInicial, ...opciones } = juego.configuracion;
        config = { ...configInicial, ...leer(`config.${id}`, {}) };
        escenario.fase(...nodosConfiguracion({
          ...opciones, ficha: { ...fichaDe(juego.id), id }, contenido, config, reglas: [juego.explica],
          necesita: juego.total, alEmpezar: () => empezar(juego),
        }));
        escenario.volver = () => { pintado = null; pintar(); };
      },
    });
  }

  // ---------- Pantallas (iguales en los dos celulares) ----------
  /** En cada celular, los nombres van en el orden en que están guardados ahí. */
  const enOrden = (par) => (yoLocal === yo ? par : [par[1], par[0]]);
  const otroNombre = () => est.jugadores[1 - yo].nombre;
  const puntaje = () => (juegoDe(est.juego).modo === 'duelo'
    ? crearPuntaje({ jugadores: enOrden(est.jugadores), puntos: enOrden(est.puntos) })
    : crear('p.turno-de', {}, `Van ${est.puntos[0]} ${juegoDe(est.juego).unidad[est.puntos[0] === 1 ? 0 : 1]}`));

  function pintar() {
    const clave = `${est.n}.${est.fase}.${est.ronda}`;
    if (clave === pintado) { alActualizar?.(); return; }
    pintado = clave;
    alActualizar = null;
    contenedor.style.setProperty('--color', est.juego ? fichaDe(est.juego).color : '#6fe0d0');
    ({ sala: verSala, previa: verPrevia, pregunta: verPregunta, resultado: verResultado, final: verFinal })[est.fase]();
  }

  /** Botón que espera a que los dos lo toquen. */
  function botonListo(texto) {
    const boton = crear('button.boton.boton-principal', { type: 'button', onclick: () => { sonido.toque(); jugar({ t: 'seguir' }); } });
    const refrescar = () => {
      const ya = jugue();
      boton.disabled = ya;
      boton.textContent = ya ? `Esperando a ${otroNombre()}…` : est.listos[1 - yo] ? `${texto} (${otroNombre()} ya está)` : texto;
    };
    alActualizar = refrescar;
    refrescar();
    return crear('div.al-fondo', {}, boton);
  }

  function verSala() {
    const pareja = crear('div.enunciado', {}, crear('div.buscando.juntos', { 'aria-hidden': 'true' },
      est.jugadores[yo].avatar, crear('span', {}, '💞'), est.jugadores[1 - yo].avatar), `Conectados con ${otroNombre()}`);
    if (!anfitrion) {
      escenario.fase(crearBarra('Dos celulares', { casa: true }), pareja,
        crear('p.frase.al-fondo', { role: 'status' }, `${otroNombre()} está eligiendo el juego…`));
      return;
    }
    escenario.fase(crearBarra('¿Qué jugamos?', { casa: true }), pareja,
      crear('div.juegos', {}, JUEGOS_DOS.map((j) => {
        const ficha = fichaDe(j.id);
        return crear('button.juego-listo', {
          type: 'button', estilo: { '--color': ficha.color }, onclick: () => { sonido.toque(); configurar(j); },
        }, crear('span.juego-icono', { 'aria-hidden': 'true' }, ficha.emoji), crear('span.juego-nombre', {}, ficha.nombre));
      })));
  }

  function verPrevia() {
    const ficha = fichaDe(est.juego);
    escenario.fase(crearBarra(ficha.nombre, { casa: true }),
      crear('div.enunciado', {}, crear('div.buscando', { 'aria-hidden': 'true' }, ficha.emoji), juegoDe(est.juego).explica),
      botonListo('Estoy listo'));
  }

  function verPregunta() {
    const juego = juegoDe(est.juego);
    const { carta } = est;
    const desde = performance.now();
    let elegida = null;
    const estado = crear('p.turno-de', { role: 'status' });
    const botones = carta.opciones.map((texto, i) => crear('button.boton.respuesta', { type: 'button', onclick: () => elegir(i) }, texto));
    const reloj = est.segundos && crearTemporizador({ segundos: est.segundos, fondo: contenedor, alTerminar: () => elegir(null) });

    function elegir(valor) {
      if (jugue()) return;
      reloj?.detener();
      elegida = valor;
      if (valor !== null) sonido.toque();
      jugar({ t: 'respuesta', valor, ms: performance.now() - desde });
    }
    function refrescar() {
      const ya = jugue();
      botones.forEach((b, i) => { b.disabled = ya; b.classList.toggle('elegida', ya && i === elegida); });
      estado.textContent = ya ? `${elegida === null ? 'Se acabó el tiempo. ' : ''}Esperando a ${otroNombre()}…`
        : est.listos[1 - yo] ? `${otroNombre()} ya contestó` : juego.guia(carta, yo, est.jugadores);
    }
    alActualizar = refrescar;
    refrescar();
    escenario.fase(
      crearBarra(`${est.ronda + 1} de ${est.total}`, { casa: true, extra: reloj && crear('div.reloj-barra', {}, reloj.elemento) }),
      carta.categoria && crear('p.turno-de', {}, carta.categoria),
      crear('p.enunciado', {}, carta.pregunta), estado,
      crear('div.respuestas.al-fondo', {}, botones));
    escenario.limpiar = () => reloj?.detener();
    reloj?.iniciar();
  }

  function verResultado() {
    const juego = juegoDe(est.juego);
    const { carta, respuestas: dadas, jugadores } = est;
    const buena = juego.correcta(carta, dadas);
    const acerto = juego.modo === 'duelo' && carta.actor === undefined ? dadas[yo].valor === buena : dadas[0].valor === dadas[1].valor;
    if (acerto) sonido.acierto(); else sonido.pasar();
    escenario.fase(
      crearBarra(`${est.ronda + 1} de ${est.total}`, { casa: true }), puntaje(),
      crear('h1.titular.titular-corto', { role: 'status' }, juego.veredicto(carta, dadas, jugadores)),
      crear('p.enunciado', {}, carta.pregunta),
      crear('div.respuestas', {}, carta.opciones.map((texto, i) => {
        const quienes = jugadores.filter((_, k) => dadas[k].valor === i);
        return crear(`div.boton.respuesta.vista${i === buena ? '.bien' : quienes.length && buena !== null ? '.mal' : quienes.length ? '.elegida' : ''}`, {},
          crear('span.crece', {}, texto),
          quienes.map((j) => crear('span.quien', { 'aria-label': `Lo eligió ${j.nombre}` }, j.avatar)));
      })),
      botonListo(est.ronda + 1 >= est.total ? 'Ver el final' : 'Siguiente'));
  }

  async function verFinal() {
    const juego = juegoDe(est.juego);
    const ficha = fichaDe(est.juego);
    const actual = pintado;
    if (!contenido) {
      await new Promise((r) => { cargarContenido({ url: urlCartas(est.juego), escenario, ficha, alListo: (c) => { contenido = c; r(); } }); });
      if (pintado !== actual || !escenario.vivo) return;
    }
    const numeros = [...est.azar]; // mismos números en los dos celulares = mismo premio
    const final = prepararFinal({
      ficha, jugadores: enOrden(est.jugadores), unidad: juego.unidad, premios: contenido.premios,
      partida: { puntos: enOrden(est.puntos), modo: juego.modo, rondas: est.total, segundos: est.segundos, niveles: est.niveles },
      claveRecord: `dos.${ficha.id}.${est.total}`,
      elegir: (lista) => lista[Math.floor((numeros.shift() ?? 0) * lista.length)],
      alRevancha: () => jugar({ t: 'revancha' }),
      alConfigurar: () => jugar({ t: 'sala' }), textoConfigurar: 'Elegir otro juego',
    });
    escenario.fase(...final.nodos);
    final.celebrar();
  }

  entrada();
  return {
    ...escenario.ciclo,
    alSalir() {
      sala?.enviar?.({ t: 'adios' });
      sala?.cerrar?.();
      sala = null;
      corte.remove();
      permitirApagar();
      contenedor.style.removeProperty('--queda');
      escenario.ciclo.alSalir();
    },
  };
}
