// Recuperar la racha, en el inicio (core/streakRepair.ts): el día de la vuelta dice de cuántos días era la racha que
// se cortó y cuántas partidas faltan para recuperarla. Solo ese día: al siguiente ya no está.

import { dayOf } from '../core/game';
import { REPAIR_SESSIONS, repairOffer } from '../core/streakRepair';
import { useGame } from '../state';
import { ProgressBar } from './common';
import { Glyph } from './Icons';
import { plural } from './plural';

export function StreakRepairStat() {
  const { progress } = useGame();
  const offer = repairOffer(progress, dayOf(new Date()));
  if (!offer) return null;
  const left = REPAIR_SESSIONS - offer.sessions;
  return (
    <div className="stat wide streak-repair">
      <Glyph name="flame" size={22} />
      <span className="grow">
        <strong>Recupera tu racha de {plural(offer.count, 'día')}</strong>
        <ProgressBar value={offer.sessions} max={REPAIR_SESSIONS} label="Partidas para recuperar la racha" valueText={`${offer.sessions} de ${REPAIR_SESSIONS} partidas`} />
        <span className="muted small">
          Solo hoy: {offer.sessions === 0 ? `juega ${plural(REPAIR_SESSIONS, 'partida')} que sumen a la racha.` : `${left === 1 ? 'te falta' : 'te faltan'} ${plural(left, 'partida')} que sumen a la racha.`}
        </span>
      </span>
    </div>
  );
}
