// La racha con amigos, en el perfil: con quién se comparte, las solicitudes, el código para invitar y los bloqueos. Solo
// con una cuenta y con servidor, que es quien decide qué se ve (backend/friends/service.py). Sin avisos en otras
// pantallas ni recordatorios: se mira cuando uno quiere.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type Ref } from 'react';
import { api, type ApiResult, type FriendsList } from '../../api';
import { sharedMilestone } from '../../core/friendStreak';
import { hrefFor, useGame } from '../../state';
import { Flame } from '../../ui/common';
import { FRIENDS_SECTION, focusSection } from '../../ui/focus';
import { plural } from '../../ui/plural';
import { ShareBox } from '../../ui/Share';

const OFFLINE = 'No hay conexión con el servidor. Prueba de nuevo en un rato.';
/** Lo que dice un servidor con la racha apagada (`DJANGO_FRIEND_STREAK=0`, backend/friends/views.py): 404 en todas sus rutas,
 * también sin sesión. Un 404 sin JSON es otra cosa: no hay servidor (api.ts). */
const turnedOff = (res: ApiResult<unknown>) => !res.ok && !res.offline && res.status === 404;

const dayName = (date: Date) => date.toLocaleDateString('es', { day: 'numeric', month: 'long' });
/** Un código se lee y se dicta mejor en dos partes; al usarlo, el guion no cuenta. */
const readable = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;
/** El enlace de una invitación. El código va después de `#`, que el navegador no manda a ningún servidor. */
const inviteLink = (code: string) => `${window.location.href.split('#')[0]}${hrefFor({ name: 'profile', friendCode: code })}`;

/** Lo que pide un «sí» antes de hacerse. */
type Pending = { kind: 'leave' | 'block'; id: string; username: string } | { kind: 'optOut' };

/** Lo que termina «No quiero compartir mi racha», según cuántas rachas se comparten: no promete terminar lo que no hay. */
const optOutEnds = (friends: number) =>
  `${friends === 0 ? 'Se borran' : friends === 1 ? 'Se borra tu racha compartida, con' : `Se borran tus ${friends} rachas compartidas, con`} las solicitudes y el código que tengas, sin avisarle a nadie.`;

/** Lo que dice el perfil abierto con un enlace. Si la cuenta no comparte, el campo del código no está y se dice otra cosa. */
const LINK_NOTE = 'El código del enlace ya está puesto. Si conoces a quien te lo dio, envía la solicitud.';
const LINK_NOTE_OPTED_OUT = 'Te invitaron con un enlace, pero elegiste no compartir tu racha. Para responder, vuelve a compartirla.';

/** Dónde va el foco cuando el botón que se apretó desaparece con el cambio. */
type FocusAfter = 'heading' | 'invite';

/** `invitedWith`: el código del enlace con que se abrió el perfil (`#amigos-<código>`), si se abrió con uno. */
export function Friends({ invitedWith: fromLink }: { invitedWith?: string }) {
  const { online, checking, user } = useGame();
  const name = online ? user?.username : undefined;
  // El código que ya se usó se olvida aunque la sesión se cierre y entre otra persona.
  const [used, setUsed] = useState<string>();
  const invitedWith = fromLink === used ? undefined : fromLink;
  const before = useRef<string>(undefined);

  // La sesión se comprueba después de abrir la pantalla, y la cuenta puede crearse aquí mismo: cuando la tarjeta aparece,
  // el foco va a ella. A quien ya está escribiendo no se lo quita.
  useEffect(() => {
    // Al cerrar sesión no: ahí el foco es de la tarjeta de la cuenta.
    const left = before.current && !name;
    before.current = name;
    if (!invitedWith || checking || left) return;
    const id = window.requestAnimationFrame(() => {
      if (!document.activeElement?.matches('input, textarea')) focusSection(FRIENDS_SECTION);
    });
    return () => window.cancelAnimationFrame(id);
  }, [invitedWith, checking, name]);

  if (name) return <FriendsCard key={name} username={name} invitedWith={invitedWith} onUsed={() => setUsed(invitedWith)} />;
  return invitedWith && !checking ? <InvitedGuest online={online} /> : null;
}

/** Un servidor sin la racha con amigos (una instalación escolar, por ejemplo). Solo se muestra a quien llegó con un enlace
 * o ya la estaba mirando: a los demás no se les dice nada, porque no hay nada que hacer. */
