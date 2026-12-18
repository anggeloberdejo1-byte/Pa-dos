// Detecta cómo está el teléfono en el modo "en la frente".
// A partir de los ángulos del giroscopio calculamos hacia dónde queda "arriba"
// visto desde el teléfono; así funciona igual en iPhone y Android, y en
// cualquier sentido en que lo giren.
const RAD = Math.PI / 180;
const oyentes = new Set();
let suave = 0;        // inclinación de la pantalla: −1 mira al piso, +1 mira al techo
let giro = 90;        // grados que hay que rotar el texto para que se lea derecho
let hayDatos = false;
let escuchando = false;

/** iPhone pide permiso y solo lo acepta como respuesta a un toque. */
export async function pedirPermiso() {
  const Evento = window.DeviceOrientationEvent;
  if (!Evento) return false;
  if (!Evento.requestPermission) return true;
  try { return (await Evento.requestPermission()) === 'granted'; } catch { return false; }
}

function alMover({ beta, gamma }) {
  if (beta === null || gamma === null) return;
  const x = -Math.cos(beta * RAD) * Math.sin(gamma * RAD);
  const y = Math.sin(beta * RAD);
  const z = Math.cos(beta * RAD) * Math.cos(gamma * RAD);
  suave = hayDatos ? suave + (z - suave) * 0.4 : z;
  hayDatos = true;
  if (Math.abs(z) < 0.5) {
    if (Math.abs(x) > 0.7) giro = x > 0 ? 90 : -90;
    else if (Math.abs(y) > 0.7) giro = y > 0 ? 0 : 180;
  }
  oyentes.forEach((f) => f(postura()));
}

/** { hayDatos, inclinacion, deLado, rotacion } */
export function postura() {
  // Si el navegador ya giró la página, descontamos ese giro.
  const pagina = screen.orientation?.angle ?? window.orientation ?? 0;
  const rotacion = ((giro - pagina + 540) % 360) - 180;
  return { hayDatos, inclinacion: suave, deLado: Math.abs(giro) === 90, rotacion };
}

/** Llama a `f(postura)` con cada lectura. Devuelve una función para dejar de escuchar. */
export function escucharPostura(f) {
  oyentes.add(f);
  if (!escuchando) { addEventListener('deviceorientation', alMover); escuchando = true; }
  return () => {
    oyentes.delete(f);
    if (!oyentes.size) { removeEventListener('deviceorientation', alMover); escuchando = false; hayDatos = false; }
  };
}
