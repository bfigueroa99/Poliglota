// El motor del mundo 3D de los puzzles: WebGPU directo, sin motor de terceros, con todo generado por código. Se baja
// aparte (Vista3D.tsx lo importa con `import()` solo si el navegador tiene WebGPU), así el resto de la app no lo carga.
//
// Lo que hace:
// - Un dispositivo para toda la app, con sus mallas, su atlas de glifos y sus pipelines; cada vista tiene su lienzo,
//   su mapa de sombra y su buffer de instancias.
// - `poner(escena)`: compara por clave con lo que había y anima cada pieza de su valor anterior al nuevo (deslizando o
//   en arco), hace crecer lo nuevo y encoger lo que falta.
// - El cuadro no crea objetos: el estado de cada pieza vive en arreglos que ya existen, los descriptores de los pases
//   se reescriben y las instancias se copian por tramos de un buffer reservado (por malla y por tipo de pase).
// - Dibuja solo cuando algo se mueve: sin animaciones ni cámara en movimiento, el bucle se detiene.
// - Mide el tiempo de GPU con `timestamp-query` cuando la hay y ajusta la resolución para quedar en la meta.

import { ALTURA_MAX, ALTURA_MIN, FOV, ojoEn, vistaInicial, type Orbita } from './camara';
import { crearAtlas, COLUMNAS, FILAS, indiceGlifo } from './atlas';
import { escala3, hexARgb, lineal, MALLAS, MATERIALES, semilla, TINTAS, type Efecto, type Escena, type MallaId, type Pieza, type Vec3 } from './escena';
import { frena, mat4, mirar, multiplicar, ortografica, perspectiva, rebota, suave } from './mate';
import { malla, POR_VERTICE } from './mallas';
import { contextoWebGPU, esPorSoftware, ETAPA, MAPA_LEER, USO_BUFFER, USO_TEXTURA } from './gpu';
import { GLOBALES_FLOATS, POR_INSTANCIA, wgsl } from './shaders';

// ── Constantes ──────────────────────────────────────────────────────────────

const MUESTRAS = 4;
/** Instancias por tramo (una malla en un tipo de pase). */
const CAPACIDAD = 1024;
/**
 * Los cuatro tipos de pase de cada malla: opaco que echa sombra, opaco sin sombra, translúcido con cobertura alfa y
 * los glifos, mezclados con su alfa de verdad (con la cobertura de 4 muestras, el borde de una letra chica tenía solo
 * cinco tonos y se veía dentado). Los glifos van planos sobre su baldosa y no se pisan entre ellos: no hay que ordenar.
 */
const TIPOS = 4;
const TRAMOS = MALLAS.length * TIPOS;
const PARTICULAS = 192;
/** La meta del mundo en una GPU integrada, en ms de GPU por cuadro (la página también dibuja lo suyo). */
const META_MS = 9;
const SOL: Vec3 = normalizar([-0.5, 1.0, -0.38]);
const ANIMS = ['gira', 'flota', 'late', 'mece'] as const;
const CLAVE_ESCALA = 'poliglota.mundo3d.escala';

function normalizar(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

// ── El dispositivo, compartido ──────────────────────────────────────────────

interface Recursos {
  device: GPUDevice;
  formato: GPUTextureFormat;
  timestamps: boolean;
  adaptador: string;
  vertices: GPUBuffer;
  indices: GPUBuffer;
  rangos: { baseVertice: number; primerIndice: number; cuantos: number }[];
  disposicion: GPUBindGroupLayout;
  /** El pase de sombra solo lee los uniformes: el mapa de sombra es su destino y no puede estar también en el grupo. */
  disposicionSombra: GPUBindGroupLayout;
  sombra: GPURenderPipeline;
  opaco: GPURenderPipeline;
  cobertura: GPURenderPipeline;
  glifos: GPURenderPipeline;
  atlas: GPUTexture;
  muestreo: GPUSampler;
  compara: GPUSampler;
  /** Las vistas vivas, para avisarles si se pierde el dispositivo. */
  vistas: Set<MotorWebGPU>;
}

let compartido: Promise<Recursos> | null = null;

function recursos(): Promise<Recursos> {
  compartido ??= crearRecursos().catch((e) => {
    compartido = null;
    throw e;
  });
  return compartido;
}

async function crearRecursos(): Promise<Recursos> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('Este navegador no tiene un adaptador WebGPU.');
  const timestamps = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({ requiredFeatures: timestamps ? ['timestamp-query'] : [] });
  const info = adapter.info;
  const adaptador = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' ') || 'desconocido';
  // Por software, la profundidad de cada muestra la escribe el fragmento (ver `wgsl` en shaders.ts).
  const software = esPorSoftware(info, (adapter as GPUAdapter & { isFallbackAdapter?: boolean }).isFallbackAdapter);
  device.addEventListener('uncapturederror', (e) => console.error('WebGPU:', (e as GPUUncapturedErrorEvent).error.message));
  const formato = navigator.gpu.getPreferredCanvasFormat();

  // Las mallas, todas en un buffer de vértices y uno de índices.
  const hechas = MALLAS.map((id) => malla(id));
  const totalV = hechas.reduce((s, m) => s + m.vertices.length, 0);
  const totalI = hechas.reduce((s, m) => s + m.indices.length, 0);
  const vertices = device.createBuffer({ size: totalV * 4, usage: USO_BUFFER.VERTEX | USO_BUFFER.COPY_DST });
  // Múltiplo de 4 bytes: los índices son de 16 bits.
  const indices = device.createBuffer({ size: Math.ceil((totalI * 2) / 4) * 4, usage: USO_BUFFER.INDEX | USO_BUFFER.COPY_DST });
  const rangos: Recursos['rangos'] = [];
  let ov = 0;
  let oi = 0;
  for (const m of hechas) {
    device.queue.writeBuffer(vertices, ov * 4, m.vertices);
    const datos = m.indices.length % 2 ? new Uint16Array([...m.indices, 0]) : m.indices;
    device.queue.writeBuffer(indices, oi * 2, datos);
    rangos.push({ baseVertice: ov / POR_VERTICE, primerIndice: oi, cuantos: m.indices.length });
    ov += m.vertices.length;
    oi += datos.length;
  }

  const modulo = device.createShaderModule({ code: wgsl(software), label: software ? 'mundo3d por software' : 'mundo3d' });
  const info2 = await modulo.getCompilationInfo();
  for (const m of info2.messages) if (m.type === 'error') console.error(`WGSL ${m.lineNum}:${m.linePos} ${m.message}`);

  const disposicion = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: ETAPA.VERTEX | ETAPA.FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: ETAPA.FRAGMENT, texture: { sampleType: 'depth' } },
      { binding: 2, visibility: ETAPA.FRAGMENT, sampler: { type: 'comparison' } },
      { binding: 3, visibility: ETAPA.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 4, visibility: ETAPA.FRAGMENT, sampler: { type: 'filtering' } },
    ],
  });
  const disposicionSombra = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: ETAPA.VERTEX, buffer: { type: 'uniform' } }],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [disposicion] });
  const layoutSombra = device.createPipelineLayout({ bindGroupLayouts: [disposicionSombra] });
  const buffers: GPUVertexBufferLayout[] = [
    {
      arrayStride: POR_VERTICE * 4,
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x2' },
      ],
    },
    {
      arrayStride: POR_INSTANCIA * 4,
      stepMode: 'instance',
      attributes: [0, 1, 2, 3].map((k) => ({ shaderLocation: 3 + k, offset: k * 16, format: 'float32x4' as const })),
    },
  ];
  const primitive: GPUPrimitiveState = { topology: 'triangle-list', cullMode: 'back' };
  device.pushErrorScope('validation');
  const sombra = device.createRenderPipeline({
    label: 'sombra',
    layout: layoutSombra,
    vertex: { module: modulo, entryPoint: 'vsSombra', buffers },
    primitive,
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 },
  });
  const principal = (entryPoint: string, modo: 'opaco' | 'cobertura' | 'mezcla'): GPURenderPipeline =>
    device.createRenderPipeline({
      label: `${entryPoint} ${modo}`,
      layout,
      vertex: { module: modulo, entryPoint: 'vs', buffers },
      fragment: {
        module: modulo,
        entryPoint,
        targets: [
          modo === 'mezcla'
            ? {
                format: formato,
                blend: {
                  color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                },
              }
            : { format: formato },
        ],
      },
      primitive: modo === 'opaco' ? primitive : { topology: 'triangle-list', cullMode: 'none' },
      // Los glifos no escriben profundidad: el borde casi transparente de una letra no tapa lo que venga detrás.
      depthStencil: { format: 'depth24plus', depthWriteEnabled: modo !== 'mezcla', depthCompare: 'less' },
      multisample: { count: MUESTRAS, alphaToCoverageEnabled: modo === 'cobertura' },
    });
  const opaco = principal('fs', 'opaco');
  const cobertura = principal('fsCobertura', 'cobertura');
  const glifos = principal('fsCobertura', 'mezcla');
  const fallo = await device.popErrorScope();
  if (fallo) {
    console.error('mundo3d, pipeline:', fallo.message);
    throw new Error(fallo.message);
  }

  const atlas = await crearAtlas(device);
  const muestreo = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 });
  const compara = device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });

  const r: Recursos = {
    device,
    formato,
    timestamps,
    adaptador,
    vertices,
    indices,
    rangos,
    disposicion,
    disposicionSombra,
    sombra,
    opaco,
    cobertura,
    glifos,
    atlas,
    muestreo,
    compara,
    vistas: new Set(),
  };
  void device.lost.then((info) => {
    compartido = null;
    if (info.reason !== 'destroyed') console.error('WebGPU perdido:', info.message);
    for (const v of r.vistas) v.perdido(info.message || 'Se perdió la GPU.');
  });
  return r;
}

