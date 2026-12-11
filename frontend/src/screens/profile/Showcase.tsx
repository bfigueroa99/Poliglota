// La vitrina del perfil («Tu estilo»): la mascota y sus accesorios, cada uno en su tarjeta, y la tienda. La tarjeta dice
// su estado con texto: lo puesto («En uso»), lo que falta (el reto y cuánto falta), lo recién abierto («Nuevo», la
// primera vez que se ve). Elegir es un toque; comprar pide confirmación, porque no se deshace. El tema no se elige:
// hay uno solo, Atlas (docs/DISEÑO.md).

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { buy, COINS_PER_GRADE, COINS_PER_QUEST, coinBalance, SHOP_ITEMS, type ShopItemId } from '../../core/coins';
import { ACCESSORIES, currentLook, MASCOTS, owns, setLook, type Look, type Unlock } from '../../core/cosmetics';
import { ACHIEVEMENTS, type Progress } from '../../core/game';
import { loadSeen, saveSeen } from '../../core/storage';
import type { TrackLike } from '../../core/types';
import { useGame, type ProfileSection } from '../../state';
import { ACCESSORY_BLURB } from '../../ui/accessories';
import { Glyph } from '../../ui/Icons';
import { Mascot } from '../../ui/Mascot';
import { MASCOT_DEFS } from '../../ui/mascots';
import { plural } from '../../ui/plural';

/** La clave de algo de la vitrina en lo ya visto: `mascot:peuco`, `accessory:gorro`. */
type ItemKey = `${'mascot' | 'accessory'}:${string}`;

/** Lo que no viene de entrada y el jugador ya tiene: lo que puede llevar «Nuevo». */
function earnedKeys(p: Progress): ItemKey[] {
  return [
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

/** Qué pone una compra: la mascota o el accesorio que se abre con ese artículo. */
function lookFor(item: ShopItemId): { key: ItemKey; patch: Partial<Omit<Look, 'at'>> } | null {
  const mascot = MASCOTS.find((m) => m.unlock.by === 'shop' && m.unlock.item === item);
  if (mascot) return { key: `mascot:${mascot.id}`, patch: { mascot: mascot.id } };
  const accessory = ACCESSORIES.find((a) => a.unlock.by === 'shop' && a.unlock.item === item);
  return accessory ? { key: `accessory:${accessory.id}`, patch: { accessory: accessory.id } } : null;
}

/** El id de la vitrina en la página: la sección del perfil a la que lleva la ruta `#perfil-estilo`. */
const SHOWCASE_ID: ProfileSection = 'estilo';
/** El de la tienda, dentro de la vitrina: adonde lleva el saldo de la barra de arriba (`#perfil-tienda`). */
const SHOP_ID: ProfileSection = 'tienda';

export function Showcase() {
  const { progress, setProgress, tracks } = useGame();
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

  const mascotasId = useId();
  const accesoriosId = useId();

  return (
    // Un id estable: la ruta `#perfil-estilo` lleva aquí (ver focusSection en ui/focus.ts), y también «Probarla», en el
    // aviso de un logro que abra una mascota (hoy ninguno).
    <section className="showcase" id={SHOWCASE_ID} aria-labelledby={`${SHOWCASE_ID}-titulo`}>
      <h2 className="section-title" id={`${SHOWCASE_ID}-titulo`}>
        Tu estilo
      </h2>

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
  /** La vista chica: la mascota con su cara contenta, o con el accesorio puesto. Decorativa. */
  art: ReactNode;
  /** La frase de presentación (las mascotas). */
  note?: string;
  pressed: boolean;
  fresh: boolean;
  /** Lo que falta: cómo se abre. `null` si ya se tiene. */
  lock: Lock | null;
  /** El estado de lo puesto: «En uso». */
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
// Hoy la tienda vende accesorios para la mascota: cada artículo se describe como su accesorio.
const SHOP_BLURB: Record<ShopItemId, string> = ACCESSORY_BLURB;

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
            const accessory = ACCESSORIES.find((a) => a.unlock.by === 'shop' && a.unlock.item === id);
            return (
              <li key={id} className="shop-item">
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
