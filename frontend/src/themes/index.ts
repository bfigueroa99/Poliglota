// Los temas: una base común (styles.css, la estructura y los componentes, solo con tokens) más una capa por tema
// (themes/<id>.css) con su paleta, sus letras y sus detalles propios, todo bajo :root[data-skin='<id>']. La capa del
// tema por defecto va siempre en el paquete principal (main.tsx): es la que no puede fallar. Las demás se bajan la
// primera vez que se ponen, así la app no pesa más para quien no las usa.
//
// Aparte va el modo claro u oscuro (data-theme), que es de cada navegador: el mismo jugador puede querer oscuro en el
// teléfono de noche y claro en el computador. data-theme también lo pone desde afuera el visor de artefactos donde se
// publica la app; por eso el tema no usa ese atributo.

import type { ThemeId } from '../core/cosmetics';

/** El tema que se ve si el elegido no tiene capa o su capa no cargó: Cristal, el vidrio sobre la aurora. */
export const DEFAULT_SKIN: ThemeId = 'cristal';

/**
 * Cómo se baja la capa de cada tema que no viene en el paquete principal (hoy, los tres que no son el de por defecto).
 * Un tema sin entrada no tendría capa: se vería el de por defecto. Las pruebas reemplazan entradas para simular una
 * capa lenta, una que no carga o un tema sin capa (y olvidan lo ya pedido con forgetSkinLoads).
 */
export const skinLayers: Partial<Record<ThemeId, () => Promise<unknown>>> = {
  papel: () => import('./papel.css'),
  holograma: () => import('./holograma.css'),
  mision: () => import('./mision.css'),
};

// La capa de cada tema se pide una sola vez por página: los pedidos que siguen esperan la misma promesa, así una capa
// que no bajó sigue sin estar hasta recargar. No se puede volver a pedir: el cargador de Vite recuerda el pedido de
// una hoja que falló como terminado, y la segunda vez resuelve sin haber puesto nada. El tema quedaría en data-skin
// sin sus reglas, y la página sin ningún color (las de Cristal solo valen con data-skin="cristal").
const skinLoads = new Map<ThemeId, Promise<unknown>>();

/**
 * Olvida las capas ya pedidas. Solo para las pruebas: cada una simula en skinLayers otra capa para el mismo tema, y sin
 * esto recibiría lo que pasó con la capa de la prueba anterior.
 */
export function forgetSkinLoads(): void {
  skinLoads.clear();
}

// Cada pedido lleva un número: si mientras bajaba una capa se pidió otro tema, el pedido viejo no pisa al nuevo.
let lastRequest = 0;

/**
 * Pone el tema en `<html data-skin>`, después de bajar su capa si hace falta. Si la capa no carga (sin conexión, o un
 * despliegue nuevo borró el archivo viejo), queda el tema por defecto, sin lanzar: la app sigue andando. Y queda así
 * aunque el tema se vuelva a pedir, hasta recargar la página (ver skinLoads).
 *
 * Devuelve el tema que puso: el pedido, o el de por defecto si su capa no bajó. Así la vitrina del perfil no marca como
 * puesto un tema que no se ve. Si mientras bajaba se pidió otro, este pedido no pone nada y lo que devuelve ya no vale:
 * manda el último (state.tsx descarta la respuesta de un pedido viejo).
 */
export async function applySkin(theme: ThemeId): Promise<ThemeId> {
  const request = ++lastRequest;
  const load = theme === DEFAULT_SKIN ? undefined : skinLayers[theme];
  let skin = DEFAULT_SKIN;
  if (load) {
    try {
      let loading = skinLoads.get(theme);
      if (!loading) skinLoads.set(theme, (loading = load()));
      await loading;
      skin = theme;
    } catch {
      // Queda el de por defecto: su capa ya está, viene en el paquete principal.
    }
  }
  if (request === lastRequest) document.documentElement.dataset.skin = skin;
  return skin;
}

/**
 * Cuánto espera la app, antes de su primer dibujo, a la capa del tema elegido: lo mismo que espera la primera respuesta
 * del servidor (state.tsx). Con una red lenta o colgada, más que eso sería una pantalla en blanco.
 */
export const FIRST_PAINT_WAIT_MS = 1500;

/**
 * applySkin con un plazo: termina cuando la capa se puso o cuando pasaron `ms`, lo que ocurra primero. Si se cumple el
 * plazo, queda el tema por defecto (su capa viene en el paquete principal) y la elegida se pone sola cuando llegue,
 * salvo que mientras tanto se haya pedido otro tema.
 */
export async function applySkinWithin(theme: ThemeId, ms: number): Promise<void> {
  const applied = applySkin(theme);
  const request = lastRequest;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      if (request === lastRequest) document.documentElement.dataset.skin = DEFAULT_SKIN;
      resolve();
    }, ms);
  });
  await Promise.race([applied, late]);
  clearTimeout(timer);
}

/**
 * Que un `<select>` se vea con la letra del tema aunque llegue tarde. Chromium dibuja el texto de un `<select>` con la
 * letra de reserva si la del tema todavía no bajó, y no lo vuelve a dibujar cuando llega (el resto del texto, sí): queda
 * así hasta el próximo cálculo de diseño. Pasa al abrir directo el perfil con un tema que se baja a demanda. Cada vez
 * que termina de bajar una tanda de letras, cada `<select>` se dibuja de nuevo: se le cambia la letra un instante y se
 * mide (eso obliga a calcular el diseño), y se le devuelve la suya. Sin tocar `display`, que le quitaría el foco.
 */
export function redrawSelectsOnFontLoad(doc: Document = document): void {
  doc.fonts?.addEventListener('loadingdone', () => {
    for (const select of doc.querySelectorAll('select')) {
      const own = select.style.fontFamily;
      select.style.fontFamily = 'serif';
      void select.offsetWidth;
      select.style.fontFamily = own;
    }
  });
}

/** `auto` sigue al sistema (o al visor de artefactos); `light` y `dark` lo fijan. */
export type ColorMode = 'auto' | 'light' | 'dark';

const MODE_KEY = 'poliglota:modo:v1';

export function loadColorMode(): ColorMode {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveColorMode(m: ColorMode): void {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    // Sin almacenamiento: vale para esta visita.
  }
}

// El data-theme que tenía <html> la primera vez que se aplicó un modo, es decir, al abrir la app: si está, lo puso el
// visor de artefactos, y en automático se respeta. `undefined` es «todavía no se miró».
let hostTheme: string | null | undefined;

export function applyColorMode(m: ColorMode): void {
  const root = document.documentElement;
  if (hostTheme === undefined) hostTheme = root.getAttribute('data-theme');
  if (m !== 'auto') root.dataset.theme = m;
  else if (hostTheme !== null) root.dataset.theme = hostTheme;
  else root.removeAttribute('data-theme');
}
