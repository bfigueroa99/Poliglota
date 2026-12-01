// El estante de medallas del perfil: una por pista (todas las del contenido, en su orden), las ganadas con su grado y
// las que faltan en silueta, cada una con el grado que sigue y cuánto falta. La ganada se puede destacar: sale junto al nombre en el
// ranking (el look guarda cuál, core/cosmetics.ts). Todo se calcula con el progreso (core/medals.ts): nada se guarda.

import { useId } from 'react';
import { currentLook, setLook } from '../../core/cosmetics';
import { medalGrade, nextMedal, type MedalGrade } from '../../core/medals';
import { useGame } from '../../state';
import { Glyph } from '../../ui/Icons';
import { plural } from '../../ui/plural';
import { GRADE_NAMES, medalLabel, TrackMedal } from '../../ui/TrackMedal';

/**
 * Cuánto falta para el grado que sigue: «Plata: 12 de 28 niveles». El bronce es un solo jefe, el del primer mundo (lo
 * dice la explicación de arriba del estante): «Bronce: 0 de 1».
 */
export function nextGradeText({ grade, current, target }: { grade: MedalGrade; current: number; target: number }): string {
  const of = (one: string, many: string) => `${current} de ${plural(target, one, many)}`;
  switch (grade) {
    case 'bronce':
      return `${GRADE_NAMES.bronce}: ${current} de ${target}`;
    case 'plata':
      return `${GRADE_NAMES.plata}: ${of('nivel', 'niveles')}`;
    case 'oro':
      return `${GRADE_NAMES.oro}: ${of('nivel', 'niveles')} con 3 estrellas`;
    case 'epica':
      return `${GRADE_NAMES.epica}: ${of('jefe', 'jefes')} en legendario`;
  }
}

/** «Medalla de oro de Rust» dentro de una frase: «Destacar la medalla de oro de Rust». */
const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

export function MedalShelf() {
  const { progress, setProgress, tracks } = useGame();
  const featured = currentLook(progress, tracks).medal;
  const grades = tracks.map((t) => medalGrade(progress, t));
  const titleId = useId();

  return (
    <div className="medals">
      <h2 className="section-title" id={titleId}>
        Medallas <span className="muted small">{grades.filter(Boolean).length}/{tracks.length}</span>
      </h2>
      <p className="muted small medal-rules">
        Una por pista, que sube de grado: bronce al vencer al jefe del primer mundo; plata al jugar todos sus niveles (los
        saltados con la prueba no cuentan); oro con 3 estrellas en todos, y épica al vencer además a cada jefe en modo
        legendario. La que destaques sale junto a tu nombre en el ranking.
      </p>
      <ul className="medal-shelf" aria-label="Medallas por pista">
        {tracks.map((t, i) => {
          const grade = grades[i];
          const next = nextMedal(progress, t);
          const label = grade && medalLabel(t.name, grade);
          const pressed = featured === t.id;
          return (
            <li key={t.id} className={`medal-card${grade ? '' : ' is-locked'}`}>
              <TrackMedal trackId={t.id} grade={grade ?? 'bronce'} size={72} locked={!grade} />
              <span className="medal-name">{label || t.name}</span>
              {next && <span className="medal-next">{nextGradeText(next)}</span>}
              {label && (
                <button
                  type="button"
                  className="medal-pick"
                  aria-pressed={pressed}
                  // Otro toque la quita: destacar es elegir una o ninguna.
                  onClick={() => setProgress((p) => setLook(p, { medal: currentLook(p, tracks).medal === t.id ? null : t.id }, tracks, new Date()))}
                >
                  {pressed && <Glyph name="check" size={16} />}
                  Destacar <span className="sr-only">la {inSentence(label)}</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
