// El contraste que axe deja sin decidir, medido con los colores calculados.
//
// axe se abstiene cuando no sabe qué hay detrás de un texto: un seudoelemento grande (el cuerpo de los botones, que
// la base dibuja en .btn::before; las esquinas de los paneles de Holograma, un ::after que los cubre) o un degradé (el
// papel cuadriculado de Papel). Aquí cada uno de esos textos se mide contra lo que el navegador pinta detrás de él,
// capa por capa, desde <html> hasta el texto:
//
// - el color de fondo de cada elemento, y sus degradés (sin decidir dónde cae el texto: se prueba cada color del
//   degradé, también sus partes transparentes, y gana el peor);
// - los seudoelementos que van debajo de su contenido (z-index negativo): el cuerpo del botón, la capa fija del fondo
//   de la página (el resplandor de Holograma, la nebulosa de Misión, la aurora de Cristal);
// - la opacidad de cada elemento, que mezcla todo lo suyo con lo de abajo.
//
// Lo que no cuenta como fondo, a propósito: los trazos de 2 px o menos (la cuadrícula, las estrellas), las piezas chicas
// sin repetir de una esquina (el corte de los botones de Holograma), las bandas sin repetir de un borde que caben en el
// relleno de ese lado (las sombras de desplazamiento de los bloques de código: el texto, sin desplazar, empieza
// después) y los seudoelementos que van encima del contenido (las esquinas de los paneles de Holograma): son dibujos
// alrededor del texto, no lo que tiene detrás. El mínimo es el
// de WCAG 1.4.3: 4.5:1, o 3:1 si el texto es grande (24 px, o 18,66 px en negrita). Un ícono (un emoji o un símbolo,
// lo que axe llama `nonBmp`) es un dibujo de un control: 3:1 (1.4.11).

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
}

/** Mide el contraste de los elementos que axe dejó sin decidir. */
export async function medirContraste(page: Page, nodos: SinDecidir[]): Promise<MedidaDeContraste> {
  return page.evaluate((nodos) => {
    type Rgba = { r: number; g: number; b: number; a: number };
    const TRANSPARENTE: Rgba = { r: 0, g: 0, b: 0, a: 0 };
    const BLANCO: Rgba = { r: 255, g: 255, b: 255, a: 1 };
    const COLOR = /rgba?\([^)]*\)|color\(srgb [^)]*\)|transparent/g;

    class NoSeMide extends Error {}

    const leerColor = (texto: string): Rgba => {
      let m = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(texto);
      if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
      m = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)$/.exec(texto);
      if (m) return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: m[4] === undefined ? 1 : +m[4] };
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

    /**
     * Las capas de fondo de un estilo, de abajo hacia arriba. Cada capa es la lista de colores que puede tener detrás un
     * punto del texto: el color de fondo es uno solo; un degradé, cualquiera de sus colores (y nada, si es una pieza
     * que no se repite).
     */
    const capasDe = (estilo: CSSStyleDeclaration): Rgba[][] => {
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
        // Un color en otra sintaxis (oklch(), oklab(), color(display-p3 …), currentcolor…) no se salta: no se mide.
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
        // Una banda de un borde, de todo el alto (o todo el ancho), que cabe en el relleno: no llega al texto.
        const vertical = /^([\d.]+)px 100%$/.exec(tamano);
        const horizontal = /^100% ([\d.]+)px$/.exec(tamano);
        const px = (v: string) => parseFloat(v) || 0;
        if (sinRepetir && vertical && +vertical[1] <= Math.min(px(estilo.paddingLeft), px(estilo.paddingRight))) continue;
        if (sinRepetir && horizontal && +horizontal[1] <= Math.min(px(estilo.paddingTop), px(estilo.paddingBottom))) continue;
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
    const nivelDe = (el: Element) => {
      const estilo = getComputedStyle(el);
      const capas = capasDe(estilo);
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
      const niveles = cadena.map(nivelDe);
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

    const resultado: MedidaDeContraste = { medidos: 0, bajos: [], sinMedir: [], masBajo: null };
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
    return resultado;
  }, nodos);
}
