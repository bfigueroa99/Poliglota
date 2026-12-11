// La vitrina del perfil («Tu estilo»): los temas, las mascotas y los accesorios, cada uno en su tarjeta, y la tienda. La tarjeta dice
// su estado con texto: lo puesto («En uso»), lo que falta (el reto y cuánto falta), lo recién abierto («Nuevo», la
// primera vez que se ve). Elegir es un toque; comprar pide confirmación, porque no se deshace.
//
// El tema se pone en state.tsx, cuando cambia el look: aquí solo se cambia el look. Lo que se marca como puesto es lo
// que se ve (themeShown): si la capa de un tema no bajó, se ve el de por defecto, y la vitrina lo dice.

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { buy, COINS_PER_GRADE, COINS_PER_QUEST, coinBalance, SHOP_ITEMS, type ShopItemId } from '../../core/coins';
import { ACCESSORIES, currentLook, MASCOTS, owns, setLook, THEMES, type Look, type ThemeId, type Unlock } from '../../core/cosmetics';
import { ACHIEVEMENTS, type Progress } from '../../core/game';
import { loadSeen, saveSeen } from '../../core/storage';
import type { TrackLike } from '../../core/types';
import { useGame, type ProfileSection } from '../../state';
import { ACCESSORY_BLURB } from '../../ui/accessories';
import { Glyph } from '../../ui/Icons';
import { Mascot } from '../../ui/Mascot';
import { MASCOT_DEFS } from '../../ui/mascots';
import { plural } from '../../ui/plural';

/** La clave de algo de la vitrina en lo ya visto: `theme:cristal`, `mascot:peuco`, `accessory:gorro`. */
type ItemKey = `${'theme' | 'mascot' | 'accessory'}:${string}`;

/** Lo que no viene de entrada y el jugador ya tiene: lo que puede llevar «Nuevo». */
function earnedKeys(p: Progress): ItemKey[] {
  return [
    ...THEMES.filter((t) => t.unlock.by !== 'default' && owns(p, t.unlock)).map((t): ItemKey => `theme:${t.id}`),
    ...MASCOTS.filter((m) => m.unlock.by !== 'default' && owns(p, m.unlock)).map((m): ItemKey => `mascot:${m.id}`),
    ...ACCESSORIES.filter((a) => owns(p, a.unlock)).map((a): ItemKey => `accessory:${a.id}`),
  ];
}

/** Lo que falta: cómo se abre («Se abre con «Perfeccionista»»), cuánto falta («4 de 10») y el reto en palabras. */
interface Lock {
  how: string;
  count?: string;
  challenge?: string;
}

/** Cómo se abre lo que falta: con el reto y cuánto falta («Se abre con «Perfeccionista»: 4 de 10»), o en la tienda. */
function howToUnlock(unlock: Unlock, p: Progress, tracks: TrackLike[]): Lock {
  if (unlock.by === 'shop') return { how: 'Se compra en la tienda', count: plural(SHOP_ITEMS[unlock.item].price, 'moneda') };
  const achievement = unlock.by === 'achievement' ? ACHIEVEMENTS.find((a) => a.id === unlock.id) : undefined;
  if (!achievement) return { how: '' };
  const goal = achievement.goal?.(p, tracks);
  return {
    how: `Se abre con «${achievement.title}»`,
    count: goal && `${goal.current} de ${goal.target}`,
    challenge: achievement.description,
  };
}

/** Qué pone una compra: el tema, la mascota o el accesorio que se abre con ese artículo. */
function lookFor(item: ShopItemId): { key: ItemKey; patch: Partial<Omit<Look, 'at'>> } | null {
  const theme = THEMES.find((t) => t.unlock.by === 'shop' && t.unlock.item === item);
  if (theme) return { key: `theme:${theme.id}`, patch: { theme: theme.id } };
  const mascot = MASCOTS.find((m) => m.unlock.by === 'shop' && m.unlock.item === item);
  if (mascot) return { key: `mascot:${mascot.id}`, patch: { mascot: mascot.id } };
  const accessory = ACCESSORIES.find((a) => a.unlock.by === 'shop' && a.unlock.item === item);
  return accessory ? { key: `accessory:${accessory.id}`, patch: { accessory: accessory.id } } : null;
}

const themeName = (id: ThemeId) => THEMES.find((t) => t.id === id)?.name ?? id;

