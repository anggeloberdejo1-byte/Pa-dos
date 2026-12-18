// Conexión directa entre dos celulares (WebRTC).
//
// Un servicio público y gratuito (PeerJS) solo "presenta" los dos teléfonos a
// partir del código. Después los mensajes viajan cifrados de uno a otro.
// En el mismo wifi conecta casi siempre. Entre redes distintas depende de la
// compañía: no hay relevo (los gratuitos no son confiables; el de PeerJS cerró).
//
// Si la conexión se corta (pantalla apagada, cambio de wifi…), el invitado
// vuelve a llamar solo y el anfitrión lo reconoce por su clave.

const SERVIDOR = 'wss://0.peerjs.com/peerjs';
const PREFIJO_SALA = 'padedos-sala-';
// Servicios públicos que le dicen a cada teléfono su dirección en internet.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const LATIDO = 2000;          // cada cuánto se avisa "sigo aquí"
const SILENCIO_MAX = 8000;    // sin noticias tanto tiempo = se cortó
const INTENTO = 8000;         // espera antes de volver a llamar
const LIMITE_INICIAL = 25000; // para rendirse la primera vez

const azar = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

/** Código de sala de 6 cifras. */
export const codigoNuevo = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');

/**
 * conectar({ codigo, anfitrion, alEstado, alMensaje }) → { enviar, cerrar }
 * alEstado(estado, motivo):
 *   'esperando'  la sala está abierta y falta el otro (solo anfitrión)
 *   'conectado'  ya se puede enviar (también al reconectar)
 *   'perdido'    se cortó; se está intentando de nuevo
 *   'error'      no hay más que hacer: 'ocupado' | 'servicio' | 'no-existe' | 'llena' | 'no-conecta'
 */
