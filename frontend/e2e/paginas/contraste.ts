// El contraste que axe deja sin decidir, medido con los colores calculados.
//
// axe se abstiene cuando no sabe qué hay detrás de un texto: un seudoelemento grande (el cuerpo de los botones, que
// la base dibuja en .btn::before, o un ::after que cubre un panel) o un degradé. Aquí cada uno de esos textos se mide
// contra lo que el navegador pinta detrás de él, capa por capa, desde <html> hasta el texto:
//
// - el color de fondo de cada elemento, y sus degradés (sin decidir dónde cae el texto: se prueba cada color del
//   degradé, también sus partes transparentes, y gana el peor);
// - los seudoelementos que van debajo de su contenido (z-index negativo): el cuerpo del botón, una capa fija del fondo
//   de la página;
// - la opacidad de cada elemento, que mezcla todo lo suyo con lo de abajo.
//
// Lo que no cuenta como fondo, a propósito: los trazos de 2 px o menos (una cuadrícula, los puntos del halo de la
// portada), las piezas chicas sin repetir de una esquina (un corte en la esquina de un botón) y los seudoelementos que
// van encima del contenido (unas esquinas dibujadas sobre un panel): son dibujos alrededor del texto, no lo que tiene
// detrás.
//
// Una banda sin repetir de un borde (de todo el alto o todo el ancho, como las sombras de desplazamiento de un bloque
// de código) se mide solo si toca lo que se ve del texto: su rectángulo, según su posición y si se desplaza con el
// contenido o no, contra los rectángulos del texto recortados por lo que lo contiene. La que no lo toca no se cuenta,
// pero queda anotada en `aceptados`: lo que esta medida deja fuera se dice, no se calla. Si no se puede saber dónde
// cae (una posición que no es en px ni en %), se mide.
//
// El mínimo es el de WCAG 1.4.3: 4.5:1, o 3:1 si el texto es grande (24 px, o 18,66 px en negrita). Un ícono (un emoji
// o un símbolo, lo que axe llama `nonBmp`) es un dibujo de un control: 3:1 (1.4.11).

import type { Page } from '@playwright/test';
import type { SinDecidir } from './diseno';

export interface MedidaDeContraste {
  /** Cuántos textos se midieron. */
  medidos: number;
  /** Los que no llegan a su mínimo: `selector: tinta sobre fondo = contraste < mínimo`. */
  bajos: string[];
  /** Los que no se pudieron medir, con el motivo (un color o una imagen que esta medida no sabe leer). */
  sinMedir: string[];
  /** El contraste más bajo de los medidos (o `null` si no se midió nada). */
  masBajo: { ratio: number; linea: string } | null;
  /**
   * Las bandas de un borde que no se contaron como fondo porque no tocan el texto, con cuántos textos dejaron de
   * tocar: `pre.code-block: la banda de 12 px de la derecha no toca 9 textos`.
   */
  aceptados: string[];
}

