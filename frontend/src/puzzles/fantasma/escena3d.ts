// La carrera contra el fantasma en 3D: el texto es la pista. Cada carácter es una baldosa con su letra, en una pista
// que serpentea hacia el fondo; lo escrito se pone verde, la baldosa que sigue se enciende (roja si la última tecla
// fue un error) y tú corres por el carril izquierdo como el cursor de bloque, mientras el fantasma, translúcido y
// dorado, va por el derecho. La cámara te sigue desde atrás. Al final está la meta, un arco con su franja a cuadros.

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

/** Cuánto de la pista se dibuja detrás y delante de quien va más atrás: lo demás está en la niebla. */
const ATRAS = 8;
const ADELANTE = 34;

export function escenaCarrera({ text, pos, ghostAt, lastError, errors, vuelta }: EstadoCarrera): Escena {
  const piezas: Pieza[] = [];
  const efectos: Efecto[] = [];
  const largo = text.length;
  const desde = Math.max(0, Math.min(pos, ghostAt) - ATRAS);
  const hasta = Math.min(largo, Math.max(pos, ghostAt) + ADELANTE);

  piezas.push({ clave: 'suelo', malla: 'plano', pos: [0, -0.3, -largo / 2], escala: [80, 1, largo + 80], color: 'vim-bg', tono: 0.9, material: 'suelo' });

  for (let i = desde; i <= hasta; i++) {
    const [x, , z] = enPista(i);
    const giro = rumbo(i);
    if (i === largo) {
      // La meta: un arco claro y una franja a cuadros en el piso.
      for (const lado of [-1, 1]) {
        piezas.push({ clave: `meta-poste-${lado}`, malla: 'cilindro', pos: [x + lado * 1.05, 0, z], escala: [0.16, 1.5, 0.16], color: 'vim-edge' });
      }
      piezas.push({ clave: 'meta-arco', malla: 'caja', pos: [x, 1.42, z], escala: [2.3, 0.2, 0.2], color: 'vim-fg', brillo: 0.5 });
      for (let k = 0; k < 8; k++) {
        piezas.push({
          clave: `meta-cuadro-${k}`,
          malla: 'caja',
          pos: [x - 0.875 + k * 0.25, 0, z + (k % 2 ? 0.125 : -0.125)],
          escala: [0.25, 0.13, 0.25],
          color: k % 2 ? 'vim-fg' : 'vim-bar',
          tono: k % 2 ? 0.9 : 1.2,
        });
      }
      break;
    }
    const ch = text[i];
    const hecha = i < pos;
    const actual = i === pos;
    const color = hecha ? 'vim-green' : actual ? (lastError ? 'vim-red' : 'vim-blue') : 'vim-line';
    piezas.push({
      clave: `baldosa-${i}`,
      malla: 'caja',
      pos: [x, 0, z],
      escala: [2, 0.12, 0.92],
      giro,
      color,
      tono: hecha ? 0.4 : actual ? 0.55 : 1.5,
      brillo: hecha ? 0.12 : actual ? 0.45 : 0,
    });
    const glifo = ch === '\n' ? '↵' : ch;
    if (glifo !== ' ') {
      piezas.push({
        clave: `letra-${i}`,
        malla: 'plano',
        pos: [x, 0.125, z],
        escala: 0.78,
        giro,
        glifo,
        color: hecha ? 'vim-green-ink' : 'vim-fg',
        tono: hecha ? 1 : actual ? 1.2 : 0.9,
        brillo: actual ? 0.5 : hecha ? 0 : 0.12,
      });
    }
  }

  // Tú: el cursor de bloque, en el carril izquierdo, que da un saltito por carácter.
  const tuEn = Math.min(pos, largo);
  const [tx, , tz] = alLado(tuEn, -0.66);
  piezas.push({ clave: 'tu', malla: 'caja', pos: [tx, 0.12, tz], escala: [0.48, 0.64, 0.48], giro: rumbo(tuEn), color: 'vim-blue', brillo: 0.55, salto: true });
  // El fantasma: translúcido y dorado, como en 2D (la vista 3D es oscura en los dos temas: usa los colores --vim-*).
  const suEn = Math.min(ghostAt, largo);
  const [gx, , gz] = alLado(suEn, 0.66);
  piezas.push({ clave: 'fantasma', malla: 'fantasma', pos: [gx, 0.18, gz], escala: [0.7, 0.9, 0.7], giro: rumbo(suEn), color: 'vim-yellow', brillo: 0.6, alfa: 0.7, anim: 'flota' });

  const [cx, , cz] = enPista(tuEn);
  if (errors > 0) efectos.push({ clave: `error-${vuelta}-${errors}`, tipo: 'choque', pos: [cx, 0.15, cz], color: 'vim-red' });

  // La cámara mira un poco por delante de ti: lo que viene es lo que hay que leer.
  const [fx, , fz] = enPista(Math.min(pos + 4, largo));
  return {
    ancho: 7,
    fondo: 10,
    piezas,
    efectos,
    foco: [fx * 0.6 + cx * 0.4, 0, fz * 0.6 + cz * 0.4],
    vista: { giro: -0.18, altura: 0.6, distancia: 0.82 },
    acento: 'vim-blue',
    pasoMs: 110,
  };
}