export function conectar({ codigo, anfitrion, alEstado, alMensaje }) {
  const miId = PREFIJO_SALA + (anfitrion ? codigo : azar(16));
  const token = azar(12);
  const clave = azar(16);      // identifica al invitado al reconectar
  const inicio = performance.now();
  let claveInvitado = null;
  let ws = null, lista = false, fallosWs = 0;
  let pc = null, canal = null, otroId = null, con = null;
  let pendientes = [];         // candidatos que llegaron antes de tiempo
  let conectado = false, yaConecto = false, vivo = true;
  let ultimoMensaje = 0, ultimoLatido = performance.now(), ultimaLlamada = 0;

  // ---------- Servicio que presenta los teléfonos ----------
  function abrirServicio() {
    if (!vivo || (ws && ws.readyState < 2)) return;
    const este = ws = new WebSocket(`${SERVIDOR}?key=peerjs&id=${miId}&token=${token}&version=1.5.4`);
    este.onmessage = (e) => { if (ws === este && vivo) recibirServicio(JSON.parse(e.data)); };
    este.onclose = () => {
      if (ws !== este || !vivo) return;
      lista = false;
      if (!yaConecto && ++fallosWs >= 3) { fallar('servicio'); return; }
      setTimeout(abrirServicio, 1500);
    };
  }
  function senal(type, payload) {
    if (lista && ws.readyState === 1) ws.send(JSON.stringify({ type, payload, dst: otroId }));
  }
  function recibirServicio({ type, payload, src }) {
    if (type === 'OPEN') {
      lista = true;
      fallosWs = 0;
      if (!anfitrion) { if (!conectado) llamar(); } else if (!yaConecto) alEstado('esperando');
    } else if (type === 'ID-TAKEN') { if (!yaConecto) fallar('ocupado'); }
    else if (type === 'EXPIRE') { if (!anfitrion && !yaConecto) fallar('no-existe'); }
    else if (type === 'OFFER' && anfitrion) atender(src, payload);
    else if (type === 'ANSWER' && !anfitrion) {
      if (payload.connectionId === `llena-${con}`) fallar('llena');
      else if (payload.connectionId === con) aceptar(payload.sdp);
    } else if (type === 'CANDIDATE' && payload.connectionId === con) {
      if (pc?.remoteDescription) pc.addIceCandidate(payload.candidate).catch(() => {});
      else pendientes.push(payload.candidate);
    }
  }

  // ---------- Conexión directa ----------
  function nuevaConexion(id) {
    pc?.close();
    con = id;
    canal = null;
    pendientes = [];
    const esta = pc = new RTCPeerConnection({ iceServers: ICE });
    esta.onicecandidate = ({ candidate }) => {
      if (candidate && pc === esta) senal('CANDIDATE', { candidate: candidate.toJSON(), type: 'data', connectionId: id });
    };
    return esta;
  }
  const oferta = (sdp, extra) => ({ sdp: { type: sdp.type, sdp: sdp.sdp }, type: 'data', connectionId: con, ...extra });

  /** El invitado llama al anfitrión. */
  async function llamar() {
    ultimaLlamada = performance.now();
    otroId = PREFIJO_SALA + codigo;
    const esta = nuevaConexion(`dc_${azar(10)}`);
    usarCanal(esta.createDataChannel('juego'), esta);
    try {
      await esta.setLocalDescription(await esta.createOffer());
      if (pc === esta) senal('OFFER', oferta(esta.localDescription, { label: con, reliable: true, serialization: 'json', metadata: { clave } }));
    } catch (e) { if (pc === esta) console.warn('No se pudo llamar:', e); }
  }
  /** El anfitrión contesta. Solo entra una persona por sala. */
  async function atender(src, payload) {
    const suya = payload.metadata?.clave;
    if (conectado && suya !== claveInvitado) {
      ws.send(JSON.stringify({
        type: 'ANSWER', dst: src,
        payload: { sdp: { type: 'answer', sdp: 'v=0\r\n' }, type: 'data', connectionId: `llena-${payload.connectionId}` },
      }));
      return;
    }
    claveInvitado = suya;
    otroId = src;
    const esta = nuevaConexion(payload.connectionId);
    esta.ondatachannel = (e) => usarCanal(e.channel, esta);
    try {
      await esta.setRemoteDescription(payload.sdp);
      vaciarPendientes(esta);
      await esta.setLocalDescription(await esta.createAnswer());
      if (pc === esta) senal('ANSWER', oferta(esta.localDescription));
    } catch (e) { if (pc === esta) console.warn('No se pudo contestar:', e); }
  }
  async function aceptar(sdp) {
    const esta = pc;
    try { await esta.setRemoteDescription(sdp); vaciarPendientes(esta); } catch (e) { console.warn('Respuesta inválida:', e); }
  }
  function vaciarPendientes(esta) {
    pendientes.splice(0).forEach((c) => esta.addIceCandidate(c).catch(() => {}));
  }
  function usarCanal(nuevo, esta) {
    canal = nuevo;
    nuevo.onopen = () => {
      if (pc !== esta || !vivo) return;
      conectado = yaConecto = true;
      ultimoMensaje = performance.now();
      alEstado('conectado');
    };
    nuevo.onmessage = (e) => {
      if (pc !== esta || !vivo) return;
      ultimoMensaje = performance.now();
      if (e.data === 'p') return;
      let mensaje;
      try { mensaje = JSON.parse(e.data); } catch { return; }
      if (mensaje && typeof mensaje === 'object') alMensaje(mensaje);
    };
    nuevo.onclose = () => { if (pc === esta) perder(); };
  }
  function perder() {
    if (!conectado || !vivo) return;
    conectado = false;
    alEstado('perdido');
    ultimaLlamada = 0; // el invitado llama de una vez
    revisar();
  }

  // ---------- Vigilancia ----------
  function revisar() {
    const ahora = performance.now();
    // Si el teléfono estuvo dormido, damos tiempo a que lleguen noticias.
    if (ahora - ultimoLatido > LATIDO * 2.5) ultimoMensaje = ahora;
    ultimoLatido = ahora;
    if (lista && ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}');
    else abrirServicio();
    if (conectado) {
      if (ahora - ultimoMensaje > SILENCIO_MAX || canal.readyState !== 'open') perder();
      else canal.send('p');
    } else if (!anfitrion) {
      if (!yaConecto && ahora - inicio > LIMITE_INICIAL) fallar('no-conecta');
      else if (lista && ahora - ultimaLlamada > INTENTO) llamar();
    }
  }
  const alMostrar = () => { if (document.visibilityState === 'visible') revisar(); };
  const reloj = setInterval(revisar, LATIDO);
  document.addEventListener('visibilitychange', alMostrar);

  function cerrar() {
    if (!vivo) return;
    vivo = false;
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alMostrar);
    ws?.close();
    const ultima = pc;
    setTimeout(() => ultima?.close(), 300); // deja salir el último mensaje
  }
  function fallar(motivo) { cerrar(); alEstado('error', motivo); }

  abrirServicio();
  return {
    enviar(mensaje) { if (conectado && canal.readyState === 'open') canal.send(JSON.stringify(mensaje)); },
    cerrar,
  };
}
