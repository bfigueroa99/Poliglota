// El editor Vim en pantalla: dibuja el buffer del motor (`engine.ts`) y le pasa las teclas.
// Captura el teclado con un textarea invisible encima del buffer: en el celular, tocarlo abre el teclado.

import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Pos } from '../core/types';
import { Vim, type Mode } from './engine';
import { formatKey, keyFromEvent } from './keys';
import { blockSlice, cellsAt, showControl, widthAt } from './text';

/** Una casilla del buffer con una clase más para dibujarla distinto. */
export interface CellMark {
  pos: Pos;
  className: string;
}

export interface VimEditorProps {
  start: string;
  cursor?: Pos;
  /** Dónde tiene que quedar el cursor: se marca en el buffer. */
  targetCursor?: Pos;
  /** Decide si una tecla se acepta; si no, se muestra `blockedMessage` y la tecla no cuenta. */
  accept?: (vim: Vim, key: string) => boolean;
  blockedMessage?: string;
  locked?: boolean;
  /** Cambiarlo reinicia el buffer. */
  resetToken?: number;
  onKey?: (vim: Vim) => void;
  autoFocus?: boolean;
  par?: number;
  label?: string;
  /** Algo para mostrar a la derecha de la barra de estado. */
  extra?: ReactNode;
  /** Para lectores de pantalla: qué hay que lograr (la meta del reto). */
  description?: string;
  /** Avisa cuando se rechaza una tecla (para destacar qué teclas valen). */
  onReject?: () => void;
  /**
   * Las teclas de la fila táctil. Con un reto que solo acepta algunas, son esas: entonces el teclado del
   * celular no hace falta y no se abre.
   */
  touchKeys?: string[];
  /**
   * La barra guarda el lugar de las dos invitaciones (con foco y sin él) para no cambiar de alto al perder el foco. Solo
   * donde hay un botón bajo el editor que se toca con el foco adentro y apuro: la ronda contra el reloj (#223). En las
   * demás pantallas sería una franja vacía en el teléfono.
   */
  steadyHint?: boolean;
  /**
   * Casillas para dibujar distinto, cada una con su clase (las paredes y las monedas de un laberinto, por ejemplo).
   * Solo cambia el dibujo: el texto, el cursor y lo que oye un lector de pantalla quedan igual.
   */
  marks?: CellMark[];
}

/** Las teclas con Ctrl que el editor entiende; las demás (Ctrl+L, Ctrl+F…) se dejan al navegador. */
const SUPPORTED_CTRL = new Set(['C-r', 'C-a', 'C-x', 'C-w', 'C-u', 'C-c', 'C-v', 'C-o', 'C-i', 'C-j']);

/** Las que solo son de Vim en la línea de comandos: el principio, el final y la línea anterior del historial. */
const CMDLINE_CTRL = new Set(['C-b', 'C-e', 'C-p']);

/**
 * Las que solo son de Vim escribiendo: la sangría y copiar de la línea de al lado. Ctrl+t no llega nunca desde una
 * pestaña (el navegador abre otra), pero sí con la app instalada.
 */
const TYPING_CTRL = new Set(['C-t', 'C-d', 'C-e', 'C-y']);

/** Si una tecla con Ctrl es de Vim en este modo. */
const takesCtrl = (key: string, mode: Mode) =>
  SUPPORTED_CTRL.has(key) || (mode === 'cmdline' && CMDLINE_CTRL.has(key)) || (typing(mode) && TYPING_CTRL.has(key));

/** Escribiendo texto (insertar o reemplazar): ahí Tab es de Vim y cada tecla cambia la línea. */
const typing = (mode: Mode) => mode === 'insert' || mode === 'replace';

const charName = (ch: string | undefined) => (ch === undefined ? 'fin de línea' : ch === ' ' ? 'espacio' : `«${showControl(ch)}»`);

/**
 * El nombre del modo en la barra. Tras `<C-o>`, entre paréntesis el modo al que se vuelve (Vim muestra `-- (insert)
 * --`): se está en normal, pero solo para un comando.
 */
