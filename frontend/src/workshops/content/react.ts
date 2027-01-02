// El taller y el lab de React. El componente del jugador no corre: el lector (jsx-reader.ts, en el worker) lo lee y
// dice qué dibuja con ciertas props, como `renderToStaticMarkup`, y qué devuelve su reductor con ciertas acciones. Las
// pruebas miran eso (los elementos, su texto, las `key` de cada lista, los hooks y si hay un manejador), nunca el código
// por su texto. No hay clics: un botón se revisa por lo que dice y por tener su `onClick`. Los ids son claves del
// progreso guardado: no se renombran.

import { returned, same } from '../grade';
import { drawn, drawnText, handles, keysOk, listKeys, parts, sentBy, textOf, untouched, usedHook } from '../react-page';
import type { StepRun, WorkshopDef, WValue } from '../types';

// ── Los datos de las pruebas ─────────────────────────────────────────────────

const ADA = { id: 1, name: 'Ada', role: 'Capitana', onDuty: true };
const BRUNO = { id: 2, name: 'Bruno', role: 'Piloto', onDuty: false };
const CARLA = { id: 3, name: 'Carla', role: 'Ingeniera', onDuty: true };
const DARA = { id: 7, name: 'Dara', role: 'Médica', onDuty: false };
const CREW = [ADA, BRUNO, CARLA];

/** Los `<li>` de arriba de la primera lista del dibujo número `i`. */
const items = (run: StepRun, i: number) => {
  const ul = parts(run, i, 'ul')[0];
  return ul ? [...ul.children].filter((c) => c.tagName === 'LI') : [];
};

/** Si el dibujo número `i` trae una lista con un `<li>` por tripulante, y en cada uno su nombre y su rol, en orden. */
const listsCrew = (run: StepRun, i: number, crew: readonly { name: string; role: string }[]) => {
  const lis = items(run, i);
  return lis.length === crew.length && lis.every((li, k) => textOf(li.querySelector('h2')) === crew[k].name && textOf(li.querySelector('p')) === crew[k].role);
};

// ── Taller: El panel de la tripulación ───────────────────────────────────────

const TITLE = `function PanelTitle() {
  return <h1>Panel de la tripulación</h1>;
}
`;
const CARD = `function CrewCard({ name, role }) {
  return (
    <article>
      <h2>{name}</h2>
      <p>{role}</p>
    </article>
  );
}
`;
const CARD_DEFAULT = CARD.replace('{ name, role }', "{ name, role = 'Sin asignar' }");
const LIST = `function CrewList({ crew }) {
  return (
    <ul>
      {crew.map((member) => (
        <li key={member.id}>
          <CrewCard name={member.name} role={member.role} />
        </li>
      ))}
    </ul>
  );
}
`;
const LIST_DUTY = LIST.replace(
  '          <CrewCard name={member.name} role={member.role} />\n',
  '          <CrewCard name={member.name} role={member.role} />\n          {member.onDuty && <strong>De guardia</strong>}\n',
);
const LIST_EMPTY = LIST_DUTY.replace('function CrewList({ crew }) {\n', "function CrewList({ crew }) {\n  if (crew.length === 0) {\n    return <p>Nadie a bordo.</p>;\n  }\n");
const REDUCER = `function crewReducer(crew, action) {
  switch (action.type) {
    case 'add':
      return [...crew, action.member];
    case 'remove':
      return crew.filter((member) => member.id !== action.id);
    default:
      return crew;
  }
}
`;
const LIST_BUTTONS = LIST_EMPTY.replace('function CrewList({ crew }) {', 'function CrewList({ crew, onRemove }) {').replace(
  '          {member.onDuty && <strong>De guardia</strong>}\n',
  '          {member.onDuty && <strong>De guardia</strong>}\n          <button onClick={() => onRemove(member.id)}>Quitar</button>\n',
);
const PANEL = `function CrewPanel({ initial }) {
  const [crew, dispatch] = useReducer(crewReducer, initial);
  return (
    <main>
      <PanelTitle />
      <CrewList crew={crew} onRemove={(id) => dispatch({ type: 'remove', id })} />
    </main>
  );
}
`;

