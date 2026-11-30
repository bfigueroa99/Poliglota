// El editor Vim en pantalla: dibuja el buffer del motor (`engine.ts`) y le pasa las teclas.
// Captura el teclado con un textarea invisible encima del buffer: en el celular, tocarlo abre el teclado.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Pos } from '../core/types';
import { Vim, type Mode } from './engine';
import { formatKey, keyFromEvent } from './keys';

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
}

const MODE_LABEL: Record<Mode, string> = {
  normal: 'NORMAL',
  insert: 'INSERTAR',
  visual: 'VISUAL',
  'visual-line': 'V-LÍNEA',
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
  const { start, cursor, targetCursor, accept, blockedMessage, locked, resetToken, onKey, autoFocus, par, label, extra } = props;
  const vimRef = useRef<Vim>(new Vim(start, cursor));
  const [, setTick] = useState(0);
  const [warn, setWarn] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const warnTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    vimRef.current = new Vim(start, cursor);
    setWarn('');
    setTick((t) => t + 1);
    // `cursor` es un arreglo nuevo en cada render: se reinicia por contenido, no por identidad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, cursor?.[0], cursor?.[1], resetToken]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus, resetToken]);

  useEffect(() => () => window.clearTimeout(warnTimer.current), []);

  const feedKey = useCallback(
    (key: string) => {
      if (locked) return;
      const vim = vimRef.current;
      if (accept && !accept(vim, key)) {
        setWarn(blockedMessage ?? 'Esa tecla no vale en este reto');
        window.clearTimeout(warnTimer.current);
        warnTimer.current = window.setTimeout(() => setWarn(''), 1800);
        return;
      }
      vim.feed(key);
      setTick((t) => t + 1);
      onKey?.(vim);
    },
    [locked, accept, blockedMessage, onKey],
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.key === 'Unidentified' || e.key === 'Process') return;
    const key = keyFromEvent(e);
    if (key === null) return;
    // Fuera del modo insertar, Tab no es de Vim: se deja pasar para poder salir del editor con el teclado.
    if (key === 'Tab' && vimRef.current.mode !== 'insert') return;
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

  return (
    <div className={`vim ${focused ? 'is-focused' : ''} ${locked ? 'is-locked' : ''} mode-${vim.mode}`}>
      <div className="vim-buffer">
        <textarea
          ref={inputRef}
          className="vim-input"
          aria-label={label ?? 'Editor Vim: escribe comandos de Vim'}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={onKeyDown}
          onInput={onInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {vim.lines.map((line, r) => {
          const rel = r === cr ? r + 1 : Math.abs(r - cr);
          let selFrom = -1;
          let selTo = -1;
          if (sel && r >= sel.start[0] && r <= sel.end[0]) {
            selFrom = sel.linewise || r > sel.start[0] ? 0 : sel.start[1];
            selTo = sel.linewise || r < sel.end[0] ? Math.max(line.length, 1) - 1 : sel.end[1];
          }
          const chars = [...line];
          const cells = Math.max(chars.length, 1) + (vim.mode === 'insert' && r === cr ? 1 : 0);
          return (
            <div key={r} className={`vim-line ${r === cr ? 'current' : ''}`}>
              <span className={`vim-num ${r === cr ? 'abs' : ''}`}>{rel}</span>
              <span className="vim-text">
                {Array.from({ length: cells }, (_, c) => {
                  const ch = chars[c] ?? ' ';
                  const classes = ['ch'];
                  if (showCursor && r === cr && c === cc) classes.push(vim.mode === 'insert' ? 'cur-bar' : 'cur');
                  if (c >= selFrom && c <= selTo && selFrom >= 0) classes.push('sel');
                  if (targetCursor && targetCursor[0] === r && targetCursor[1] === c) classes.push('goal');
                  return (
                    <span key={c} className={classes.join(' ')}>
                      {ch === '\t' ? '    ' : ch}
                    </span>
                  );
                })}
              </span>
            </div>
          );
        })}
        {!focused && !locked && <div className="vim-hint">Toca o haz clic aquí para escribir</div>}
      </div>
      {vim.mode === 'cmdline' ? (
        <div className="vim-cmdline">
          {vim.cmdline}
          <span className="cmd-cursor" />
        </div>
      ) : null}
      <div className="vim-status">
        <span className={`vim-mode m-${vim.mode}`}>{MODE_LABEL[vim.mode]}</span>
        {vim.recording && <span className="vim-rec">● grabando @{vim.recording}</span>}
        <span className="vim-msg" role="status">{warn || vim.message}</span>
        <span className="vim-showcmd">{pending}</span>
        {extra}
        <span className="vim-keys">
          {vim.keyCount}
          {par !== undefined && <span className="vim-par"> / par {par}</span>}
          <span className="sr-only"> teclas</span>
        </span>
      </div>
      <div className="vim-touch" aria-label="Teclas especiales">
        {TOUCH_KEYS.map((t) => (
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
