// Catálogo de juegos en el orden del menú.
// `cargar` importa el módulo del juego cuando se abre.
// Cada módulo exporta por defecto una función (contenedor) => ciclo de pantalla
// (ver js/nucleo/navegacion.js).
export const SECCIONES = [
  { nombre: 'Actuar y adivinar', emoji: '🎭', juegos: [
    { id: 'charadas', nombre: 'Charadas', emoji: '🎭', color: '#ff5c8f',
      cargar: () => import('./charadas/charadas.js') },
    { id: 'dibuja', nombre: 'Dibuja y adivina', emoji: '🎨', color: '#ffb03d',
      cargar: () => import('./dibuja/dibuja.js') },
    { id: 'tararea', nombre: 'Tararea la canción', emoji: '🎶', color: '#e879f9',
      cargar: () => import('./tararea/tararea.js') },
    { id: 'prohibida', nombre: 'Palabra prohibida', emoji: '🤐', color: '#ff6f61',
      cargar: () => import('./prohibida/prohibida.js') },
  ] },
  { nombre: 'Conocerse y conversar', emoji: '💬', juegos: [
    { id: 'conoces', nombre: '¿Qué tanto me conoces?', emoji: '🕵️', color: '#c084fc',
      cargar: () => import('./conoces/conoces.js') },
    { id: 'probable', nombre: '¿Quién es más probable que…?', emoji: '🫵', color: '#f59ad6',
      cargar: () => import('./probable/probable.js') },
    { id: 'prefieres', nombre: '¿Qué prefieres?', emoji: '🤔', color: '#8fb4ff',
      cargar: () => import('./prefieres/prefieres.js') },
    { id: 'preguntas', nombre: 'Preguntas para conversar', emoji: '💬', color: '#6fe0d0',
      cargar: () => import('./preguntas/preguntas.js') },
  ] },
  { nombre: 'Atrevidos', emoji: '🔥', juegos: [
    { id: 'verdad', nombre: 'Verdad o reto', emoji: '😈', color: '#ff5252',
      cargar: () => import('./verdad/verdad.js') },
    { id: 'yonunca', nombre: 'Yo nunca nunca', emoji: '🙈', color: '#ff7ac0',
      cargar: () => import('./yonunca/yonunca.js') },
    { id: 'dedo', nombre: 'Baja un dedo', emoji: '🖐️', color: '#ffb35c',
      cargar: () => import('./dedo/dedo.js') },
    { id: 'piropos', nombre: 'Batalla de piropos', emoji: '🌹', color: '#ff4d7d',
      cargar: () => import('./piropos/piropos.js') },
  ] },
  { nombre: 'Rápidos y competencia', emoji: '⚡', juegos: [
    { id: 'ruleta', nombre: 'Ruleta de retos', emoji: '🎡', color: '#b78bff',
      cargar: () => import('./ruleta/ruleta.js') },
    { id: 'reflejos', nombre: 'Duelo de reflejos', emoji: '⚡', color: '#ffe14d',
      cargar: () => import('./reflejos/reflejos.js') },
    { id: 'memoria', nombre: 'Memoria de pareja', emoji: '🃏', color: '#7fd6ff',
      cargar: () => import('./memoria/memoria.js') },
    { id: 'trivia', nombre: 'Trivia', emoji: '🧠', color: '#ff9ecb',
      cargar: () => import('./trivia/trivia.js') },
  ] },
  { nombre: 'Planear juntos', emoji: '💡', juegos: [
    { id: 'citas', nombre: 'Ruleta de citas', emoji: '🌃', color: '#9da2ff',
      cargar: () => import('./citas/citas.js') },
    { id: 'frasco', nombre: 'Frasco de deseos', emoji: '🫙', color: '#b8f23c',
      cargar: () => import('./frasco/frasco.js') },
    { id: 'semana', nombre: 'Retos de la semana', emoji: '📅', color: '#ffa26b',
      cargar: () => import('./semana/semana.js') },
  ] },
];
export const JUEGOS = SECCIONES.flatMap((s) => s.juegos);