const START = `// El panel de la tripulación
`;
const PANEL_1 = `${START}
${TITLE}`;
const PANEL_2 = `${PANEL_1}
${CARD}`;
const PANEL_3 = `${PANEL_1}
${CARD_DEFAULT}`;
const PANEL_4 = `${PANEL_3}
${LIST}`;
const PANEL_5 = `${PANEL_3}
${LIST_DUTY}`;
const PANEL_6 = `${PANEL_3}
${LIST_EMPTY}`;
const PANEL_7 = `${PANEL_6}
${REDUCER}`;
const PANEL_8 = `import { useReducer } from 'react';

${START}
${TITLE}
${CARD_DEFAULT}
${LIST_BUTTONS}
${REDUCER}
${PANEL}`;

const panelDeLaTripulacion: WorkshopDef = {
  id: 'panel-de-la-tripulacion',
  kind: 'taller',
  lang: 'react',
  trackId: 'react',
  title: 'El panel de la tripulación',
  tagline: 'El panel que dice quién viaja, quién está de guardia, y que deja quitar a alguien de la lista.',
  topics: ['componentes', 'props', 'listas y key', 'condiciones', 'reductores', 'useReducer'],
  intro:
    'La nave quiere un panel con su tripulación. Vas a armarlo con componentes de React, uno por paso, en un solo archivo. ' +
    'Tu código no corre: se lee, y las pruebas miran **lo que dibuja** cada componente con ciertas props y lo que devuelve tu reductor. ' +
    'No hay clics: un botón se revisa por lo que dice y por tener su `onClick`.',
  start: START,
  steps: [
    {
      instructions: [
        'Un **componente** es una función que devuelve lo que dibuja, escrito en JSX. Su nombre empieza con **mayúscula**: así React sabe que `<Greeting />` es tuyo y no una etiqueta de HTML.',
        '',
        '```jsx',
        'function Greeting() {',
        '  return <p>Hola, estación</p>;',
        '}',
        '```',
        '',
        'Escribe el componente `PanelTitle`, que dibuja el título del panel: un `<h1>` que dice `Panel de la tripulación`.',
      ].join('\n'),
      tests: [
        {
          text: '`<PanelTitle />` dibuja un solo `<h1>`.',
          hint: 'Declara una función llamada `PanelTitle`, con mayúscula, que devuelva un `<h1>…</h1>`.',
          check: (run) => parts(run, 0, 'h1').length === 1,
        },
        {
          text: 'El `<h1>` dice `Panel de la tripulación`.',
          hint: 'Revisa el texto letra por letra, con su tilde.',
          check: (run) => textOf(parts(run, 0, 'h1')[0]) === 'Panel de la tripulación',
        },
      ],
      solution: PANEL_1,
      inspect: { renders: [{ component: 'PanelTitle', preview: true }] },
    },
    {
      instructions: [
        'Lo que se escribe como atributo de un componente le llega en **un solo objeto**, sus *props*. Lo normal es desestructurarlo en el parámetro y poner cada valor entre llaves:',
        '',
        '```jsx',
        'function Planet({ name, moons }) {',
        '  return <section><h3>{name}</h3><p>{moons} lunas</p></section>;',
        '}',
        '',
        '<Planet name="Marte" moons={2} />',
        '```',
        '',
        'Escribe `CrewCard`, la tarjeta de un tripulante. Recibe `name` y `role`, y dibuja un `<article>` con el nombre en un `<h2>` y el rol en un `<p>`.',
      ].join('\n'),
      tests: [
        {
          text: '`<CrewCard />` dibuja un `<article>`.',
          hint: 'La tarjeta entera va dentro de `<article>…</article>`: es lo que devuelve el componente.',
          check: (run) => [0, 1].every((i) => parts(run, i, 'article').length === 1),
        },
        {
          text: 'El `<h2>` dice el nombre que recibe: `Ada` con `name="Ada"`, `Bruno` con `name="Bruno"`.',
          hint: 'Dibuja la prop entre llaves, no un nombre escrito a mano.',
          check: (run) => textOf(parts(run, 0, 'article h2')[0]) === 'Ada' && textOf(parts(run, 1, 'article h2')[0]) === 'Bruno',
        },
        {
          text: 'El `<p>` dice el rol que recibe.',
          hint: 'Lo mismo con el rol, en un `<p>` después del `<h2>`.',
          check: (run) => textOf(parts(run, 0, 'article h2 + p')[0]) === 'Capitana' && textOf(parts(run, 1, 'article h2 + p')[0]) === 'Piloto',
        },
      ],
      solution: PANEL_2,
      inspect: {
        renders: [
          { component: 'CrewCard', props: { name: 'Ada', role: 'Capitana' }, preview: true },
          { component: 'CrewCard', props: { name: 'Bruno', role: 'Piloto' } },
        ],
      },
    },
    {
      instructions: [
        'Una prop que no llega vale `undefined`, y `undefined` no se dibuja: el `<p>` quedaría vacío. Al desestructurar, un `=` le da un valor por omisión:',
        '',
        '```jsx',
        "function Planet({ name, moons = 'sin datos' }) { … }",
        '```',
        '',
        'Haz que la tarjeta diga `Sin asignar` cuando no recibe `role`. Si lo recibe, dice ese rol, como antes.',
      ].join('\n'),
      tests: [
        {
          text: 'Sin `role`, el `<p>` dice `Sin asignar`.',
          hint: 'Dale a `role` un valor por omisión en el parámetro, o usa `??` al dibujarlo.',
          check: (run) => textOf(parts(run, 0, 'article h2 + p')[0]) === 'Sin asignar' && textOf(parts(run, 0, 'article h2')[0]) === 'Dara',
        },
        {
          text: 'Con `role`, dice ese rol: `Médica` con `role="Médica"`.',
          hint: 'El valor por omisión vale solo cuando la prop no llega.',
          check: (run) => textOf(parts(run, 1, 'article h2 + p')[0]) === 'Médica',
        },
      ],
      solution: PANEL_3,
      inspect: {
        renders: [
          { component: 'CrewCard', props: { name: 'Dara' }, preview: true },
          { component: 'CrewCard', props: { name: 'Dara', role: 'Médica' } },
        ],
      },
    },
    {
      instructions: [
        'Para dibujar una lista, convierte el arreglo en elementos con `map`. Cada elemento de la lista lleva una `key`: un valor **único entre hermanos y estable**, casi siempre el `id` del dato.',
        '',
        '```jsx',
        'function Moons({ moons }) {',
        '  return <ol>{moons.map((moon) => <li key={moon.code}>{moon.label}</li>)}</ol>;',
        '}',
        '```',
        '',
        'Escribe `CrewList`. Recibe `crew`, una lista de tripulantes (`{ id, name, role, onDuty }`), y dibuja un `<ul>` con un `<li>` por tripulante, en el mismo orden. Dentro de cada `<li>` va su `<CrewCard>`. La `key` de cada `<li>` es el `id` del tripulante.',
      ].join('\n'),
      tests: [
        {
          text: '`<CrewList crew={…} />` dibuja un `<ul>` con un `<li>` por tripulante: 3 con tres, 1 con uno.',
          hint: 'Recorre `crew` con `map` y devuelve un `<li>` por cada uno, dentro del `<ul>`.',
          check: (run) => items(run, 0).length === 3 && items(run, 1).length === 1,
        },
        {
          text: 'Cada `<li>` trae la tarjeta de su tripulante, con su nombre y su rol, en orden.',
          hint: 'Dentro del `<li>`, `<CrewCard name={…} role={…} />` con los datos del tripulante de esa vuelta.',
          check: (run) => listsCrew(run, 0, CREW) && listsCrew(run, 1, [DARA]),
        },
        {
          text: 'La `key` de cada `<li>` es el `id` de su tripulante.',
          hint: 'La `key` va en el elemento que devuelve `map`, el `<li>`, y no en lo que va adentro.',
          check: (run) => keysOk(run, 0) && same(listKeys(run, 0) as WValue, ['1', '2', '3']) && same(listKeys(run, 1) as WValue, ['7']),
        },
      ],
      solution: PANEL_4,
      inspect: {
        renders: [
          { component: 'CrewList', props: { crew: CREW }, preview: true },
          { component: 'CrewList', props: { crew: [DARA] } },
        ],
      },
    },
    {
      instructions: [
        'Para dibujar algo **o nada** según una condición, `&&`: si lo de la izquierda es falso, no se dibuja lo de la derecha.',
        '',
        '```jsx',
        '<li>{moon.label}{moon.frozen && <em> (helada)</em>}</li>',
        '```',
        '',
        'Dentro del `<li>` de quien está de guardia (`onDuty: true`), después de su tarjeta, dibuja `<strong>De guardia</strong>`. Los demás no llevan nada más.',
      ].join('\n'),
      tests: [
        {
          text: 'Los de guardia llevan su `<strong>De guardia</strong>`: Ada y Carla.',
          hint: 'Usa `&&` con el `onDuty` del tripulante de esa vuelta, dentro de su `<li>`.',
          check: (run) => {
            const lis = items(run, 0);
            return lis.length === 3 && [0, 2].every((k) => textOf(lis[k].querySelector('strong')) === 'De guardia');
          },
        },
        {
          text: 'Quien no está de guardia no lleva nada más que su tarjeta: Bruno.',
          hint: 'La condición es `onDuty` del tripulante de esa vuelta, no una que valga para todos.',
          check: (run) => {
            const li = items(run, 0)[1];
            return !!li && li.querySelector('strong') === null && textOf(li) === textOf(li.querySelector('article'));
          },
        },
      ],
      solution: PANEL_5,
      inspect: { renders: [{ component: 'CrewList', props: { crew: CREW }, preview: true }] },
    },
    {
      instructions: [
        'Un componente puede devolver otra cosa según lo que recibe, con un `if` antes del `return`:',
        '',
        '```jsx',
        'if (moons.length === 0) {',
        '  return <p>Sin lunas.</p>;',
        '}',
        '```',
        '',
        'Cuidado con `{lista.length && …}`: con la lista vacía, `0` no es `false`, y React dibuja el `0`.',
        '',
        'Si `crew` viene vacía, que `CrewList` no dibuje el `<ul>`: solo un `<p>` que diga `Nadie a bordo.`',
      ].join('\n'),
      tests: [
        {
          text: 'Con la lista vacía, se dibuja solo `<p>Nadie a bordo.</p>`, sin `<ul>`.',
          hint: 'Pregunta por `crew.length === 0` antes de dibujar la lista.',
          check: (run) => parts(run, 0, 'ul').length === 0 && textOf(parts(run, 0, 'p')[0]) === 'Nadie a bordo.' && drawnText(run, 0) === 'Nadie a bordo.',
        },
        {
          text: 'Con tripulantes, la lista sigue igual, sin el aviso.',
          hint: 'El aviso va solo cuando no hay nadie.',
          check: (run) => listsCrew(run, 1, CREW) && !drawnText(run, 1).includes('Nadie a bordo'),
        },
      ],
      solution: PANEL_6,
      inspect: {
        renders: [
          { component: 'CrewList', props: { crew: [] }, preview: true },
          { component: 'CrewList', props: { crew: CREW } },
        ],
      },
    },
    {
      instructions: [
        'Un **reductor** junta en una función las reglas para cambiar un estado: recibe el estado y una **acción** (un objeto con su `type` y lo que haga falta) y devuelve el estado nuevo. Es **puro**: no cambia lo que recibe, arma uno nuevo.',
        '',
        '```jsx',
        'function hatchReducer(hatch, action) {',
        '  switch (action.type) {',
        "    case 'open':",
        '      return { ...hatch, open: true };',
        "    case 'close':",
        '      return { ...hatch, open: false };',
        '    default:',
        '      return hatch;',
        '  }',
        '}',
        '```',
        '',
        'Escribe `crewReducer(crew, action)`: con `{ type: \'add\', member }` devuelve una lista nueva con `member` al final; con `{ type: \'remove\', id }`, una sin el tripulante de ese `id`; con cualquier otra acción, la misma lista.',
      ].join('\n'),
      tests: [
        {
          text: "Con `{ type: 'add', member }`, devuelve la lista con `member` al final.",
          hint: 'Arma una lista nueva con todo lo de antes y el nuevo al final: `...` copia lo de una lista dentro de otra.',
          check: (run) => same(returned(run, 0), [ADA, DARA]),
        },
        {
          text: "Con `{ type: 'remove', id: 2 }`, devuelve la lista sin Bruno; con un `id` que no está, la deja igual.",
          hint: '`filter` se queda con los que tienen otro `id`.',
          check: (run) => same(returned(run, 1), [ADA, CARLA]) && same(returned(run, 3), CREW),
        },
        {
          text: 'Con otra acción, devuelve la misma lista.',
          hint: 'El `default` del `switch` (o el último `return`) devuelve `crew` tal cual.',
          check: (run) => same(returned(run, 2), [ADA]),
        },
        {
          text: 'No cambia la lista que recibe: devuelve una nueva.',
          hint: '`push` y `splice` cambian la lista que llegó. Arma una nueva con `[...crew, …]` o con `filter`.',
          check: (run) => [0, 1, 2, 3].every((i) => untouched(run, i)),
        },
      ],
      solution: PANEL_7,
      inspect: {
        calls: [
          { fn: 'crewReducer', args: [[ADA], { type: 'add', member: DARA }] },
          { fn: 'crewReducer', args: [CREW, { type: 'remove', id: 2 }] },
          { fn: 'crewReducer', args: [[ADA], { type: 'rename', id: 1, name: 'Ana' }] },
          { fn: 'crewReducer', args: [CREW, { type: 'remove', id: 9 }] },
        ],
        renders: [{ component: 'CrewList', props: { crew: CREW }, preview: true }],
      },
    },
    {
      instructions: [
        '`useReducer(reducer, inicial)` guarda un estado en el componente y devuelve dos cosas: el estado de ahora y `dispatch`, que manda una acción al reductor. Se importa de React:',
        '',
        '```jsx',
        "import { useReducer } from 'react';",
        '',
        'function Hatch({ start }) {',
        '  const [hatch, dispatch] = useReducer(hatchReducer, start);',
        "  return <button onClick={() => dispatch({ type: 'open' })}>{hatch.open ? 'Abierta' : 'Cerrada'}</button>;",
        '}',
        '```',
        '',
        'A `onClick` se le pasa **una función**, que React llama al tocar el botón. `onClick={dispatch(…)}` la llamaría al dibujar.',
        '',
        'Escribe `CrewPanel`. Recibe `initial`, la tripulación de partida, y la guarda con `useReducer` y tu `crewReducer`. Dibuja `<PanelTitle />` y la `<CrewList>` con esa tripulación. Dale a `CrewList` una prop `onRemove` que reciba un `id` y mande `{ type: \'remove\', id }`, y haz que cada `<li>` de la lista traiga un `<button>` que diga `Quitar` y llame a `onRemove` con su `id` al tocarlo.',
      ].join('\n'),
      tests: [
        {
          text: '`<CrewPanel initial={…} />` dibuja el título y un `<li>` por tripulante de `initial`.',
          hint: 'Devuelve `<PanelTitle />` y `<CrewList crew={…} />` juntos, dentro de un elemento o de un `<>…</>`.',
          check: (run) => textOf(parts(run, 0, 'h1')[0]) === 'Panel de la tripulación' && listsCrew(run, 0, CREW),
        },
        {
          text: 'Guarda la tripulación con `useReducer` y `crewReducer`.',
          hint: "Llama a `useReducer` con tu reductor y la tripulación de partida; `useReducer` se importa de `'react'`.",
          check: (run) => usedHook(run, 0, 'useReducer', 'crewReducer'),
        },
        {
          text: 'Cada `<li>` trae un botón `Quitar` con su `onClick`.',
          hint: 'El botón va en `CrewList`, dentro del `<li>`. A su `onClick` le va una función, no una llamada: `onClick={() => …}`.',
          check: (run) => {
            const lis = items(run, 0);
            return lis.length === 3 && lis.every((li) => {
              const b = li.querySelectorAll('button');
              return b.length === 1 && textOf(b[0]) === 'Quitar' && handles(b[0], 'click');
            });
          },
        },
        {
          text: "Tocar el `Quitar` de un tripulante manda `{ type: 'remove', id }` con su `id`.",
          hint: 'El `onClick` llama a `onRemove` con el `id` de ese tripulante, y `onRemove` lo manda a `dispatch`.',
          check: (run) => {
            const lis = items(run, 0);
            return lis.length === 3 && lis.every((li, j) => same(sentBy(run, 0, li.querySelector('button')) as WValue, [{ type: 'remove', id: CREW[j].id }]));
          },
        },
        {
          text: 'Con `initial` vacía, el panel dice `Nadie a bordo.`',
          hint: 'Con el aviso de `CrewList` del paso anterior basta: el panel le pasa la tripulación tal cual.',
          check: (run) => textOf(parts(run, 1, 'h1')[0]) === 'Panel de la tripulación' && parts(run, 1, 'ul').length === 0 && drawnText(run, 1).endsWith('Nadie a bordo.'),
        },
      ],
      solution: PANEL_8,
      inspect: {
        renders: [
          { component: 'CrewPanel', props: { initial: CREW }, preview: true },
          { component: 'CrewPanel', props: { initial: [] } },
        ],
      },
    },
  ],
};

