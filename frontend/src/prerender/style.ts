// El estilo de las páginas estáticas: poco y en la misma página, para que se vean sin bajar los 120 kB de la app. Los
// colores son los de Atlas (themes/atlas.css), en claro y en oscuro según el sistema; pages.test.ts avisa si se separan.

export const PAGE_STYLE = `
:root {
  color-scheme: light dark;
  --bg: #f5f5fc; --surface: #ffffff; --border: #dad9ee; --text: #202043; --muted: #515476;
  --accent-fill: #4e32c1; --accent-ink: #ffffff; --accent-text: #472bb3; --accent-soft: #ebe5ff;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.6 Inter, system-ui, sans-serif; }
header, main, footer { max-width: 760px; margin: 0 auto; padding: 20px 16px; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; }
h1, h2 { font-family: 'Bricolage Grotesque', system-ui, sans-serif; line-height: 1.15; letter-spacing: -0.02em; text-wrap: balance; }
h1 { font-size: clamp(2rem, 7vw, 3rem); margin: 0.4em 0; }
h2 { font-size: 1.35rem; margin: 0 0 0.3em; }
p { margin: 0 0 0.8em; }
a { color: var(--accent-text); text-underline-offset: 0.18em; }
:focus-visible { outline: 3px solid var(--accent-text); outline-offset: 3px; border-radius: 4px; }
code { font-family: ui-monospace, Consolas, monospace; font-size: 0.92em; background: var(--accent-soft); border-radius: 4px; padding: 0.1em 0.3em; }
.brand { font-family: 'Bricolage Grotesque', system-ui, sans-serif; font-weight: 750; font-size: 1.2rem; color: var(--text); text-decoration: none; }
.lead { font-size: 1.15rem; }
.muted, footer { color: var(--muted); }
.start { display: inline-block; margin: 8px 0 24px; padding: 12px 24px; border-radius: 16px; background: var(--accent-fill); color: var(--accent-ink); font-weight: 650; text-decoration: none; }
.card { margin: 0 0 16px; padding: 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.card ol { margin: 0; padding-inline-start: 1.5em; }
.card li { padding: 2px 0; }
.boss { margin-inline-start: 0.5em; padding: 0.1em 0.6em; border-radius: 999px; background: var(--accent-soft); color: var(--accent-text); font-size: 0.8rem; font-weight: 650; }
.list { list-style: none; margin: 0; padding: 0; }
.list li { padding: 8px 0; }
.inline { display: flex; flex-wrap: wrap; gap: 4px 18px; list-style: none; margin: 0; padding: 0; }
.nowrap { white-space: nowrap; }
.code-join { white-space: nowrap; }
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #111225; --surface: #1b1d34; --border: #363958; --text: #f6f5ff; --muted: #babddd;
    --accent-fill: #b7a8ff; --accent-ink: #21134e; --accent-text: #c9bdff; --accent-soft: #332656;
  }
}
`;
