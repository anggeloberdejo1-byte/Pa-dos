// Nombres y avatares de los dos jugadores (primera vez y edición).
import { crear } from '../nucleo/dom.js';
import { leerJugadores, guardarJugadores } from '../nucleo/almacen.js';
import { sonido } from '../nucleo/sonido.js';
import { ir } from '../nucleo/navegacion.js';
import { NOMBRE_APP, LEMA, AVATARES } from '../config.js';
import { crearBarra } from '../componentes/barra.js';

export function bienvenida(contenedor) {
  const previos = leerJugadores();
  const jugadores = previos ?? [{ nombre: '', avatar: '😎' }, { nombre: '', avatar: '🥰' }];
  const campos = [];
  const aviso = crear('p.aviso', { role: 'alert' });

  const fichaJugador = (i) => {
    const campo = crear('input.campo', {
      id: `jugador-${i}`, type: 'text', maxlength: 14, value: jugadores[i].nombre,
      placeholder: 'Nombre o apodo', autocomplete: 'off', autocapitalize: 'words',
      enterkeyhint: i ? 'done' : 'next', oninput: () => { aviso.textContent = ''; },
    });
    campos.push(campo);
    const avatares = AVATARES.map((a) => crear('button.avatar', {
      type: 'button', 'aria-label': `Avatar ${a}`, 'aria-pressed': String(a === jugadores[i].avatar),
      onclick: (e) => {
        jugadores[i].avatar = a;
        avatares.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        sonido.toque();
      },
    }, a));
    return crear(`section.ficha-jugador.jugador-${i}`, {},
      crear('label', { for: `jugador-${i}` }, i ? 'Jugador 2' : 'Jugador 1'),
      campo, crear('div.avatares', { role: 'group', 'aria-label': 'Elige un avatar' }, avatares));
  };

  function enviar(e) {
    e.preventDefault();
    const nombres = campos.map((c) => c.value.trim().replace(/\s+/g, ' '));
    const vacio = nombres.findIndex((n) => !n);
    if (vacio !== -1) {
      aviso.textContent = `Falta el nombre del jugador ${vacio + 1}.`;
      campos[vacio].focus();
      return;
    }
    if (nombres[0].toLowerCase() === nombres[1].toLowerCase()) {
      aviso.textContent = 'Usen nombres distintos para saber a quién le toca.';
      campos[1].focus();
      return;
    }
    guardarJugadores(jugadores.map((j, i) => ({ ...j, nombre: nombres[i] })));
    sonido.acierto();
    ir('inicio');
  }

  contenedor.append(
    previos ? crearBarra('Jugadores') : crear('header.portada', {},
      crear('h1.logo.logo-grande', {}, NOMBRE_APP), crear('p', {}, LEMA)),
    crear('form.formulario', { onsubmit: enviar, novalidate: true },
      fichaJugador(0), fichaJugador(1), aviso,
      crear('button.boton.boton-principal.al-fondo', { type: 'submit' }, previos ? 'Guardar' : '¡A jugar!')),
  );
}
