// Una tarea por enlace (#414): la abre quien la recibió y ve, con su propio progreso, qué niveles le faltan. Al
// terminarla, un texto para devolverle a quien la mandó, sin nombre. Y en la guía de cada mundo, «Armar una tarea» con
// sus niveles. Todo lo que trae el enlace se dibuja como texto (core/assignment.ts lo limpia y lo acota).

import { useId, useState } from 'react';
import { assignmentHash, assignmentStatus, assignmentSummary, ASSIGNMENT_TITLE_MAX, type Assignment as Task, type AssignmentItem } from '../core/assignment';
import { hrefFor, useGame } from '../state';
import { Stars } from '../ui/common';
import { Mascot } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { ShareBox } from '../ui/Share';

function itemState(item: AssignmentItem): string {
  switch (item.state) {
    case 'done':
      return 'Jugado';
    case 'skipped':
      return 'Sin jugar: lo diste por sabido con la prueba';
    case 'open':
      return 'Sin jugar';
    case 'locked':
      return item.previousTitle ? `Sin jugar · bloqueado: termina «${item.previousTitle}» para abrirlo` : 'Sin jugar · bloqueado';
    default:
      return '';
  }
}

export function Assignment({ assignment }: { assignment: Task }) {
  const { progress, tracks } = useGame();
  const s = assignmentStatus(progress, tracks, assignment);
  const nextItem = s.items.find((i) => i.ref === s.next);
  const blockedItem = s.items.find((i) => i.ref === s.blocked);

  if (assignment.levels.length === 0) {
    return (
      <main className="page narrow assignment">
        <h1>Tarea compartida</h1>
        <p>Esta tarea no trae niveles: puede que el enlace llegara cortado. Pide que te lo manden otra vez.</p>
        <a className="btn" href={hrefFor({ name: 'home' })}>Ir al inicio</a>
      </main>
    );
  }

  return (
    <main className="page narrow assignment">
      <h1>Tarea compartida</h1>
      {/* El título lo escribió quien mandó el enlace, no la app: va como cita y dice de quién es, para que un «tu cuenta
          fue suspendida» no hable con la voz de Políglota. */}
      {assignment.title && (
        <figure className="assignment-title">
          <blockquote>
            <p>{assignment.title}</p>
          </blockquote>
          <figcaption className="muted small">Título escrito por quien te mandó el enlace.</figcaption>
        </figure>
      )}
      <p className="muted">
        {s.done} de {s.total} {s.total === 1 ? 'nivel jugado' : 'niveles jugados'} · {s.stars} de {plural(s.total * 3, 'estrella')}
      </p>
      {s.finished ? (
        <div className="assignment-done">
          <Mascot mood="contento" size={56} />
          <p>¡Terminaste la tarea! Copia el resumen para mandárselo a quien te la dio.</p>
        </div>
      ) : nextItem ? (
        <div className="hero-actions">
          <a className="btn primary" href={hrefFor({ name: 'level', trackId: nextItem.ref.trackId, levelId: nextItem.ref.levelId })}>
            Jugar «{nextItem.levelTitle}»
          </a>
        </div>
      ) : blockedItem ? (
        <p>
          Lo que falta todavía está bloqueado: sigue la pista {blockedItem.trackName} desde su mapa hasta abrir «{blockedItem.levelTitle}».{' '}
          <a href={hrefFor({ name: 'track', trackId: blockedItem.ref.trackId })}>Abrir el mapa de {blockedItem.trackName}</a>
        </p>
      ) : null}
      {s.finished && <ShareBox text={assignmentSummary(assignment.title, s)} label="Copiar el resumen" copiedNote="Resumen copiado al portapapeles." />}
      <h2 className="assignment-subtitle">Niveles</h2>
      <ol className="assignment-list">
        {s.items.map((item) => (
          <li key={`${item.ref.trackId}/${item.ref.levelId}`} className={`assignment-item is-${item.state}`}>
            {item.state === 'missing' ? (
              <span className="muted">Nivel que ya no está</span>
            ) : (
              <>
                <span className="assignment-name">
                  {item.state === 'locked' ? (
                    <strong>{item.levelTitle}</strong>
                  ) : (
                    <a href={hrefFor({ name: 'level', trackId: item.ref.trackId, levelId: item.ref.levelId })}>{item.levelTitle}</a>
                  )}
                  <span className="muted small"> · {item.trackName}</span>
                </span>
                <span className="assignment-state small">
                  {item.state === 'done' ? <Stars count={item.stars} size="sm" /> : null}
                  {itemState(item)}
                </span>
              </>
            )}
          </li>
        ))}
      </ol>
    </main>
  );
}

/**
 * «Armar una tarea» en la guía de un mundo: se marcan sus niveles, se le pone un título y se copia el enlace. Cerrado
 * hasta que se abre, y cerrado no dibuja nada adentro: a quien solo lee la guía no le estorba, y los nombres de los
 * niveles no se repiten para un lector de pantalla ni para el buscador de la página.
 */
export function AssignmentBuilder(props: { trackId: string; worldTitle: string; levels: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="assignment-builder card" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Armar una tarea con estos niveles</summary>
      {open && <BuilderForm {...props} />}
    </details>
  );
}

function BuilderForm({ trackId, worldTitle, levels }: { trackId: string; worldTitle: string; levels: { id: string; title: string }[] }) {
  const [title, setTitle] = useState(worldTitle);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(levels.map((l) => l.id)));
  const titleId = useId();
  const chosen = levels.filter((l) => picked.has(l.id));
  const task: Task = { title, levels: chosen.map((l) => ({ trackId, levelId: l.id })) };
  const hash = assignmentHash(task);
  const link = `${window.location.href.split('#')[0]}${hash}`;
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <>
      <p className="muted small">
        Para mandarle a alguien los niveles que tiene que jugar: quien abre el enlace ve cuáles le faltan, con su propio progreso. No se guarda nada en ningún
        servidor.
      </p>
      <label className="field" htmlFor={titleId}>
        Título de la tarea
      </label>
      <input id={titleId} type="text" value={title} maxLength={ASSIGNMENT_TITLE_MAX} onChange={(e) => setTitle(e.target.value)} />
      <fieldset className="assignment-pick">
        <legend>Niveles</legend>
        {levels.map((l) => (
          <label key={l.id} className="assignment-check">
            <input type="checkbox" checked={picked.has(l.id)} onChange={() => toggle(l.id)} />
            {l.title}
          </label>
        ))}
      </fieldset>
      {/* La región está siempre: un lector de pantalla anuncia el cambio de su texto, no una región que aparece. */}
      <p className="muted small assignment-note" role="status">
        {chosen.length === 0 ? 'Marca al menos un nivel para armar el enlace.' : ''}
      </p>
      {chosen.length > 0 && (
        <>
          {/* Con la clave del enlace, «Copiado» vuelve a «Copiar el enlace» al cambiar el título o los niveles: lo copiado
              ya no es el enlace que se ve. */}
          <ShareBox key={link} text={link} label="Copiar el enlace" copiedNote="Enlace copiado al portapapeles." />
          <a className="assignment-preview" href={hash}>
            Ver la tarea como la verá quien la reciba
          </a>
        </>
      )}
    </>
  );
}