// ── Las fichas: el estado animado de cada pieza ─────────────────────────────

/** Los valores que se animan, en este orden. */
const N = 13;
const P = 0; // posición (3)
const E = 3; // escala (3)
const G = 6; // giro
const I = 7; // inclinación
const C = 8; // color (3)
const B = 11; // brillo
const A = 12; // alfa

class Ficha {
  activa = false;
  clave = '';
  malla = 0;
  tipo = 0;
  desde = new Float32Array(N);
  hacia = new Float32Array(N);
  ahora = new Float32Array(N);
  t0 = 0;
  dur = 0;
  alturaSalto = 0;
  vida = 1;
  vidaDesde = 1;
  vidaHacia = 1;
  tVida = 0;
  glifo = -1;
  material = 0;
  corre = 0;
  anim = -1;
  fase = 0;
}

interface Ranura {
  buf: GPUBuffer;
  libre: boolean;
  leer: () => void;
  fallo: () => void;
}

class Particula {
  vida = 0;
  dura = 1;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  r = 1;
  g = 1;
  b = 1;
  tam = 0.1;
  /** Dónde está el piso para esta partícula; una gota se apaga al tocarlo (una chispa rueda). */
  piso = 0.02;
  seApaga = false;
  /** Cuánto más alta que ancha (una gota es alargada). */
  alto = 1;
}

export interface OpcionesMotor {
  movimientoReducido: boolean;
  /** Se llama si la GPU se pierde: la vista vuelve al tablero en 2D. */
  alPerder: (mensaje: string) => void;
}

export interface Motor {
  poner(escena: Escena): void;
  /** Gira la cámara (radianes) alrededor de lo que mira. */
  orbitar(dGiro: number, dAltura: number): void;
  /** Más de 1 acerca. */
  acercar(factor: number): void;
  /** Vuelve al encuadre inicial. */
  centrar(): void;
  /** Lo que el motor sabe de la GPU, para la consola y la medición. */
  readonly adaptador: string;
  readonly timestamps: boolean;
  destruir(): void;
  // Para el banco de pruebas de la vista (dev.ts) y la medición: la app no los usa.
  congelar(t: number | null): void;
  terminarAnimaciones(): void;
  foto(): Promise<string>;
  fijarResolucion(escala: number | null): void;
  grabar(si: boolean): { gpu: number[]; cpu: number[] };
  pasear(si: boolean): void;
}

/** Crea el motor de un lienzo. Falla si no hay WebGPU o si el dispositivo no se pudo crear. */
export async function crearMotor(lienzo: HTMLCanvasElement, opciones: OpcionesMotor): Promise<Motor> {
  const r = await recursos();
  return new MotorWebGPU(lienzo, r, opciones);
}

class MotorWebGPU implements Motor {
  private readonly r: Recursos;
  private readonly lienzo: HTMLCanvasElement;
  private readonly ctx: GPUCanvasContext;
  private readonly opciones: OpcionesMotor;
  readonly adaptador: string;
  readonly timestamps: boolean;

  // GPU, por vista
  private readonly globales: GPUBuffer;
  private readonly instancias: GPUBuffer;
  private readonly mapaSombra: GPUTexture;
  private readonly vistaSombra: GPUTextureView;
  private readonly grupo: GPUBindGroup;
  private readonly grupoSombra: GPUBindGroup;
  private color: GPUTexture | null = null;
  private profundidad: GPUTexture | null = null;
  private readonly ladoSombra: number;