function modeLabel(vim: Vim): string {
  const back = vim.mode === 'normal' ? vim.restartMode : null;
  return back ? `(${MODE_LABEL[back]})` : MODE_LABEL[vim.mode];
}

/**
 * El modo como lo oye un lector de pantalla. Los paréntesis no se leen: «(INSERTAR)» sonaría igual que «INSERTAR», así
 * que tras `<C-o>` se dice qué pasa.
 */
function modeSpoken(vim: Vim): string {
  const back = vim.mode === 'normal' ? vim.restartMode : null;
  return back ? `normal por un comando; vuelve a ${MODE_LABEL[back]}` : MODE_LABEL[vim.mode];
}

export const MODE_LABEL: Record<Mode, string> = {
  normal: 'NORMAL',
  insert: 'INSERTAR',
  replace: 'REEMPLAZAR',
  visual: 'VISUAL',
  'visual-line': 'V-LÍNEA',
  'visual-block': 'V-BLOQUE',
  cmdline: 'COMANDO',
};

const TOUCH_KEYS: { key: string; label: string }[] = [
  { key: 'Esc', label: 'Esc' },
  { key: 'C-r', label: 'Ctrl+r' },
  { key: ':', label: ':' },
  { key: '/', label: '/' },
  { key: '0', label: '0' },
  { key: '$', label: '$' },
  { key: '^', label: '^' },
  { key: 'CR', label: '↵' },
];

