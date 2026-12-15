// Los shaders del mundo, en WGSL. Un solo módulo con todo: el pase de sombra (solo profundidad), el pase principal
// (luz de cielo y suelo, sol con sombra suavizada, brillo de borde, niebla, tonemapping y dithering) y la variante con
// cobertura alfa para los glifos y lo translúcido, que con el antialiasing de 4 muestras no necesita ordenar nada.

/** Números del bloque de uniformes `Globales` (ver abajo): dos matrices y nueve vec4. */
export const GLOBALES_FLOATS = 16 * 2 + 4 * 9;

/** Números por instancia: cuatro vec4 (ver `Entrada`). */
export const POR_INSTANCIA = 16;

/**
 * El módulo, en una de dos variantes. Con `profundidadPorMuestra`, los pases principales escriben la profundidad de
 * cada muestra desde el fragmento, interpolada por ellos mismos. Es para los adaptadores por software: SwiftShader
 * evalúa la profundidad de las 4 muestras corrida, y lo que queda escondido a pocos centímetros bajo una superficie
 * (la pared de la tierra bajo el borde de una bandeja, el muro detrás de una puerta) asomaba en hileras de puntos a lo
 * largo de las aristas. Cuesta caro (el fragmento corre una vez por muestra y la GPU ya no descarta antes de
 * sombrear), así que una GPU de verdad, que calcula bien esa profundidad, usa la variante de siempre.
 */
