// La carrera contra el fantasma en 3D: el texto es la pista. Cada carácter es una baldosa con su letra, en una pista
// que serpentea hacia el fondo; lo escrito se pone verde, la baldosa que sigue se enciende (roja si la última tecla
// fue un error) y tú corres por el carril izquierdo como el cursor de bloque, mientras el fantasma, dorado, va por el
// derecho, nunca encima de las letras. La cámara te sigue desde atrás. Al final está la meta, un arco con su franja
// a cuadros.

import { type Efecto, type Escena, type Pieza } from '../mundo3d/escena';

export interface EstadoCarrera {
  text: string;
  /** Cuántos caracteres llevas bien escritos. */
  pos: number;
  /** Cuántos lleva el fantasma. */
  ghostAt: number;
  lastError: boolean;
  /** Los errores de la carrera: cada uno nuevo sacude la pista una vez. */
  errors: number;
  /** Cuántas carreras van en esta pantalla (la revancha empieza otra). */
  vuelta: number;
}

/** Dónde queda el carácter `i` de la pista: avanza hacia el fondo (−z) y serpentea suave a los lados. */
export function enPista(i: number): [number, number, number] {
  return [Math.sin(i * 0.11) * 2.2, 0, -i];
}

/** El giro de la baldosa `i`: la pista avanza hacia −z y se ladea con la curva, sin dejar de leerse desde atrás. */
function rumbo(i: number): number {
  const dx = Math.cos(i * 0.11) * 0.11 * 2.2;
  return Math.atan2(-dx, 1);
}

/** Un punto a `lado` del centro de la baldosa `i`, de través a la pista (negativo: a la izquierda de quien corre). */
function alLado(i: number, lado: number): [number, number, number] {
  const [x, , z] = enPista(i);
  const dx = Math.cos(i * 0.11) * 0.11 * 2.2;
  const n = Math.hypot(1, dx);
  return [x + (lado * 1) / n, 0, z + (lado * dx) / n];
}

/** El error: un rojo saturado (el `--vim-red` del tema es salmón y no alarma). */
export const ERROR = '#e8432f';
/** Los signos que se dibujan más grandes que las letras. */
const PUNTUACION = '.,;:\'"`';
/** Tú: un azul saturado, que no se funda con el azul claro de la baldosa que toca. */
const AZUL_TU = '#2f86ff';
/** El fantasma: dorado. */
const DORADO = '#e8961a';

/** Cuánto se apartan los carriles del centro de la pista. */
const CARRIL = 1.15;

/** Cuánto de la pista se dibuja detrás y delante de quien va más atrás: lo demás está en la niebla. */
const ATRAS = 8;
const ADELANTE = 34;

