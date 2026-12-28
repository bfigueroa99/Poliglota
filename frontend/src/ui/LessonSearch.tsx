// El buscador de lecciones (issue #239): en la barra de arriba, o con «/» desde cualquier pantalla que la tenga. Busca
// en todas las lecciones (content/search.ts) y cada resultado lleva a la guía del mundo, abierta en ese nivel.
//
// Es un combobox con su lista (el patrón de WAI-ARIA): el foco se queda en el campo, las flechas mueven la opción
// activa (aria-activedescendant), Enter la abre y Esc cierra. Cuántos niveles hay lo dice una región de estado.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { loadSearchIndex, searchLessons, type SearchIndex } from '../content/search';
import { hrefFor, navigate, useGame } from '../state';
import { focusSection, guideLevelSection } from './focus';
import { Glyph } from './Icons';

/** Los resultados que se muestran como mucho: el estado dice cuántos hay en total. */
export const SHOWN_RESULTS = 30;

// El índice se baja una vez, la primera vez que se abre el buscador (queda en un archivo aparte del paquete).
let indexPromise: Promise<SearchIndex> | null = null;
function loadIndex(): Promise<SearchIndex> {
  indexPromise ??= import('virtual:poliglota-search').then((m) => loadSearchIndex(m.default));
  // Si falló (sin red, con una versión vieja en caché), la próxima vez se intenta de nuevo.
  indexPromise.catch(() => (indexPromise = null));
  return indexPromise;
}

/** Lo que tarda el estado en decir cuántos niveles hay, desde la última tecla. */
export const STATUS_DELAY_MS = 400;

/** El valor, `ms` después de que dejó de cambiar. */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/** Que una tecla se esté escribiendo en un campo: ahí «/» es una barra, no el atajo del buscador. */
function typingIn(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select') !== null);
}

export function LessonSearch() {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || typingIn(e.target)) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };

  return (
    <>
      <button
        ref={opener}
        className="search-open"
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="/"
        aria-label="Buscar en las lecciones"
        title="Buscar en las lecciones (/)"
        onClick={() => setOpen(true)}
      >
        <Glyph name="search" size={20} />
        <span className="search-open-label">Buscar</span>
        <kbd className="search-open-key">/</kbd>
      </button>
      {open && createPortal(<SearchDialog onClose={close} />, document.body)}
    </>
  );
}

interface Result {
  key: string;
  href: string;
  title: string;
  track: string;
  where: string;
  route: { trackId: string; worldIndex: number; levelId: string };
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const { tracks } = useGame();
  const [index, setIndex] = useState<SearchIndex | 'error' | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    let alive = true;
    loadIndex().then(
      (loaded) => alive && setIndex(loaded),
      () => alive && setIndex('error'),
    );
    return () => {
      alive = false;
    };
  }, []);

  // Los niveles de las pistas que tiene la app: con contenido del servidor, un nivel del índice que ya no está no
  // aparece, y el mundo es el de la pista de verdad.
  const levels = useMemo(() => {
    const byKey = new Map<string, Omit<Result, 'key' | 'href'>>();
    for (const track of tracks) {
      track.worlds.forEach((world, worldIndex) => {
        for (const level of world.levels) {
          byKey.set(`${track.id}/${level.id}`, {
            title: level.title,
            track: track.name,
            where: `${track.name} · Mundo ${worldIndex + 1}: ${world.title}`,
            route: { trackId: track.id, worldIndex, levelId: level.id },
          });
        }
      });
    }
    return byKey;
  }, [tracks]);

  const results = useMemo<Result[]>(() => {
    if (!index || index === 'error') return [];
    const found = searchLessons(index, query, (l) => levels.get(`${l.trackId}/${l.levelId}`) ?? { title: '', track: '' });
    return found.flatMap((l) => {
      const key = `${l.trackId}/${l.levelId}`;
      const level = levels.get(key);
      return level ? [{ key, href: hrefFor({ name: 'guide', ...level.route }), ...level }] : [];
    });
  }, [index, query, levels]);

  const shown = results.slice(0, SHOWN_RESULTS);
  const current = Math.min(active, shown.length - 1);

  const open = (r: Result) => {
    const already = window.location.hash === r.href;
    onClose();
    navigate({ name: 'guide', ...r.route });
    // Si ya se estaba ahí, la dirección no cambia y App no mueve el foco: se lleva a la lección igual.
    if (already) window.requestAnimationFrame(() => focusSection(guideLevelSection(r.route.levelId)));
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (shown.length === 0) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + shown.length) % shown.length);
    } else if (e.key === 'Enter' && shown[current]) {
      e.preventDefault();
      open(shown[current]);
    }
  };

  // Esc cierra desde cualquier parte del diálogo; Tab no sale de él (es modal).
  const onDialogKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusable = [...(dialog.current?.querySelectorAll<HTMLElement>('input, button') ?? [])];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const status =
    index === null
      ? 'Cargando el buscador…'
      : index === 'error'
        ? 'No se pudo cargar el buscador. Revisa la conexión y vuelve a abrirlo.'
        : query.trim() === ''
          ? ''
          : results.length === 0
            ? `Ningún nivel nombra «${query.trim()}».`
            : `${results.length} ${results.length === 1 ? 'nivel' : 'niveles'}${results.length > shown.length ? `; se muestran los primeros ${shown.length}` : ''}.`;

  // La región de estado se actualiza cuando se deja de escribir: si no, el lector anunciaría una cifra por tecla.
  const announced = useDebounced(status, STATUS_DELAY_MS);

  const listId = `${id}-resultados`;
  const optionId = (i: number) => `${id}-opcion-${i}`;

  return (
    <div className="search-dialog" onKeyDown={onDialogKey} onMouseDown={(e) => {
        // Un clic en el velo cierra. Sin preventDefault, el navegador dejaría el foco en el <body> después de que onClose
        // lo devolvió al botón de la barra.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}>
      <div ref={dialog} className="search-dialog-inner card" role="dialog" aria-modal="true" aria-labelledby={`${id}-titulo`}>
        <div className="search-dialog-head">
          <h2 id={`${id}-titulo`}>Buscar en las lecciones</h2>
          <button className="btn ghost" type="button" onClick={onClose}>Cerrar</button>
        </div>
        <label className="search-field-label" htmlFor={`${id}-campo`}>Una palabra o un comando</label>
        <input
          id={`${id}-campo`}
          className="search-field"
          type="search"
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown.length > 0 ? optionId(current) : undefined}
          aria-describedby={`${id}-ayuda`}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onInputKey}
        />
        <p id={`${id}-ayuda`} className="muted search-help">
          Por ejemplo <code>ciw</code>, <code>:s</code> o «closure». Las flechas recorren los resultados y Enter abre la guía en ese nivel.
        </p>
        <p className="search-status" role="status">{announced}</p>
        <ul id={listId} className="search-results" role="listbox" aria-label="Niveles encontrados">
          {shown.map((r, i) => (
            <li
              key={r.key}
              id={optionId(i)}
              role="option"
              aria-selected={i === current}
              onMouseMove={() => i !== current && setActive(i)}
              onClick={() => open(r)}
            >
              <span className="search-result-title">{r.title}</span>
              <span className="search-result-where">{r.where}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