// ── Lab: Botiquín de a bordo ─────────────────────────────────────────────────

const GAUZE = { id: 'g1', name: 'Gasas', units: 4 };
const SERUM = { id: 's2', name: 'Suero', units: 0 };
const SPLINT = { id: 'f3', name: 'Férula', units: 1 };
const KIT = [GAUZE, SERUM, SPLINT];

const kitItems = (run: StepRun, i: number) => items(run, i);
/** El texto de un `<li>` del botiquín sin lo de su botón. */
const itemText = (li: Element) => {
  const copy = li.cloneNode(true) as Element;
  for (const b of copy.querySelectorAll('button')) b.remove();
  return textOf(copy);
};
const showsUnits = (text: string, name: string, units: number) => text.includes(name) && new RegExp(`(^|\\D)${units}(\\D|$)`).test(text) && !text.includes('Agotado');
const showsEmpty = (text: string, name: string) => text.includes(name) && text.includes('Agotado') && !/\d/.test(text);

const KIT_SOLUTION = `import { useReducer } from 'react';

function kitReducer(items, action) {
  switch (action.type) {
    case 'use':
      return items.map((item) =>
        item.id === action.id ? { ...item, units: Math.max(0, item.units - 1) } : item,
      );
    case 'restock':
      return items.map((item) =>
        item.id === action.id ? { ...item, units: item.units + action.amount } : item,
      );
    default:
      return items;
  }
}

function KitItem({ name, units, onUse }) {
  return (
    <li>
      {name}: {units === 0 ? 'Agotado' : units}
      <button onClick={onUse}>Usar</button>
    </li>
  );
}

function Kit({ initial }) {
  const [items, dispatch] = useReducer(kitReducer, initial);
  return (
    <section>
      <h1>Botiquín</h1>
      {items.length === 0 ? (
        <p>El botiquín está vacío.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <KitItem
              key={item.id}
              name={item.name}
              units={item.units}
              onUse={() => dispatch({ type: 'use', id: item.id })}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
`;