  // CPU, preasignado
  private readonly datosGlobales = new Float32Array(GLOBALES_FLOATS);
  private readonly datos = new Float32Array(TRAMOS * CAPACIDAD * POR_INSTANCIA);
  private readonly cuenta = new Uint32Array(TRAMOS);
  private readonly fichas: Ficha[] = [];
  private readonly libres: number[] = [];
  private readonly porClave = new Map<string, number>();
  private readonly particulas: Particula[] = Array.from({ length: PARTICULAS }, () => new Particula());
  /** Hasta cuándo avanzaron las partículas (el reloj de `cuadro`, en milisegundos). */
  private relojParticulas = 0;
  private readonly efectosVistos = new Set<string>();
  private readonly colores = new Map<string, [number, number, number]>();
  private readonly proy = mat4();
  private readonly vista = mat4();
  private readonly vp = mat4();
  private readonly luzVista = mat4();
  private readonly luzProy = mat4();
  private readonly luzVp = mat4();
  private readonly pasoSombra: GPURenderPassDescriptor;
  private readonly pasoPrincipal: GPURenderPassDescriptor;
  private readonly adjuntoColor: GPURenderPassColorAttachment;
  private readonly adjuntoProf: GPURenderPassDepthStencilAttachment;

  // Medición
  private readonly consulta: GPUQuerySet | null = null;
  private readonly resuelto: GPUBuffer | null = null;
  private readonly anillo: Ranura[] = [];
  private readonly escrituraSombra: GPURenderPassTimestampWrites | undefined;
  private readonly escrituraPrincipal: GPURenderPassTimestampWrites | undefined;
  private readonly lista: GPUCommandBuffer[] = [];
  private readonly limpiar: GPUColorDict = { r: 0, g: 0, b: 0, a: 1 };
  private readonly ojoActual = new Float32Array(3);
  private readonly nuevos = new Float32Array(N);
  private readonly fondo = new Float32Array(3);
  private readonly acento = new Float32Array(3);
  private readonly azar = semilla(3);
  private readonly registroGpu = new Float32Array(8192);
  private readonly registroCpu = new Float32Array(8192);
  private nGpu = 0;
  private nCpu = 0;
  private grabando = false;
  private ventanaGpu = 0;
  private ventanaN = 0;
  private ventanaT = 0;
  private ventanaCpu = 0;
  private ventanaCpuN = 0;

  // Estado
  private escena: Escena | null = null;
  private orbita: Orbita = { foco: [0, 0, 0], giro: 0, altura: 1, distancia: 10 };
  private base: Orbita = { foco: [0, 0, 0], giro: 0, altura: 1, distancia: 10 };
  private foco = new Float32Array(3);
  private focoHacia = new Float32Array(3);
  private giroUsuario = 0;
  private alturaUsuario = 0;
  private zoomUsuario = 1;
  private aspecto = 1.6;
  private sacudon = 0;
  /** Cuándo cambió algo por última vez (para el largo de las animaciones). */
  private ultimoCambio = -Infinity;
  /** Cuántas ventanas seguidas sobró tiempo (para subir la resolución). */
  private holguras = 0;
  private congelado: number | null = null;
  private paseando = false;
  /** Cuánto se paseó (radianes recorridos), para el vaivén cuando el giro tiene margen. */
  private paseo = 0;
  private radioSombra = 8;
  private escalaPix: number;
  private escalaFija: number | null = null;
  private readonly maxPix: number;
  private cuadroPedido = 0;
  private ultimoCuadro = 0;
  private hastaCuando = 0;
  private destruido = false;
  private readonly fotos: ((url: string) => void)[] = [];
  private readonly observador: ResizeObserver;
  private readonly visibilidad: IntersectionObserver | null;
  private visible = true;
  private readonly onCuadro: (t: number) => void;
  private conSombra: boolean;
  private primera = true;