export function escenaCarrera({ text, pos, ghostAt, lastError, errors, vuelta }: EstadoCarrera): Escena {
  const piezas: Pieza[] = [];
  const efectos: Efecto[] = [];
  const largo = text.length;
  const desde = Math.max(0, Math.min(pos, ghostAt) - ATRAS);
  const hasta = Math.min(largo, Math.max(pos, ghostAt) + ADELANTE);

  piezas.push({ clave: 'suelo', malla: 'plano', pos: [0, -0.002, -largo / 2], escala: [80, 1, largo + 80], color: 'vim-bg', tono: 0.9, material: 'suelo' });

  for (let i = desde; i <= hasta; i++) {
    const [x, , z] = enPista(i);
    const giro = rumbo(i);
    if (i === largo) {
      // La meta: un arco claro de lado a lado (los dos carriles) y una franja a cuadros en el piso.
      for (const lado of [-1, 1]) {
        const [px, , pz] = alLado(i, lado * 1.85);
        piezas.push({ clave: `meta-poste-${lado}`, malla: 'cilindro', pos: [px, 0, pz], escala: [0.18, 1.6, 0.18], color: 'vim-fg', tono: 0.85 });
      }
      piezas.push({ clave: 'meta-arco', malla: 'caja', pos: [x, 1.5, z], escala: [3.9, 0.22, 0.22], giro, color: 'vim-fg', brillo: 0.6 });
      for (let fila = 0; fila < 2; fila++) {
        for (let k = 0; k < 12; k++) {
          const [qx, , qz] = alLado(i, -1.65 + 0.3 * k + 0.15);
          piezas.push({
            clave: `meta-cuadro-${fila}-${k}`,
            malla: 'caja',
            pos: [qx, 0, qz + (fila ? 0.15 : -0.15)],
            escala: [0.3, 0.13, 0.3],
            giro,
            color: (k + fila) % 2 ? 'vim-fg' : 'vim-bar',
            tono: (k + fila) % 2 ? 0.9 : 1.2,
          });
        }
      }
      break;
    }
    const ch = text[i];
    const hecha = i < pos;
    const actual = i === pos;
    const color = hecha ? 'vim-green' : actual ? (lastError ? ERROR : 'vim-blue') : 'vim-line';
    // La baldosa del carácter, al centro; a los lados, los carriles por donde corren tú y el fantasma.
    piezas.push({
      clave: `baldosa-${i}`,
      malla: 'caja',
      pos: [x, 0, z],
      escala: [1.3, 0.12, 0.92],
      giro,
      color,
      tono: hecha ? 0.4 : actual ? 0.55 : 1.5,
      brillo: hecha ? 0.12 : actual ? 0.45 : 0,
    });
    for (const [lado, nombre] of [[-1, 'i'], [1, 'd']] as const) {
      const [lx, , lz] = alLado(i, lado * CARRIL);
      piezas.push({ clave: `carril-${nombre}-${i}`, malla: 'caja', pos: [lx, 0, lz], escala: [0.86, 0.06, 0.94], giro, color: 'vim-bar', tono: 1.5 });
    }
    // Sobre lo escrito (verde) y sobre la baldosa que toca (azul claro o roja), la letra va oscura: blanca no se lee.
    const tinta = { color: hecha ? 'vim-green-ink' : actual ? 'vim-bg' : 'vim-fg', tono: hecha || actual ? 1 : 0.9, brillo: hecha || actual ? 0 : 0.12 };
    if (ch === ' ') {
      // El espacio también se ve (una baldosa vacía parecería una letra que falta), como una barra espaciadora en
      // relieve al centro: un «␣» es bajo y fino, y de lejos se confundía con una «r».
      // Siempre clara y en relieve, también sobre lo escrito: oscura, se leía como una ranura o un guion.
      piezas.push({ clave: `letra-${i}`, malla: 'caja', pos: [x, 0.12, z], escala: [0.66, 0.06, 0.16], giro, color: 'vim-fg', tono: 1, brillo: actual ? 0.05 : 0.15 });
    } else {
      piezas.push({
        clave: `letra-${i}`,
        malla: 'plano',
        pos: [x, 0.125, z],
        // La puntuación es chica en la fuente: se agranda para que no se pierda.
        escala: PUNTUACION.includes(ch) ? 1.05 : 0.78,
        giro,
        glifo: ch === '\n' ? '↵' : ch,
        ...tinta,
      });
    }
  }

  // Tú: el cursor de bloque, en el carril izquierdo, que da un saltito por carácter.
  const tuEn = Math.min(pos, largo);
  const [tx, , tz] = alLado(tuEn, -CARRIL);
  piezas.push({ clave: 'tu', malla: 'caja', pos: [tx, 0.06, tz], escala: [0.5, 0.62, 0.5], giro: rumbo(tuEn), color: AZUL_TU, brillo: 0.3, salto: true, solido: true });
  // El fantasma: dorado y luminoso, como en 2D (la vista 3D es oscura en los dos temas: usa los colores --vim-*),
  // por su carril, al lado de las letras: nunca encima de lo que hay que leer.
  const suEn = Math.min(ghostAt, largo);
  const [gx, , gz] = alLado(suEn, CARRIL);
  piezas.push({ clave: 'fantasma', malla: 'fantasma', pos: [gx, 0.14, gz], escala: [0.68, 0.88, 0.68], giro: rumbo(suEn), color: DORADO, brillo: 0.3, anim: 'flota', solido: true });

  const [cx, , cz] = enPista(tuEn);
  if (errors > 0) efectos.push({ clave: `error-${vuelta}-${errors}`, tipo: 'choque', pos: [cx, 0.15, cz], color: 'vim-red' });

  // La cámara mira un poco por delante de ti: lo que viene es lo que hay que leer.
  const [fx, , fz] = enPista(Math.min(pos + 4, largo));
  return {
    ancho: 7,
    fondo: 10,
    mundo: `carrera:${text}`,
    piezas,
    efectos,
    foco: [fx * 0.6 + cx * 0.4, 0, fz * 0.6 + cz * 0.4],
    // La cámara gira poco: de lado, las letras se leerían acostadas.
    vista: { giro: 0, altura: 0.58, distancia: 0.85, margenGiro: 0.25 },
    acento: 'vim-blue',
    pasoMs: 110,
  };
}
