// «Tu año en Políglota» (issue #236): la tarjeta del perfil con el resumen del año (core/year.ts) y su texto para
// compartir. Del 1 de diciembre al 31 de enero sale sola; el resto del año se abre desde el calendario de la racha.

import { forwardRef } from 'react';
import { monthName } from '../../core/quests';
import { highlightText, yearShareText, type YearSummary } from '../../core/year';
import { plural } from '../../ui/plural';
import { ShareBox } from '../../ui/Share';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** El encabezado recibe el foco al abrirla desde el calendario: así el lector la lee y el teclado sigue desde ahí. */
export const YearCard = forwardRef<HTMLHeadingElement, { summary: YearSummary; partial: boolean }>(function YearCard({ summary: s, partial }, ref) {
  const titleId = `anio-${s.year}`;
  return (
    <section className="card year-card" aria-labelledby={titleId}>
      <h2 id={titleId} ref={ref} tabIndex={-1}>
        Tu {s.year} en Políglota
      </h2>
      {partial && <p className="muted small">Lo que va del año.</p>}
      <dl className="year-stats">
        <div><dt>Días que jugaste</dt><dd>{s.daysPlayed}</dd></div>
        <div><dt>XP del año</dt><dd>{s.xp.toLocaleString('es')}</dd></div>
        <div><dt>Mejor mes</dt><dd>{capital(monthName(s.bestMonth.month).split(' de ')[0])} <span className="muted small">{s.bestMonth.xp.toLocaleString('es')} XP</span></dd></div>
        <div><dt>Racha más larga</dt><dd>{plural(s.longestStreak, 'día', 'días')}</dd></div>
        <div><dt>Niveles nuevos</dt><dd>{s.levels}</dd></div>
        <div className={s.tracks.length > 1 ? 'year-wide' : undefined}><dt>Pistas terminadas</dt><dd>{s.tracks.length > 0 ? s.tracks.join(', ') : 0}</dd></div>
        {s.highlight && <div className="year-wide"><dt>Lo más alto</dt><dd>{capital(highlightText(s.highlight))}</dd></div>}
      </dl>
      <ShareBox text={yearShareText(s)} label="Copiar mi año" copiedNote="Tu año, copiado al portapapeles." />
    </section>
  );
});
