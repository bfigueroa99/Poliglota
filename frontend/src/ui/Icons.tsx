// Íconos propios de Políglota, dibujados a mano en SVG: reemplazan los emojis, que cada sistema dibuja distinto.
//
// Cómo usarlos (también desde una sección nueva, como Puzzles):
//   <Glyph name="bolt" />                       un ícono de línea de 24×24, del color del texto (currentColor)
//   <Glyph name="lock" size={16} />             más chico
//   <AchievementIcon id="racha-7" />            el medallón de un logro (un hexágono que brilla, del tono de su tipo)
//   <AchievementIcon id="jefe" locked />        el mismo medallón, bloqueado (contorno punteado, apagado y candado)
//   <Medal glyph="target" kind="reto" />        un medallón para algo que no está en ACHIEVEMENTS
// Todos son decorativos (aria-hidden): el texto de al lado dice lo que significan. El trazo es fino (1,75 px) con
// puntas redondas, como las líneas de un HUD; el tamaño y el color los pone quien los usa, y el brillo, el CSS donde
// corresponde (medallones, misiones, insignias).

import type { CSSProperties, ReactNode } from 'react';

export type GlyphName =
  | 'prompt' | 'star' | 'stars' | 'flag' | 'flag-down' | 'chat' | 'globe' | 'flame' | 'calendar' | 'calendar-check'
  | 'trophy' | 'medal' | 'badge' | 'crown' | 'map' | 'check' | 'check-double' | 'bolt' | 'rocket' | 'terminal'
  | 'crab' | 'target' | 'gift' | 'gem' | 'lock' | 'book' | 'link' | 'clock' | 'loop' | 'keyboard' | 'sparkle' | 'database'
  | 'puzzle' | 'compass' | 'bulb' | 'maze' | 'regex' | 'pipe' | 'ghost' | 'coin' | 'sprout' | 'factory' | 'flask'
  | 'antenna' | 'sigma' | 'bars' | 'automaton' | 'chip' | 'layers' | 'wifi' | 'table' | 'braces' | 'branch' | 'shield'
  | 'servers' | 'browser' | 'cloud' | 'pulse' | 'cube' | 'neural' | 'cursor' | 'scales' | 'search' | 'rattle';

const P = (d: string) => <path d={d} />;

