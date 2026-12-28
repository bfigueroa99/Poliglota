import { useEffect, useRef, useState } from 'react';
import { emptyProgress } from '../../core/game';
import { useGame } from '../../state';

/** Lo que se lee antes de borrar: qué se va del servidor y qué pasa con lo de este navegador. */
export const deleteWarning = (username: string, clearLocal: boolean) =>
  `¿Borrar la cuenta ${username}? Se borran del servidor tu progreso, tu lugar en el ranking, tus certificados (sus códigos dejan de servir) y tu racha con amigos. No se puede deshacer.` +
  (clearLocal
    ? ' Lo jugado en este navegador también se borra.'
    : ' Lo jugado queda en este navegador, con el nombre de tus certificados: la próxima cuenta que entre aquí se lo lleva.');

/**
 * «Borrar mi cuenta» (#181), al final de la tarjeta de la cuenta. Pregunta en la página, como «Borrar progreso», y pide
 * la contraseña: una sesión abierta en un computador compartido no alcanza para borrar la cuenta de otro. El botón que
 * la abre sigue ahí, para recibir el foco si se responde que no; si se borra, la tarjeta vuelve al formulario y el foco
 * pasa a su título (`onDeleted`).
 */
export function DeleteAccount({
  username,
  busy,
  onBusy,
  onDeleted,
}: {
  username: string;
  /** La tarjeta espera al servidor (por esto o por «Cerrar sesión»): no se envía otra vez. */
  busy: boolean;
  /** El aviso «Borrando la cuenta…» va en la región de estado de la tarjeta, la misma de «Cerrando sesión…». */
  onBusy: (busy: boolean) => void;
  onDeleted: () => void;
}) {
  const { deleteAccount, setProgress } = useGame();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  // Decisión provisional (#181, la confirma Benjamin): marcada al abrir. Lo que queda en el navegador se suma a la
  // próxima cuenta que entre en él (mergeProgress), con el nombre real de los certificados: en un computador
  // compartido, ese sería otra persona.
  const [clearLocal, setClearLocal] = useState(true);
  const opener = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  // Al abrirse, el foco va a la contraseña: es lo único que falta para responder que sí, y «No, conservarla» está a
  // un Tab. Con un error, vuelve ahí para corregirla.
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open, errors]);

  const close = () => {
    setOpen(false);
    setPassword('');
    setErrors([]);
    setClearLocal(true);
    opener.current?.focus();
  };

  const submit = async () => {
    if (busy) return;
    if (!password) {
      setErrors(['Escribe tu contraseña para borrar la cuenta.']);
      return;
    }
    // Sin el aviso de antes: si el servidor repite el mismo error, el aviso vuelve a aparecer y el lector lo lee.
    setErrors([]);
    onBusy(true);
    const errs = await deleteAccount(password);
    onBusy(false);
    if (errs) {
      setPassword('');
      setErrors(errs);
    } else {
      // Después de borrar la cuenta y salir de la sesión: así el progreso vacío no se sube a ninguna parte.
      if (clearLocal) setProgress(emptyProgress());
      onDeleted();
    }
  };

  return (
    <div className="account-delete">
      <button
        ref={opener}
        className="btn ghost danger-text"
        type="button"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        Borrar mi cuenta
      </button>
      {open && (
        <div
          className="confirm-bar account-delete-confirm"
          role="alertdialog"
          aria-label="Borrar mi cuenta"
          aria-describedby="borrar-cuenta-texto"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              close();
            }
          }}
        >
          <p id="borrar-cuenta-texto">{deleteWarning(username, clearLocal)}</p>
          {/* Fuera del <form>: sus reglas de campo (borde y foco) son para la contraseña, no para una casilla. */}
          <label className="account-delete-local">
            <input type="checkbox" checked={clearLocal} onChange={(e) => setClearLocal(e.target.checked)} />
            Borrar también lo jugado en este navegador
          </label>
          <form
            className="account-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <label htmlFor="borrar-cuenta-clave">Tu contraseña</label>
            <input
              ref={field}
              id="borrar-cuenta-clave"
              type="password"
              autoComplete="current-password"
              value={password}
              aria-invalid={errors.length > 0}
              aria-describedby={errors.length > 0 ? 'borrar-cuenta-errores' : undefined}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errors.length > 0 && (
              <div role="alert" id="borrar-cuenta-errores">
                <ul className="form-errors">
                  {errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            )}
            <span className="confirm-actions">
              <button className="btn ghost" type="button" onClick={close}>No, conservarla</button>
              {/* aria-disabled y no disabled mientras espera: un botón deshabilitado suelta el foco. */}
              <button className="btn danger" type="submit" aria-disabled={busy}>Sí, borrar mi cuenta</button>
            </span>
          </form>
        </div>
      )}
    </div>
  );
}
