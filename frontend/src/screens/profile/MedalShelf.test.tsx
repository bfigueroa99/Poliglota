// @vitest-environment jsdom
// El estante de medallas del perfil: una por pista, las ganadas con su grado y las que faltan en silueta, con el
// grado que sigue y cuánto falta. La ganada se puede destacar (sale junto al nombre en el ranking).

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../../content';
import { levelKey, type Progress } from '../../core/game';
import { axeViolations, renderWithGame, savedProgress, seedProgress } from '../../test/utils';
import { Profile } from '../Profile';
import { nextGradeText } from './MedalShelf';

const record = { stars: 2, completions: 1, firstAt: 'x', lastAt: 'x' };
const VIM_LEVELS = BUNDLED_TRACKS.find((t) => t.id === 'vim')!.worlds.flatMap((w) => w.levels).length;

/** El jefe del primer mundo de Vim vencido: el bronce de Vim. */
const bronzeInVim = (): Partial<Progress> => ({ levels: { [levelKey('vim', 'jefe-primeros-pasos')]: record } });

const shelf = () => screen.getByRole('list', { name: 'Medallas por pista' });
const card = (name: RegExp) => within(shelf()).getAllByRole('listitem').find((li) => name.test(li.textContent ?? ''))!;

describe('el estante de medallas', () => {
  it('el estante muestra lo ganado y cuánto falta', async () => {
    seedProgress(bronzeInVim());
    renderWithGame(<Profile />);
    expect(screen.getByRole('heading', { level: 2, name: `Medallas 1/${BUNDLED_TRACKS.length}` })).toBeInTheDocument();
    // Todas las pistas, en el orden del contenido.
    expect(within(shelf()).getAllByRole('listitem').map((li) => li.querySelector('.medal-name')?.textContent)).toEqual(
      BUNDLED_TRACKS.map((t) => (t.id === 'vim' ? 'Medalla de bronce de Vim' : t.name)),
    );
    // Lo ganado, con su grado, y lo que sigue.
    const vim = card(/Medalla de bronce de Vim/);
    expect(vim).toHaveTextContent(`Plata: 1 de ${VIM_LEVELS} niveles`);
    expect(vim.querySelector('svg.track-medal')).toHaveClass('is-bronce');
    // Lo que falta: en silueta, con el grado que sigue.
    const rust = card(/^Rust/);
    expect(rust).toHaveTextContent('Bronce: 0 de 1');
    expect(rust).not.toHaveTextContent('Medalla');
    expect(rust.querySelector('svg.track-medal')).toHaveClass('is-locked');
    // Solo lo ganado se puede destacar.
    expect(within(rust).queryByRole('button')).toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  it('las pistas de ciencias de la computación también tienen su medalla, con su ícono al centro', async () => {
    // Algoritmos: el jefe de su primer mundo da el bronce, como en cualquier pista; su ícono (las barras) va en la cara.
    const algoritmos = BUNDLED_TRACKS.find((t) => t.id === 'algoritmos')!;
    const boss = algoritmos.worlds[0].levels.find((l) => l.boss)!;
    seedProgress({ levels: { [levelKey('algoritmos', boss.id)]: record } });
    renderWithGame(<Profile />);
    const card_ = card(/Medalla de bronce de Algoritmos/);
    expect(card_).toHaveTextContent(`Plata: 1 de ${algoritmos.worlds.flatMap((w) => w.levels).length} niveles`);
    expect(card_.querySelector('svg.track-medal')).toHaveClass('is-bronce');
    expect(card_.querySelector('.track-medal-mark svg.glyph')).not.toBeNull();
    expect(card_.querySelector('.track-medal-mark text')).toBeNull();
    expect(screen.getByRole('button', { name: 'Destacar la medalla de bronce de Algoritmos' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('cuánto falta, con el sustantivo que concuerda: «1 nivel», no «1 niveles»', () => {
    expect(nextGradeText({ grade: 'bronce', current: 0, target: 1 })).toBe('Bronce: 0 de 1');
    expect(nextGradeText({ grade: 'plata', current: 12, target: 28 })).toBe('Plata: 12 de 28 niveles');
    expect(nextGradeText({ grade: 'plata', current: 0, target: 1 })).toBe('Plata: 0 de 1 nivel');
    expect(nextGradeText({ grade: 'oro', current: 3, target: 9 })).toBe('Oro: 3 de 9 niveles con 3 estrellas');
    expect(nextGradeText({ grade: 'epica', current: 2, target: 7 })).toBe('Épica: 2 de 7 jefes en legendario');
    expect(nextGradeText({ grade: 'epica', current: 0, target: 1 })).toBe('Épica: 0 de 1 jefe en legendario');
  });

  it('destacar una medalla la pone en el look', async () => {
    seedProgress(bronzeInVim());
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const destacar = screen.getByRole('button', { name: 'Destacar la medalla de bronce de Vim' });
    expect(destacar).toHaveAttribute('aria-pressed', 'false');
    await user.click(destacar);
    expect(destacar).toHaveAttribute('aria-pressed', 'true');
    expect(savedProgress().look?.medal).toBe('vim');
    expect(await axeViolations()).toEqual([]);
    // Otro toque la quita: ninguna destacada.
    await user.click(destacar);
    expect(destacar).toHaveAttribute('aria-pressed', 'false');
    expect(savedProgress().look?.medal).toBeNull();
  });

  it('una destacada que ya no se respalda no se marca', () => {
    // La medalla de Rust guardada como destacada, sin el jefe vencido: el look la ignora (currentLook).
    seedProgress({ ...bronzeInVim(), look: { theme: 'papel', mascot: 'cursi', medal: 'rust' } });
    renderWithGame(<Profile />);
    expect(screen.getByRole('button', { name: 'Destacar la medalla de bronce de Vim' })).toHaveAttribute('aria-pressed', 'false');
  });
});
