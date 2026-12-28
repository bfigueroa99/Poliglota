// La certificación de una pista, como en los currículos que la dan al terminar: lo que pide (todos los niveles y, si la
// pista tiene talleres, sus talleres y labs), el examen (20 preguntas de toda la pista, 18 para aprobar), el compromiso
// de honestidad, el certificado y su comprobación pública.
//
// - `#certificacion-<pista>`: los requisitos, cada uno con su estado y su enlace, y el reclamo del certificado.
// - `#examen-<pista>`: el examen, en el reproductor (Player, modo `exam`).
// - `#certificado-<pista>`: el certificado, para imprimir y compartir. Con una cuenta, el servidor le da un código.
// - `#verificar-<código>`: lo que cualquiera ve con el código: de quién, de qué pista y desde cuándo.

import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { api, type IssuedCertificate } from '../api';
import { certificationStatus, examItems, examPassMark, examWorlds, levelsRequired, worldsRequired } from '../core/certification';
import { cleanName, EXAM_PASS, EXAM_SIZE, NAME_MAX } from '../core/exams';
import { allLevels, applyCertificate, dayOf, isCompleted, type AppliedResult } from '../core/game';
import type { TrackSummary } from '../core/types';
import { hrefFor, useFullTrack, useGame, useTrack } from '../state';
import { TrackBadge } from '../ui/common';
import { Glyph } from '../ui/Icons';
import { Mascot, MascotSays, useMascotLine } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { ShareBox } from '../ui/Share';
import { WORKSHOP_LIST, workshopsRequired } from '../workshops/list';
import { NewAchievements, Player, type SessionItem } from './Player';

