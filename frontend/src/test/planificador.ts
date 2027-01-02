// El Planificador en las pruebas de pantalla: escribir el plan de cada núcleo, o elegir la política y el quantum.

import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { POLICY_NAMES, type Policy } from '../puzzles/planificador/model';
import type { PlanificadorDef } from '../puzzles/planificador/puzzles';

export async function fillPlanificador(user: ReturnType<typeof userEvent.setup>, puzzle: PlanificadorDef, values: Readonly<Record<string, string>>): Promise<void> {
  if (puzzle.mode === 'policy') {
    if (values.policy) await user.click(screen.getByRole('radio', { name: new RegExp(`^${POLICY_NAMES[values.policy as Policy]} ·`) }));
    const q = screen.getByRole('textbox', { name: 'Quantum (solo round robin)' });
    await user.clear(q);
    if (values.quantum) await user.type(q, values.quantum);
    return;
  }
  const labels = puzzle.cores === 1 ? ['El orden en la CPU'] : ['El orden en el núcleo 1', 'El orden en el núcleo 2'];
  for (const [k, label] of labels.entries()) {
    const box = screen.getByRole('textbox', { name: label });
    await user.clear(box);
    const v = values[`core${k + 1}`];
    if (v) await user.type(box, v);
  }
}
