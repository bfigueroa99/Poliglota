// El atlas de glifos: las letras que se escriben sobre el mundo (el texto del laberinto, la pista de la carrera) se
// dibujan una vez, al cargar, en un canvas con la fuente monoespaciada del tema, y se suben como textura con sus
// niveles de detalle. No hay imágenes: es la fuente de la app dibujada por código.

import { USO_TEXTURA } from './gpu';

/** Lo que se puede escribir: ASCII visible y lo del español. Lo demás se escribe como «?». */
export const CARACTERES = [
  ...Array.from({ length: 126 - 33 + 1 }, (_, i) => String.fromCharCode(33 + i)),
  ...'áéíóúüñÁÉÍÓÚÜÑ¿¡«»—…·↵',
];

export const COLUMNAS = 16;
export const FILAS = Math.ceil(CARACTERES.length / COLUMNAS);
/** El lado de una celda en el nivel más fino. */
const LADO = 64;

const INDICE = new Map(CARACTERES.map((c, i) => [c, i]));

/** El índice de un carácter en el atlas (un espacio no tiene glifo: -1). */
export function indiceGlifo(c: string | undefined): number {
  if (!c || c === ' ') return -1;
  return INDICE.get(c) ?? INDICE.get('?')!;
}

/** La familia monoespaciada del tema, o la del sistema. */
function familia(): string {
  const tema = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim();
  return tema || 'ui-monospace, monospace';
}

function dibujar(lado: number, fuente: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = COLUMNAS * lado;
  c.height = FILAS * lado;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(lado * 0.72)}px ${fuente}`;
  CARACTERES.forEach((ch, i) => {
    const x = (i % COLUMNAS) * lado + lado / 2;
    const y = Math.floor(i / COLUMNAS) * lado + lado / 2 + lado * 0.03;
    if (ch === '↵') intro(g, x, y, lado);
    else g.fillText(ch, x, y);
  });
  return c;
}

/**
 * El «↵» a mano: en las fuentes monoespaciadas es chico y su trazo vertical, corto, y de lejos se leía como una
 * flecha a la izquierda. Este baja desde arriba a la derecha y dobla con una punta ancha.
 */
function intro(g: CanvasRenderingContext2D, x: number, y: number, lado: number) {
  const u = lado / 64;
  g.save();
  g.strokeStyle = '#fff';
  g.lineWidth = 7 * u;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 17 * u, y - 20 * u);
  g.lineTo(x + 17 * u, y + 8 * u);
  g.lineTo(x - 12 * u, y + 8 * u);
  g.stroke();
  g.beginPath();
  g.moveTo(x - 22 * u, y + 8 * u);
  g.lineTo(x - 8 * u, y - 5 * u);
  g.lineTo(x - 8 * u, y + 21 * u);
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.restore();
}

/** Un nivel más chico promediando el anterior: una letra de 8 o 4 píxeles dibujada con la fuente se rompía en trazos. */
function reducir(anterior: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = anterior.width / 2;
  c.height = anterior.height / 2;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(anterior, 0, 0, c.width, c.height);
  return c;
}

/**
 * Crea la textura del atlas con cinco niveles de detalle: 64, 32 y 16 píxeles por letra dibujados con la fuente, y 8
 * y 4 reducidos del anterior. Sin los dos últimos, una letra lejana (más chica que 16 píxeles en pantalla) se
 * muestreaba salteando píxeles y titilaba al mover la cámara.
 */
export async function crearAtlas(device: GPUDevice): Promise<GPUTexture> {
  const fuente = familia();
  try {
    // Si la fuente del tema todavía no bajó, se espera un poco; si no llega, se usa la del sistema.
    await Promise.race([document.fonts.load(`700 32px ${fuente}`), new Promise((r) => setTimeout(r, 1200))]);
  } catch {
    // Sin la API de fuentes: la que haya.
  }
  const niveles = 5;
  const tex = device.createTexture({
    size: [COLUMNAS * LADO, FILAS * LADO],
    format: 'rgba8unorm',
    mipLevelCount: niveles,
    usage: USO_TEXTURA.TEXTURE_BINDING | USO_TEXTURA.COPY_DST | USO_TEXTURA.RENDER_ATTACHMENT,
  });
  let lienzo = dibujar(LADO, fuente);
  for (let n = 0; n < niveles; n++) {
    if (n > 0) lienzo = n < 3 ? dibujar(LADO >> n, fuente) : reducir(lienzo);
    device.queue.copyExternalImageToTexture({ source: lienzo }, { texture: tex, mipLevel: n }, [lienzo.width, lienzo.height]);
  }
  return tex;
}
