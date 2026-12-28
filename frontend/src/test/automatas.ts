// Armar un autómata en la tabla de transiciones de Autómatas como lo hace alguien con el teclado y el mouse: agregar
// estados, marcar el inicial y los que aceptan, y elegir el destino de cada símbolo. Lo usan las pruebas del puzzle y
// de la sección.

import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import type { Dfa } from '../puzzles/automatas/dfa';

export async function fillAutomaton(user: ReturnType<typeof userEvent.setup>, dfa: Dfa): Promise<void> {
  for (let s = 1; s < dfa.accepting.length; s++) await user.click(screen.getByRole('button', { name: 'Agregar un estado' }));
  await user.click(screen.getByRole('radio', { name: `q${dfa.start} es el inicial` }));
  for (let s = 0; s < dfa.accepting.length; s++) {
    if (dfa.accepting[s]) await user.click(screen.getByRole('checkbox', { name: `q${s} acepta` }));
    for (let i = 0; i < dfa.alphabet.length; i++) {
      const t = dfa.delta[s][i];
      await user.selectOptions(screen.getByRole('combobox', { name: `Desde q${s} con ${dfa.alphabet[i]}` }), t === null ? '— rechaza' : `q${t}`);
    }
  }
}