/** Los trazos de cada ícono, en una grilla de 24×24. Lo relleno lleva su propio `fill`. */
const GLYPHS: Record<GlyphName, ReactNode> = {
  // Un prompt con su cursor: el primer comando.
  prompt: <>{P('M5 7l5 5-5 5')}{P('M13 17h6')}</>,
  star: P('M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z'),
  stars: <>{P('M9.5 7l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z')}{P('M18.5 3v4M16.5 5h4')}{P('M19 14.5v3.5M17.25 16.25h3.5')}</>,
  flag: <>{P('M7 20.5V3.5')}{P('M7 4.5l10 3.75L7 12')}{P('M3.5 20.5h8')}</>,
  'flag-down': <>{P('M6 20.5V3.5')}{P('M6 4.5l8 3-8 3')}{P('M3 20.5h6.5')}{P('M18 11v9M15 17l3 3 3-3')}</>,
  chat: (
    <>
      {P('M4 4.5h9.5a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H8.5L5 15.5V13H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5z')}
      {P('M18 8.5h2a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5h-1v2.5L15.5 17H11a1.5 1.5 0 0 1-1.5-1.5V15')}
    </>
  ),
  globe: <>{P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z')}{P('M12 3c-2.6 2.5-3.8 5.5-3.8 9s1.2 6.5 3.8 9c2.6-2.5 3.8-5.5 3.8-9S14.6 5.5 12 3z')}{P('M3.5 9.5h17M3.5 14.5h17')}</>,
  flame: (
    <>
      {P('M12 21c3.6 0 6-2.4 6-5.8 0-3.6-2.6-5.6-3.6-8.7-.3 2-1.3 3.2-2.4 3.7C12 7 11 4.6 8.6 3c.4 3-2.6 5.6-2.6 9.7C6 18.2 8.6 21 12 21z')}
      {P('M12 21c-1.4 0-2.4-1-2.4-2.5 0-1.6 1.2-2.5 1.8-3.9.7 1.3 3 2.2 3 4 0 1.4-1 2.4-2.4 2.4z')}
    </>
  ),
  // El calendario de la semana lleva un 7 adentro.
  calendar: <>{P('M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5z')}{P('M3.5 10h17M8 3.5v4M16 3.5v4')}{P('M9.5 13h5l-3 5')}</>,
  'calendar-check': <>{P('M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5z')}{P('M3.5 10h17M8 3.5v4M16 3.5v4')}{P('M9 15l2 2 4-4')}</>,
  trophy: <>{P('M7.5 4h9v5a4.5 4.5 0 0 1-9 0z')}{P('M7.5 6h-3c0 2.6 1.3 3.8 3.4 4M16.5 6h3c0 2.6-1.3 3.8-3.4 4')}{P('M12 13.5V17M8.5 20.5h7M9.5 17h5v3.5')}</>,
  // Una medalla con un 1: el primer año.
  medal: <>{P('M7 3l3.5 7M17 3l-3.5 7')}{P('M12 9.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M11 14l1.3-1v5')}</>,
  badge: <>{P('M12 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M9 13l-1.5 8 4.5-2.5 4.5 2.5L15 13')}{P('M12 6.5l.9 1.7 1.9.3-1.4 1.3.3 1.9-1.7-.9-1.7.9.3-1.9-1.4-1.3 1.9-.3z')}</>,
  crown: <>{P('M3.5 8l4.5 4 4-6.5 4 6.5 4.5-4-1.8 10h-13.4z')}{P('M5.5 21h13')}</>,
  map: <>{P('M3.5 6.5L9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2z')}{P('M9 4.5v13M15 6.5v13')}</>,
  check: P('M5 12.5l4.5 4.5L19 7.5'),
  'check-double': <>{P('M2.5 12.5l4 4L15 8')}{P('M11.5 16l.5.5L21.5 8')}</>,
  bolt: P('M13 2.5L5 13.5h6l-1 8 8-11h-6z'),
  rocket: (
    <>
      {P('M12 3c3 2 4.5 5.2 4.5 9v4h-9v-4c0-3.8 1.5-7 4.5-9z')}
      {P('M12 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z')}
      {P('M7.5 13L5 15.5V19l2.5-1.5M16.5 13l2.5 2.5V19l-2.5-1.5')}
      {P('M10.5 19c0 1.4.6 2.3 1.5 2.8.9-.5 1.5-1.4 1.5-2.8')}
    </>
  ),
  // Una terminal con su prompt y su cursor de bloque: la del editor Vim.
  terminal: (
    <>
      {P('M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V6A1.5 1.5 0 0 1 4 4.5z')}
      {P('M6 9.5l3 2.5-3 2.5')}
      <rect x="11.5" y="9.5" width="4" height="6" rx="0.6" fill="currentColor" stroke="none" />
    </>
  ),
  // Un cangrejo genérico: el logro se llama «Rustáceo».
  crab: (
    <>
      {P('M6.5 14c0-2.5 2.5-4 5.5-4s5.5 1.5 5.5 4-2.5 3.8-5.5 3.8-5.5-1.3-5.5-3.8z')}
      {P('M10 10V8.5M14 10V8.5')}
      {P('M6.8 12.5C4.5 12 3 10.3 3 8c1 .4 2 .3 2.6-.6.2 1.3 1.2 2 2.4 2.1M17.2 12.5c2.3-.5 3.8-2.2 3.8-4.5-1 .4-2 .3-2.6-.6-.2 1.3-1.2 2-2.4 2.1')}
      {P('M7.2 16.2L5 18.2M16.8 16.2l2.2 2M9.3 17.5L8.3 20M14.7 17.5l1 2.5')}
    </>
  ),
  target: <>{P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z')}{P('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z')}<circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /></>,
  gift: <>{P('M4.5 11h15v8.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5z')}{P('M3.5 7.5h17V11h-17z')}{P('M12 7.5V21')}{P('M12 7.5C10.5 4 7 3.8 7 5.8s3 1.7 5 1.7c2 0 5 .3 5-1.7s-3.5-1.8-5 1.7z')}</>,
  gem: <>{P('M7 4.5h10L20.5 9 12 20 3.5 9z')}{P('M3.5 9h17')}{P('M9.5 9L12 20l2.5-11M9.5 9L11 4.5M14.5 9L13 4.5')}</>,
  // Una moneda del juego, de frente: el canto, el borde acuñado y un rombo al centro (no un signo de dinero: las
  // monedas no se compran).
  coin: (
    <>
      {P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z')}
      {P('M12 6.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5z')}
      <path d="M12 9.25l1.6 2.75-1.6 2.75-1.6-2.75z" fill="currentColor" stroke="none" />
    </>
  ),
  lock: <>{P('M6 10.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19v-7A1.5 1.5 0 0 1 6 10.5z')}{P('M8 10.5v-3a4 4 0 0 1 8 0v3')}{P('M12 14.5v2.5')}</>,
  book: <>{P('M3.5 5.5c3-.8 6-.5 8.5 1.5v13c-2.5-2-5.5-2.3-8.5-1.5z')}{P('M20.5 5.5c-3-.8-6-.5-8.5 1.5v13c2.5-2 5.5-2.3 8.5-1.5z')}</>,
  link: <>{P('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1')}{P('M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1')}</>,
  clock: <>{P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z')}{P('M12 7.5V12l3 2')}</>,
  loop: <>{P('M19.5 12a7.5 7.5 0 0 1-12.8 5.3')}{P('M4.5 12a7.5 7.5 0 0 1 12.8-5.3')}{P('M17.5 3.5V7H14M6.5 20.5V17H10')}</>,
  keyboard: <>{P('M4 6h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 18H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 6z')}{P('M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8')}</>,
  sparkle: P('M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z'),
  database: <>{P('M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z')}{P('M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6')}{P('M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3')}</>,
  // Los puzzles: una pieza con dos encastres.
  puzzle: P('M4.25 6.75h5a2 2 0 1 1 4 0h4.5v4a2 2 0 1 1 0 4v4.5H4.25z'),
  // Una brújula: para «Todo terreno», un puzzle de cada tipo.
  compass: <>{P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z')}{P('M15.5 8.5l-2 5-5 2 2-5z')}</>,
  // Una ampolleta: «Mente maestra».
  bulb: <>{P('M12 3.5a5.75 5.75 0 0 0-3.4 10.4c.6.45.9 1.1.9 1.85v1.75h5v-1.75c0-.75.3-1.4.9-1.85A5.75 5.75 0 0 0 12 3.5z')}{P('M10 20.5h4')}</>,
  // Un laberinto en espiral: el Laberinto Vim.
  maze: <>{P('M3.5 3.5h17v17h-17z')}{P('M8 7.5h8.5v9H8v-5h4.5')}</>,
  // «/.*», lo más reconocible de una expresión regular: el Crucigrama de regex.
  regex: <>{P('M4 19.5l6-15')}<circle cx="12.5" cy="18" r="1.6" fill="currentColor" stroke="none" />{P('M17.5 5v8M14.05 7l6.9 4M20.95 7l-6.9 4')}</>,
  // Un codo de cañería con sus bridas: las Tuberías de Bash.
  pipe: <>{P('M3.5 6.5h9a6 6 0 0 1 6 6v8')}{P('M3.5 11.5H12a1.5 1.5 0 0 1 1.5 1.5v7.5')}{P('M3.5 5v8M12 20.5h8')}</>,
  // Un fantasma: la Carrera contra el fantasma.
  // Una fábrica con su chimenea: la Fábrica.
  factory: <>{P('M3.5 20.5V10l5 3v-3l5 3v-3l5 3V4.5h2v16z')}{P('M2.5 20.5h19')}{P('M7.5 17h2M12 17h2')}</>,
  // Un matraz con su líquido: el Banco de pruebas.
  flask: <>{P('M9.5 3.5h5M10.5 3.5v6L5.2 18.9a1.1 1.1 0 0 0 1 1.6h11.6a1.1 1.1 0 0 0 1-1.6L13.5 9.5v-6')}{P('M7.6 15h8.8')}</>,
  // Una antena con sus ondas: las Transmisiones.
  antenna: (
    <>
      {P('M12 11v9.5M8.5 20.5h7')}
      <circle cx="12" cy="9" r="1.5" fill="currentColor" stroke="none" />
      {P('M9.5 6.5a3.5 3.5 0 0 0 0 5M14.5 6.5a3.5 3.5 0 0 1 0 5')}
      {P('M7 4a7 7 0 0 0 0 10M17 4a7 7 0 0 1 0 10')}
    </>
  ),
  // Un brote en su bandeja: el Invernadero.
  sprout: <>{P('M12 20.5v-8')}{P('M12 12.5c0-3.5-2.5-6-6.5-6 0 3.5 2.5 6 6.5 6z')}{P('M12 15c0-3 2.2-5.5 6.5-5.5 0 3-2.2 5.5-6.5 5.5z')}{P('M5 20.5h14')}</>,
  ghost: (
    <>
      {P('M6 20.5V11a6 6 0 0 1 12 0v9.5l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z')}
      <circle cx="10" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="14" cy="11" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),

  // ── Las pistas de ciencias de la computación ──
  // Una sigma: la suma, las matemáticas.
  sigma: P('M17.5 5V3.5h-11l6 8.5-6 8.5h11V19'),
  // Un sonajero, que es lo que quiere decir «rattle».
  rattle: <>{P('M9.5 3.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12z')}{P('M3.6 8.5h11.8M3.6 10.75h11.8')}{P('M13.75 13.75l3.5 3.5')}{P('M18.75 16.5a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5z')}</>,
  // Barras ya ordenadas, de menor a mayor: los algoritmos.
  bars: <>{P('M5 20V16M9.67 20v-6.5M14.33 20v-10M19 20V5')}{P('M3.5 20.5h17')}</>,
  // Dos estados con sus transiciones, el segundo de aceptación (círculo doble): un autómata.
  automaton: <><circle cx="5.25" cy="15" r="2.75" /><circle cx="18.75" cy="15" r="2.75" /><circle cx="18.75" cy="15" r="1.2" />{P('M8 15h7.75M14.25 13.5l1.5 1.5-1.5 1.5')}{P('M17.6 12.4C15.6 5.6 8.4 5.6 6.4 12.4M6.4 12.4l-.45-2.1M6.4 12.4l1.95-.9')}</>,
  // Un chip con sus patas: el procesador.
  chip: <>{P('M7 7h10v10H7z')}{P('M10 10h4v4h-4z')}{P('M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5')}</>,
  // Capas apiladas: el hardware, el núcleo y los programas.
  layers: <>{P('M12 3.5l8.5 4.5-8.5 4.5L3.5 8z')}{P('M3.5 12l8.5 4.5 8.5-4.5')}{P('M3.5 16l8.5 4.5 8.5-4.5')}</>,
  // Ondas de una señal: las redes.
  wifi: <>{P('M3.5 9.5a12 12 0 0 1 17 0')}{P('M6.5 13a7.5 7.5 0 0 1 11 0')}{P('M9.5 16.3a3.2 3.2 0 0 1 5 0')}<circle cx="12" cy="19.5" r="1.6" fill="currentColor" stroke="none" /></>,
  // Una tabla con su encabezado: las bases de datos.
  table: <>{P('M4 4.5h16v15H4z')}{P('M4 9h16M4 14.25h16M10 9v10.5')}</>,
  // Llaves de un bloque de código: lenguajes y compiladores.
  braces: <>{P('M9 4H8a2 2 0 0 0-2 2v3.5a2 2 0 0 1-2 2.5 2 2 0 0 1 2 2.5V18a2 2 0 0 0 2 2h1')}{P('M15 4h1a2 2 0 0 1 2 2v3.5a2 2 0 0 0 2 2.5 2 2 0 0 0-2 2.5V18a2 2 0 0 1-2 2h-1')}</>,
  // Una rama que se separa del tronco: el control de versiones, la ingeniería de software.
  branch: <><circle cx="6.5" cy="5.5" r="2" /><circle cx="6.5" cy="18.5" r="2" /><circle cx="17.5" cy="7.5" r="2" />{P('M6.5 7.5v9')}{P('M17.5 9.5c0 4-5 4-9.5 7.5')}</>,
  // Un escudo con su visto bueno: la seguridad.
  shield: <>{P('M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z')}{P('M8.75 12l2.25 2.25 4.25-4.5')}</>,
  // Dos servidores conectados: los sistemas distribuidos.
  servers: <>{P('M4.5 4h15v6h-15zM4.5 14h15v6h-15z')}{P('M12 10v4')}<circle cx="8" cy="7" r="1.2" fill="currentColor" stroke="none" /><circle cx="8" cy="17" r="1.2" fill="currentColor" stroke="none" />{P('M12 7h4.5M12 17h4.5')}</>,
  // Una ventana del navegador: el desarrollo web.
  browser: <>{P('M3.5 5h17v14h-17z')}{P('M3.5 9h17')}<circle cx="6.25" cy="7" r="0.9" fill="currentColor" stroke="none" /><circle cx="9" cy="7" r="0.9" fill="currentColor" stroke="none" />{P('M8 13.5l-2 1.75L8 17M16 13.5l2 1.75L16 17M13 13l-2 4.5')}</>,
  // Una nube: la nube y DevOps.
  cloud: P('M7.5 18.5a4.5 4.5 0 0 1-.7-8.95 5.75 5.75 0 0 1 11.1 1A3.75 3.75 0 0 1 17.25 18.5z'),
  // El pulso de una señal en un osciloscopio: los sistemas embebidos y sus sensores.
  pulse: <>{P('M3 12.5h3.5l2-5.5 3.5 11 2.5-8 1.5 2.5H21')}</>,
  // Un cubo en perspectiva: la computación gráfica.
  cube: <>{P('M12 3.5l7.5 4.25v8.5L12 20.5l-7.5-4.25v-8.5z')}{P('M4.5 7.75L12 12l7.5-4.25M12 12v8.5')}</>,
  // Neuronas en capas, conectadas: el aprendizaje automático.
  neural: <><circle cx="5.5" cy="7" r="1.75" /><circle cx="5.5" cy="17" r="1.75" /><circle cx="12" cy="12" r="1.75" /><circle cx="18.5" cy="7" r="1.75" /><circle cx="18.5" cy="17" r="1.75" />{P('M7.1 7.9l3.4 3.1M7.1 16.1l3.4-3.1M13.6 11l3.3-3.1M13.6 13l3.3 3.1M5.5 8.75v6.5M18.5 8.75v6.5')}</>,
  // La flecha del puntero: la interacción humano-computador.
  cursor: P('M6.5 3.5v14.5l4-3.6 2.6 5.9 2.6-1.2-2.6-5.7H18.5z'),
  // Una balanza: la ética y la profesión.
  scales: <>{P('M12 4v16M8 20.5h8M5 7.5h14')}{P('M5 7.5l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7.5l-2.5 6a2.5 2.5 0 0 0 5 0z')}<circle cx="12" cy="4" r="1.2" fill="currentColor" stroke="none" /></>,
  // Una lupa: el buscador de lecciones.
  search: <>{P('M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z')}{P('M15.5 15.5l5 5')}</>,
};

/** Un ícono de línea. Decorativo: lleva aria-hidden y el texto de al lado dice lo que es. */
export function Glyph({ name, size = 24, className }: { name: GlyphName; size?: number; className?: string }) {
  return (
    <svg
      className={className ? `glyph ${className}` : 'glyph'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {GLYPHS[name]}
    </svg>
  );
}

/**
 * El tipo de un logro decide el tono de su medallón: avance (el cian de la app), precisión (verde), constancia
 * (naranja de la racha), retos (magenta, lo especial) y XP (dorado).
 */
export type MedalKind = 'avance' | 'precision' | 'constancia' | 'reto' | 'xp';

/** El ícono y el tipo de cada logro de `ACHIEVEMENTS` (core/game.ts), por su id. */
export const ACHIEVEMENT_ICONS: Record<string, { glyph: GlyphName; kind: MedalKind }> = {
  'primer-paso': { glyph: 'prompt', kind: 'avance' },
  impecable: { glyph: 'star', kind: 'precision' },
  perfeccionista: { glyph: 'stars', kind: 'precision' },
  golfista: { glyph: 'flag', kind: 'precision' },
  'bajo-par': { glyph: 'flag-down', kind: 'precision' },
  bilingue: { glyph: 'chat', kind: 'avance' },
  poliglota: { glyph: 'globe', kind: 'avance' },
  'racha-3': { glyph: 'flame', kind: 'constancia' },
  'racha-7': { glyph: 'calendar', kind: 'constancia' },
  'racha-30': { glyph: 'calendar-check', kind: 'constancia' },
  'racha-100': { glyph: 'trophy', kind: 'constancia' },
  'racha-365': { glyph: 'medal', kind: 'constancia' },
  jefe: { glyph: 'crown', kind: 'reto' },
  mundo: { glyph: 'map', kind: 'avance' },
  cien: { glyph: 'check-double', kind: 'precision' },
  'xp-1000': { glyph: 'bolt', kind: 'xp' },
  'xp-5000': { glyph: 'rocket', kind: 'xp' },
  vim: { glyph: 'terminal', kind: 'avance' },
  rust: { glyph: 'crab', kind: 'avance' },
  mision: { glyph: 'target', kind: 'reto' },
  'dia-redondo': { glyph: 'gift', kind: 'reto' },
  insignia: { glyph: 'badge', kind: 'reto' },
  leyenda: { glyph: 'gem', kind: 'reto' },
  epica: { glyph: 'crown', kind: 'reto' },
  'primer-puzzle': { glyph: 'puzzle', kind: 'reto' },
  'todo-terreno': { glyph: 'compass', kind: 'avance' },
  'mente-maestra': { glyph: 'bulb', kind: 'precision' },
  michi: { glyph: 'terminal', kind: 'reto' },
  tilde: { glyph: 'keyboard', kind: 'reto' },
  termi: { glyph: 'pipe', kind: 'reto' },
  patito: { glyph: 'loop', kind: 'reto' },
  bichi: { glyph: 'ghost', kind: 'reto' },
  taller: { glyph: 'braces', kind: 'avance' },
  certificado: { glyph: 'medal', kind: 'avance' },
};

/** El ícono de un logro que no está en la tabla: por el comienzo de su id, y si no, una estrella de reto. */
export function achievementIcon(id: string): { glyph: GlyphName; kind: MedalKind } {
  const known = ACHIEVEMENT_ICONS[id];
  if (known) return known;
  if (id.startsWith('racha')) return { glyph: 'flame', kind: 'constancia' };
  if (id.startsWith('xp')) return { glyph: 'bolt', kind: 'xp' };
  return { glyph: 'sparkle', kind: 'reto' };
}

/** El contorno del medallón: un hexágono con el vértice arriba, como una pieza de un panel de instrumentos. */
const HEX = 'M24 2.5L42.6 13.25V34.75L24 45.5L5.4 34.75V13.25Z';

/**
 * Un medallón: un hexágono de línea fina que brilla en el tono de su tipo, con un ícono adentro. El tamaño va también
 * en --medal-size, para un tema que dibuje el medallón de otra forma y necesite el ícono a otra escala (Papel no usa
 * el hexágono: lo dibuja como una tecla).
 */
export function Medal({ glyph, kind, locked = false, size = 44 }: { glyph: GlyphName; kind: MedalKind; locked?: boolean; size?: number }) {
  return (
    <span
      className={`medal medal-${kind}${locked ? ' is-locked' : ''}`}
      style={{ width: size, height: size, '--medal-size': `${size}px` } as CSSProperties}
      aria-hidden="true"
    >
      <svg className="medal-frame" viewBox="0 0 48 48" focusable="false">
        <path d={HEX} />
      </svg>
      <Glyph name={locked ? 'lock' : glyph} size={Math.round(size * 0.48)} />
    </span>
  );
}

/** El medallón de un logro, por su id. Bloqueado: el candado, apagado y con el contorno punteado. */
export function AchievementIcon({ id, locked = false, size = 44 }: { id: string; locked?: boolean; size?: number }) {
  const { glyph, kind } = achievementIcon(id);
  return <Medal glyph={glyph} kind={kind} locked={locked} size={size} />;
}
