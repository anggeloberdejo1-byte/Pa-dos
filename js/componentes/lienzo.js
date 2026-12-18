// Lienzo para dibujar con el dedo. Guarda los trazos (no los píxeles), así se
// puede deshacer y no se pierde nada si cambia el tamaño de la pantalla.
import { crear } from '../nucleo/dom.js';

const PAPEL = '#fff6ec';

/**
 * crearLienzo({ color, grosor, alCambiar })
 *  - grosor: proporción del ancho del lienzo (0.015 = 1.5 %)
 *  - alCambiar(vacio): se llama después de cada trazo, deshacer o limpiar
 *  - alEvento(e): cada cosa que pasa, para repetirla en otro lienzo con aplicar(e)
 *  - soloVer: no se puede dibujar; solo muestra lo que llega por aplicar(e)
 */
export function crearLienzo({ color, grosor, alCambiar, alEvento, soloVer = false }) {
  const elemento = crear('canvas.lienzo', { role: 'img', 'aria-label': 'Lienzo para dibujar' });
  const ctx = elemento.getContext('2d');
  // Cada acción: { color, grosor, puntos: [[x, y], …] } o { limpiar: true }.
  // Las coordenadas son proporcionales al ancho.
  let acciones = [];
  let trazo = null;
  let dedo = null;      // solo se sigue un dedo: ignora la palma y toques extra
  let bloqueado = soloVer;
  const pincel = { color, grosor, borrador: false };

  const vacio = () => !acciones.length || Boolean(acciones.at(-1).limpiar);

  /** Dibuja el tramo que termina en el punto i, suavizado con curvas. */
  function tramo(c, ancho, t, i) {
    const p = (k) => [t.puntos[k][0] * ancho, t.puntos[k][1] * ancho];
    const medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.strokeStyle = c.fillStyle = t.color;
    c.lineWidth = t.grosor * ancho;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    if (i === 0) {
      c.arc(...p(0), c.lineWidth / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    c.moveTo(...(i === 1 ? p(0) : medio(p(i - 2), p(i - 1))));
    c.quadraticCurveTo(...p(i - 1), ...medio(p(i - 1), p(i)));
    if (i === t.puntos.length - 1 && t.listo) c.lineTo(...p(i));
    c.stroke();
  }
  function dibujarTodo(c, ancho, alto) {
    c.fillStyle = PAPEL;
    c.fillRect(0, 0, ancho, alto);
    const desde = acciones.findLastIndex((a) => a.limpiar) + 1;
    for (const t of acciones.slice(desde)) t.puntos.forEach((_, i) => tramo(c, ancho, t, i));
  }
  const forma = () => ({ a: 'forma', proporcion: elemento.height / elemento.width });
  const repintar = () => dibujarTodo(ctx, elemento.width, elemento.height);

  const observador = new ResizeObserver(() => {
    const escala = Math.min(devicePixelRatio || 1, 3);
    const ancho = Math.round(elemento.clientWidth * escala);
    const alto = Math.round(elemento.clientHeight * escala);
    if (!ancho || (ancho === elemento.width && alto === elemento.height)) return;
    elemento.width = ancho;
    elemento.height = alto;
    repintar();
    alEvento?.(forma());
  });
  observador.observe(elemento);

  function punto(e) {
    const caja = elemento.getBoundingClientRect();
    return [(e.clientX - caja.left) / caja.width, (e.clientY - caja.top) / caja.width].map((n) => Math.round(n * 1e4) / 1e4);
  }
  elemento.addEventListener('pointerdown', (e) => {
    if (bloqueado || dedo !== null || e.button > 0) return;
    e.preventDefault();
    dedo = e.pointerId;
    try { elemento.setPointerCapture(dedo); } catch { /* puntero ya liberado */ }
    trazo = {
      color: pincel.borrador ? PAPEL : pincel.color,
      grosor: pincel.borrador ? Math.max(pincel.grosor * 2.2, 0.06) : pincel.grosor,
      puntos: [punto(e)],
    };
    acciones.push(trazo);
    tramo(ctx, elemento.width, trazo, 0);
    alEvento?.({ a: 'accion', accion: trazo });
    alCambiar?.(false);
  });
  elemento.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dedo || !trazo) return;
    const eventos = e.getCoalescedEvents?.() ?? [];
    for (const parte of eventos.length ? eventos : [e]) {
      agregar(punto(parte));
      alEvento?.({ a: 'punto', punto: trazo.puntos.at(-1) });
    }
  });
  function agregar(p) {
    trazo.puntos.push(p);
    tramo(ctx, elemento.width, trazo, trazo.puntos.length - 1);
  }
  function soltar(e) {
    if (e && e.pointerId !== dedo) return;
    if (trazo) {
      trazo.listo = true;
      if (trazo.puntos.length > 1) tramo(ctx, elemento.width, trazo, trazo.puntos.length - 1);
      alEvento?.({ a: 'fin' });
    }
    trazo = null;
    dedo = null;
  }
  elemento.addEventListener('pointerup', soltar);
  elemento.addEventListener('pointercancel', soltar);

  return {
    elemento,
    usarColor(nuevo) { pincel.color = nuevo; pincel.borrador = false; },
    usarGrosor(nuevo) { pincel.grosor = nuevo; },
    usarBorrador() { pincel.borrador = true; },
    deshacer() { soltar(); acciones.pop(); repintar(); alEvento?.({ a: 'deshacer' }); alCambiar?.(vacio()); },
    /** Limpiar también se puede deshacer. */
    limpiar() { soltar(); if (!vacio()) acciones.push({ limpiar: true }); repintar(); alEvento?.({ a: 'limpiar' }); alCambiar?.(vacio()); },
    /** Repite en este lienzo algo que pasó en otro. */
    aplicar(e) {
      if (e.a === 'accion') {
        acciones.push(e.accion);
        trazo = e.accion.puntos && !e.accion.listo ? e.accion : null;
        if (e.accion.limpiar) repintar();
        else e.accion.puntos.forEach((_, i) => tramo(ctx, elemento.width, e.accion, i));
      } else if (e.a === 'puntos') { if (trazo) e.puntos.forEach(agregar); }
      else if (e.a === 'fin') soltar();
      else if (e.a === 'deshacer') this.deshacer();
      else if (e.a === 'limpiar') this.limpiar();
      else if (e.a === 'nuevo') { trazo = null; acciones = []; repintar(); }
    },
    /** Los eventos que reconstruyen el dibujo completo en otro lienzo. */
    historia: () => [{ a: 'nuevo' }, forma(), ...acciones.map((accion) => ({ a: 'accion', accion }))],
    get hayQueDeshacer() { return acciones.length > 0; },
    bloquear() { soltar(); bloqueado = true; },
    destruir() { observador.disconnect(); },
    /** Copia del dibujo como imagen (data URL), de 720 px de ancho. */
    imagen() {
      const copia = document.createElement('canvas');
      copia.width = 720;
      copia.height = Math.round(720 * (elemento.clientHeight / elemento.clientWidth)) || 720;
      dibujarTodo(copia.getContext('2d'), copia.width, copia.height);
      return copia.toDataURL('image/jpeg', 0.88);
    },
  };
}

/** Guarda o comparte una imagen: menú del teléfono si existe; si no, descarga. */
export async function guardarImagen(dataURL, nombre) {
  const bytes = Uint8Array.from(atob(dataURL.split(',')[1]), (c) => c.charCodeAt(0));
  const archivo = new File([bytes], nombre, { type: 'image/jpeg' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return; }
    catch (error) { if (error.name === 'AbortError') return; } // cerraron el menú
  }
  const url = URL.createObjectURL(archivo);
  crear('a', { href: url, download: nombre }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