function TurnedOff({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const titleId = useId();
  const textId = useId();
  return (
    <section id={FRIENDS_SECTION} aria-labelledby={titleId} className="friends">
      {/* El título recibe el foco cuando el aviso reemplaza lo que se miraba: que el lector lea también el aviso. */}
      <h2 className="section-title" id={titleId} ref={headingRef} tabIndex={-1} aria-describedby={textId}>Racha con amigos</h2>
      <div className="card friends-card">
        <OffNotice id={textId} />
      </div>
    </section>
  );
}

const OffNotice = ({ id }: { id: string }) => (
  <p id={id}>Este servidor no tiene la racha con amigos, así que aquí no se puede compartir ni usar un código.</p>
);

/** Quien abre un enlace sin haber entrado: qué es y qué falta. El código sigue en la dirección, así que al entrar aparece. */
function InvitedGuest({ online }: { online: boolean }) {
  const titleId = useId();
  const textId = useId();
  // Sin sesión, el servidor contesta 401 si tiene la racha y 404 si no: así se sabe si el enlace sirve aquí.
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (!online) return;
    let live = true;
    void api.friends().then((res) => {
      if (live) setOff(turnedOff(res));
    });
    return () => {
      live = false;
    };
  }, [online]);
  // La misma sección y el mismo título que antes de saberlo: el título puede tener ya el foco, y no se pierde.
  return (
    <section id={FRIENDS_SECTION} aria-labelledby={titleId} className="friends">
      <h2 className="section-title" id={titleId} aria-describedby={off ? textId : undefined}>Racha con amigos</h2>
      <div className="card friends-card">
        {off ? (
          <OffNotice id={textId} />
        ) : online ? (
          <>
            <p>
              Te invitaron a compartir la racha. Para responder hace falta una cuenta: entra o crea una, y el código del
              enlace quedará puesto.
            </p>
            <button className="btn ghost" type="button" onClick={() => document.getElementById('cuenta-usuario')?.focus()}>
              Entrar o crear una cuenta
            </button>
          </>
        ) : (
          <p>Te invitaron a compartir la racha, pero ahora no hay conexión con el servidor. Abre el enlace otra vez en un rato.</p>
        )}
      </div>
    </section>
  );
}

/** El festejo de 7, 30 o 100 días compartidos, mientras la racha vaya de N a N+6 (core/friendStreak.ts). Solo aquí: sin
 * avisos. El 🎉 va al final: al principio, a 320 px con la letra al 200 %, quedaba solo en su línea. */
function Milestone({ days }: { days: number }) {
  const milestone = sharedMilestone(days);
  if (milestone === null) return null;
  return (
    <span className="friends-milestone">
      ¡Cumplieron {milestone} días compartiendo la racha!<span aria-hidden="true"> 🎉</span>
    </span>
  );
}