  constructor(lienzo: HTMLCanvasElement, r: Recursos, opciones: OpcionesMotor) {
    this.r = r;
    this.lienzo = lienzo;
    this.opciones = opciones;
    this.adaptador = r.adaptador;
    this.timestamps = r.timestamps;
    const device = r.device;
    const ctx = contextoWebGPU(lienzo);
    if (!ctx) throw new Error('El lienzo no tiene contexto WebGPU.');
    this.ctx = ctx;
    ctx.configure({ device, format: r.formato, alphaMode: 'opaque', usage: USO_TEXTURA.RENDER_ATTACHMENT | USO_TEXTURA.COPY_SRC });

    const tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.ladoSombra = tactil ? 1024 : 2048;
    this.conSombra = true;
    this.maxPix = Math.min(window.devicePixelRatio || 1, 2);
    const guardada = Number(localStorage.getItem(CLAVE_ESCALA));
    this.escalaPix = guardada > 0 ? Math.min(guardada, this.maxPix) : this.maxPix;

    this.globales = device.createBuffer({ size: GLOBALES_FLOATS * 4, usage: USO_BUFFER.UNIFORM | USO_BUFFER.COPY_DST });
    this.instancias = device.createBuffer({ size: this.datos.byteLength, usage: USO_BUFFER.VERTEX | USO_BUFFER.COPY_DST });
    this.mapaSombra = device.createTexture({
      size: [this.ladoSombra, this.ladoSombra],
      format: 'depth32float',
      usage: USO_TEXTURA.RENDER_ATTACHMENT | USO_TEXTURA.TEXTURE_BINDING,
    });
    this.vistaSombra = this.mapaSombra.createView();
    this.grupo = device.createBindGroup({
      layout: r.disposicion,
      entries: [
        { binding: 0, resource: { buffer: this.globales } },
        { binding: 1, resource: this.vistaSombra },
        { binding: 2, resource: r.compara },
        { binding: 3, resource: r.atlas.createView() },
        { binding: 4, resource: r.muestreo },
      ],
    });

    this.grupoSombra = device.createBindGroup({ layout: r.disposicionSombra, entries: [{ binding: 0, resource: { buffer: this.globales } }] });

    if (r.timestamps) {
      this.consulta = device.createQuerySet({ type: 'timestamp', count: 2 });
      this.resuelto = device.createBuffer({ size: 16, usage: USO_BUFFER.QUERY_RESOLVE | USO_BUFFER.COPY_SRC });
      for (let k = 0; k < 6; k++) {
        const ranura: Ranura = {
          buf: device.createBuffer({ size: 16, usage: USO_BUFFER.MAP_READ | USO_BUFFER.COPY_DST }),
          libre: true,
          leer: () => {},
          fallo: () => {},
        };
        ranura.fallo = () => {
          ranura.libre = true;
        };
        ranura.leer = () => {
          if (this.destruido) return;
          const t = new BigInt64Array(ranura.buf.getMappedRange());
          const ms = Number(t[1] - t[0]) / 1e6;
          ranura.buf.unmap();
          ranura.libre = true;
          if (ms > 0 && ms < 1000) this.anotarGpu(ms);
        };
        this.anillo.push(ranura);
      }
    }

    this.adjuntoColor = { view: undefined as unknown as GPUTextureView, resolveTarget: undefined, loadOp: 'clear', storeOp: 'discard', clearValue: this.limpiar };
    this.adjuntoProf = { view: undefined as unknown as GPUTextureView, depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 };
    this.pasoPrincipal = { colorAttachments: [this.adjuntoColor], depthStencilAttachment: this.adjuntoProf };
    this.pasoSombra = {
      colorAttachments: [],
      depthStencilAttachment: { view: this.vistaSombra, depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1 },
    };
    if (this.consulta) {
      this.escrituraSombra = { querySet: this.consulta, beginningOfPassWriteIndex: 0 };
      this.escrituraPrincipal = { querySet: this.consulta, endOfPassWriteIndex: 1 };
    }

    this.onCuadro = (t: number) => this.cuadro(t);
    this.observador = new ResizeObserver(() => this.pedirCuadro());
    this.observador.observe(lienzo);
    this.visibilidad =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entradas) => {
            this.visible = entradas[entradas.length - 1].isIntersecting;
            if (this.visible) this.pedirCuadro();
          })
        : null;
    this.visibilidad?.observe(lienzo);
    r.vistas.add(this);
  }

  // ── La escena ──

  poner(escena: Escena): void {
    if (this.destruido) return;
    const ahora = performance.now();
    const quieto = this.opciones.movimientoReducido;
    // Si los cambios llegan más rápido que la animación (alguien que escribe rápido), cada uno dura lo que tardó en
    // llegar: así nada se queda atrás de lo que pasa.
    const dur = quieto ? 0 : Math.min(escena.pasoMs ?? 220, Math.max(50, ahora - this.ultimoCambio));
    const anterior = this.escena;
    this.escena = escena;
    const vistas = new Set<string>();
    // Otro tablero (otro puzzle) no se mezcla con el anterior: lo viejo sale de una vez, con sus partículas, y lo
    // nuevo aparece entero, como la primera escena.
    const otroMundo = anterior !== null && (anterior.ancho !== escena.ancho || anterior.fondo !== escena.fondo || anterior.mundo !== escena.mundo);
    if (otroMundo) this.vaciar();
    const deUna = this.primera || otroMundo;
    let cambio = otroMundo;

    for (const p of escena.piezas) {
      vistas.add(p.clave);
      let i = this.porClave.get(p.clave);
      let f: Ficha;
      if (i === undefined) {
        i = this.libres.pop() ?? this.fichas.length;
        f = this.fichas[i] ?? (this.fichas[i] = new Ficha());
        this.porClave.set(p.clave, i);
        f.activa = true;
        f.clave = p.clave;
        this.valores(p, f.hacia);
        f.desde.set(f.hacia);
        f.ahora.set(f.hacia);
        f.t0 = ahora;
        f.dur = 0;
        f.alturaSalto = 0;
        // Lo que está desde el comienzo aparece de una vez; lo que llega después, crece.
        f.vidaDesde = deUna || quieto ? 1 : 0;
        cambio = true;
        f.vida = f.vidaDesde;
        f.vidaHacia = 1;
        f.tVida = ahora;
        f.fase = (hash(p.grupo ?? p.clave) % 1000) / 159.15;
      } else {
        f = this.fichas[i];
        this.valores(p, this.nuevos);
        // Si la pieza no cambió, su animación sigue como iba (una pantalla puede volver a dibujar sin que nada se mueva).
        if (!igualesSalvoGiro(this.nuevos, f.hacia, p.orienta === true)) {
          this.mover(f, p, ahora, dur);
          cambio = true;
        } else if (f.vidaHacia !== 1) {
          f.vidaDesde = f.vida;
          f.vidaHacia = 1;
          f.tVida = ahora;
        }
      }
      f.malla = MALLAS.indexOf(p.malla);
      const translucido = (p.alfa ?? 1) < 0.999 || p.glifo !== undefined;
      const sombra = p.sombra ?? (!translucido && p.malla !== 'plano');
      f.tipo = p.glifo !== undefined || p.material === 'halo' ? 3 : translucido ? 2 : sombra ? 0 : 1;
      f.glifo = p.glifo !== undefined ? indiceGlifo(p.glifo) : -1;
      f.material = MATERIALES.indexOf(p.material ?? 'liso');
      f.corre = p.corre ? 1 : 0;
      f.anim = p.anim ? ANIMS.indexOf(p.anim) : -1;
    }
    // Lo que ya no está se encoge y después se libera.
    for (const [clave, i] of this.porClave) {
      if (vistas.has(clave)) continue;
      const f = this.fichas[i];
      if (f.vidaHacia !== 0) {
        f.vidaDesde = f.vida;
        f.vidaHacia = 0;
        f.tVida = ahora;
        if (quieto) f.vida = f.vidaDesde = 0;
        cambio = true;
      }
    }
    if (cambio) this.ultimoCambio = ahora;

    for (const ef of escena.efectos ?? []) {
      if (this.efectosVistos.has(ef.clave)) continue;
      if (this.efectosVistos.size > 400) this.efectosVistos.clear();
      this.efectosVistos.add(ef.clave);
      if (!deUna) this.disparar(ef.tipo, ef.pos, this.rgb(ef.color, 1), ef.desde);
    }

    // La cámara: el encuadre de base cambia si cambia el tablero; el foco se sigue suave.
    const cambioTablero = !anterior || otroMundo;
    const foco = escena.foco ?? [0, 0, 0];
    this.focoHacia[0] = foco[0];
    this.focoHacia[1] = foco[1];
    this.focoHacia[2] = foco[2];
    if (cambioTablero || this.primera) {
      this.base = vistaInicial(escena, this.aspecto);
      this.foco.set(this.focoHacia);
    }
    this.radioSombra = Math.min(0.5 * Math.hypot(escena.ancho, escena.fondo) + 2, 13);
    this.fondo.set(this.rgb('vim-bg', 1));
    this.acento.set(this.rgb(escena.acento ?? 'vim-blue', 1));
    this.primera = false;
    this.mantenerHasta(ahora + Math.max(dur, 320) + 60);
    this.pedirCuadro();
  }

  /** Los valores de una pieza en el orden de la ficha. */
  /** Saca todo de una vez (piezas y partículas): para pasar a otro tablero sin mezclarlos. */
  private vaciar() {
    for (const i of this.porClave.values()) {
      this.fichas[i].activa = false;
      this.libres.push(i);
    }
    this.porClave.clear();
    for (const q of this.particulas) q.vida = 0;
    this.sacudon = 0;
  }

  /** Lleva la pieza de donde está a sus valores nuevos (ya en `this.nuevos`), deslizando o saltando. */
  private mover(f: Ficha, p: Pieza, ahora: number, dur: number) {
    f.desde.set(f.ahora);
    f.hacia.set(this.nuevos);
    const dx = f.hacia[P] - f.desde[P];
    const dz = f.hacia[P + 2] - f.desde[P + 2];
    const lejos = Math.hypot(dx, dz);
    if (p.orienta && lejos > 0.05) {
      // Gira por el lado corto hacia donde va.
      let giro = Math.atan2(dx, dz);
      while (giro - f.desde[G] > Math.PI) giro -= Math.PI * 2;
      while (giro - f.desde[G] < -Math.PI) giro += Math.PI * 2;
      f.hacia[G] = giro;
    } else if (p.orienta) {
      f.hacia[G] = f.desde[G];
    }
    f.alturaSalto = p.salto && lejos > 0.05 ? 0.45 + 0.16 * lejos : 0;
    f.t0 = ahora;
    f.dur = dur;
    if (f.vidaHacia !== 1) {
      f.vidaDesde = f.vida;
      f.vidaHacia = 1;
      f.tVida = ahora;
    }
  }

  private valores(p: Pieza, out: Float32Array) {
    const [sx, sy, sz] = escala3(p.escala);
    out[P] = p.pos[0];
    out[P + 1] = p.pos[1];
    out[P + 2] = p.pos[2];
    out[E] = sx;
    out[E + 1] = sy;
    out[E + 2] = sz;
    out[G] = p.giro ?? 0;
    out[I] = p.inclina ?? 0;
    const [r, g, b] = this.rgb(p.color, p.tono ?? 1);
    out[C] = r;
    out[C + 1] = g;
    out[C + 2] = b;
    out[B] = p.brillo ?? 0;
    out[A] = p.alfa ?? 1;
  }

  /** Un color de la escena, en lineal. Los tokens se leen del tema una vez. */
  private rgb(color: string, tono: number): [number, number, number] {
    let c = this.colores.get(color);
    if (!c) {
      const hex = color.startsWith('#') ? color : leerToken(this.lienzo, color);
      const [r, g, b] = hexARgb(hex);
      c = [lineal(r), lineal(g), lineal(b)];
      this.colores.set(color, c);
    }
    return [c[0] * tono, c[1] * tono, c[2] * tono];
  }

  private disparar(tipo: Efecto['tipo'], pos: Vec3, [r, g, b]: [number, number, number], desde?: number) {
    if (this.opciones.movimientoReducido) return;
    if (!this.hayParticulas()) this.relojParticulas = performance.now();
    const cuantas = tipo === 'choque' ? 10 : tipo === 'gotas' ? 24 : 16;
    if (tipo === 'choque') this.sacudon = 1;
    let puestas = 0;
    for (const q of this.particulas) {
      if (puestas >= cuantas) break;
      if (q.vida > 0) continue;
      const a = (puestas / cuantas) * Math.PI * 2 + this.azar() * 0.4;
      q.r = r;
      q.g = g;
      q.b = b;
      if (tipo === 'gotas') {
        // El riego: gotas que caen desde arriba (el dron) en un cono corto y se apagan al tocar la tierra (`pos`).
        // Salen en un anillo más ancho que el cuerpo del dron (debajo, desde la cámara alta, él las tapaba) y son finas
        // y largas, como gotas que caen y no cuentas sueltas.
        // Salen de debajo del dron con velocidades distintas: así, en cualquier momento, hay gotas en todo el camino
        // hasta la tierra, como una columna de lluvia, y no un racimo junto al dron.
        const radio = 0.1 + this.azar() * 0.14;
        q.x = pos[0] + Math.cos(a) * radio;
        q.z = pos[2] + Math.sin(a) * radio;
        q.y = (desde ?? pos[1] + 0.45) - this.azar() * 0.15;
        q.vx = Math.cos(a) * radio * 0.4;
        q.vz = Math.sin(a) * radio * 0.4;
        // Todas llegan a la tierra en menos de medio segundo: si tardan, el dron ya se fue y quedan colgando.
        q.vy = -0.3 - this.azar() * 2.6;
        q.vida = q.dura = 0.6;
        q.tam = 0.05;
        q.piso = pos[1];
        q.seApaga = true;
        q.alto = 4.5;
      } else {
        const v = tipo === 'choque' ? 1.6 : 2.2;
        q.vida = q.dura = tipo === 'choque' ? 0.45 : 0.7;
        q.x = pos[0];
        q.y = pos[1] + 0.4;
        q.z = pos[2];
        q.vx = Math.cos(a) * v * (0.6 + this.azar() * 0.5);
        q.vz = Math.sin(a) * v * (0.6 + this.azar() * 0.5);
        q.vy = 1.8 + this.azar() * 1.6;
        q.tam = tipo === 'choque' ? 0.09 : 0.08;
        q.piso = 0.02;
        q.seApaga = false;
        q.alto = 1;
      }
      puestas++;
    }
    this.mantenerHasta(performance.now() + 800);
  }

  // ── La cámara ──

  private margenGiro(): number {
    return this.escena?.vista?.margenGiro ?? Infinity;
  }

  orbitar(dGiro: number, dAltura: number): void {
    const m = this.margenGiro();
    this.giroUsuario = Math.max(-m, Math.min(m, this.giroUsuario + dGiro));
    this.alturaUsuario = Math.max(ALTURA_MIN - this.base.altura, Math.min(ALTURA_MAX - this.base.altura, this.alturaUsuario + dAltura));
    this.mantenerHasta(performance.now() + 50);
    this.pedirCuadro();
  }

  acercar(factor: number): void {
    this.zoomUsuario = Math.max(0.45, Math.min(1.8, this.zoomUsuario / factor));
    this.mantenerHasta(performance.now() + 50);
    this.pedirCuadro();
  }

  centrar(): void {
    this.giroUsuario = 0;
    this.alturaUsuario = 0;
    this.zoomUsuario = 1;
    this.mantenerHasta(performance.now() + 50);
    this.pedirCuadro();
  }

  // ── El bucle ──

  private mantenerHasta(t: number) {
    if (t > this.hastaCuando) this.hastaCuando = t;
  }

  private pedirCuadro() {
    if (this.destruido || this.cuadroPedido) return;
    this.cuadroPedido = requestAnimationFrame(this.onCuadro);
  }

  /** Si algo se mueve solo (una moneda que gira, una cinta que corre): entonces el bucle sigue. */
  private hayMovimientoPropio(): boolean {
    if (this.opciones.movimientoReducido || this.congelado !== null) return false;
    for (const f of this.fichas) if (f.activa && (f.anim >= 0 || (f.material === 2 && f.corre) || f.material === 3)) return true;
    return false;
  }

  private cuadro(t: number) {
    this.cuadroPedido = 0;
    if (this.destruido || !this.escena) return;
    if (this.ultimoCuadro) this.anotarCpu(t - this.ultimoCuadro);
    const dt = this.ultimoCuadro ? Math.min(0.05, (t - this.ultimoCuadro) / 1000) : 1 / 60;
    // Las partículas avanzan con el tiempo de verdad (en pasos chicos) y con su propio reloj, que arranca cuando
    // nacen: con el de la cámara, que se recorta, a pocos cuadros por segundo quedaban atrasadas y las gotas seguían
    // cayendo donde el dron ya no estaba; con el del último cuadro, si el motor estaba quieto, nacían ya caídas.
    const dtParticulas = Math.min(0.5, Math.max(0, (t - this.relojParticulas) / 1000));
    this.relojParticulas = t;
    this.ultimoCuadro = t;
    if (!this.visible && this.fotos.length === 0) {
      this.ultimoCuadro = 0;
      return;
    }

    this.ajustarTamano();
    this.actualizarCamara(dt);
    this.escribirInstancias(t, dtParticulas);
    this.escribirGlobales(t);
    this.dibujar();

    if (this.fotos.length) {
      const url = this.lienzo.toDataURL('image/png');
      for (const r of this.fotos.splice(0)) r(url);
    }
    this.ajustarResolucion(t);

    const sigue = t < this.hastaCuando || this.paseando || this.sacudon > 0.001 || this.hayMovimientoPropio() || this.hayParticulas();
    if (sigue) this.pedirCuadro();
    else this.ultimoCuadro = 0;
  }

  private hayParticulas(): boolean {
    for (const q of this.particulas) if (q.vida > 0) return true;
    return false;
  }

  private ajustarTamano() {
    const lado = this.escalaFija ?? this.escalaPix;
    const w = Math.max(1, Math.round(this.lienzo.clientWidth * lado));
    const h = Math.max(1, Math.round(this.lienzo.clientHeight * lado));
    const nuevoAspecto = this.lienzo.clientWidth / Math.max(1, this.lienzo.clientHeight);
    if (Math.abs(nuevoAspecto - this.aspecto) > 0.01 && this.escena) {
      this.aspecto = nuevoAspecto;
      this.base = vistaInicial(this.escena, this.aspecto);
    }
    if (this.color && this.lienzo.width === w && this.lienzo.height === h) return;
    this.lienzo.width = w;
    this.lienzo.height = h;
    this.color?.destroy();
    this.profundidad?.destroy();
    const device = this.r.device;
    this.color = device.createTexture({ size: [w, h], sampleCount: MUESTRAS, format: this.r.formato, usage: USO_TEXTURA.RENDER_ATTACHMENT });
    this.profundidad = device.createTexture({ size: [w, h], sampleCount: MUESTRAS, format: 'depth24plus', usage: USO_TEXTURA.RENDER_ATTACHMENT });
    this.adjuntoColor.view = this.color.createView();
    this.adjuntoProf.view = this.profundidad.createView();
  }

  private actualizarCamara(dt: number) {
    const seguir = this.opciones.movimientoReducido ? 1 : 1 - Math.exp(-dt * 6);
    for (let k = 0; k < 3; k++) this.foco[k] += (this.focoHacia[k] - this.foco[k]) * seguir;
    // El paseo da la vuelta entera; si el giro tiene margen, va y viene dentro de él a la misma velocidad.
    const m = this.margenGiro();
    if (this.paseando) {
      this.paseo += dt * 0.35;
      this.giroUsuario = Number.isFinite(m) ? m * Math.sin(this.paseo / m) : this.giroUsuario + dt * 0.35;
    } else if (Number.isFinite(m)) {
      this.giroUsuario = Math.max(-m, Math.min(m, this.giroUsuario));
    }
    const o = this.orbita;
    o.foco = this.foco as unknown as Vec3;
    o.giro = this.base.giro + this.giroUsuario;
    o.altura = this.base.altura + this.alturaUsuario;
    o.distancia = this.base.distancia * this.zoomUsuario;
    ojoEn(this.ojoActual, o);
    const ex = this.ojoActual[0];
    const ey = this.ojoActual[1];
    const ez = this.ojoActual[2];
    let sx = 0;
    let sy = 0;
    if (this.sacudon > 0.001) {
      sx = Math.sin(performance.now() * 0.09) * 0.06 * this.sacudon;
      sy = Math.cos(performance.now() * 0.11) * 0.04 * this.sacudon;
      this.sacudon *= Math.exp(-dt * 9);
    }
    mirar(this.vista, ex + sx, ey + sy, ez, this.foco[0] + sx, this.foco[1] + sy, this.foco[2]);
    const lejos = o.distancia * 4 + 40;
    perspectiva(this.proy, FOV, this.lienzo.width / Math.max(1, this.lienzo.height), Math.max(0.1, o.distancia * 0.05), lejos);
    multiplicar(this.vp, this.proy, this.vista);

    // La sombra cubre lo que se ve alrededor del foco: el tablero entero si es chico.
    const R = this.radioSombra;
    const cx = this.foco[0];
    const cz = this.foco[2];
    mirar(this.luzVista, cx + SOL[0] * 30, SOL[1] * 30, cz + SOL[2] * 30, cx, 0, cz);
    ortografica(this.luzProy, -R, R, -R, R, 1, 60);
    multiplicar(this.luzVp, this.luzProy, this.luzVista);
  }

  private escribirInstancias(t: number, dt: number) {
    this.cuenta.fill(0);
    const tAnim = (this.congelado ?? t) / 1000;
    const quieto = this.opciones.movimientoReducido;
    const datos = this.datos;
    for (let i = 0; i < this.fichas.length; i++) {
      const f = this.fichas[i];
      if (!f.activa) continue;
      // El tramo de la ficha.
      const k = f.dur > 0 ? frena((t - f.t0) / f.dur) : 1;
      const a = f.ahora;
      for (let j = 0; j < N; j++) a[j] = f.desde[j] + (f.hacia[j] - f.desde[j]) * k;
      if (f.alturaSalto > 0 && k < 1) a[P + 1] += Math.sin(k * Math.PI) * f.alturaSalto;
      // La vida: crece con rebote, se encoge suave.
      const kv = quieto ? 1 : Math.min(1, (t - f.tVida) / 260);
      f.vida = f.vidaDesde + (f.vidaHacia - f.vidaDesde) * (f.vidaHacia > f.vidaDesde ? rebota(kv) : suave(kv));
      if (f.vidaHacia === 0 && kv >= 1) {
        f.activa = false;
        this.porClave.delete(f.clave);
        this.libres.push(i);
        continue;
      }
      const tramo = f.malla * TIPOS + f.tipo;
      const n = this.cuenta[tramo];
      if (n >= CAPACIDAD) continue;
      this.cuenta[tramo] = n + 1;
      const o = (tramo * CAPACIDAD + n) * POR_INSTANCIA;
      let y = a[P + 1];
      let giro = a[G];
      let inclina = a[I];
      let brillo = a[B];
      const ey = a[E + 1];
      if (f.anim >= 0 && !quieto) {
        const ta = tAnim + f.fase;
        switch (f.anim) {
          case 0: // gira
            giro += ta * 1.8;
            break;
          case 1: // flota
            y += Math.sin(ta * 2.2) * 0.05 + 0.05;
            break;
          case 2: // late
            brillo *= 0.7 + 0.3 * Math.sin(ta * 4);
            break;
          case 3: // mece
            inclina += Math.sin(ta * 1.6) * 0.07;
            break;
        }
      }
      const v = f.vida;
      datos[o] = a[P];
      datos[o + 1] = y;
      datos[o + 2] = a[P + 2];
      datos[o + 3] = giro;
      datos[o + 4] = a[E] * v;
      datos[o + 5] = ey * v;
      datos[o + 6] = a[E + 2] * v;
      datos[o + 7] = inclina;
      datos[o + 8] = a[C];
      datos[o + 9] = a[C + 1];
      datos[o + 10] = a[C + 2];
      datos[o + 11] = brillo;
      datos[o + 12] = a[A];
      datos[o + 13] = f.glifo;
      datos[o + 14] = f.material;
      datos[o + 15] = f.corre;
    }
    // Las chispas: esferas chicas que brillan, sin sombra.
    const tramoChispa = MALLAS.indexOf('esfera') * TIPOS + 1;
    for (const q of this.particulas) {
      for (let resto = dt; resto > 0 && q.vida > 0; resto -= 0.02) {
        const h = Math.min(0.02, resto);
        q.vida -= h;
        q.vy -= 9 * h;
        q.x += q.vx * h;
        q.y = Math.max(q.piso, q.y + q.vy * h);
        q.z += q.vz * h;
        if (q.seApaga && q.y <= q.piso) {
          // La gota que toca la tierra salpica: un instante, chata y ancha, y se apaga.
          q.seApaga = false;
          q.alto = 0.3;
          q.tam *= 1.8;
          q.vx = q.vz = q.vy = 0;
          q.vida = q.dura = 0.14;
        }
      }
      const n = this.cuenta[tramoChispa];
      if (n >= CAPACIDAD || q.vida <= 0) continue;
      this.cuenta[tramoChispa] = n + 1;
      const o = (tramoChispa * CAPACIDAD + n) * POR_INSTANCIA;
      // Una chispa se achica al apagarse; una gota cae entera hasta el piso.
      const s = q.seApaga ? q.tam : q.tam * Math.max(0, q.vida / q.dura);
      datos[o] = q.x;
      datos[o + 1] = q.y;
      datos[o + 2] = q.z;
      datos[o + 3] = 0;
      datos[o + 4] = s;
      datos[o + 5] = s * q.alto;
      datos[o + 6] = s;
      datos[o + 7] = 0;
      datos[o + 8] = q.r;
      datos[o + 9] = q.g;
      datos[o + 10] = q.b;
      datos[o + 11] = 1.4;
      datos[o + 12] = 1;
      datos[o + 13] = -1;
      datos[o + 14] = 0;
      datos[o + 15] = 0;
    }
    const q = this.r.device.queue;
    for (let tramo = 0; tramo < TRAMOS; tramo++) {
      const n = this.cuenta[tramo];
      if (!n) continue;
      const o = tramo * CAPACIDAD * POR_INSTANCIA;
      q.writeBuffer(this.instancias, o * 4, datos, o, n * POR_INSTANCIA);
    }
  }

  private escribirGlobales(t: number) {
    const u = this.datosGlobales;
    const e = this.escena!;
    u.set(this.vp, 0);
    u.set(this.luzVp, 16);
    u[32] = this.ojoActual[0];
    u[33] = this.ojoActual[1];
    u[34] = this.ojoActual[2];
    u[35] = (this.congelado ?? t) / 1000;
    u[36] = SOL[0];
    u[37] = SOL[1];
    u[38] = SOL[2];
    u[39] = 2.1;
    const fondo = this.fondo;
    const acento = this.acento;
    // La niebla: el fondo del tablero, que se come el borde del mundo.
    u[40] = fondo[0];
    u[41] = fondo[1];
    u[42] = fondo[2];
    // Empieza pasado el tablero (o, en uno muy largo como la pista de la carrera, unas casillas más allá del foco) y se
    // come la grilla y lo lejano en las casillas siguientes: antes, la grilla llegaba al borde del cuadro casi igual de
    // clara y no había un «lejos».
    const radio = Math.min(Math.hypot(e.ancho, e.fondo) / 2, 3.5);
    u[43] = 1 / (radio * 2 + 3);
    // Cielo: el fondo aclarado hacia el acento; suelo: el fondo apagado.
    u[44] = fondo[0] * 2.2 + acento[0] * 0.18 + 0.05;
    u[45] = fondo[1] * 2.2 + acento[1] * 0.18 + 0.05;
    u[46] = fondo[2] * 2.2 + acento[2] * 0.18 + 0.06;
    u[47] = this.conSombra ? 1 : 0;
    u[48] = fondo[0] * 0.9 + 0.01;
    u[49] = fondo[1] * 0.9 + 0.01;
    u[50] = fondo[2] * 0.9 + 0.012;
    u[51] = 1 / this.ladoSombra;
    u[52] = acento[0];
    u[53] = acento[1];
    u[54] = acento[2];
    u[55] = this.opciones.movimientoReducido ? 0 : 1;
    // La grilla del suelo cae en los bordes de las casillas.
    u[56] = e.ancho % 2 ? 0.5 : 0;
    u[57] = e.fondo % 2 ? 0.5 : 0;
    u[58] = e.ancho;
    u[59] = e.fondo;
    u[60] = COLUMNAS;
    u[61] = FILAS;
    u[62] = 0;
    u[63] = 0;
    u[64] = this.sacudon;
    u[65] = this.orbita.distancia + radio;
    u[66] = this.lienzo.width;
    u[67] = this.lienzo.height;
    this.r.device.queue.writeBuffer(this.globales, 0, u);
    this.limpiar.r = fondo[0];
    this.limpiar.g = fondo[1];
    this.limpiar.b = fondo[2];
  }

  private dibujar() {
    const { device } = this.r;
    const enc = device.createCommandEncoder();
    // Se mide si hay una ranura libre del anillo; si no, este cuadro no se mide (nunca se espera a la GPU).
    let ranura: Ranura | undefined;
    for (const a of this.anillo) if (a.libre) ranura = a;
    this.pasoSombra.timestampWrites = ranura ? this.escrituraSombra : undefined;
    this.pasoPrincipal.timestampWrites = ranura ? this.escrituraPrincipal : undefined;

    // Sombra
    const ps = enc.beginRenderPass(this.pasoSombra);
    if (this.conSombra) {
      ps.setPipeline(this.r.sombra);
      ps.setBindGroup(0, this.grupoSombra);
      ps.setVertexBuffer(0, this.r.vertices);
      ps.setIndexBuffer(this.r.indices, 'uint16');
      this.dibujarTramos(ps, 0);
    }
    ps.end();

    // Principal
    this.adjuntoColor.resolveTarget = this.ctx.getCurrentTexture().createView();
    const pp = enc.beginRenderPass(this.pasoPrincipal);
    pp.setBindGroup(0, this.grupo);
    pp.setVertexBuffer(0, this.r.vertices);
    pp.setIndexBuffer(this.r.indices, 'uint16');
    pp.setPipeline(this.r.opaco);
    this.dibujarTramos(pp, 0);
    this.dibujarTramos(pp, 1);
    // Los glifos antes que lo translúcido: el fantasma, que escribe su profundidad, los tapa si pasa por delante.
    pp.setPipeline(this.r.glifos);
    this.dibujarTramos(pp, 3);
    pp.setPipeline(this.r.cobertura);
    this.dibujarTramos(pp, 2);
    pp.end();

    if (ranura && this.consulta && this.resuelto) {
      enc.resolveQuerySet(this.consulta, 0, 2, this.resuelto, 0);
      enc.copyBufferToBuffer(this.resuelto, 0, ranura.buf, 0, 16);
    }
    this.lista[0] = enc.finish();
    device.queue.submit(this.lista);
    if (ranura) {
      ranura.libre = false;
      ranura.buf.mapAsync(MAPA_LEER).then(ranura.leer, ranura.fallo);
    }
  }

  private dibujarTramos(paso: GPURenderPassEncoder, tipo: number) {
    for (let m = 0; m < MALLAS.length; m++) {
      const tramo = m * TIPOS + tipo;
      const n = this.cuenta[tramo];
      if (!n) continue;
      const rango = this.r.rangos[m];
      paso.setVertexBuffer(1, this.instancias, tramo * CAPACIDAD * POR_INSTANCIA * 4, n * POR_INSTANCIA * 4);
      paso.drawIndexed(rango.cuantos, n, rango.primerIndice, rango.baseVertice, 0);
    }
  }

  // ── Medición y resolución ──

  private anotarGpu(ms: number) {
    if (this.grabando && this.nGpu < this.registroGpu.length) this.registroGpu[this.nGpu++] = ms;
    this.ventanaGpu += ms;
    this.ventanaN++;
  }

  private anotarCpu(ms: number) {
    if (this.grabando && this.nCpu < this.registroCpu.length) this.registroCpu[this.nCpu++] = ms;
    this.ventanaCpu += ms;
    this.ventanaCpuN++;
  }

  /** Cada segundo compara el tiempo medido con la meta y sube o baja los píxeles. */
  private ajustarResolucion(t: number) {
    if (!this.ventanaT) this.ventanaT = t;
    if (t - this.ventanaT < 1000) return;
    const gpu = this.ventanaN ? this.ventanaGpu / this.ventanaN : 0;
    const cpu = this.ventanaCpuN ? this.ventanaCpu / this.ventanaCpuN : 0;
    this.ventanaT = t;
    this.ventanaGpu = this.ventanaN = this.ventanaCpu = this.ventanaCpuN = 0;
    if (this.escalaFija !== null) return;
    if (!gpu && !cpu) return;
    let escala = this.escalaPix;
    const subida = Math.min(this.maxPix, escala + 0.1);
    // Con timestamps: sube si, con los píxeles de más (el costo crece con el área), todavía queda holgura.
    // Sin ellos, la señal es el tiempo entre cuadros (más ruidosa y atada a 60 Hz): baja si se cae claramente de
    // 60 Hz y sube de a poco, después de varios segundos seguidos a 60 Hz.
    const lento = this.timestamps ? gpu > META_MS : cpu > 24;
    if (!lento && (this.timestamps ? gpu * (subida / escala) ** 2 < META_MS * 0.8 : cpu < 18)) this.holguras++;
    else this.holguras = 0;
    if (lento) escala = Math.max(0.6, escala - 0.15);
    else if (this.holguras >= (this.timestamps ? 1 : 5)) {
      escala = subida;
      this.holguras = 0;
    }
    if (escala !== this.escalaPix) {
      this.escalaPix = escala;
      try {
        localStorage.setItem(CLAVE_ESCALA, escala.toFixed(2));
      } catch {
        // Sin almacenamiento: vale para esta visita.
      }
    }
  }

  // ── Para el banco de pruebas y la medición ──

  congelar(t: number | null): void {
    this.congelado = t === null ? null : t * 1000;
    this.pedirCuadro();
  }

  terminarAnimaciones(): void {
    for (const f of this.fichas) {
      if (!f.activa) continue;
      f.dur = 0;
      f.desde.set(f.hacia);
      f.ahora.set(f.hacia);
      f.vida = f.vidaDesde = f.vidaHacia;
    }
    for (const q of this.particulas) q.vida = 0;
    this.foco.set(this.focoHacia);
    this.sacudon = 0;
    this.pedirCuadro();
  }

  foto(): Promise<string> {
    return new Promise((r) => {
      this.fotos.push(r);
      this.pedirCuadro();
    });
  }

  fijarResolucion(escala: number | null): void {
    this.escalaFija = escala;
    this.pedirCuadro();
  }

  grabar(si: boolean): { gpu: number[]; cpu: number[] } {
    const out = { gpu: Array.from(this.registroGpu.subarray(0, this.nGpu)), cpu: Array.from(this.registroCpu.subarray(0, this.nCpu)) };
    this.grabando = si;
    this.nGpu = this.nCpu = 0;
    return out;
  }

  pasear(si: boolean): void {
    this.paseando = si;
    this.paseo = 0;
    this.pedirCuadro();
  }

  perdido(mensaje: string) {
    if (this.destruido) return;
    this.destruir();
    this.opciones.alPerder(mensaje);
  }

  destruir(): void {
    if (this.destruido) return;
    this.destruido = true;
    if (this.cuadroPedido) cancelAnimationFrame(this.cuadroPedido);
    this.observador.disconnect();
    this.visibilidad?.disconnect();
    this.r.vistas.delete(this);
    for (const r of this.fotos.splice(0)) r('');
    this.color?.destroy();
    this.profundidad?.destroy();
    this.mapaSombra.destroy();
    this.instancias.destroy();
    this.globales.destroy();
    this.consulta?.destroy();
    try {
      this.ctx.unconfigure();
    } catch {
      // Un lienzo que ya se fue.
    }
  }
}

