// Evita que el teléfono apague la pantalla durante un turno.
let bloqueo = null;
let deseado = false;

async function pedir() {
  try {
    const nuevo = await navigator.wakeLock?.request('screen');
    if (deseado) bloqueo = nuevo;
    else nuevo?.release();
  } catch { /* batería baja o sin soporte: no pasa nada */ }
}
export function mantenerEncendida() { deseado = true; pedir(); }
export function permitirApagar() {
  deseado = false;
  bloqueo?.release().catch(() => {});
  bloqueo = null;
}
document.addEventListener('visibilitychange', () => {
  if (deseado && document.visibilityState === 'visible') pedir();
});