/** El id de la vitrina en la página: la sección del perfil a la que lleva la ruta `#perfil-estilo`. */
const SHOWCASE_ID: ProfileSection = 'estilo';
/** El de la tienda, dentro de la vitrina: adonde lleva el saldo de la barra de arriba (`#perfil-tienda`). */
const SHOP_ID: ProfileSection = 'tienda';

export function Showcase() {
  const { progress, setProgress, tracks, themeShown } = useGame();
  const look = currentLook(progress, tracks);

  // «Nuevo»: lo que ya se tiene y no se había visto al abrir la vitrina. Se calcula una vez, así la marca no se va
  // mientras se mira; lo que se abre o se compra con la vitrina abierta ya se está viendo.
  const earned = earnedKeys(progress);
  const [fresh] = useState(() => {
    const seen = loadSeen();
    return new Set(earned.filter((k) => !seen.has(k)));
  });
  const earnedList = earned.join(' ');
  useEffect(() => {
    saveSeen(new Set([...loadSeen(), ...earnedList.split(' ').filter(Boolean)]));
  }, [earnedList]);

  // Después de comprar, el foco va a la tarjeta de lo comprado: el botón de comprar ya no está, y la tarjeta (recién
  // abierta y puesta) es lo que la compra cambió.
  const tiles = useRef(new Map<ItemKey, HTMLButtonElement>());
  const [focusKey, setFocusKey] = useState<ItemKey | null>(null);
  useEffect(() => {
    if (!focusKey) return;
    tiles.current.get(focusKey)?.focus();
    setFocusKey(null);
  }, [focusKey]);
  const tileRef = (key: ItemKey) => (el: HTMLButtonElement | null) => {
    if (el) tiles.current.set(key, el);
    else tiles.current.delete(key);
  };

  const pick = (patch: Partial<Omit<Look, 'at'>>) => setProgress((p) => setLook(p, patch, tracks, new Date()));

  // El tema que se marca es el que se ve. Mientras baja la capa del elegido, se marca el elegido y dice «Cargando…».
  const shownTheme = themeShown ?? look.theme;
  // La capa del elegido no bajó: lo que se ve es otro (el de por defecto).
  const fallback = themeShown !== null && themeShown !== look.theme ? themeShown : null;

  const temasId = useId();
  const mascotasId = useId();
  const accesoriosId = useId();

  return (
    // Un id estable: «Probarla», en el aviso de un logro, lleva aquí (`#perfil-estilo`, ver focusSection en ui/focus.ts).
    <section className="showcase" id={SHOWCASE_ID} aria-labelledby={`${SHOWCASE_ID}-titulo`}>
      <h2 className="section-title" id={`${SHOWCASE_ID}-titulo`}>
        Tu estilo
      </h2>

      <div className="look-group" role="group" aria-labelledby={temasId}>
        <h3 id={temasId}>Temas</h3>
        <div className="look-grid look-themes">
          {THEMES.map((t) => {
            const key: ItemKey = `theme:${t.id}`;
            const has = owns(progress, t.unlock);
            const worn = has && t.id === shownTheme;
            const lock = has ? null : howToUnlock(t.unlock, progress, tracks);
            return (
              <LookTile
                key={t.id}
                tileRef={tileRef(key)}
                name={t.name}
                art={<SkinArt theme={t.id} />}
                pressed={worn}
                fresh={fresh.has(key)}
                lock={lock}
                state={worn ? (themeShown === null ? 'Cargando…' : 'En uso') : undefined}
                onPick={() => pick({ theme: t.id })}
              />
            );
          })}
        </div>
        <p className="look-status" role="status">
          {fallback ? `No se pudo bajar ${themeName(look.theme)}: se ve ${themeName(fallback)} hasta que recargues la página.` : ''}
        </p>
      </div>

      <div className="look-group" role="group" aria-labelledby={mascotasId}>
        {/* Hoy es una sola, Peuco: el título lo dice en singular. */}
        <h3 id={mascotasId}>{MASCOTS.length === 1 ? 'Mascota' : 'Mascotas'}</h3>
        <div className="look-grid look-mascots">
          {MASCOTS.map((m) => {
            const key: ItemKey = `mascot:${m.id}`;
            const has = owns(progress, m.unlock);
            const worn = has && m.id === look.mascot;
            return (
              <LookTile
                key={m.id}
                tileRef={tileRef(key)}
                name={m.name}
                art={<Mascot mascot={m.id} mood="contento" size={56} />}
                note={MASCOT_DEFS[m.id].tagline}
                pressed={worn}
                fresh={fresh.has(key)}
                lock={has ? null : howToUnlock(m.unlock, progress, tracks)}
                state={worn ? 'En uso' : undefined}
                onPick={() => pick({ mascot: m.id })}
              />
            );
          })}
        </div>
      </div>

      {/* Lo que la mascota puesta lleva encima: uno a la vez, o ninguno. Cada tarjeta la muestra con ese accesorio. */}
      <div className="look-group" role="group" aria-labelledby={accesoriosId}>
        <h3 id={accesoriosId}>Accesorios</h3>
        <div className="look-grid look-accessories">
          <LookTile
            tileRef={tileRef('accessory:ninguno')}
            name="Sin accesorio"
            art={<Mascot mascot={look.mascot} mood="contento" size={56} />}
            pressed={look.accessory === null}
            fresh={false}
            lock={null}
            state={look.accessory === null ? 'En uso' : undefined}
            onPick={() => pick({ accessory: null })}
          />
          {ACCESSORIES.map((a) => {
            const key: ItemKey = `accessory:${a.id}`;
            const has = owns(progress, a.unlock);
            const worn = has && a.id === look.accessory;
            return (
              <LookTile
                key={a.id}
                tileRef={tileRef(key)}
                name={a.name}
                art={<Mascot mascot={look.mascot} mood="contento" size={56} accessory={a.id} />}
                note={ACCESSORY_BLURB[a.id]}
                pressed={worn}
                fresh={fresh.has(key)}
                lock={has ? null : howToUnlock(a.unlock, progress, tracks)}
                state={worn ? 'En uso' : undefined}
                onPick={() => pick({ accessory: a.id })}
              />
            );
          })}
        </div>
      </div>

      <Shop
        onBuy={(item) => {
          // Si ya no alcanza (otra pestaña gastó, o ya es tuyo), no cambia nada.
          const now = new Date();
          if (!buy(progress, item, tracks, now)) return false;
          const target = lookFor(item);
          setProgress((p) => {
            const bought = buy(p, item, tracks, now);
            if (!bought) return p;
            // Lo comprado se pone al tiro.
            return target ? setLook(bought, target.patch, tracks, now) : bought;
          });
          if (target) setFocusKey(target.key);
          return true;
        }}
      />
    </section>
  );
}