/** Un número estable de una clave: la fase de la animación propia de cada pieza (todas desfasadas, siempre igual). */
/** Si dos juegos de valores son el mismo (con `salvoGiro`, sin mirar el giro, que una pieza que se orienta calcula). */
function igualesSalvoGiro(a: Float32Array, b: Float32Array, salvoGiro: boolean): boolean {
  for (let j = 0; j < N; j++) {
    if (salvoGiro && j === G) continue;
    if (Math.abs(a[j] - b[j]) > 1e-5) return false;
  }
  return true;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

let lector: CanvasRenderingContext2D | null = null;

/** El valor de un token de color del tema, como `#rrggbb`. Lo que no se entiende queda con el de Atlas. */
function leerToken(el: Element, token: string): string {
  const crudo = getComputedStyle(el).getPropertyValue(`--${token}`).trim();
  if (/^#[0-9a-f]{6}$/i.test(crudo)) return crudo;
  if (crudo) {
    // Un color en otra notación: el canvas lo normaliza a `#rrggbb`.
    lector ??= document.createElement('canvas').getContext('2d');
    if (lector) {
      lector.fillStyle = '#000';
      lector.fillStyle = crudo;
      if (/^#[0-9a-f]{6}$/i.test(lector.fillStyle)) return lector.fillStyle;
    }
  }
  return TINTAS[token] ?? '#808080';
}

export type { MallaId };