function FriendsCard({ username, invitedWith, onUsed }: { username: string; invitedWith?: string; onUsed: () => void }) {
  const { sync } = useGame();
  const [list, setList] = useState<FriendsList | null>(null);
  const [failed, setFailed] = useState(false);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<{ at: 'code' | 'list'; text: string } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [code, setCode] = useState('');
  const titleId = useId();
  const codeId = useId();
  const codeHelpId = useId();
  const codeErrorId = useId();
  const confirmId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const section = useRef<HTMLElement>(null);
  const invite = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<FocusAfter | null>(null);
  const asked = useRef<HTMLElement | null>(null);
  // Cada lista pedida lleva su número: si llega tarde, no pisa la de un pedido o un cambio más nuevo.
  const turn = useRef(0);

  const load = useCallback(async () => {
    const mine = ++turn.current;
    const res = await api.friends();
    if (mine !== turn.current) return;
    if (turnedOff(res)) {
      // Lo apagaron mientras se miraba: el botón que se apretó desaparece, y el foco no se pierde.
      if (section.current?.contains(document.activeElement)) focusAfter.current = 'heading';
      setOff(true);
      return;
    }
    setFailed(!res.ok);
    if (res.ok) setList(res.data);
  }, []);

  // Al abrir el perfil, y otra vez cuando termina de subir lo jugado: la racha propia sale de lo guardado. La del otro no
  // cambia durante el día (friends/service.py), así que aquí no se puede ver cuándo juega.
  const justSaved = sync === 'saved';
  useEffect(() => {
    void load();
  }, [load, justSaved]);

  // El enlace solo llena el campo: enviar la solicitud, que muestra el nombre de usuario, lo decide quien lo abrió.
  useEffect(() => {
    if (!invitedWith) return;
    setCode(readable(invitedWith));
    setError(null);
    setNote(LINK_NOTE);
  }, [invitedWith]);

  useLayoutEffect(() => {
    if (focusAfter.current === 'heading') heading.current?.focus();
    if (focusAfter.current === 'invite') invite.current?.querySelector('button')?.focus();
    focusAfter.current = null;
  }, [list, off]);

  /** Hace un cambio y adopta la lista que contesta el servidor. Devuelve si salió bien. */
  const change = async (send: () => Promise<ApiResult<FriendsList>>, done: string, focus: FocusAfter | null, at: 'code' | 'list' = 'list') => {
    if (busy) return false;
    setBusy(true);
    setNote('');
    setError(null);
    const res = await send();
    setBusy(false);
    if (!res.ok) {
      setError({ at, text: res.offline ? OFFLINE : res.errors[0] });
      // Lo que se quiso cambiar ya no era así (la otra persona lo quitó antes): se trae cómo quedó. Un código que no sirve
      // también puede ser un servidor que apagó la racha: la lista lo dice.
      if ((at === 'list' || turnedOff(res)) && !res.offline) void load();
      return false;
    }
    // Lo que contesta un cambio manda sobre una lista que se haya pedido mientras tanto.
    turn.current++;
    focusAfter.current = focus;
    setList(res.data);
    setNote(done);
    return true;
  };

  const ask = (next: Pending) => {
    asked.current = document.activeElement as HTMLElement | null;
    setNote('');
    setError(null);
    setPending(next);
  };
  const cancelPending = () => {
    setPending(null);
    asked.current?.focus();
  };
  const confirmPending = async () => {
    if (!pending) return;
    const ok = await (pending.kind === 'optOut'
      ? change(() => api.changeFriends('POST', 'opt-out/'), 'Ya no compartes tu racha con nadie.', 'heading')
      : pending.kind === 'leave'
        ? change(() => api.changeFriends('DELETE', `${pending.id}/`), `Ya no compartes la racha con ${pending.username}.`, 'heading')
        : change(() => api.changeFriends('POST', `${pending.id}/block/`), `Bloqueaste a ${pending.username}.`, 'heading'));
    setPending(null);
    if (!ok) heading.current?.focus();
  };

  /** La pregunta, junto a lo que la pidió. */
  const confirmBar = (next: Pending, requests: FriendsList['requests'], friends: number) => (
    <div
      className="confirm-bar"
      role="alertdialog"
      aria-label={next.kind === 'leave' ? 'Dejar de compartir' : next.kind === 'block' ? 'Bloquear' : 'No compartir mi racha'}
      aria-describedby={confirmId}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        cancelPending();
      }}
    >
      <span id={confirmId}>
        {next.kind === 'leave'
          ? `¿Dejar de compartir la racha con ${next.username}? No se le avisa. Tu propia racha sigue igual.`
          : next.kind === 'block'
            ? `¿Bloquear a ${next.username}? Dejan de verse y no podrá pedirte compartir otra vez. No se le avisa.`
            : `¿No compartir tu racha con nadie? ${optOutEnds(friends)} Mientras tanto, nadie podrá pedirte compartirla. Si vuelves a compartir, lo borrado no vuelve: tendrás que invitar de nuevo. Tu propia racha sigue igual.`}
      </span>
      <span className="confirm-actions">
        <button className="btn ghost" type="button" autoFocus onClick={cancelPending}>
          {next.kind !== 'optOut' && requests.some((r) => r.id === next.id) ? 'No, dejar la solicitud' : 'No, seguir compartiendo'}
        </button>
        <button className="btn danger" type="button" aria-disabled={busy} onClick={() => void confirmPending()}>
          {next.kind === 'leave' ? 'Sí, dejar' : next.kind === 'block' ? 'Sí, bloquear' : 'Sí, no compartir'}
        </button>
      </span>
    </div>
  );

  const redeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const ok = await change(() => api.changeFriends('POST', 'redeem/', { code: code.trim() }), 'Solicitud enviada.', null, 'code');
    if (!ok) return;
    setCode('');
    // El código ya se usó: al recargar no vuelve a aparecer. `replaceState` no cambia de pantalla ni mueve el foco.
    if (!invitedWith) return;
    window.history.replaceState(null, '', hrefFor({ name: 'profile' }));
    onUsed();
  };

  if (off) return list || invitedWith ? <TurnedOff headingRef={heading} /> : null;
  // Un servidor de antes de este ajuste no manda `sharing`: ahí se comparte.
  const sharing = list?.sharing !== false;

  return (
    <section id={FRIENDS_SECTION} aria-labelledby={titleId} className="friends" ref={section}>
      <h2 className="section-title" id={titleId} ref={heading} tabIndex={-1}>Racha con amigos</h2>
      <div className="card friends-card">
        <p className="muted small" hidden={!sharing}>
          Comparte la racha con alguien que conozcas. Los dos tienen que aceptar, y cada uno ve solo el nombre de usuario del
          otro y los días seguidos en que los dos mantuvieron su racha.
        </p>

        {!list && !failed && <p className="muted">Cargando…</p>}
        {!list && failed && (
          <p className="muted">
            No se pudo cargar.{' '}
            <button className="link-btn" type="button" onClick={() => void load()}>Reintentar</button>
          </p>
        )}

        {/* Una región que ya estaba, para que el lector de pantalla anuncie lo que cambia. */}
        <p role="status" aria-labelledby={titleId} className="muted small friends-note">
          {!list ? '' : !sharing && note === LINK_NOTE ? LINK_NOTE_OPTED_OUT : note}
        </p>
        {error?.at === 'list' && <p role="alert" className="friends-error">{error.text}</p>}

        {list && (
          <>
            {list.requests.length > 0 && (
              <ul className="friends-list" aria-label="Solicitudes por responder">
                {list.requests.map((r) => (
                  <li key={r.id}>
                    <span className="friends-who">
                      <span><strong>{r.username}</strong> quiere compartir la racha contigo.</span>
                      <span className="muted small">Acepta solo si conoces a esta persona.</span>
                    </span>
                    <span className="friends-actions">
                      <button
                        className="btn primary"
                        type="button"
                        aria-label={`Aceptar a ${r.username}`}
                        aria-disabled={busy}
                        onClick={() => void change(() => api.changeFriends('POST', `${r.id}/accept/`), `Ahora compartes la racha con ${r.username}.`, 'heading')}
                      >
                        Aceptar
                      </button>
                      <button
                        className="btn ghost"
                        type="button"
                        aria-label={`Rechazar a ${r.username}`}
                        aria-disabled={busy}
                        onClick={() => void change(() => api.changeFriends('DELETE', `${r.id}/`), 'Solicitud rechazada.', 'heading')}
                      >
                        Rechazar
                      </button>
                      <button className="btn ghost danger-text" type="button" aria-label={`Bloquear a ${r.username}`} onClick={() => ask({ kind: 'block', ...r })}>
                        Bloquear
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {list.friends.length > 0 && (
              <ul className="friends-list" aria-label="Con quién compartes la racha">
                {list.friends.map((f) => (
                  <li key={f.id}>
                    <Flame lit={f.days > 0} />
                    <span className="friends-who">
                      <strong>{f.username}</strong>
                      <span>{f.days > 0 ? `Racha de ${plural(f.days, 'día')}` : 'Todavía sin racha'}</span>
                      <Milestone days={f.days} />
                      <span className="muted small">
                        {f.days > 0 ? 'Cuenta hasta ayer.' : 'Empieza al día siguiente de que jueguen los dos.'}
                      </span>
                    </span>
                    <span className="friends-actions">
                      <button className="btn ghost" type="button" aria-label={`Dejar de compartir con ${f.username}`} onClick={() => ask({ kind: 'leave', id: f.id, username: f.username })}>
                        Dejar
                      </button>
                      <button className="btn ghost danger-text" type="button" aria-label={`Bloquear a ${f.username}`} onClick={() => ask({ kind: 'block', id: f.id, username: f.username })}>
                        Bloquear
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {pending && pending.kind !== 'optOut' && confirmBar(pending, list.requests, list.friends.length)}

            {!sharing && (
              <div ref={invite}>
                <p>
                  Elegiste no compartir tu racha: nadie puede pedirte compartirla. Si cambias de idea, lo de antes no vuelve:
                  hay que invitar de nuevo.
                </p>
                <button
                  className="btn ghost"
                  type="button"
                  aria-disabled={busy}
                  onClick={() => void change(() => api.changeFriends('DELETE', 'opt-out/'), 'Ya puedes compartir tu racha otra vez.', 'invite')}
                >
                  Volver a compartir mi racha
                </button>
              </div>
            )}

            {sharing && <div className="friends-ways">
              <div ref={invite}>
                <h3>Invitar</h3>
                {list.invite ? (
                  <>
                    <ShareBox text={readable(list.invite.code)} label="Copiar código" copiedNote="Código copiado al portapapeles." />
                    <ShareBox text={inviteLink(list.invite.code)} label="Copiar enlace" copiedNote="Enlace copiado al portapapeles." />
                    <p className="muted small">
                      Dale el código o el enlace a la persona que quieras. Sirve una vez y vence el {dayName(new Date(list.invite.expiresAt))}.
                    </p>
                    <button
                      className="link-btn"
                      type="button"
                      aria-disabled={busy}
                      onClick={() => void change(() => api.changeFriends('DELETE', 'invite/'), 'Código anulado.', 'invite')}
                    >
                      Anular el código
                    </button>
                  </>
                ) : (
                  <>
                    <p className="muted small">Crea un código y dáselo tú. Cuando lo use, verás quién es y decides si aceptas.</p>
                    <button
                      className="btn ghost"
                      type="button"
                      aria-disabled={busy}
                      onClick={() => void change(() => api.changeFriends('POST', 'invite/'), 'Código creado.', 'invite')}
                    >
                      Crear un código
                    </button>
                  </>
                )}
              </div>

              <form onSubmit={(e) => void redeem(e)}>
                <h3>Usar un código</h3>
                <label htmlFor={codeId}>Código que te dieron</label>
                <span className="friends-code">
                  <input
                    id={codeId}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={24}
                    aria-invalid={error?.at === 'code' || undefined}
                    aria-describedby={error?.at === 'code' ? `${codeErrorId} ${codeHelpId}` : codeHelpId}
                  />
                  <button className="btn ghost" type="submit" aria-disabled={busy}>Enviar solicitud</button>
                </span>
                {error?.at === 'code' && <p role="alert" id={codeErrorId} className="friends-error">{error.text}</p>}
                <p className="muted small" id={codeHelpId}>
                  Quien te lo dio verá tu nombre de usuario ({username}) y decide si acepta.
                </p>
              </form>
            </div>}

            {list.sent.length > 0 && (
              <ul className="friends-list" aria-label="Solicitudes que enviaste">
                {list.sent.map((s) => (
                  <li key={s.id}>
                    <span className="friends-who">
                      <span>Solicitud enviada el {dayName(new Date(`${s.on}T12:00:00`))}.</span>
                      <span className="muted small">Cuando la acepten, verás aquí la racha compartida.</span>
                    </span>
                    <span className="friends-actions">
                      <button
                        className="btn ghost"
                        type="button"
                        aria-label="Retirar la solicitud"
                        aria-disabled={busy}
                        onClick={() => void change(() => api.changeFriends('DELETE', `${s.id}/`), 'Solicitud retirada.', 'heading')}
                      >
                        Retirar
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {list.blocked.length > 0 && (
              <>
                <h3>Personas bloqueadas</h3>
                <ul className="friends-list" aria-label="Personas bloqueadas">
                  {list.blocked.map((b) => (
                    <li key={b.id}>
                      <span className="friends-who">{b.username}</span>
                      <span className="friends-actions">
                        <button
                          className="btn ghost"
                          type="button"
                          aria-label={`Desbloquear a ${b.username}`}
                          aria-disabled={busy}
                          onClick={() => void change(() => api.changeFriends('DELETE', `blocks/${b.id}/`), `Desbloqueaste a ${b.username}.`, 'heading')}
                        >
                          Desbloquear
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {sharing && (
              <div className="friends-opt-out">
                <h3>No compartir</h3>
                <p className="muted small">Si prefieres que nadie te pida compartir la racha, puedes salir de esto del todo.</p>
                <button className="btn ghost danger-text" type="button" onClick={() => ask({ kind: 'optOut' })}>
                  No quiero compartir mi racha
                </button>
                {pending?.kind === 'optOut' && confirmBar(pending, list.requests, list.friends.length)}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