export function VimEditor(props: VimEditorProps) {
  const { start, cursor, targetCursor, accept, blockedMessage, locked, resetToken, onKey, autoFocus, par, label, extra, description, onReject, touchKeys, marks, steadyHint } = props;
  const vimRef = useRef<Vim>(new Vim(start, cursor));
  const [tick, setTick] = useState(0);
  const bufferRef = useRef<HTMLDivElement>(null);
  // Si alguna tecla se apretó aquí desde que el editor tiene el foco. Una repetición sin eso es de una tecla que se
  // apretó en otra parte y sigue abajo (el Enter de «Siguiente reto», que lleva el foco a este editor): no se escribe.
  const pressedHere = useRef(false);
  const [warn, setWarn] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const warnTimer = useRef<number | undefined>(undefined);
  // Lo que oye un lector de pantalla después de cada tecla: el modo si cambió, la línea si se cambió de línea,
  // o la columna y el carácter bajo el cursor.
  const [announce, setAnnounce] = useState('');
  const annTimer = useRef<number | undefined>(undefined);
  const prev = useRef({ mode: MODE_LABEL.normal, row: -1, col: -1, text: '', cmdline: '' });
  const descId = useId();
  // Las marcas por fila: una línea sin marcas recibe `undefined` y no se vuelve a dibujar por ellas.
  const marksByRow = useMemo(() => {
    if (!marks?.length) return undefined;
    const rows = new Map<number, Map<number, string>>();
    for (const { pos, className } of marks) {
      const row = rows.get(pos[0]) ?? new Map<number, string>();
      row.set(pos[1], row.has(pos[1]) ? `${row.get(pos[1])} ${className}` : className);
      rows.set(pos[0], row);
    }
    return rows;
  }, [marks]);

  useEffect(() => {
    vimRef.current = new Vim(start, cursor);
    setWarn('');
    setTick((t) => t + 1);
    // `cursor` es un arreglo nuevo en cada render: se reinicia por contenido, no por identidad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, cursor?.[0], cursor?.[1], resetToken]);

  // En el mismo commit que muestra el editor (no en un useEffect): el cuadro con que App enfoca el título al cambiar
  // de pantalla (ui/focus.ts) puede llegar antes de los efectos pasivos, y el foco pasaría por el título.
  useLayoutEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus, resetToken]);

  useEffect(
    () => () => {
      window.clearTimeout(warnTimer.current);
      window.clearTimeout(annTimer.current);
    },
    [],
  );

  const scheduleAnnouncement = useCallback(() => {
    window.clearTimeout(annTimer.current);
    annTimer.current = window.setTimeout(() => {
      const vim = vimRef.current;
      const p = prev.current;
      const [r, c] = vim.cursor;
      const line = vim.lines[r];
      const parts: string[] = [];
      const label = modeSpoken(vim);
      if (label !== p.mode) parts.push(`Modo ${label}`);
      if (vim.mode === 'cmdline') {
        const under = vim.cmdline.slice(vim.cmdlineAt);
        const at = under ? `, cursor en ${charName([...under][0])}` : vim.cmdline === p.cmdline ? ', cursor al final' : '';
        parts.push(vim.cmdlineRegPending ? 'Falta el nombre del registro' : `Comando: ${showControl(vim.cmdline)}${at}`);
      }
      else if (r !== p.row || (vim.text !== p.text && !typing(vim.mode))) parts.push(`Línea ${r + 1}: ${showControl(line) || 'vacía'}`);
      else if (c !== p.col && !typing(vim.mode)) parts.push(`Columna ${c + 1}: ${charName(line[c])}`);
      if (vim.message) parts.push(vim.message);
      prev.current = { mode: label, row: r, col: c, text: vim.text, cmdline: vim.cmdline };
      if (parts.length) setAnnounce(parts.join('. '));
    }, 150);
  }, []);

  const feedKey = useCallback(
    (key: string) => {
      if (locked) return;
      const vim = vimRef.current;
      if (accept && !accept(vim, key)) {
        onReject?.();
        setWarn(blockedMessage ?? 'Esa tecla no vale en este reto');
        window.clearTimeout(warnTimer.current);
        warnTimer.current = window.setTimeout(() => setWarn(''), 1800);
        return;
      }
      vim.feed(key);
      setTick((t) => t + 1);
      scheduleAnnouncement();
      onKey?.(vim);
    },
    [locked, accept, blockedMessage, onKey, scheduleAnnouncement, onReject],
  );

  // El buffer puede ser más ancho que la pantalla: tras cada tecla, el cursor queda a la vista.
  useLayoutEffect(() => {
    bufferRef.current?.querySelector('.cur, .cur-bar')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tick]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.key === 'Unidentified' || e.key === 'Process') return;
    if (e.repeat && !pressedHere.current) {
      e.preventDefault();
      return;
    }
    if (!e.repeat) pressedHere.current = true;
    const key = keyFromEvent(e);
    if (key === null) return;
    // Fuera de los modos insertar y reemplazar, Tab no es de Vim: se deja pasar para poder salir del editor con el teclado.
    // Para volver a adelantar en los saltos está Ctrl+i, que en un Vim de verdad es la misma tecla.
    if (key === 'Tab' && !typing(vimRef.current.mode)) return;
    if (key.startsWith('C-') && !takesCtrl(key, vimRef.current.mode)) return;
    // Ctrl+v escribiendo texto o un comando sigue siendo pegar: el bloque visual se abre desde normal o visual.
    if (key === 'C-v' && (typing(vimRef.current.mode) || vimRef.current.mode === 'cmdline')) return;
    // Ctrl+o es de Vim escribiendo (un comando de normal y se vuelve a escribir) y en normal o visual (vuelve por los
    // saltos); en la línea de comandos, del navegador. Ctrl+i, solo en normal o visual.
    if (key === 'C-o' && vimRef.current.mode === 'cmdline') return;
    // Con Shift son del navegador (los marcadores, el historial y las herramientas de desarrollo).
    if (e.ctrlKey && e.shiftKey && /^[bdehijmopty]$/i.test(e.key)) return;
    if (key === 'C-i' && (typing(vimRef.current.mode) || vimRef.current.mode === 'cmdline')) return;
    e.preventDefault();
    feedKey(key);
  };

  // Teclados virtuales que no informan la tecla en keydown: se lee lo que escribieron.
  const onInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const text = el.value;
    el.value = '';
    for (const ch of text) feedKey(ch === '\n' ? 'CR' : ch);
  };

  const vim = vimRef.current;
  const sel = vim.selection;
  const [cr, cc] = vim.cursor;
  const showCursor = vim.mode !== 'cmdline';
  const pending = vim.pendingKeys.map(formatKey).join('');
  // En una pantalla táctil no hay Tab que pulsar: ahí la barra no lo menciona (la descripción para lectores sí), y
  // la invitación a escribir es corta, para que quepa junto al contador en un teléfono.
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const idleHint = coarse ? '' : typing(vim.mode) ? 'Esc y luego Tab para salir del editor' : 'Tab para salir del editor';
  const blurHint = coarse ? 'Toca para escribir' : 'Haz clic en el texto para escribir';
  // Bloqueado no muestra invitación: no hay nada que reservar.
  const steady = steadyHint && !locked;

  return (
    <div className={`vim ${focused ? 'is-focused' : ''} ${locked ? 'is-locked' : ''} mode-${vim.mode}`}>
      <div className="vim-buffer" ref={bufferRef}>
        <textarea
          ref={inputRef}
          className="vim-input"
          aria-label={label ?? 'Editor Vim: escribe comandos de Vim'}
          aria-describedby={descId}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode={touchKeys ? 'none' : undefined}
          onKeyDown={onKeyDown}
          onInput={onInput}
          onFocus={() => {
            pressedHere.current = false;
            setFocused(true);
          }}
          onBlur={() => setFocused(false)}
        />
        <div aria-hidden="true">
        {vim.lines.map((line, r) => {
          const [selFrom, selTo] = selectionSpan(sel, line, r);
          const isCurrent = r === cr;
          return (
            <VimLine
              key={r}
              line={line}
              num={isCurrent ? r + 1 : Math.abs(r - cr)}
              current={isCurrent}
              cursorCol={showCursor && isCurrent ? cc : -1}
              insert={vim.mode === 'insert'}
              selFrom={selFrom}
              selTo={selTo}
              goalCol={targetCursor && targetCursor[0] === r ? targetCursor[1] : -1}
              marks={marksByRow?.get(r)}
            />
          );
        })}
        </div>

      </div>
      <div id={descId} className="sr-only">
        {description ? `${description}. ` : ''}
        Texto: {vim.lines.map((l, i) => `línea ${i + 1}: ${l || 'vacía'}`).join('; ')}. Tab sale del editor; en modo INSERTAR o REEMPLAZAR, pulsa Esc antes.
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announce}</div>
      {vim.mode === 'cmdline' ? (
        <div className="vim-cmdline">
          {showControl(vim.cmdline.slice(0, vim.cmdlineAt))}
          {vim.cmdlineRegPending && <span className="cmd-under">"</span>}
          {vim.cmdlineAt < vim.cmdline.length ? (
            <>
              <span className="cmd-under">{showControl([...vim.cmdline.slice(vim.cmdlineAt)][0])}</span>
              {showControl([...vim.cmdline.slice(vim.cmdlineAt)].slice(1).join(''))}
            </>
          ) : (
            !vim.cmdlineRegPending && <span className="cmd-cursor" />
          )}
        </div>
      ) : null}
      <div className={steady ? 'vim-status steady' : 'vim-status'}>
        <span className={`vim-mode m-${vim.mode}`}>{modeLabel(vim)}</span>
        {vim.recording && <span className="vim-rec">● grabando @{vim.recording}</span>}
        {/* Con `steadyHint`, la barra no cambia de alto al ganar o perder el foco: reserva el lugar de las dos invitaciones
            (sin verse ni leerse, styles.css). Si creciera al perderlo, lo de abajo bajaría entre el toque y el clic, y
            el primer toque en «Ver solución» caería en otra parte (#223). */}
        <span className="vim-msg" role="status" data-hint-focus={steady ? idleHint : undefined} data-hint-blur={steady ? blurHint : undefined}>
          <span>{warn || vim.message || (locked ? '' : focused ? idleHint : blurHint)}</span>
        </span>
        <span className="vim-showcmd">{pending}</span>
        {extra}
        <span className="vim-keys">
          {vim.keyCount}
          {par !== undefined && <span className="vim-par"> / par {par}</span>}
          <span className="sr-only"> teclas</span>
        </span>
      </div>
      <div className="vim-touch" role="group" aria-label="Teclas especiales">
        {(touchKeys ? touchKeys.map((k) => ({ key: k, label: k === 'Esc' ? 'Esc' : k })) : TOUCH_KEYS).map((t) => (
          <button
            key={t.key}
            type="button"
            className="touch-key"
            disabled={locked}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              feedKey(t.key);
              inputRef.current?.focus({ preventScroll: true });
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Las celdas seleccionadas de la línea `r`, incluidas, o [-1, -1]. Por caracteres, el salto de línea que entra en la
 * selección se dibuja como una celda más, como en Vim; en un bloque, los caracteres que tocan sus columnas de la pantalla.
 */
export function selectionSpan(sel: Vim['selection'], line: string, r: number): [number, number] {
  if (!sel || r < sel.start[0] || r > sel.end[0]) return [-1, -1];
  if (sel.block) {
    const { from, to } = blockSlice(line, sel.block.left, sel.block.right);
    return from < to ? [from, to - 1] : [-1, -1];
  }
  const from = sel.linewise || r > sel.start[0] ? 0 : sel.start[1];
  const to = sel.linewise ? Math.max(line.length, 1) - 1 : r < sel.end[0] ? line.length : sel.end[1];
  return [from, to];
}

interface VimLineProps {
  line: string;
  num: number;
  current: boolean;
  /** Columna del cursor en esta línea, o -1. */
  cursorCol: number;
  insert: boolean;
  selFrom: number;
  selTo: number;
  goalCol: number;
  /** Las clases de más de algunas columnas de esta línea (ver `VimEditorProps.marks`). */
  marks?: Map<number, string>;
}

/**
 * Una línea del buffer. Los caracteres que se ven igual van juntos en un solo tramo (a lo más unos pocos por
 * línea, en vez de un elemento por carácter), y la línea solo se vuelve a dibujar si algo suyo cambió: con
 * textos largos, cada tecla cuesta mucho menos.
 */
export const VimLine = memo(function VimLine({ line, num, current, cursorCol, insert, selFrom, selTo, goalCol, marks }: VimLineProps) {
  // Las columnas (`cursorCol`, `selFrom`…) van en UTF-16, como en el motor: un emoji son dos, y se dibuja uno.
  // Una celda más para el cursor de insertar, y en visual para el salto de línea seleccionado o con el cursor encima.
  const eol = line.length > 0 && (cursorCol >= line.length || (selFrom >= 0 && selTo >= line.length));
  const cells = Math.max(line.length, 1) + ((insert && current) || eol ? 1 : 0);
  const runs: { cls: string; text: string }[] = [];
  let screen = 0;
  for (let c = 0; c < cells; c += widthAt(line, c)) {
    const ch = line.slice(c, c + widthAt(line, c)) || ' ';
    const width = cellsAt(ch, 0, screen);
    screen += width;
    let cls = 'ch';
    if (c === cursorCol) cls += insert ? ' cur-bar' : ' cur';
    if (selFrom >= 0 && c >= selFrom && c <= selTo) cls += ' sel';
    if (c === goalCol) cls += ' goal';
    const mark = marks?.get(c);
    if (mark) cls += ` ${mark}`;
    const shown = showControl(ch);
    if (shown !== ch && ch !== '\t') cls += ' ctl';
    // Un tab llega hasta el próximo múltiplo de ocho, como en Vim: `j`, `k` y el bloque visual cuentan así.
    const text = ch === '\t' ? ' '.repeat(width) : shown;
    const last = runs[runs.length - 1];
    // El cursor y la meta van siempre solos: se dibujan como una celda.
    const single = c === cursorCol || c === goalCol;
    if (last && last.cls === cls && !single && !last.cls.includes('cur') && !last.cls.includes('goal')) last.text += text;
    else runs.push({ cls, text });
  }
  return (
    <div className={`vim-line ${current ? 'current' : ''}`}>
      <span className={`vim-num ${current ? 'abs' : ''}`}>{num}</span>
      <span className="vim-text">
        {runs.map((run, i) => (
          <span key={i} className={run.cls}>
            {run.text}
          </span>
        ))}
      </span>
    </div>
  );
});
