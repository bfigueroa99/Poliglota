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

/**
 * Un punto a `lado` del centro de la baldosa `i`, de través a la pista (negativo: a la izquierda de quien corre), y a
 * `atras` de ella, a lo largo de la pista (positivo: hacia la cámara).
 */
function alLado(i: number, lado: number, atras = 0): [number, number, number] {
  const [x, , z] = enPista(i);
  const dx = Math.cos(i * 0.11) * 0.11 * 2.2;
  const n = Math.hypot(1, dx);
  return [x + (lado - atras * dx) / n, 0, z + (lado * dx + atras) / n];
}

/** El error: un rojo saturado (el `--vim-red` del tema es salmón y no alarma). */
export const ERROR = '#e8432f';
/** Los signos que se dibujan más grandes que las letras. */
const PUNTUACION = '.,;:\'"`';
/** Tú: un azul saturado, que no se funda con el azul claro de la baldosa que toca. */
const AZUL_TU = '#2f86ff';
/** El fantasma: dorado. */
const DORADO = '#e8961a';
/** Los cuadros oscuros de la meta. */
const CUADRO_OSCURO = '#15171c';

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
      // La meta: una franja a cuadros pareja en el piso, de un carril al otro, y encima un letrero a cuadros entre dos
      // postes que nacen en las puntas de la franja (un travesaño liso entre dos postes parecía un arco de fútbol).
      const MEDIO = 1.8;
      piezas.push({ clave: 'meta-franja', malla: 'caja', pos: [x, 0, z], escala: [MEDIO * 2, 0.05, 0.6], giro, color: CUADRO_OSCURO });
      for (let fila = 0; fila < 2; fila++) {
        for (let k = fila % 2; k < 12; k += 2) {
          const [qx, , qz] = alLado(i, -MEDIO + 0.15 + 0.3 * k, fila ? 0.15 : -0.15);
          piezas.push({ clave: `meta-cuadro-${fila}-${k}`, malla: 'caja', pos: [qx, 0.05, qz], escala: [0.3, 0.012, 0.3], giro, color: 'vim-fg', tono: 0.95, sombra: false });
        }
      }
      for (const lado of [-1, 1]) {
        const [px, , pz] = alLado(i, lado * MEDIO);
        piezas.push({ clave: `meta-poste-${lado}`, malla: 'cilindro', pos: [px, 0, pz], escala: [0.16, 1.82, 0.16], color: 'vim-fg', tono: 0.85 });
      }
      const ALTO_LETRERO = 1.42;
      piezas.push({ clave: 'meta-arco', malla: 'caja', pos: [x, ALTO_LETRERO, z], escala: [MEDIO * 2 + 0.16, 0.4, 0.08], giro, color: CUADRO_OSCURO });
      for (let fila = 0; fila < 2; fila++) {
        for (let k = fila % 2; k < 12; k += 2) {
          const [qx, , qz] = alLado(i, -MEDIO + 0.15 + 0.3 * k);
          piezas.push({
            clave: `meta-bandera-${fila}-${k}`,
            malla: 'caja',
            pos: [qx, ALTO_LETRERO + 0.05 + fila * 0.15, qz],
            escala: [0.3, 0.15, 0.1],
            giro,
            color: 'vim-fg',
            tono: 0.95,
            brillo: 0.25,
            sombra: false,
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
      // Más claros que el piso: oscuros, se fundían con él y quien corre parecía flotar en el vacío.
      piezas.push({ clave: `carril-${nombre}-${i}`, malla: 'caja', pos: [lx, 0, lz], escala: [0.86, 0.06, 0.94], giro, color: 'vim-line', tono: 0.85 });
    }
    // Sobre lo escrito (verde) y sobre la baldosa que toca (azul claro o roja), la letra va oscura: blanca no se lee.
    const tinta = { color: hecha ? 'vim-green-ink' : actual ? 'vim-bg' : 'vim-fg', tono: hecha || actual ? 1 : 0.9, brillo: hecha || actual ? 0 : 0.12 };
    if (ch === ' ') {
      // El espacio también se ve (una baldosa vacía parecería una letra que falta), como una barra espaciadora en
      // relieve al centro: un «␣» es bajo y fino, y de lejos se confundía con una «r».
      // Siempre clara y en relieve, también sobre lo escrito: oscura, se leía como una ranura o un guion. Es una
      // tecla ancha, con su base y su tapa: una barra fina también se leía como un guion.
      piezas.push({ clave: `letra-${i}`, malla: 'caja', pos: [x, 0.12, z], escala: [0.94, 0.06, 0.34], giro, color: 'vim-fg', tono: 0.62, brillo: 0.05 });
      piezas.push({ clave: `letra-${i}-tapa`, malla: 'caja', pos: [x, 0.18, z], escala: [0.82, 0.04, 0.24], giro, color: 'vim-fg', tono: 1, brillo: actual ? 0.05 : 0.15 });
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
  // Un resplandor en el carril, debajo: sin él no se veía dónde se apoya.
  piezas.push({ clave: 'tu-halo', malla: 'cilindro', pos: [tx, 0.064, tz], escala: [0.95, 0.004, 0.95], color: AZUL_TU, brillo: 0.6, alfa: 0.9, material: 'halo', sombra: false });
  // El fantasma: dorado y luminoso, como en 2D (la vista 3D es oscura en los dos temas: usa los colores --vim-*),
  // por su carril, al lado de las letras: nunca encima de lo que hay que leer.
  const suEn = Math.min(ghostAt, largo);
  const [gx, , gz] = alLado(suEn, CARRIL);
  piezas.push({ clave: 'fantasma', malla: 'fantasma', pos: [gx, 0.14, gz], escala: [0.68, 0.88, 0.68], giro: rumbo(suEn), color: DORADO, brillo: 0.3, anim: 'flota', solido: true });
  // Sus ojos miran hacia atrás, a ti y a la cámara: sin cara, era una gota dorada. Flotan con él.
  for (const lado of [-1, 1]) {
    for (const [parte, ancho, adelante, color, tono] of [
      ['ojo', 0.12, 0.27, 'vim-fg', 1],
      ['pupila', 0.06, 0.32, 'vim-bg', 1],
    ] as const) {
      const [ox, , oz] = alLado(suEn, CARRIL + lado * 0.1, adelante);
      piezas.push({
        clave: `fantasma-${parte}-${lado}`,
        malla: 'esfera',
        pos: [ox, 0.14 + 0.62 - ancho * 0.6, oz],
        escala: [ancho, ancho * 1.25, ancho * 0.6],
        giro: rumbo(suEn),
        color,
        tono,
        brillo: parte === 'ojo' ? 0.25 : 0,
        anim: 'flota',
        grupo: 'fantasma',
        sombra: false,
      });
    }
  }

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
