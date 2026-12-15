// El atlas de glifos: las letras que se escriben sobre el mundo (el texto del laberinto, la pista de la carrera) se
// dibujan una vez, al cargar, en un canvas con la fuente monoespaciada del tema, y se suben como textura con sus
// niveles de detalle. No hay imágenes: es la fuente de la app dibujada por código.

import { USO_TEXTURA } from './gpu';

/** Lo que se puede escribir: ASCII visible y lo del español. Lo demás se escribe como «?». */
export const CARACTERES = [
  ...Array.from({ length: 126 - 33 + 1 }, (_, i) => String.fromCharCode(33 + i)),
  ...'áéíóúüñÁÉÍÓÚÜÑ¿¡«»—…·↵␣',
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
    g.fillText(ch, x, y);
  });
  return c;
}

/** Crea la textura del atlas, con tres niveles de detalle (64, 32 y 16 píxeles por letra). */
export async function crearAtlas(device: GPUDevice): Promise<GPUTexture> {
  const fuente = familia();
  try {
    // Si la fuente del tema todavía no bajó, se espera un poco; si no llega, se usa la del sistema.
    await Promise.race([document.fonts.load(`700 32px ${fuente}`), new Promise((r) => setTimeout(r, 1200))]);
  } catch {
    // Sin la API de fuentes: la que haya.
  }
  const niveles = 3;
  const tex = device.createTexture({
    size: [COLUMNAS * LADO, FILAS * LADO],
    format: 'rgba8unorm',
    mipLevelCount: niveles,
    usage: USO_TEXTURA.TEXTURE_BINDING | USO_TEXTURA.COPY_DST | USO_TEXTURA.RENDER_ATTACHMENT,
  });
  for (let n = 0; n < niveles; n++) {
    const lado = LADO >> n;
    const lienzo = dibujar(lado, fuente);
    device.queue.copyExternalImageToTexture({ source: lienzo }, { texture: tex, mipLevel: n }, [lienzo.width, lienzo.height]);
  }
  return tex;
}
