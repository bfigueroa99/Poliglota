// La zona de código: JavaScript que corre de verdad (en un worker aislado) y enlaces a los playgrounds oficiales
// de los demás lenguajes.

import { useEffect, useRef, useState } from 'react';

const SAMPLE = `// Escribe JavaScript y pulsa "Ejecutar".
const lenguajes = ['vim', 'rust', 'python'];
for (const [i, l] of lenguajes.entries()) {
  console.log(\`\${i + 1}. \${l}\`);
}

const suma = [1, 2, 3, 4].reduce((a, b) => a + b, 0);
console.log('Suma:', suma);`;

const LIMIT_MS = 3000;

const PLAYGROUNDS = [
  { name: 'Rust', url: 'https://play.rust-lang.org/' },
  { name: 'Go', url: 'https://go.dev/play/' },
  { name: 'TypeScript', url: 'https://www.typescriptlang.org/play' },
  { name: 'Python', url: 'https://pyodide.org/en/stable/console.html' },
];

type Line = { kind: 'log' | 'error' | 'info'; text: string };

export function CodeLab() {
  const [code, setCode] = useState(SAMPLE);
  const [lines, setLines] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const stop = () => {
    worker.current?.terminate();
    worker.current = null;
    window.clearTimeout(timer.current);
    setRunning(false);
  };
  useEffect(() => stop, []);

  const run = () => {
    stop();
    setLines([]);
    setRunning(true);
    const w = new Worker(new URL('./runner.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent<{ kind: string; text?: string }>) => {
      const m = e.data;
      if (m.kind === 'log' || m.kind === 'error') setLines((ls) => [...ls, { kind: m.kind as Line['kind'], text: m.text ?? '' }]);
      if (m.kind === 'fail') setLines((ls) => [...ls, { kind: 'error', text: m.text ?? 'Error' }]);
      if (m.kind === 'done' || m.kind === 'fail') stop();
    };
    w.postMessage(code);
    // Un bucle infinito colgaría el worker para siempre: se corta a los pocos segundos.
    timer.current = window.setTimeout(() => {
      stop();
      setLines((ls) => [...ls, { kind: 'info', text: `Se cortó a los ${LIMIT_MS / 1000} segundos: ¿hay un bucle que no termina?` }]);
    }, LIMIT_MS);
  };

  return (
    <div className="codelab">
      <label className="pane-title" htmlFor="codelab-code">JavaScript</label>
      <textarea
        id="codelab-code"
        className="codelab-editor"
        value={code}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            run();
          }
        }}
      />
      <div className="codelab-actions">
        <button className="btn primary" type="button" onClick={run} disabled={running}>
          {running ? 'Ejecutando…' : 'Ejecutar'}
        </button>
        {running && <button className="btn ghost" type="button" onClick={stop}>Detener</button>}
        <span className="muted small kbd-hint-only">Ctrl+Enter también ejecuta</span>
      </div>
      <div className="pane-title">Consola</div>
      <pre className="codelab-out" role="log" aria-live="polite">
        {lines.length === 0 ? <span className="muted">Lo que imprimas con console.log aparece aquí.</span> : null}
        {lines.map((l, i) => (
          <div key={i} className={`out-${l.kind}`}>{l.text}</div>
        ))}
      </pre>
      <p className="muted small">
        Para los demás lenguajes, los playgrounds oficiales:{' '}
        {PLAYGROUNDS.map((p, i) => (
          <span key={p.name}>
            {i > 0 && ' · '}
            <a href={p.url} target="_blank" rel="noreferrer">{p.name}</a>
          </span>
        ))}
        .
      </p>
    </div>
  );
}