export function wgsl(profundidadPorMuestra: boolean): string {
  const zw = profundidadPorMuestra ? '\n  @location(10) @interpolate(perspective, sample) zw: vec2f,' : '';
  const copiarZw = profundidadPorMuestra ? '\n  s.zw = s.clip.zw;' : '';
  const salida = (fn: string, cuerpo: string) =>
    profundidadPorMuestra
      ? `@fragment fn ${fn}(s: Salida) -> Pintado {\n  return Pintado(${cuerpo}(s), s.zw.x / s.zw.y);\n}`
      : `@fragment fn ${fn}(s: Salida) -> @location(0) vec4f {\n  return ${cuerpo}(s);\n}`;
  return /* wgsl */ `
struct Globales {
  vp: mat4x4f,
  luzVp: mat4x4f,
  ojo: vec4f,       // xyz, w = tiempo en segundos
  sol: vec4f,       // dirección hacia el sol, w = intensidad
  niebla: vec4f,    // rgb, w = densidad
  cielo: vec4f,     // rgb, w = 1 con sombras
  piso: vec4f,      // rgb, w = tamaño del texel del mapa de sombra
  acento: vec4f,    // rgb, w = movimiento (0 con movimiento reducido)
  grilla: vec4f,    // xy = corrimiento de la grilla del suelo; zw = ancho y fondo del tablero
  atlas: vec4f,     // columnas, filas, 0, 0
  extra: vec4f,     // x = sacudón de la cámara, y = a qué distancia del ojo empieza la niebla, zw = tamaño del lienzo
};

@group(0) @binding(0) var<uniform> g: Globales;
@group(0) @binding(1) var mapaSombra: texture_depth_2d;
@group(0) @binding(2) var compara: sampler_comparison;
@group(0) @binding(3) var atlas: texture_2d<f32>;
@group(0) @binding(4) var muestreo: sampler;

struct Entrada {
  @location(0) pos: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) i0: vec4f, // posición, giro
  @location(4) i1: vec4f, // escala, inclinación
  @location(5) i2: vec4f, // color lineal, brillo
  @location(6) i3: vec4f, // alfa, glifo, material, fase
};

// La posición y las normales se interpolan en el centroide de lo cubierto: con el antialiasing de 4 muestras, un bisel
// más fino que un píxel se sombreaba en el centro del píxel, fuera del triángulo, con una normal extrapolada, y dejaba
// una hilera de puntos brillantes que chisporroteaba al mover la cámara.
// Las derivadas (fwidth) salen en cambio de copias interpoladas en el centro: el centroide cambia de lugar de un píxel
// al vecino en el borde de cada triángulo, y la diferencia entre los dos no es la del plano. Con eso, a lo largo de
// cada arista (también las de adentro de una cara) la grilla del piso, los galones y el brillo hacían puntos sueltos.
struct Salida {
  @builtin(position) clip: vec4f,
  @location(0) @interpolate(perspective, centroid) mundo: vec3f,
  @location(1) @interpolate(perspective, centroid) normal: vec3f,
  @location(2) color: vec4f,
  @location(3) @interpolate(perspective, centroid) local: vec3f,
  @location(4) @interpolate(perspective, centroid) nlocal: vec3f,
  @location(5) uv: vec2f,
  @location(6) @interpolate(flat) datos: vec4f,
  @location(7) @interpolate(perspective, center) mundoC: vec3f,
  @location(8) @interpolate(perspective, center) normalC: vec3f,
  @location(9) @interpolate(perspective, center) localC: vec3f,${zw}
};

// Lo que escribe un fragmento cuando también pone la profundidad de su muestra.
struct Pintado {
  @location(0) color: vec4f,
  @builtin(frag_depth) hondo: f32,
};

fn rotar(p: vec3f, giro: f32, inclina: f32) -> vec3f {
  let cx = cos(inclina);
  let sx = sin(inclina);
  let q = vec3f(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  let cy = cos(giro);
  let sy = sin(giro);
  return vec3f(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
}

fn aMundo(e: Entrada) -> vec3f {
  return rotar(e.pos * e.i1.xyz, e.i0.w, e.i1.w) + e.i0.xyz;
}

@vertex fn vsSombra(e: Entrada) -> @builtin(position) vec4f {
  return g.luzVp * vec4f(aMundo(e), 1.0);
}

@vertex fn vs(e: Entrada) -> Salida {
  var s: Salida;
  let w = aMundo(e);
  s.mundo = w;
  s.clip = g.vp * vec4f(w, 1.0);
  // Con escala desigual, la normal se corrige con la inversa de la escala.
  s.normal = normalize(rotar(e.normal / max(e.i1.xyz, vec3f(1e-4)), e.i0.w, e.i1.w));
  s.color = e.i2;
  s.local = e.pos;
  s.nlocal = e.normal;
  s.uv = e.uv;
  s.datos = e.i3;
  s.mundoC = s.mundo;
  s.normalC = s.normal;
  s.localC = s.local;${copiarZw}
  return s;
}

fn sombra(mundo: vec3f, n: vec3f) -> f32 {
  let p = g.luzVp * vec4f(mundo + n * 0.04, 1.0);
  let uv = p.xy * vec2f(0.5, -0.5) + 0.5;
  let t = g.piso.w;
  var s = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      // Muestras separadas un texel y medio: el borde de la sombra queda más suave.
      s += textureSampleCompareLevel(mapaSombra, compara, uv + vec2f(f32(x), f32(y)) * t * 1.5, p.z - 0.002);
    }
  }
  s = s / 9.0;
  let fuera = uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || p.z > 1.0 || g.cielo.w < 0.5;
  return select(s, 1.0, fuera);
}

// ACES aproximado (Narkowicz): comprime lo brillante sin quemar los colores.
fn tonemap(c: vec3f) -> vec3f {
  let a = c * (2.51 * c + 0.03);
  let b = c * (2.43 * c + 0.59) + 0.14;
  return clamp(a / b, vec3f(0.0), vec3f(1.0));
}

fn aSrgb(c: vec3f) -> vec3f {
  let bajo = c * 12.92;
  let alto = 1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055;
  return select(alto, bajo, c <= vec3f(0.0031308));
}

fn azar(p: vec2f) -> f32 {
  return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453);
}

// La niebla, el tonemapping y el dithering, que va al final: sin él, los degradados largos de la niebla hacen bandas.
fn terminar(c: vec3f, mundo: vec3f, pix: vec2f) -> vec3f {
  let d = max(length(g.ojo.xyz - mundo) - g.extra.y, 0.0);
  let f = 1.0 - exp(-pow(d * g.niebla.w, 2.0));
  let conNiebla = mix(c, g.niebla.rgb, clamp(f, 0.0, 1.0));
  // Viñeta: las esquinas un poco más oscuras llevan la mirada al centro del tablero.
  let q = pix / max(g.extra.zw, vec2f(1.0)) - 0.5;
  let vineta = 1.0 - 0.38 * smoothstep(0.2, 0.75, dot(q, q) * 1.6);
  let s = aSrgb(tonemap(conNiebla * vineta));
  return s + (azar(pix) - 0.5) / 255.0;
}

// «suave» baja el brillo y la luz de borde donde la normal da vuelta en menos de un píxel (el bisel de una baldosa
// baja, el borde de una esfera chica): ahí el brillo caía en una muestra sí y otra no, y salía una hilera de puntos.
fn iluminar(base: vec3f, n: vec3f, mundo: vec3f, brillo: f32, brilloso: f32, suave: f32) -> vec3f {
  let v = normalize(g.ojo.xyz - mundo);
  let l = g.sol.xyz;
  let ndl = max(dot(n, l), 0.0);
  let s = sombra(mundo, n);
  // Oclusión barata: lo que está cerca del piso recibe menos cielo, y así las cosas se asientan.
  let ao = mix(0.55, 1.0, clamp(mundo.y * 2.2 + 0.25, 0.0, 1.0));
  let hemi = mix(g.piso.rgb, g.cielo.rgb, n.y * 0.5 + 0.5) * ao;
  let h = normalize(l + v);
  // Un brillo chico y apretado, y casi nada en las caras que miran arriba: en el piso, el reflejo del sol volvía gris
  // un parche de baldosas que además se corría con la cámara, y parecía otra zona del tablero.
  let mate = mix(1.0, 0.12, smoothstep(0.9, 0.99, n.y));
  let espec = pow(max(dot(n, h), 0.0), 64.0) * 0.1 * s * g.sol.w * brilloso * mate * suave;
  let borde = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.3 * suave;
  // Un poco de luz de relleno donde hay sombra: así una sombra es una sombra y no un agujero negro.
  let relleno = (1.0 - s) * (0.2 + 0.3 * ndl) * g.sol.w;
  var c = base * (hemi + (ndl * s * g.sol.w + relleno) * vec3f(1.0, 0.95, 0.88));
  c += vec3f(espec) + borde * g.acento.rgb * 0.35;
  c += base * brillo * 1.6;
  return c;
}

// La grilla de la cubierta: líneas finas en cada borde de casilla, más claras sobre el tablero, que se apagan lejos.
// «dp» es fwidth de la posición, calculado arriba en el fragmento: aquí el flujo ya no es uniforme.
fn suelo(mundo: vec3f, base: vec3f, dp: vec2f) -> vec3f {
  let p = mundo.xz + g.grilla.xy;
  let celda = abs(fract(p) - 0.5);
  let ancho = dp * 1.8;
  let lineas = min(smoothstep(0.5 - ancho.x, 0.5, celda.x) + smoothstep(0.5 - ancho.y, 0.5, celda.y), 1.0);
  let fuera = max(abs(mundo.x) - g.grilla.z * 0.5, abs(mundo.z) - g.grilla.w * 0.5);
  let cerca = 1.0 - smoothstep(0.0, 9.0, fuera);
  return base + g.acento.rgb * lineas * (0.025 + 0.07 * cerca);
}

// Galones que corren por la cara de arriba de una cinta, hacia +x de la pieza.
// «dl» es fwidth de la posición en la pieza: el borde de cada galón mide un píxel a cualquier distancia (con un ancho
// fijo, de cerca se veían borrosos), y de lejos, cuando ya no caben, se funden en su tono medio en vez de titilar.
fn cinta(local: vec3f, nlocal: vec3f, base: vec3f, corre: f32, dl: vec2f) -> vec3f {
  if (nlocal.y < 0.6) {
    return base;
  }
  let t = g.ojo.w * corre * g.acento.w;
  // La punta de cada galón (en el centro de la cinta) va adelante: apunta y avanza hacia +x.
  let u = fract(local.x * 2.0 + abs(local.z) * 1.4 - t * 1.2);
  let du = max(dl.x * 2.0 + dl.y * 1.4, 1e-4);
  var galon = smoothstep(0.0, du, u) * (1.0 - smoothstep(0.34 - du, 0.34, u));
  galon = mix(galon, 0.34, smoothstep(0.15, 0.35, du));
  let borde = smoothstep(0.39 - dl.y, 0.39 + dl.y, abs(local.z));
  return mix(base, g.acento.rgb * 0.55, galon * (1.0 - borde) * 0.8);
}

fn agua(mundo: vec3f, base: vec3f) -> vec3f {
  let t = g.ojo.w * g.acento.w;
  let o = sin(mundo.x * 9.0 + t * 1.7) * sin(mundo.z * 7.0 - t * 1.3);
  // Reflejos del cielo en las crestas de unas ondas finas, a trozos: líneas que corren, como en el agua de verdad
  // (sin ellos, un charco liso parecía una ficha; con puntos redondos, una tela de lunares).
  let cresta = sin(mundo.z * 34.0 + mundo.x * 8.0 + sin(mundo.x * 5.0) * 2.0 - t * 2.2);
  let tramo = smoothstep(0.1, 0.7, sin(mundo.x * 13.0 - mundo.z * 4.0 + t * 0.9) * 0.5 + 0.5);
  let destello = smoothstep(0.82, 0.98, cresta) * tramo;
  return base * (1.0 + 0.15 * o) + vec3f(0.7, 0.88, 1.0) * destello * 0.18;
}

fn superficie(s: Salida, dp: vec2f, dl: vec2f, suave: f32) -> vec3f {
  var base = s.color.rgb;
  let material = s.datos.z;
  if (material > 0.5 && material < 1.5) {
    base = suelo(s.mundo, base, dp);
  } else if (material > 1.5 && material < 2.5) {
    base = cinta(s.local, s.nlocal, base, s.datos.w, dl);
  } else if (material > 2.5 && material < 3.5) {
    base = agua(s.mundo, base);
  }
  // El suelo es mate: un brillo de sol en la cubierta, cerca de la cámara, se come el tablero.
  let brilloso = select(1.0, 0.0, material > 0.5 && material < 1.5);
  return iluminar(base, normalize(s.normal), s.mundo, s.color.a, brilloso, suave);
}

fn pintarOpaco(s: Salida) -> vec4f {
  let dp = fwidth(s.mundoC.xz);
  let dl = fwidth(s.localC.xz);
  let suave = 1.0 - smoothstep(0.1, 0.5, length(fwidth(s.normalC)));
  return vec4f(terminar(superficie(s, dp, dl, suave), s.mundo, s.clip.xy), 1.0);
}

${salida('fs', 'pintarOpaco')}

// Los glifos (escritos en el atlas) y lo translúcido: el alfa pasa a cobertura de las 4 muestras.
fn pintarCobertura(s: Salida) -> vec4f {
  let dp = fwidth(s.mundoC.xz);
  let dl = fwidth(s.localC.xz);
  let suave = 1.0 - smoothstep(0.1, 0.5, length(fwidth(s.normalC)));
  // Las derivadas del uv, también en flujo uniforme: con ellas el atlas elige su nivel de detalle.
  let duvx = dpdx(s.uv) / g.atlas.xy;
  let duvy = dpdy(s.uv) / g.atlas.xy;
  // Cuántos píxeles del nivel más fino (64 por letra) caen en un píxel de pantalla: 1 o menos, la letra se ve grande.
  let pie = max(length(dpdx(s.uv)), length(dpdy(s.uv))) * 64.0;
  var alfa = s.datos.x;
  var c: vec3f;
  let glifo = s.datos.y;
  if (glifo >= 0.0) {
    let cols = g.atlas.x;
    let celda = vec2f(glifo % cols, floor(glifo / cols));
    let uv = (celda + clamp(s.uv, vec2f(0.02), vec2f(0.98))) / g.atlas.xy;
    let t = textureSampleGrad(atlas, muestreo, uv, duvx, duvy).a;
    // Más contraste en el borde mientras la letra es grande, para que se lea nítida; cuando se achica, el borde se
    // ablanda (con el contraste fijo, los trazos de una letra chica salían duros, rotos y distintos en cada cuadro), y
    // muy lejos se apaga un poco en vez de chisporrotear.
    let w = mix(0.25, 0.5, smoothstep(1.0, 3.0, pie));
    let a = smoothstep(0.5 - w, 0.5 + w, t);
    alfa = alfa * a * mix(1.0, 0.7, smoothstep(6.0, 14.0, pie));
    let n = normalize(s.normal);
    let ndl = max(dot(n, g.sol.xyz), 0.0) * sombra(s.mundo, n);
    c = s.color.rgb * (0.55 + 0.45 * ndl) + s.color.rgb * s.color.a * 1.6;
  } else if (s.datos.z > 3.5) {
    // Un halo: luz propia que se apaga hacia el borde del disco (uno opaco de borde duro parecía un plato).
    let r = length(s.local.xz) * 2.0;
    alfa = alfa * pow(1.0 - smoothstep(0.15, 1.0, r), 1.6);
    c = s.color.rgb * (0.5 + s.color.a * 1.6);
  } else {
    c = superficie(s, dp, dl, suave);
    // Un tramado que se mueve con el píxel: el alfa constante no deja un dibujo fijo.
    alfa = clamp(alfa + (azar(s.clip.xy + g.ojo.w) - 0.5) * 0.2, 0.0, 1.0);
  }
  return vec4f(terminar(c, s.mundo, s.clip.xy), alfa);
}

${salida('fsCobertura', 'pintarCobertura')}
`;
}