/** Mide el contraste de los elementos que axe dejó sin decidir. */
export async function medirContraste(page: Page, nodos: SinDecidir[]): Promise<MedidaDeContraste> {
  return page.evaluate((nodos) => {
    type Rgba = { r: number; g: number; b: number; a: number };
    const TRANSPARENTE: Rgba = { r: 0, g: 0, b: 0, a: 0 };
    const BLANCO: Rgba = { r: 255, g: 255, b: 255, a: 1 };
    const COLOR = /rgba?\([^)]*\)|color\(srgb [^)]*\)|okl(?:ab|ch)\([^)]*\)|transparent/g;

    class NoSeMide extends Error {}

    const leerColor = (texto: string): Rgba => {
      let m = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(texto);
      if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
      m = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)$/.exec(texto);
      if (m) return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: m[4] === undefined ? 1 : +m[4] };
      // Oklab y Oklch (un `color-mix(in oklab, …)` se calcula así): a sRGB con las matrices de Björn Ottosson, que
      // definen el espacio, y la curva de sRGB. Lo que cae fuera de sRGB se recorta, como lo pinta la pantalla.
      // Un componente `none` (el tono de un gris en Oklch, que Chromium deja así tras un `color-mix`) vale 0.
      m = /^okl(ab|ch)\(([-\d.e]+|none) ([-\d.e]+|none) ([-\d.e]+|none)(?: \/ ([\d.]+))?\)$/.exec(texto);
      if (m) {
        const [L, x, y] = [m[2], m[3], m[4]].map((v) => (v === 'none' ? 0 : +v));
        const [a, b] = m[1] === 'ab' ? [x, y] : [x * Math.cos((y * Math.PI) / 180), x * Math.sin((y * Math.PI) / 180)];
        const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
        const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
        const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
        const lineal = [
          4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
          -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
          -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
        ];
        const [r, g, bb] = lineal.map((x) => {
          const v = Math.min(1, Math.max(0, x));
          return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
        });
        return { r, g, b: bb, a: m[5] === undefined ? 1 : +m[5] };
      }
      if (texto === 'transparent') return TRANSPARENTE;
      throw new NoSeMide(`un color que no sé leer: ${texto}`);
    };

    /** Separa una lista de CSS por las comas de primer nivel. */
    const separar = (texto: string): string[] => {
      const partes: string[] = [];
      let nivel = 0;
      let actual = '';
      for (const c of texto) {
        if (c === '(') nivel++;
        if (c === ')') nivel--;
        if (c === ',' && nivel === 0) {
          partes.push(actual.trim());
          actual = '';
        } else actual += c;
      }
      return [...partes, actual.trim()];
    };

    type Caja = { left: number; top: number; right: number; bottom: number };
    const cortar = (a: Caja, b: Caja): Caja => ({
      left: Math.max(a.left, b.left),
      top: Math.max(a.top, b.top),
      right: Math.min(a.right, b.right),
      bottom: Math.min(a.bottom, b.bottom),
    });
    const vacia = (c: Caja) => c.right - c.left <= 0 || c.bottom - c.top <= 0;

    /**
     * Dónde puede verse el texto de un elemento: sus rectángulos, recortados por cada caja que lo contiene y recorta (un
     * bloque que se desplaza, uno con `overflow: hidden`). Si quedó todo afuera (desplazado fuera de la vista dentro de
     * su caja), la ventana de esas cajas: ahí es donde aparece al desplazarlo.
     */
    const loQueSeVe = (el: Element): Caja[] => {
      let cajas: Caja[] = [...el.getClientRects()].map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }));
      let ventana: Caja = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
      for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        const r = a.getBoundingClientRect();
        const recorte = { left: r.left + a.clientLeft, top: r.top + a.clientTop, right: r.left + a.clientLeft + a.clientWidth, bottom: r.top + a.clientTop + a.clientHeight };
        ventana = cortar(ventana, recorte);
        cajas = cajas.map((c) => cortar(c, recorte)).filter((c) => !vacia(c));
      }
      if (cajas.length > 0) return cajas;
      return vacia(ventana) || !Number.isFinite(ventana.left + ventana.right + ventana.top + ventana.bottom) ? [] : [ventana];
    };

    /** Dónde pinta un elemento la capa `i` de su fondo si es una banda de un borde, o `null` si no se puede saber. */
    const cajaDeBanda = (el: Element, estilo: CSSStyleDeclaration, i: number, grosor: number, vertical: boolean): Caja | null => {
      const de = (lista: string) => {
        const partes = separar(lista);
        return partes[i % partes.length] ?? '';
      };
      const r = el.getBoundingClientRect();
      const px = (v: string) => parseFloat(v) || 0;
      const borde = { left: px(estilo.borderLeftWidth), top: px(estilo.borderTopWidth), right: px(estilo.borderRightWidth), bottom: px(estilo.borderBottomWidth) };
      const relleno = { left: px(estilo.paddingLeft), top: px(estilo.paddingTop), right: px(estilo.paddingRight), bottom: px(estilo.paddingBottom) };
      const origen = de(estilo.backgroundOrigin);
      let area: Caja = { left: r.left + borde.left, top: r.top + borde.top, right: r.right - borde.right, bottom: r.bottom - borde.bottom };
      if (origen === 'border-box') area = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      if (origen === 'content-box') area = { left: area.left + relleno.left, top: area.top + relleno.top, right: area.right - relleno.right, bottom: area.bottom - relleno.bottom };
      const sujecion = de(estilo.backgroundAttachment);
      if (sujecion === 'fixed') area = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      // `local`: viaja con el contenido; su área es todo lo que se desplaza.
      if (sujecion === 'local') {
        area = { left: area.left - el.scrollLeft, top: area.top - el.scrollTop, right: area.left - el.scrollLeft + Math.max(el.scrollWidth, area.right - area.left), bottom: area.top - el.scrollTop + Math.max(el.scrollHeight, area.bottom - area.top) };
      }
      const pos = de(vertical ? estilo.backgroundPositionX : estilo.backgroundPositionY);
      const [desde, hasta] = vertical ? [area.left, area.right] : [area.top, area.bottom];
      let inicio: number;
      if (/^-?[\d.]+%$/.test(pos)) inicio = desde + ((hasta - desde - grosor) * parseFloat(pos)) / 100;
      else if (/^-?[\d.]+px$/.test(pos)) inicio = desde + parseFloat(pos);
      else return null;
      return vertical ? { left: inicio, top: area.top, right: inicio + grosor, bottom: area.bottom } : { left: area.left, top: inicio, right: area.right, bottom: inicio + grosor };
    };

    /** Lo que se deja fuera a propósito, para el informe: banda → cuántos textos no tocó. */
    const aceptadas = new Map<string, number>();

    /**
     * Las capas de fondo de un estilo, de abajo hacia arriba. Cada capa es la lista de colores que puede tener detrás un
     * punto del texto: el color de fondo es uno solo; un degradé, cualquiera de sus colores (y nada, si es una pieza
     * que no se repite). Con el elemento y lo que se ve del texto (no en los seudoelementos), una banda de un borde
     * que no toca el texto no cuenta.
     */
    const capasDe = (estilo: CSSStyleDeclaration, dueno?: { el: Element; texto: Caja[] }): Rgba[][] => {
      const capas: Rgba[][] = [];
      const fondo = leerColor(estilo.backgroundColor);
      if (fondo.a > 0) capas.push([fondo]);
      if (estilo.backgroundImage === 'none') return capas;
      const imagenes = separar(estilo.backgroundImage);
      const tamanos = separar(estilo.backgroundSize);
      const repeticiones = separar(estilo.backgroundRepeat);
      // La primera imagen de la lista es la de más arriba.
      for (let i = imagenes.length - 1; i >= 0; i--) {
        const imagen = imagenes[i];
        if (imagen === 'none') continue; // una capa de solo color: ya está en el color de fondo
        if (!/^(repeating-)?(linear|radial|conic)-gradient\(/.test(imagen)) {
          throw new NoSeMide(`una imagen de fondo: ${imagen.slice(0, 60)}`);
        }
        // Un color en otra sintaxis (color(display-p3 …), lab(), currentcolor…) no se salta: no se mide.
        const resto = imagen.slice(imagen.indexOf('(') + 1).replace(new RegExp(COLOR.source, 'g'), '');
        const extrano = /(?<![\w-])(?!(?:calc|min|max|clamp)\()[a-z-]+\(|currentcolor/i.exec(resto);
        if (extrano) throw new NoSeMide(`un color que no sé leer en un degradé: ${imagen.slice(0, 80)}`);
        const radio = /^radial-gradient\(([\d.]+)px ([\d.]+)px/.exec(imagen);
        if (radio && +radio[1] <= 2 && +radio[2] <= 2) continue; // un punto
        const paradas = [...imagen.matchAll(new RegExp(`(${COLOR.source})\\s*([^,)]*)`, 'g'))];
        const pintadas = paradas.filter((p) => leerColor(p[1]).a > 0);
        const fina = (p: RegExpExecArray) => /^[\d.]+px$/.test(p[2].trim()) && parseFloat(p[2]) <= 2;
        if (pintadas.length > 0 && pintadas.every(fina)) continue; // una línea
        const tamano = tamanos[i % tamanos.length] ?? 'auto';
        const sinRepetir = (repeticiones[i % repeticiones.length] ?? '') === 'no-repeat';
        const enPx = /^([\d.]+)px ([\d.]+)px$/.exec(tamano);
        if (enPx && sinRepetir && +enPx[1] * +enPx[2] <= 16 * 16) continue; // la pieza de una esquina
        // Una banda de un borde, de todo el alto (o todo el ancho): si no toca lo que se ve del texto, no está detrás.
        const vertical = /^([\d.]+)px 100%$/.exec(tamano);
        const horizontal = /^100% ([\d.]+)px$/.exec(tamano);
        if (sinRepetir && (vertical || horizontal) && dueno && dueno.texto.length > 0) {
          const grosor = +(vertical ?? horizontal)![1];
          const banda = cajaDeBanda(dueno.el, estilo, i, grosor, !!vertical);
          if (banda && dueno.texto.every((t) => vacia(cortar(t, banda)))) {
            const lado = vertical ? (banda.left - dueno.el.getBoundingClientRect().left < grosor ? 'de la izquierda' : 'de la derecha') : 'de un borde';
            const nombre = `${dueno.el.tagName.toLowerCase()}${[...dueno.el.classList].slice(0, 2).map((c) => `.${c}`).join('')}`;
            const clave = `${nombre}: la banda de ${grosor} px ${lado}`;
            aceptadas.set(clave, (aceptadas.get(clave) ?? 0) + 1);
            continue;
          }
        }
        // Sus colores (los transparentes también son paradas); si es una pieza que no se repite, puede no estar.
        const colores = paradas.map((p) => leerColor(p[1]));
        if (colores.length === 0) throw new NoSeMide(`un degradé sin colores: ${imagen.slice(0, 80)}`);
        capas.push(sinRepetir && !/^(auto|auto auto|100% 100%|cover)$/.test(tamano) ? [TRANSPARENTE, ...colores] : colores);
      }
      return capas;
    };

    // Colores premultiplicados: así se apilan las capas con transparencia y la opacidad de un grupo.
    const premultiplicar = (c: Rgba): Rgba => ({ r: c.r * c.a, g: c.g * c.a, b: c.b * c.a, a: c.a });
    const encima = (arriba: Rgba, abajo: Rgba): Rgba => ({
      r: arriba.r + abajo.r * (1 - arriba.a),
      g: arriba.g + abajo.g * (1 - arriba.a),
      b: arriba.b + abajo.b * (1 - arriba.a),
      a: arriba.a + abajo.a * (1 - arriba.a),
    });
    const escalar = (c: Rgba, k: number): Rgba => ({ r: c.r * k, g: c.g * k, b: c.b * k, a: c.a * k });
    const luminancia = (c: Rgba) => {
      const [r, g, b] = [c.r, c.g, c.b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contraste = (a: Rgba, b: Rgba) => {
      const [la, lb] = [luminancia(a), luminancia(b)];
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const hex = (c: Rgba) => `#${[c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

    /** Un elemento de la cadena: su opacidad y sus capas (las suyas y las de sus seudoelementos de abajo). */
    const nivelDe = (el: Element, texto: Caja[]) => {
      const estilo = getComputedStyle(el);
      const capas = capasDe(estilo, { el, texto });
      const caja = el.getBoundingClientRect();
      for (const seudo of ['::before', '::after']) {
        const s = getComputedStyle(el, seudo);
        if (s.content === 'none' || s.display === 'none' || s.visibility === 'hidden') continue;
        if (!(parseInt(s.zIndex, 10) < 0)) continue; // va encima del contenido: un dibujo, no el fondo
        const propias = capasDe(s);
        // Si no cubre todo el elemento, el texto puede caer fuera: también vale lo de abajo.
        const cubre = s.position === 'fixed' || (parseFloat(s.width) >= caja.width - 1 && parseFloat(s.height) >= caja.height - 1);
        capas.push(...(cubre ? propias : propias.map((c) => [TRANSPARENTE, ...c])));
      }
      return { opacidad: parseFloat(estilo.opacity), capas };
    };

    /** Lo que se ve en un punto del texto con esos colores elegidos (uno por capa), con el texto o sin él. */
    const dibujar = (niveles: ReturnType<typeof nivelDe>[], elegidos: Rgba[][], tinta: Rgba | null): Rgba => {
      let resultado = tinta ? premultiplicar(tinta) : TRANSPARENTE;
      for (let k = niveles.length - 1; k >= 0; k--) {
        let propio = TRANSPARENTE;
        for (const c of elegidos[k]) propio = encima(premultiplicar(c), propio);
        resultado = escalar(encima(resultado, propio), niveles[k].opacidad);
      }
      return { ...encima(resultado, BLANCO), a: 1 };
    };

    /** El peor contraste del texto de un elemento entre todas las combinaciones de colores que puede tener detrás. */
    const medir = (el: Element, icono: boolean) => {
      const estilo = getComputedStyle(el);
      const tinta = leerColor(estilo.webkitTextFillColor || estilo.color);
      const cadena: Element[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) cadena.unshift(e);
      const texto = loQueSeVe(el);
      const niveles = cadena.map((e) => nivelDe(e, texto));
      const combinaciones = niveles.flatMap((n) => n.capas).reduce((total, capa) => total * capa.length, 1);
      if (combinaciones > 20_000) throw new NoSeMide(`${combinaciones} combinaciones de fondo`);
      let peor = { ratio: Infinity, tinta: TRANSPARENTE, fondo: TRANSPARENTE };
      const recorrer = (i: number, elegidos: Rgba[][]): void => {
        if (i === niveles.length) {
          const [conTexto, sinTexto] = [dibujar(niveles, elegidos, tinta), dibujar(niveles, elegidos, null)];
          const ratio = contraste(conTexto, sinTexto);
          if (ratio < peor.ratio) peor = { ratio, tinta: conTexto, fondo: sinTexto };
          return;
        }
        const combinar = (j: number, actuales: Rgba[]): void => {
          if (j === niveles[i].capas.length) return recorrer(i + 1, [...elegidos, actuales]);
          for (const color of niveles[i].capas[j]) combinar(j + 1, [...actuales, color]);
        };
        combinar(0, []);
      };
      recorrer(0, []);
      // Sin ninguna combinación medida, el texto no pasa: no se midió.
      if (!Number.isFinite(peor.ratio)) throw new NoSeMide('no quedó ningún fondo que medir');
      const tamano = parseFloat(estilo.fontSize);
      const grande = tamano >= 24 || (tamano >= 18.66 && parseInt(estilo.fontWeight, 10) >= 700);
      return { ...peor, minimo: icono || grande ? 3 : 4.5 };
    };

    const resultado: MedidaDeContraste = { medidos: 0, bajos: [], sinMedir: [], masBajo: null, aceptados: [] };
    for (const { target: selector, motivo } of nodos) {
      const el = document.querySelector(selector);
      if (!el) {
        resultado.sinMedir.push(`${selector}: no está en la página`);
        continue;
      }
      try {
        const m = medir(el, motivo === 'nonBmp');
        const linea = `${selector}: ${hex(m.tinta)} sobre ${hex(m.fondo)} = ${m.ratio.toFixed(2)}`;
        resultado.medidos++;
        if (m.ratio < m.minimo) resultado.bajos.push(`${linea} < ${m.minimo}`);
        if (m.ratio < (resultado.masBajo?.ratio ?? Infinity)) resultado.masBajo = { ratio: m.ratio, linea };
      } catch (e) {
        if (!(e instanceof NoSeMide)) throw e;
        resultado.sinMedir.push(`${selector}: ${e.message}`);
      }
    }
    resultado.aceptados = [...aceptadas].map(([banda, n]) => `${banda} no toca ${n} ${n === 1 ? 'texto' : 'textos'}`);
    return resultado;
  }, nodos);
}