const botiquinDeABordo: WorkshopDef = {
  id: 'botiquin-de-a-bordo',
  kind: 'lab',
  lang: 'react',
  trackId: 'react',
  title: 'Botiquín de a bordo',
  tagline: 'Lo que queda en el botiquín, lo que se acabó y un botón para usar cada cosa, con un reductor. Sin guía.',
  topics: ['componentes', 'props', 'listas y key', 'condiciones', 'reductores', 'useReducer'],
  intro:
    'La enfermería quiere ver su botiquín. Esta vez no hay pasos: están las historias de lo que tiene que hacer y sus pruebas. ' +
    'Cada remedio es `{ id, name, units }`. Como en el taller, tu código se lee y no corre: las pruebas miran lo que dibujan tus componentes y lo que devuelve tu reductor.',
  start: `// El botiquín de a bordo
`,
  steps: [
    {
      instructions: [
        '- `kitReducer(items, action)` es el reductor de la lista de remedios, y no cambia la que recibe.',
        "  - `{ type: 'use', id }` resta una unidad a ese remedio, sin bajar de 0.",
        "  - `{ type: 'restock', id, amount }` le suma `amount` unidades.",
        '  - Con otra acción, devuelve la misma lista.',
        '- `<KitItem name units />` dibuja un `<li>` con el nombre y las unidades que quedan. Con 0 unidades dice `Agotado`, sin el número.',
        "- `<Kit initial />` guarda la lista con `useReducer` y `kitReducer`. Dibuja un `<h1>` que dice `Botiquín` y un `<ul>` con un `KitItem` por remedio, en orden y con el `id` como `key`. Cada `<li>` trae un botón `Usar` que manda `{ type: 'use', id }` al tocarlo.",
        '- Si `initial` viene vacía, `Kit` no dibuja el `<ul>`: dice `El botiquín está vacío.` en un `<p>`.',
      ].join('\n'),
      tests: [
        {
          text: "`kitReducer` con `{ type: 'use', id }` resta una unidad a ese remedio y a ningún otro.",
          hint: 'Recorre la lista con `map` y cambia solo el que tiene ese `id`, con una copia: `{ ...item, units: … }`.',
          check: (run) => same(returned(run, 0), [{ ...GAUZE, units: 3 }, SERUM, SPLINT]),
        },
        {
          text: 'Un remedio con 0 unidades se queda en 0.',
          hint: '`Math.max(0, …)` no deja bajar de cero.',
          check: (run) => same(returned(run, 1), KIT),
        },
        {
          text: "Con `{ type: 'restock', id, amount }`, suma `amount` unidades a ese remedio.",
          hint: 'Como el de usar, pero sumando `action.amount`.',
          check: (run) => same(returned(run, 2), [GAUZE, SERUM, { ...SPLINT, units: 6 }]),
        },
        {
          text: 'Con otra acción, devuelve la misma lista.',
          hint: 'El `default` devuelve `items` tal cual.',
          check: (run) => same(returned(run, 3), KIT),
        },
        {
          text: '`kitReducer` no cambia la lista ni los remedios que recibe.',
          hint: 'Cambiar `item.units` cambia el remedio que llegó: arma uno nuevo con `{ ...item, units: … }`.',
          check: (run) => [0, 1, 2, 3].every((i) => untouched(run, i)),
        },
        {
          text: '`<KitItem />` dibuja un `<li>` con el nombre y las unidades que quedan.',
          hint: 'Dentro del `<li>`, `{name}` y `{units}`.',
          check: (run) => {
            const a = parts(run, 0, 'li');
            const b = parts(run, 1, 'li');
            return a.length === 1 && b.length === 1 && showsUnits(itemText(a[0]), 'Gasas', 4) && showsUnits(itemText(b[0]), 'Férula', 1);
          },
        },
        {
          text: 'Con 0 unidades, dice `Agotado` y no el número.',
          hint: 'Una cosa o la otra: `{units === 0 ? … : …}`.',
          check: (run) => {
            const li = parts(run, 2, 'li');
            return li.length === 1 && showsEmpty(itemText(li[0]), 'Suero');
          },
        },
        {
          text: '`<Kit />` dibuja el `<h1>` `Botiquín` y un `<li>` por remedio, en orden, con el `id` como `key`.',
          hint: 'Recorre la lista que guarda el reductor con `map`, y la `key` va en el `<KitItem>` que devuelve `map`.',
          check: (run) => {
            const lis = kitItems(run, 3);
            return (
              textOf(parts(run, 3, 'h1')[0]) === 'Botiquín' &&
              lis.length === 3 &&
              KIT.every((k, i) => itemText(lis[i]).includes(k.name)) &&
              keysOk(run, 3) &&
              same(listKeys(run, 3) as WValue, ['g1', 's2', 'f3'])
            );
          },
        },
        {
          text: 'Cada `<li>` trae un botón `Usar` con su `onClick`.',
          hint: 'A `onClick` le va una función, que manda la acción al tocarlo: `() => dispatch(…)`.',
          check: (run) => {
            const lis = kitItems(run, 3);
            return lis.length === 3 && lis.every((li) => {
              const b = li.querySelectorAll('button');
              return b.length === 1 && textOf(b[0]) === 'Usar' && handles(b[0], 'click');
            });
          },
        },
        {
          text: "Tocar el `Usar` de un remedio manda `{ type: 'use', id }` con su `id`.",
          hint: 'El `onClick` de cada botón manda a `dispatch` la acción con el `id` de ese remedio.',
          check: (run) => {
            const lis = kitItems(run, 3);
            return lis.length === 3 && lis.every((li, j) => same(sentBy(run, 3, li.querySelector('button')) as WValue, [{ type: 'use', id: KIT[j].id }]));
          },
        },
        {
          text: '`Kit` guarda la lista con `useReducer` y `kitReducer`.',
          hint: "Llama a `useReducer` con tu reductor y la lista de partida; se importa de `'react'`.",
          check: (run) => usedHook(run, 3, 'useReducer', 'kitReducer'),
        },
        {
          text: 'Con `initial` vacía, dice `El botiquín está vacío.` y no dibuja el `<ul>`.',
          hint: 'Pregunta por el largo de la lista antes de dibujarla.',
          check: (run) => drawn(run, 4) !== null && parts(run, 4, 'ul').length === 0 && textOf(parts(run, 4, 'p')[0]) === 'El botiquín está vacío.',
        },
      ],
      solution: KIT_SOLUTION,
      inspect: {
        calls: [
          { fn: 'kitReducer', args: [KIT, { type: 'use', id: 'g1' }] },
          { fn: 'kitReducer', args: [KIT, { type: 'use', id: 's2' }] },
          { fn: 'kitReducer', args: [KIT, { type: 'restock', id: 'f3', amount: 5 }] },
          { fn: 'kitReducer', args: [KIT, { type: 'open' }] },
        ],
        renders: [
          { component: 'KitItem', props: { name: 'Gasas', units: 4 } },
          { component: 'KitItem', props: { name: 'Férula', units: 1 } },
          { component: 'KitItem', props: { name: 'Suero', units: 0 } },
          { component: 'Kit', props: { initial: KIT }, preview: true },
          { component: 'Kit', props: { initial: [] } },
        ],
      },
    },
  ],
};

export const REACT_WORKSHOPS: readonly WorkshopDef[] = [panelDeLaTripulacion, botiquinDeABordo];
