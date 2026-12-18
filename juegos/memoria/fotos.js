// Fotos propias para el juego de memoria. Se achican y se guardan solo en este teléfono.
import { crear, emoji } from '../../js/nucleo/dom.js';
import { leer, guardar } from '../../js/nucleo/almacen.js';
import { PREFIJO } from '../../js/config.js';
import { sonido } from '../../js/nucleo/sonido.js';
import { crearBarra } from '../../js/componentes/barra.js';

const CLAVE = 'fotos.memoria';
const MAX_FOTOS = 12;   // el tablero más grande usa 12 parejas
const LADO = 260;       // tamaño al que se reducen, en px

export const leerFotos = () => leer(CLAVE, []);

/** Recorta al centro y reduce la foto. Devuelve una imagen en texto (data URL). */
async function reducir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const imagen = new Image();
    imagen.src = url;
    await imagen.decode();
    const lado = Math.min(imagen.naturalWidth, imagen.naturalHeight);
    const lienzo = crear('canvas', { width: LADO, height: LADO });
    lienzo.getContext('2d').drawImage(imagen,
      (imagen.naturalWidth - lado) / 2, (imagen.naturalHeight - lado) / 2, lado, lado, 0, 0, LADO, LADO);
    return lienzo.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}

export function pantallaFotos({ alTerminar }) {
  const aviso = crear('p.aviso', { role: 'alert' });
  const galeria = crear('div.galeria');
  const campo = crear('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: agregar });
  const boton = crear('button.boton', { type: 'button', onclick: () => campo.click() }, emoji('📷'), 'Agregar fotos');

  async function agregar() {
    const archivos = [...campo.files];
    campo.value = '';
    boton.disabled = true;
    aviso.textContent = '';
    let fallaron = 0;
    for (const archivo of archivos) {
      const fotos = leerFotos();
      if (fotos.length >= MAX_FOTOS) { aviso.textContent = `Caben ${MAX_FOTOS} fotos. Borra alguna para cambiarla.`; break; }
      try {
        const nuevas = [...fotos, await reducir(archivo)];
        guardar(CLAVE, nuevas);
        // Comprobamos que de verdad quedó guardada en el teléfono.
        if (localStorage.getItem(PREFIJO + CLAVE) !== JSON.stringify(nuevas)) {
          guardar(CLAVE, fotos);
          aviso.textContent = 'No queda espacio para más fotos en este navegador.';
          break;
        }
      } catch { fallaron++; }
      pintar();
    }
    if (fallaron) aviso.textContent = fallaron === 1 ? 'Una foto no se pudo abrir.' : `${fallaron} fotos no se pudieron abrir.`;
    sonido.acierto();
    pintar();
  }
  function pintar() {
    const fotos = leerFotos();
    boton.disabled = fotos.length >= MAX_FOTOS;
    galeria.replaceChildren(...fotos.map((foto, i) => crear('div.galeria-foto', {},
      crear('img', { src: foto, alt: `Foto ${i + 1}` }),
      crear('button.boton-icono', {
        type: 'button', 'aria-label': `Borrar foto ${i + 1}`,
        onclick: () => { guardar(CLAVE, leerFotos().filter((_, n) => n !== i)); sonido.pasar(); pintar(); },
      }, '✕'))));
  }
  pintar();
  return [
    crearBarra('Nuestras fotos'),
    crear('p.suave', {}, `Elijan hasta ${MAX_FOTOS} fotos. Se quedan solo en este teléfono: no se suben a ninguna parte.`),
    campo, boton, aviso, galeria,
    crear('div.pie-fijo', {}, crear('button.boton.boton-principal', { type: 'button', onclick: alTerminar }, 'Listo')),
  ];
}
