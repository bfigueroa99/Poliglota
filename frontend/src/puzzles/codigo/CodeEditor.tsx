// El editor del programa: un textarea con lo justo para escribir código cómodo. Tab indenta (Python lo necesita),
// Mayús+Tab quita una sangría, Enter mantiene la sangría de la línea (y agrega una después de `:` o `{`), y
// Ctrl+Enter corre el programa. Para no atrapar el foco del teclado, Esc y después Tab sale del editor, como en los
// editores de código del navegador; la ayuda bajo el editor lo dice.

import { useRef, type KeyboardEvent } from 'react';

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  /** Cuántos espacios por nivel: 4 en Python, 2 en JavaScript y TypeScript. */
  indent: number;
  describedBy?: string;
}

export function CodeEditor({ id, value, onChange, onRun, indent, describedBy }: Props) {
  // Después de Esc, el próximo Tab mueve el foco en vez de indentar.
  const escaped = useRef(false);
  const pad = ' '.repeat(indent);

  const edit = (el: HTMLTextAreaElement, start: number, end: number, text: string, caret: number) => {
    // setRangeText deja que el navegador registre el cambio (Ctrl+Z sigue funcionando en la mayoría).
    el.setRangeText(text, start, end, 'end');
    el.setSelectionRange(caret, caret);
    onChange(el.value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Escape') {
      escaped.current = true;
      return;
    }
    const wasEscaped = escaped.current;
    escaped.current = false;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onRun();
      return;
    }
    const { selectionStart: start, selectionEnd: end } = el;
    const lineStart = el.value.lastIndexOf('\n', start - 1) + 1;
    if (e.key === 'Tab' && !wasEscaped && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (e.shiftKey) {
        const line = el.value.slice(lineStart);
        const remove = line.length - line.replace(new RegExp(`^ {1,${indent}}`), '').length;
        if (remove > 0) edit(el, lineStart, lineStart + remove, '', Math.max(lineStart, start - remove));
        return;
      }
      edit(el, start, end, pad, start + pad.length);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const before = el.value.slice(lineStart, start);
      const current = /^ */.exec(before)![0];
      const opens = /[:{([]\s*$/.test(before);
      const text = `\n${current}${opens ? pad : ''}`;
      edit(el, start, end, text, start + text.length);
    }
  };

  return (
    <textarea
      id={id}
      className="prg-editor"
      value={value}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      wrap="off"
      aria-describedby={describedBy}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}
