// Las banderas de WebGPU como números (las de la especificación). El `lib.dom` de TypeScript trae las interfaces de
// WebGPU pero no estos objetos globales; definirlas aquí evita sumar una dependencia solo por los tipos.

export const USO_BUFFER = {
  MAP_READ: 0x0001,
  COPY_SRC: 0x0004,
  COPY_DST: 0x0008,
  INDEX: 0x0010,
  VERTEX: 0x0020,
  UNIFORM: 0x0040,
  QUERY_RESOLVE: 0x0200,
} as const;

export const USO_TEXTURA = {
  COPY_SRC: 0x01,
  COPY_DST: 0x02,
  TEXTURE_BINDING: 0x04,
  RENDER_ATTACHMENT: 0x10,
} as const;

export const ETAPA = { VERTEX: 0x1, FRAGMENT: 0x2 } as const;

export const MAPA_LEER = 0x0001;

/** El contexto WebGPU de un lienzo (el `lib.dom` no tiene la sobrecarga de `getContext('webgpu')`). */
export function contextoWebGPU(lienzo: HTMLCanvasElement): GPUCanvasContext | null {
  return lienzo.getContext('webgpu' as '2d') as unknown as GPUCanvasContext | null;
}

/** Lo que el adaptador cuenta de sí (`GPUAdapterInfo`; `isFallbackAdapter` solo en los navegadores nuevos). */
export interface DatosAdaptador {
  vendor?: string;
  architecture?: string;
  description?: string;
  isFallbackAdapter?: boolean;
}

/** Si el adaptador dibuja por software (SwiftShader, llvmpipe, WARP…) en vez de con una GPU. */
export function esPorSoftware(datos: DatosAdaptador | undefined, deRespaldo = false): boolean {
  if (deRespaldo || datos?.isFallbackAdapter) return true;
  const texto = [datos?.vendor, datos?.architecture, datos?.description].filter(Boolean).join(' ');
  return /swiftshader|llvmpipe|lavapipe|softpipe|software|warp|basic render/i.test(texto);
}