/** La fecha larga de un certificado: «1 de diciembre de 2026». */
export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** El enlace para comprobar un certificado, en esta misma app. */
export function verifyUrl(code: string): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}${hrefFor({ name: 'verify', code })}`;
}

/**
 * El formulario público de LinkedIn para agregar una certificación al perfil, ya lleno (#179). Es un enlace y nada más:
 * Políglota no usa la API de LinkedIn ni le manda datos. Lleva solo lo que la página de comprobación ya muestra a
 * cualquiera (la pista, el emisor, la fecha y el código); el nombre de la persona no hace falta, porque el perfil es suyo.
 * El mes y el año son los de la fecha que muestra el certificado, en la hora de quien lo mira.
 */
export function linkedInAddUrl(cert: IssuedCertificate, url: string): string {
  const issued = new Date(cert.issuedAt);
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `Certificación de ${cert.trackName}`,
    organizationName: 'Políglota',
    issueYear: String(issued.getFullYear()),
    issueMonth: String(issued.getMonth() + 1),
    certUrl: url,
    certId: cert.code,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

function NotFound({ title, text, action }: { title: string; text: string; action: { href: string; label: string } }) {
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        <div className="mascot-solo">
          <Mascot mood="pensando" />
        </div>
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        <div className="result-actions">
          <a className="btn primary big" href={action.href}>
            {action.label}
          </a>
        </div>
      </div>
    </main>
  );
}

// ── Los requisitos y el reclamo ──────────────────────────────────────────────

export function Certification({ trackId }: { trackId: string }) {
  const track = useTrack(trackId);
  if (!track) return <NotFound title="No encontré esa pista" text="Elige una pista desde el inicio." action={{ href: hrefFor({ name: 'home' }), label: 'Volver al inicio' }} />;
  return <Requirements key={track.id} track={track} />;
}

function Requirements({ track }: { track: TrackSummary }) {
  const { progress } = useGame();
  const ids = useId();
  const today = dayOf(new Date());
  const status = certificationStatus(progress, track, today);
  const projects = WORKSHOP_LIST.filter((w) => w.trackId === track.id);
  const [claimed, setClaimed] = useState<AppliedResult | null>(null);
  const levelsOk = status.levels.done === status.levels.total;
  // Menos niveles que los de la pista: un mundo que llegó después de que aprobó, o que todavía no se publica (#254).
  const fewer = status.levels.total < allLevels(track).length;
  const pendingWorlds = worldsRequired(track, status.exam?.passedAt)
    .map((w) => ({ world: w, left: w.levels.filter((l) => !isCompleted(progress, track.id, l.id)) }))
    .filter((it) => it.left.length > 0);
  const projectsOk = status.workshops.pending.length === 0;

  return (
    <main className="page narrow cert-page">
      <header className="cert-head">
        <TrackBadge track={track} size={56} />
        <div>
          <p className="eyebrow">Certificación</p>
          <h1>Certificación de {track.name}</h1>
        </div>
      </header>
      <p className="muted cert-lead">
        Termina {projects.length > 0 ? 'todos los niveles de la pista y sus proyectos (los talleres y labs)' : 'todos los niveles de la pista'} y aprueba
        su examen: {EXAM_SIZE} preguntas de toda la pista, {EXAM_PASS} bien para aprobar, sin ayudas. Es gratis, se rinde aquí y,
        si no alcanza, se vuelve a rendir al día siguiente.
      </p>

      <ol className="cert-steps" aria-label="Lo que pide la certificación">
        <Requirement done={levelsOk} title={fewer ? 'Los niveles que pide' : 'Todos los niveles'} id={`${ids}-levels`}>
          <p>
            {status.levels.done} de {plural(status.levels.total, 'nivel', 'niveles')} terminados
            {fewer ? (status.passed ? ': los que pedía la pista cuando aprobaste el examen' : ': los mundos que acaban de llegar todavía no se piden') : ''}. Los
            que saltaste con la prueba de un mundo cuentan: el examen comprueba lo que sabes.
          </p>
          {!levelsOk && (
            <>
              <ul className="cert-pending">
                {pendingWorlds.map(({ world, left }) => (
                  <li key={world.id}>
                    <a href={hrefFor({ name: 'level', trackId: track.id, levelId: left[0].id })}>Mundo: {world.title}</a> ({plural(left.length, 'nivel', 'niveles')}{' '}
                    por terminar)
                  </li>
                ))}
              </ul>
              <a className="btn ghost small-btn" href={hrefFor({ name: 'track', trackId: track.id })}>
                Ir al mapa de {track.name}
              </a>
            </>
          )}
        </Requirement>

        {projects.length > 0 && (
          <Requirement done={projectsOk} title="Los proyectos: talleres y labs" id={`${ids}-projects`}>
            <p>
              {status.workshops.done} de {plural(status.workshops.total, 'proyecto')} terminados.
            </p>
            {!projectsOk && (
              <ul className="cert-pending">
                {status.workshops.pending.map((w) => (
                  <li key={w.id}>
                    <a href={hrefFor({ name: 'workshop', workshopId: w.id })}>
                      {w.kind === 'lab' ? 'Lab' : 'Taller'}: {w.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Requirement>
        )}

        <Requirement done={status.passed} title="El examen" id={`${ids}-exam`}>
          {status.passed && status.exam ? (
            <p>
              Aprobado con {status.exam.best} de {status.exam.total}
              {status.exam.passedAt ? `, el ${longDate(status.exam.passedAt)}` : ''}.
            </p>
          ) : status.retryTomorrow && status.exam ? (
            <p>
              Lo rendiste hoy (mejor nota: {status.exam.best} de {status.exam.total}). Puedes volver a rendirlo mañana; mientras, lo que costó está en
              tu repaso.
            </p>
          ) : status.canTakeExam ? (
            <>
              <p>
                {EXAM_SIZE} preguntas de todos los mundos, sin vidas ni ayudas, y cada una se responde una vez. En Vim cuenta llegar dentro del par.
              </p>
              <a className="btn primary" href={hrefFor({ name: 'exam', trackId: track.id })}>
                Rendir el examen
              </a>
            </>
          ) : (
            <p className="muted">Se abre cuando termines lo de arriba.</p>
          )}
        </Requirement>

        <Requirement done={!!status.certificate} title="El certificado" id={`${ids}-cert`}>
          {status.certificate ? (
            <>
              <p>
                Reclamado el {longDate(status.certificate.at)}, a nombre de <strong>{status.certificate.name}</strong>.
              </p>
              <a className="btn primary" href={hrefFor({ name: 'certificate', trackId: track.id })}>
                Ver el certificado
              </a>
            </>
          ) : status.canClaim ? (
            <ClaimForm track={track} onClaimed={setClaimed} />
          ) : (
            <p className="muted">{status.passed ? 'Se reclama cuando termines lo de arriba.' : 'Se reclama al aprobar el examen.'}</p>
          )}
        </Requirement>
      </ol>

      {claimed && (
        <section className="card result-card cert-claimed" aria-label="Certificado reclamado">
          <MascotSays mood="celebrando" line={`¡Certificación de ${track.name}! Quedó a tu nombre.`} />
          <NewAchievements result={claimed} />
        </section>
      )}
    </main>
  );
}

function Requirement({ done, title, id, children }: { done: boolean; title: string; id: string; children: ReactNode }) {
  return (
    <li className={`card cert-step ${done ? 'is-done' : ''}`} aria-labelledby={id}>
      <span className="cert-step-mark" aria-hidden="true">
        {done ? <Glyph name="check" size={18} /> : null}
      </span>
      <div className="cert-step-body">
        <h2 id={id}>
          {title}
          <span className="sr-only">{done ? ': listo' : ': pendiente'}</span>
        </h2>
        {children}
      </div>
    </li>
  );
}

/** El nombre del certificado y el compromiso de honestidad. */
function ClaimForm({ track, onClaimed }: { track: TrackSummary; onClaimed: (r: AppliedResult) => void }) {
  const { progress, setProgress, tracks, user } = useGame();
  const ids = useId();
  const [name, setName] = useState(user?.username ?? '');
  const [pledge, setPledge] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanName(name);
    if (!clean) {
      setError(`Escribe el nombre que va en el certificado: de 2 a ${NAME_MAX} caracteres.`);
      return;
    }
    if (!pledge) {
      setError('Para reclamarlo, marca el compromiso de honestidad.');
      return;
    }
    setError(null);
    const r = applyCertificate(progress, track.id, clean, tracks, new Date());
    setProgress(r.progress);
    onClaimed(r);
  };

  return (
    <form className="cert-claim" onSubmit={submit} noValidate>
      <label className="field" htmlFor={`${ids}-name`}>
        <span>El nombre que va en el certificado</span>
        <input
          id={`${ids}-name`}
          type="text"
          value={name}
          // `maxLength` cuenta unidades de UTF-16 (un emoji son dos): que quepan los 60 caracteres de cualquier nombre.
          maxLength={NAME_MAX * 2 + 20}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error !== null && !cleanName(name)}
          aria-describedby={`${ids}-note`}
        />
      </label>
      <p className="muted small" id={`${ids}-note`}>
        Con una cuenta, cualquiera con el enlace del certificado verá este nombre, la pista y la fecha. Nada más.
      </p>
      <label className="check-field" htmlFor={`${ids}-pledge`}>
        <input id={`${ids}-pledge`} type="checkbox" checked={pledge} onChange={(e) => setPledge(e.target.checked)} />
        <span>
          <strong>Compromiso de honestidad.</strong> Lo que hice en esta pista y en su examen lo hice con mi propio esfuerzo, sin copiar las
          respuestas de otra persona ni dejar que alguien lo hiciera por mí.
        </span>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" type="submit">
        Reclamar el certificado
      </button>
    </form>
  );
}

// ── El examen ────────────────────────────────────────────────────────────────

export function ExamSession({ trackId }: { trackId: string }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const today = dayOf(new Date());
  const status = summary ? certificationStatus(progress, summary, today) : null;
  // Al empezar, las preguntas se fijan: al terminar, el progreso dice que ya se rindió y la sesión no debe cambiar.
  const [items, setItems] = useState<SessionItem[] | null>(null);
  useEffect(() => {
    if (items || !track || !status?.canTakeExam) return;
    setItems(examItems(track).map((it) => ({ exercise: it.exercise, key: it.key, trackId: track.id, levelId: it.levelId, syntax: track.syntax })));
  }, [items, track, status?.canTakeExam]);

  if (!summary) return <NotFound title="No encontré esa pista" text="Elige una pista desde el inicio." action={{ href: hrefFor({ name: 'home' }), label: 'Volver al inicio' }} />;
  const back = { href: hrefFor({ name: 'certification', trackId }), label: 'Volver a la certificación' };
  if (!items && status && !status.canTakeExam) {
    const text = status.passed
      ? `Ya aprobaste el examen de ${summary.name}.`
      : status.retryTomorrow
        ? 'Ya lo rendiste hoy. Puedes volver a rendirlo mañana.'
        : `Antes del examen, termina lo que pide la certificación de ${summary.name}.`;
    return <NotFound title="El examen no está abierto" text={text} action={back} />;
  }
  if (!items || !track) {
    return (
      <main className="page narrow">
        <div className="loading-note">
          <Mascot mood="pensando" size={64} />
          <p className="muted" role="status">
            Preparando el examen…
          </p>
        </div>
      </main>
    );
  }
  return (
    <Player
      key={`examen-${trackId}`}
      spec={{
        mode: 'exam',
        title: `Examen de ${track.name}`,
        color: track.color,
        items,
        hearts: null,
        backHref: back.href,
        backLabel: back.label,
        exam: { trackId, trackName: track.name, pass: examPassMark(items), worlds: examWorlds(track) },
      }}
    />
  );
}

// ── El certificado ───────────────────────────────────────────────────────────

/**
 * El certificado emitido por el servidor, si hay cuenta. Se pide recién cuando el progreso guardado allá ya tiene el
 * reclamo (`serverProgress`): antes, el servidor no lo respaldaría.
 */
function useIssued(trackId: string): { issued: IssuedCertificate | null; waiting: boolean; failed: string | null } {
  const { user, online, serverProgress } = useGame();
  const [issued, setIssued] = useState<IssuedCertificate | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const onServer = !!serverProgress?.certificates?.[trackId];
  useEffect(() => {
    if (!user || !online || !onServer || issued) return;
    let alive = true;
    void api.issueCertificate(trackId).then((res) => {
      if (!alive) return;
      if (res.ok) {
        setIssued(res.data.certificate);
        setFailed(null);
      } else setFailed(res.offline ? null : res.errors.join(' '));
    });
    return () => {
      alive = false;
    };
  }, [user, online, onServer, issued, trackId]);
  return { issued, waiting: !!user && online && !onServer && !issued, failed };
}

export function CertificateView({ trackId }: { trackId: string }) {
  const { progress, user, online } = useGame();
  const track = useTrack(trackId);
  const cert = progress.certificates?.[trackId];
  const { issued, waiting, failed } = useIssued(trackId);
  const exam = progress.exams?.[trackId];
  // Los proyectos que le pidió a esta persona: sin los que llegaron después de que aprobó el examen.
  const projects = useMemo(() => workshopsRequired(trackId, exam?.passedAt), [trackId, exam?.passedAt]);
  const titleId = useId();
  const line = useMascotLine('celebra', `certificado|${trackId}`);
  if (!track) return <NotFound title="No encontré esa pista" text="Elige una pista desde el inicio." action={{ href: hrefFor({ name: 'home' }), label: 'Volver al inicio' }} />;
  if (!cert) {
    return (
      <NotFound
        title="Todavía no tienes este certificado"
        text={`Mira lo que pide la certificación de ${track.name}.`}
        action={{ href: hrefFor({ name: 'certification', trackId }), label: 'Ver la certificación' }}
      />
    );
  }
  // Lo mismo con los niveles: sin los mundos que llegaron después de que aprobó el examen (o que no se publican aún).
  const levels = levelsRequired(track, exam?.passedAt).length;
  const fewer = levels < track.worlds.reduce((n, w) => n + w.levels.length, 0);
  const url = issued ? verifyUrl(issued.code) : null;
  return (
    <main className="page narrow cert-page">
      <article className="certificate" aria-labelledby={titleId}>
        <p className="certificate-brand">
          <span className="brand-mark" aria-hidden="true">
            {'{ }'}
          </span>{' '}
          Políglota
        </p>
        <p className="eyebrow">Certificado</p>
        <h1 id={titleId}>Certificación de {track.name}</h1>
        <p className="certificate-line">Se certifica que</p>
        <p className="certificate-name">{cert.name}</p>
        <p className="certificate-line">
          terminó los {plural(levels, 'nivel', 'niveles')} {fewer ? 'que pedía' : 'de'} la pista {track.name}
          {projects.length > 0 ? ` y sus ${plural(projects.length, 'proyecto')}` : ''}
          {exam ? `, y aprobó su examen con ${exam.best} de ${exam.total}` : ''}.
        </p>
        <p className="certificate-date">{longDate(cert.at)}</p>
        {issued && url && (
          <p className="certificate-code">
            Código de verificación: <code>{issued.code}</code>
            <br />
            <a href={url}>{url}</a>
          </p>
        )}
        <TrackBadge track={track} size={48} />
      </article>

      <section className="cert-actions" aria-label="Compartir el certificado">
        <MascotSays mood="celebrando" size={56} line={line} />
        <div className="result-actions">
          <button className="btn primary" type="button" onClick={() => window.print()}>
            Imprimir o guardar como PDF
          </button>
          <a className="btn ghost" href={hrefFor({ name: 'certification', trackId })}>
            Volver a la certificación
          </a>
        </div>
        {issued && url ? (
          <>
            <ShareBox
              text={`Gané la certificación de ${track.name} en Políglota. Compruébala aquí: ${url}`}
              label="Copiar el enlace"
              copiedNote="El texto con el enlace quedó copiado."
            />
            <p className="cert-linkedin">
              <a className="btn ghost" href={linkedInAddUrl(issued, url)} target="_blank" rel="noopener noreferrer">
                Agregar a LinkedIn
                <span aria-hidden="true"> ↗</span>
                <span className="sr-only"> (abre LinkedIn en otra pestaña)</span>
              </a>
              <span className="muted small">Se abre el formulario de LinkedIn con la certificación, el emisor, la fecha y el enlace ya llenos.</span>
            </p>
          </>
        ) : !user ? (
          <p className="muted small">
            Para que otra persona pueda comprobarlo, entra a tu cuenta desde el <a href={hrefFor({ name: 'profile' })}>perfil</a>: el certificado recibe
            un código y un enlace propios.
          </p>
        ) : !online ? (
          <p className="muted small">Sin conexión con el servidor: el código para comprobarlo llega cuando vuelva.</p>
        ) : waiting ? (
          <p className="muted small" role="status">
            Esperando que tu progreso llegue al servidor para darle un código…
          </p>
        ) : failed ? (
          <p className="muted small" role="status">
            El servidor todavía no puede emitirlo: {failed}
          </p>
        ) : null}
      </section>
    </main>
  );
}

// ── Comprobar un certificado ─────────────────────────────────────────────────

type Verified = { state: 'loading' } | { state: 'ok'; cert: IssuedCertificate } | { state: 'missing' } | { state: 'offline' };

export function VerifyCertificate({ code }: { code: string }) {
  const [v, setV] = useState<Verified>({ state: 'loading' });
  useEffect(() => {
    let alive = true;
    setV({ state: 'loading' });
    void api.verifyCertificate(code).then((res) => {
      if (!alive) return;
      if (res.ok) setV({ state: 'ok', cert: res.data.certificate });
      else setV(res.offline ? { state: 'offline' } : { state: 'missing' });
    });
    return () => {
      alive = false;
    };
  }, [code]);
  return (
    <main className="page narrow center-page">
      <div className="card result-card cert-verify">
        <p className="eyebrow">Comprobar un certificado</p>
        {v.state === 'loading' && (
          <>
            <h1>Buscando el certificado…</h1>
            <p className="muted" role="status">
              Código {code}
            </p>
          </>
        )}
        {v.state === 'ok' && (
          <>
            <h1>
              <Glyph name="check" size={24} /> Certificado válido
            </h1>
            <p>
              <strong>{v.cert.name}</strong> ganó la certificación de <strong>{v.cert.trackName}</strong> en Políglota el {longDate(v.cert.issuedAt)}.
            </p>
            <p className="muted small">
              Código {v.cert.code}. Políglota lo emitió porque el progreso guardado en esa cuenta tenía todos los niveles de la pista
              {WORKSHOP_LIST.some((w) => w.trackId === v.cert.track) ? ', sus talleres y labs' : ''} y el examen aprobado.
            </p>
          </>
        )}
        {v.state === 'missing' && (
          <>
            <h1>No encontré ese certificado</h1>
            <p className="muted">Revisa el enlace: el código ({code}) no corresponde a ningún certificado emitido.</p>
          </>
        )}
        {v.state === 'offline' && (
          <>
            <h1>No se puede comprobar ahora</h1>
            <p className="muted">Los certificados se comprueban con el servidor de Políglota, y no responde. Prueba de nuevo en un rato.</p>
          </>
        )}
        <div className="result-actions">
          <a className="btn ghost" href={hrefFor({ name: 'home' })}>
            Ir a Políglota
          </a>
        </div>
      </div>
    </main>
  );
}
