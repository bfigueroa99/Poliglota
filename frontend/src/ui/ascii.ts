// Los caracteres de la portada, con asciify-engine (docs/DISEÑO.md, «Caracteres con un trabajo»). Dos piezas, y las
// dos son decoración: el fondo de la portada (un campo de caracteres bajo el texto, con la tinta del tema) y, en la
// bienvenida, el titular que pasa por otros alfabetos antes de quedarse en el suyo. El texto de verdad sigue en el DOM.
//
// El kit se baja recién al mostrarse la portada (import dinámico): no pesa en el paquete principal. Si no hay WebGL2
// (o no baja, o falla al montar), no se dibuja nada y queda la portada de siempre, con su CSS. jsdom tampoco tiene
// WebGL2: las pruebas de componentes ven el HTML sin cambios.

import { useEffect, useState, type RefObject } from 'react';

/** Hay WebGL2 en esta página: el kit puede dibujar. Sin él, la portada se queda con su CSS. */
export function canDrawAscii(): boolean {
  return typeof window !== 'undefined' && 'WebGL2RenderingContext' in window;
}

/**
 * Los caracteres del fondo, de vacío a denso: los signos que se leen en el código de todas las pistas. Ralos, como
 * pide el fondo de una portada: se nota al segundo vistazo.
 */
export const GROUND_CHARSET = ' .:;=+*{}#';

/** Los signos de programar, el último alfabeto por el que pasa el titular antes de quedarse en el suyo. */
export const CODE_SCRIPT = '{}[]()<>;:=+-*/&|!?#$%@_~^';

export type HeroGround = 'welcome' | 'back';

interface HeroRefs {
  /** La sección de la portada: el campo va debajo de su contenido y sigue su borde redondeado. */
  hero: RefObject<HTMLElement | null>;
  /** El bloque del texto: el campo lo deja despejado. */
  copy: RefObject<HTMLElement | null>;
  /** El texto del titular (solo en la bienvenida): un span propio, que React no vuelve a escribir. */
  title?: RefObject<HTMLElement | null>;
}

/**
 * Monta el fondo de caracteres de la portada mientras `ground` no sea null, y lo desmonta al cambiar o al salir.
 * - `welcome`: un halo que respira despacio alrededor de Peuco, escrito con símbolos de código en la tinta clara del
 *   héroe; el texto queda despejado y el titular se descifra una vez, en menos de un segundo.
 * - `back`: curvas de nivel, lentas y tenues, en la tinta apagada del tema (la portada de quien ya juega).
 *
 * El fondo responde a quien lo mira, no solo adorna: el puntero lo ilumina y un toque manda un anillo. Devuelve si el
 * campo está dibujando, para que el CSS apague el respaldo.
 */
export function useHeroGround(ground: HeroGround | null, { hero, copy, title }: HeroRefs) {
  const [drawing, setDrawing] = useState(false);

  useEffect(() => {
    if (!ground || !canDrawAscii()) return;
    let gone = false;
    const handles: { destroy(): void }[] = [];
    import('asciify-engine/kit').then(
      ({ background, halo, contour, decode, SCRAMBLE_SCRIPTS }) => {
        const host = hero.current;
        if (gone || !host) return;
        try {
          const bg =
            ground === 'welcome'
              ? background(host, {
                  preset: halo,
                  clear: copy.current ?? false,
                  ink: '--ascii-hero-ink',
                  charset: GROUND_CHARSET,
                  opacity: 0.85,
                  lazy: false,
                })
              : background(host, {
                  preset: contour,
                  clear: copy.current ?? false,
                  ink: '--ascii-ink-strong',
                  opacity: 0.6,
                  speed: 0.6,
                  lazy: false,
                });
          handles.push(bg);
          if (ground === 'welcome' && title?.current) {
            handles.push(
              decode(title.current, {
                scramble: [...SCRAMBLE_SCRIPTS, CODE_SCRIPT],
                duration: 800,
                settle: 'text',
                replayOnHover: false,
              }),
            );
          }
          setDrawing(bg.supported);
        } catch {
          // Un navegador que anuncia WebGL2 y no lo da: queda la portada con su CSS.
          for (const h of handles.splice(0)) h.destroy();
        }
      },
      () => {
        // El kit no bajó (sin conexión, o un despliegue nuevo borró el archivo): queda la portada con su CSS.
      },
    );
    return () => {
      gone = true;
      for (const h of handles) h.destroy();
      setDrawing(false);
    };
  }, [ground, hero, copy, title]);

  return drawing;
}