interface LookTileProps {
  tileRef: (el: HTMLButtonElement | null) => void;
  name: string;
  /** La vista chica: el tema en miniatura o la mascota con su cara contenta. Decorativa. */
  art: ReactNode;
  /** La frase de presentación (las mascotas). */
  note?: string;
  pressed: boolean;
  fresh: boolean;
  /** Lo que falta: cómo se abre. `null` si ya se tiene. */
  lock: Lock | null;
  /** El estado de lo puesto: «En uso» o «Cargando…». */
  state?: string;
  onPick: () => void;
}

/**
 * Una tarjeta de la vitrina. Lo que se toca es el botón con el nombre (aria-pressed el puesto), que cubre la tarjeta
 * entera: así su nombre es el texto que se ve en él, y lo demás (nuevo, presentación, cómo se abre, el estado) va como
 * su descripción, para que el lector de pantalla diga primero qué es. Lo que falta va deshabilitado y dice con texto
 * cómo se abre, no solo con el candado.
 */
function LookTile({ tileRef, name, art, note, pressed, fresh, lock, state, onPick }: LookTileProps) {
  const id = useId();
  const described = [fresh && `${id}-nuevo`, note && `${id}-nota`, lock && `${id}-reto`, lock?.challenge && `${id}-como`, state && `${id}-estado`]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={`look-tile${pressed ? ' is-worn' : ''}${lock ? ' is-locked' : ''}`}>
      <span className="look-art" aria-hidden="true">{art}</span>
      <span className="look-text">
        <span className="look-head">
          <button
            ref={tileRef}
            type="button"
            className="look-pick"
            aria-pressed={pressed}
            disabled={lock !== null}
            aria-describedby={described || undefined}
            onClick={onPick}
          >
            {name}
          </button>
          {fresh && <span className="look-new" id={`${id}-nuevo`}>Nuevo</span>}
        </span>
        {note && <span className="look-note" id={`${id}-nota`}>{note}</span>}
        {lock && (
          <span className="look-lock" id={`${id}-reto`}>
            <Glyph name="lock" size={16} />
            <span>
              {lock.how}
              {/* «4 de 10» no se corta: un número solo en otro renglón no se entiende. */}
              {lock.count && <>: <span className="look-count">{lock.count}</span></>}
            </span>
          </span>
        )}
        {lock?.challenge && <span className="look-note" id={`${id}-como`}>{lock.challenge}</span>}
        {state && (
          <span className="look-state" id={`${id}-estado`}>
            {state === 'En uso' && <Glyph name="check" size={16} />}
            {state}
          </span>
        )}
      </span>
    </div>
  );
}

/** Lo que se dice de cada artículo de la tienda, junto a su nombre. */
const SHOP_BLURB: Record<ShopItemId, string> = {
  holograma: 'Un tema para toda la app: un panel de instrumentos con brillo cian, esquinas marcadas y línea de escaneo.',
  ...ACCESSORY_BLURB,
};

/** Lo que falta para comprar: «Te falta 1 moneda», «Te faltan 40 monedas». */
const shortBy = (n: number) => `${n === 1 ? 'Te falta' : 'Te faltan'} ${plural(n, 'moneda')}`;

/** «Te quedan 10.» después de pagar. */
function leftAfter(n: number): string {
  if (n === 0) return 'Te quedas sin monedas.';
  return n === 1 ? 'Te queda 1.' : `Te quedan ${n}.`;
}

/**
 * La tienda: el saldo y lo que se vende. Comprar pide confirmación en la página; Esc o «Cancelar» la cierran. `onBuy`
 * compra y dice si se pudo.
 */
function Shop({ onBuy }: { onBuy: (item: ShopItemId) => boolean }) {
  const { progress, tracks } = useGame();
  const balance = coinBalance(progress, tracks);
  const wornMascot = currentLook(progress, tracks).mascot;
  const [asking, setAsking] = useState<ShopItemId | null>(null);
  // El botón «Comprar» de cada artículo: al cancelar, el foco vuelve ahí.
  const buyButtons = useRef(new Map<ShopItemId, HTMLButtonElement>());
  const headingId = useId();
  const questionId = useId();

  const cancel = () => {
    if (asking) buyButtons.current.get(asking)?.focus();
    setAsking(null);
  };

  const items = Object.entries(SHOP_ITEMS) as [ShopItemId, (typeof SHOP_ITEMS)[ShopItemId]][];
  const asked = asking ? SHOP_ITEMS[asking] : null;

  return (
    // Un id estable: el saldo de la barra de arriba lleva aquí (`#perfil-tienda`, ver focusSection en ui/focus.ts).
    <div className="look-group" role="group" id={SHOP_ID} aria-labelledby={headingId}>
      <h3 id={headingId}>Tienda</h3>
      <div className="card shop">
        <p className="shop-balance">
          Tienes <strong>{balance}</strong> {balance === 1 ? 'moneda' : 'monedas'}.
        </p>
        <p className="muted small">
          Se ganan jugando: 1 por cada estrella, {COINS_PER_QUEST} por cada misión del día y {COINS_PER_GRADE} por cada
          grado de medalla.
        </p>
        <ul className="shop-list">
          {items.map(([id, item]) => {
            const owned = !!progress.purchases?.[id];
            const theme = THEMES.find((t) => t.unlock.by === 'shop' && t.unlock.item === id);
            const accessory = ACCESSORIES.find((a) => a.unlock.by === 'shop' && a.unlock.item === id);
            return (
              <li key={id} className="shop-item">
                {theme && (
                  <span className="shop-art" aria-hidden="true">
                    <SkinArt theme={theme.id} />
                  </span>
                )}
                {/* Un accesorio se muestra puesto en la mascota de quien juega. */}
                {accessory && (
                  <span className="shop-art is-accessory" aria-hidden="true">
                    <Mascot mascot={wornMascot} mood="contento" size={56} accessory={accessory.id} />
                  </span>
                )}
                <span className="shop-info">
                  <strong className="shop-name">{item.name}</strong>
                  <span className="muted small">{SHOP_BLURB[id]}</span>
                </span>
                {owned ? (
                  <span className="shop-owned">
                    <Glyph name="check" size={18} />
                    Ya es tuyo
                  </span>
                ) : balance >= item.price ? (
                  <button
                    ref={(el) => {
                      if (el) buyButtons.current.set(id, el);
                      else buyButtons.current.delete(id);
                    }}
                    className="btn primary shop-buy"
                    type="button"
                    onClick={() => setAsking(id)}
                  >
                    {plural(item.price, 'moneda')} · Comprar<span className="sr-only"> {item.name}</span>
                  </button>
                ) : (
                  // Sin saldo, el botón dice cuánto falta en vez de comprar.
                  <button className="shop-short" type="button" disabled>
                    {shortBy(item.price - balance)}
                    <span className="sr-only"> para {item.name}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {asking && asked && (
          <div
            className="confirm-bar shop-confirm"
            role="alertdialog"
            aria-label={`Comprar ${asked.name}`}
            aria-describedby={questionId}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
              }
            }}
          >
            <span id={questionId}>{`¿Comprar ${asked.name} por ${plural(asked.price, 'moneda')}? ${leftAfter(balance - asked.price)}`}</span>
            <span className="confirm-actions">
              {/* Lo seguro primero y con el foco: la compra no se deshace. */}
              <button className="btn ghost" type="button" autoFocus onClick={cancel}>Cancelar</button>
              <button
                className="btn primary"
                type="button"
                onClick={() => {
                  if (onBuy(asking)) setAsking(null);
                  else cancel();
                }}
              >
                Comprar
              </button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── La miniatura de cada tema ─────────────────────────────────────────────────
// Un panel con su título, una línea, un botón y el detalle propio del tema, en sus colores. No puede usar los tokens
// de la capa: la capa de un tema se baja solo si está puesto. Por eso lleva los colores escritos, claro y oscuro, y
// elige con light-dark() según el modo de la página (cada capa declara su color-scheme). Una prueba compara estos
// colores con los de cada capa (Showcase.test.tsx): el nombre de cada uno es el de su token (bgGlow es --bg-glow).

type Pair = [light: string, dark: string];
type ArtColor =
  | 'bg' | 'panel' | 'border' | 'text' | 'muted' | 'accent' | 'accentFill'
  | 'accentSoft' | 'marker' | 'special' | 'bgGlow' | 'corner' | 'nebula' | 'star' | 'rivet'
  | 'aurora1' | 'aurora2' | 'aurora3' | 'glassEdge' | 'glassShine';

export const SKIN_ART: Record<ThemeId, Partial<Record<ArtColor, Pair>>> = {
  atlas: {
    bg: ['#f5f5fc', '#111225'],
    panel: ['#ffffff', '#1b1d34'],
    border: ['#dad9ee', '#363958'],
    text: ['#202043', '#f6f5ff'],
    muted: ['#515476', '#babddd'],
    accentFill: ['#4e32c1', '#b7a8ff'],
    accentSoft: ['#ebe5ff', '#332656'],
  },
  papel: {
    bg: ['#f7f2e8', '#171512'],
    panel: ['#fffdf8', '#211e1a'],
    border: ['#e2d8c5', '#3a342c'],
    text: ['#22201b', '#f2ebdf'],
    muted: ['#665d4f', '#b3a896'],
    accentFill: ['#2350c8', '#3c68e3'],
    marker: ['#ffd43b', '#ffd43b'],
  },
  holograma: {
    bg: ['#e9f1f5', '#04070d'],
    panel: ['rgb(249 252 253 / 92%)', 'rgb(10 22 34 / 84%)'],
    border: ['#bfd3dd', '#1d4b63'],
    text: ['#06293a', '#dcf6ff'],
    muted: ['#3d5c6c', '#8fb6c9'],
    accent: ['#00758c', '#3ee6ff'],
    accentFill: ['#00758c', '#3ee6ff'],
    corner: ['#00758c', '#3ee6ff'],
    bgGlow: ['#cfe7f1', '#0b2a3d'],
  },
  mision: {
    bg: ['#f4f3fb', '#080817'],
    panel: ['#ffffff', '#12122b'],
    border: ['#dcdaf0', '#2a2a55'],
    text: ['#14132e', '#f4f2ff'],
    muted: ['#4f4c75', '#a9a7cf'],
    accentFill: ['#ff8a3d', '#ff8a3d'],
    special: ['#6c4fd6', '#b69cff'],
    nebula: ['#e3dbf8', '#2a1550'],
    star: ['rgb(20 19 46 / 22%)', 'rgb(255 255 255 / 70%)'],
    rivet: ['#c9c6e3', '#3d3d78'],
  },
  cristal: {
    bg: ['#eef3f7', '#0a121b'],
    panel: ['rgb(255 255 255 / 60%)', 'rgb(18 28 38 / 62%)'],
    text: ['#0d1a24', '#edf3f8'],
    muted: ['#4c5d6b', '#a2b2c0'],
    accentFill: ['#0d1a24', '#edf3f8'],
    aurora1: ['#c3f4e7', '#0c3d3a'],
    aurora2: ['#cee5fc', '#10294d'],
    aurora3: ['#f8ded4', '#3f2230'],
    glassEdge: ['rgb(255 255 255 / 85%)', 'rgb(255 255 255 / 12%)'],
    glassShine: ['rgb(255 255 255 / 100%)', 'rgb(255 255 255 / 24%)'],
  },
};

/**
 * Los colores de una pieza de la miniatura, como atributos y como estilo: el estilo elige con light-dark(); los
 * atributos (el claro) quedan para un navegador que no conoce light-dark().
 */
function paint(colors: Partial<Record<ArtColor, Pair>>, roles: Partial<Record<'fill' | 'stroke' | 'stopColor', ArtColor>>) {
  const attributes: Record<string, string> = {};
  const style: Record<string, string> = {};
  for (const [prop, key] of Object.entries(roles)) {
    const [light, dark] = colors[key] ?? ['transparent', 'transparent'];
    attributes[prop] = light;
    style[prop] = `light-dark(${light}, ${dark})`;
  }
  return { ...attributes, style: style as CSSProperties };
}

/** La miniatura de un tema (decorativa). */
export function SkinArt({ theme }: { theme: ThemeId }) {
  const c = SKIN_ART[theme];
  const fill = (k: ArtColor, line?: ArtColor) => paint(c, line ? { fill: k, stroke: line } : { fill: k });
  const stroke = (k: ArtColor) => paint(c, { stroke: k });
  const stop = (k: ArtColor) => paint(c, { stopColor: k });
  // Los degradados necesitan un id propio por miniatura (Holograma sale dos veces: en Temas y en la tienda).
  const gid = `art${useId().replace(/[^\w-]/g, '')}`;
  const glow = (id: string, k: ArtColor, cx: string, cy: string, r: string) => (
    <radialGradient id={`${gid}-${id}`} cx={cx} cy={cy} r={r}>
      <stop offset="0" {...stop(k)} />
      <stop offset="1" {...stop(k)} stopOpacity="0" />
    </radialGradient>
  );
  const lines = (step: number) =>
    Array.from({ length: Math.floor(160 / step) }, (_, i) => `M${(i + 1) * step} 0V96`).join('') +
    Array.from({ length: Math.floor(96 / step) }, (_, i) => `M0 ${(i + 1) * step}H160`).join('');

  return (
    <svg className="skin-art" viewBox="0 0 160 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="160" height="96" {...fill('bg')} />
      {theme === 'atlas' && (
        <>
          <rect width="36" height="96" {...fill('panel', 'border')} />
          <rect x="8" y="13" width="20" height="14" rx="4" {...fill('accentFill')} />
          <path d="M10 39h16M10 49h16M10 59h16" {...stroke('muted')} strokeWidth="2" strokeLinecap="round" />
          <rect x="45" y="13" width="105" height="42" rx="8" {...fill('accentSoft')} />
          <path d="M54 24h45M54 31h30" {...stroke('text')} strokeWidth="3" strokeLinecap="round" />
          <rect x="54" y="39" width="27" height="8" rx="4" {...fill('accentFill')} />
          {[45, 81, 117].map((x) => (
            <rect key={x} x={x} y="64" width="33" height="22" rx="4" {...fill('panel', 'border')} />
          ))}
        </>
      )}
      {theme === 'papel' && (
        <>
          {/* La cuadrícula del cuaderno, la hoja con su esquina doblada, el resaltador y el canto del botón. */}
          <path d={lines(12)} {...stroke('text')} strokeOpacity="0.08" strokeWidth="0.8" />
          <path d="M18 27a7 7 0 0 1 7-7h105l12 12v39a7 7 0 0 1-7 7H25a7 7 0 0 1-7-7z" {...fill('panel', 'border')} strokeWidth="1.2" />
          <path d="M130 20v12h12z" {...fill('border')} />
          <rect x="27" y="32" width="50" height="9" rx="2" {...fill('marker')} fillOpacity="0.75" />
          <rect x="30" y="33" width="58" height="7" rx="3.5" {...fill('text')} />
          <rect x="30" y="47" width="86" height="4" rx="2" {...fill('muted')} />
          <rect x="30" y="59" width="42" height="12" rx="4" {...fill('text')} fillOpacity="0.35" />
          <rect x="30" y="57" width="42" height="12" rx="4" {...fill('accentFill')} />
        </>
      )}
      {theme === 'holograma' && (
        <>
          {/* El resplandor de arriba, la grilla, el panel de esquinas cortadas con sus marcas y la línea de escaneo. */}
          <defs>{glow('glow', 'bgGlow', '85%', '-10%', '95%')}</defs>
          <rect width="160" height="96" fill={`url(#${gid}-glow)`} />
          <path d={lines(16)} {...stroke('accent')} strokeOpacity="0.1" strokeWidth="0.8" />
          <path d="M24 20h118v52l-6 6H18V26z" {...fill('panel', 'border')} strokeWidth="1" />
          <path d="M18 31V20h11M142 67v11h-11" fill="none" {...stroke('corner')} strokeWidth="2" />
          <rect x="30" y="33" width="5" height="5" {...fill('accent')} />
          <rect x="39" y="33" width="52" height="5" {...fill('text')} />
          <rect x="30" y="46" width="86" height="3" {...fill('muted')} />
          <rect x="18" y="53" width="124" height="1" {...fill('accent')} fillOpacity="0.45" />
          <path d="M33 58h39v9l-3 3H30v-9z" {...fill('accentFill')} />
        </>
      )}
      {theme === 'mision' && (
        <>
          {/* Una nebulosa, estrellas, un planeta con su anillo y el panel de la nave con sus dos remaches. */}
          <defs>{glow('nebula', 'nebula', '15%', '100%', '70%')}</defs>
          <rect width="160" height="96" fill={`url(#${gid}-nebula)`} />
          {[[10, 10], [52, 8], [88, 13], [118, 6], [8, 52], [150, 44], [12, 86], [64, 90], [104, 88], [152, 84]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.2 : 0.8} {...fill('star')} />
          ))}
          <circle cx="146" cy="14" r="6" {...fill('special')} />
          <ellipse cx="146" cy="14" rx="10" ry="3" fill="none" {...stroke('special')} strokeWidth="1.2" transform="rotate(-18 146 14)" />
          <rect x="18" y="22" width="124" height="56" rx="9" {...fill('panel', 'border')} strokeWidth="1.2" />
          <circle cx="25" cy="29" r="1.8" {...fill('rivet')} />
          <circle cx="135" cy="29" r="1.8" {...fill('rivet')} />
          <rect x="30" y="35" width="56" height="6" rx="1.5" {...fill('text')} />
          <rect x="30" y="48" width="86" height="4" rx="2" {...fill('muted')} />
          <rect x="30" y="59" width="42" height="11" rx="5" {...fill('accentFill')} />
        </>
      )}
      {theme === 'cristal' && (
        <>
          {/* La aurora detrás y un panel de vidrio con su canto de luz arriba. */}
          <defs>
            {glow('a1', 'aurora1', '15%', '20%', '55%')}
            {glow('a2', 'aurora2', '85%', '15%', '60%')}
            {glow('a3', 'aurora3', '70%', '95%', '55%')}
          </defs>
          <rect width="160" height="96" fill={`url(#${gid}-a1)`} />
          <rect width="160" height="96" fill={`url(#${gid}-a2)`} />
          <rect width="160" height="96" fill={`url(#${gid}-a3)`} />
          <rect x="18" y="20" width="124" height="58" rx="12" {...fill('panel', 'glassEdge')} strokeWidth="1.2" />
          <path d="M30 20.6h100" {...stroke('glassShine')} strokeWidth="1.2" strokeLinecap="round" />
          <rect x="30" y="33" width="58" height="7" rx="3.5" {...fill('text')} />
          <rect x="30" y="47" width="86" height="4" rx="2" {...fill('muted')} />
          <rect x="30" y="58" width="44" height="12" rx="6" {...fill('accentFill')} />
        </>
      )}
    </svg>
  );
}
