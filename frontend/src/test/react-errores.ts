// Los errores típicos de los talleres de React y las otras formas correctas de escribir cada paso. Los usan las pruebas
// del contenido (workshops/jsx-reader.test.ts, que además compara cada forma correcta con react-dom/server de verdad) y
// la e2e (estatico/talleres.e2e.ts, en Chromium): cada prueba de cada paso tiene al menos un error que la hace fallar,
// y cada forma correcta pasa todas.

/** Cambia un trozo de la solución por otro. Si el trozo ya no está, lanza: así la tabla no queda vieja sin que se note. */
const swap =
  (from: string, to: string) =>
  (solution: string): string => {
    if (!solution.includes(from)) throw new Error(`No está en la solución: ${from}`);
    return solution.replace(from, to);
  };

const chain =
  (...fns: ((s: string) => string)[]) =>
  (s: string) =>
    fns.reduce((acc, f) => f(acc), s);

export interface ReactVariant {
  workshop: string;
  /** El paso, desde 0. */
  step: number;
  what: string;
  code: (solution: string) => string;
}

/** Un error típico y la prueba (desde 0) que tiene que fallar con él. Las demás pueden fallar o no. */
export interface ReactMistake extends ReactVariant {
  test: number;
}

const P = 'panel-de-la-tripulacion';
const K = 'botiquin-de-a-bordo';

const TITLE = 'function PanelTitle() {\n  return <h1>Panel de la tripulación</h1>;\n}';
const MAP = '{crew.map((member) => (\n        <li key={member.id}>\n          <CrewCard name={member.name} role={member.role} />\n        </li>\n      ))}';
const IF_EMPTY = '  if (crew.length === 0) {\n    return <p>Nadie a bordo.</p>;\n  }\n';
const REDUCER_BODY = `  switch (action.type) {
    case 'add':
      return [...crew, action.member];
    case 'remove':
      return crew.filter((member) => member.id !== action.id);
    default:
      return crew;
  }`;

export const REACT_MISTAKES: readonly ReactMistake[] = [
  { workshop: P, step: 0, test: 0, what: 'un h2', code: swap('<h1>Panel de la tripulación</h1>', '<h2>Panel de la tripulación</h2>') },
  { workshop: P, step: 0, test: 0, what: 'el texto sin etiqueta', code: swap('return <h1>Panel de la tripulación</h1>;', "return 'Panel de la tripulación';") },
  { workshop: P, step: 0, test: 0, what: 'con minúscula', code: swap('function PanelTitle()', 'function panelTitle()') },
  { workshop: P, step: 0, test: 0, what: 'sin return', code: swap('return <h1>', '<h1>') },
  { workshop: P, step: 0, test: 1, what: 'otro texto', code: swap('>Panel de la tripulación<', '>Panel de tripulación<') },

  { workshop: P, step: 1, test: 0, what: 'un div', code: chain(swap('<article>', '<div>'), swap('</article>', '</div>')) },
  { workshop: P, step: 1, test: 0, what: 'props sin desestructurar', code: swap('function CrewCard({ name, role })', 'function CrewCard(props)') },
  { workshop: P, step: 1, test: 1, what: 'el nombre escrito a mano', code: swap('<h2>{name}</h2>', '<h2>Ada</h2>') },
  { workshop: P, step: 1, test: 1, what: 'nombre y rol cambiados', code: swap('<h2>{name}</h2>\n      <p>{role}</p>', '<h2>{role}</h2>\n      <p>{name}</p>') },
  { workshop: P, step: 1, test: 2, what: 'el rol en un span', code: swap('<p>{role}</p>', '<span>{role}</span>') },
  { workshop: P, step: 1, test: 2, what: 'la palabra role sin llaves', code: swap('<p>{role}</p>', '<p>role</p>') },

  { workshop: P, step: 2, test: 0, what: 'sin valor por omisión', code: swap("{ name, role = 'Sin asignar' }", '{ name, role }') },
  { workshop: P, step: 2, test: 0, what: 'otras mayúsculas', code: swap("'Sin asignar'", "'Sin Asignar'") },
  { workshop: P, step: 2, test: 1, what: 'siempre «Sin asignar»', code: swap('<p>{role}</p>', '<p>Sin asignar</p>') },

  { workshop: P, step: 3, test: 0, what: 'una lista numerada', code: chain(swap('<ul>', '<ol>'), swap('</ul>', '</ol>')) },
  { workshop: P, step: 3, test: 0, what: 'solo el primero', code: swap(MAP, '<li key={crew[0].id}>\n        <CrewCard name={crew[0].name} role={crew[0].role} />\n      </li>\n      <li>{crew.length}</li>') },
  { workshop: P, step: 3, test: 1, what: 'la tarjeta sin sus props', code: swap('<CrewCard name={member.name} role={member.role} />', '<CrewCard />') },
  { workshop: P, step: 3, test: 2, what: 'sin key', code: swap('<li key={member.id}>', '<li>') },
  { workshop: P, step: 3, test: 2, what: 'la key en la tarjeta', code: chain(swap('<li key={member.id}>', '<li>'), swap('<CrewCard name=', '<CrewCard key={member.id} name=')) },
  { workshop: P, step: 3, test: 2, what: 'la posición como key', code: chain(swap('crew.map((member) => (', 'crew.map((member, i) => ('), swap('key={member.id}', 'key={i}')) },
  { workshop: P, step: 3, test: 2, what: 'el nombre como key', code: swap('key={member.id}', 'key={member.name}') },

  { workshop: P, step: 4, test: 0, what: 'sin el strong', code: swap('<strong>De guardia</strong>', "'De guardia'") },
  { workshop: P, step: 4, test: 0, what: 'la condición al revés', code: swap('{member.onDuty && ', '{!member.onDuty && ') },
  { workshop: P, step: 4, test: 1, what: 'a todos', code: swap('{member.onDuty && <strong>De guardia</strong>}', '<strong>De guardia</strong>') },
  { workshop: P, step: 4, test: 1, what: 'un texto para los demás', code: swap('{member.onDuty && <strong>De guardia</strong>}', "{member.onDuty ? <strong>De guardia</strong> : 'Libre'}") },

  {
    workshop: P,
    step: 5,
    test: 0,
    what: 'el 0 de crew.length &&',
    code: chain(
      swap(IF_EMPTY, ''),
      swap('  return (\n    <ul>', '  return (\n    <>\n      {crew.length === 0 && <p>Nadie a bordo.</p>}\n      {crew.length && (\n    <ul>'),
      swap('    </ul>\n  );', '    </ul>\n      )}\n    </>\n  );'),
    ),
  },
  { workshop: P, step: 5, test: 0, what: 'el aviso dentro del ul', code: chain(swap(IF_EMPTY, ''), swap('    <ul>\n', '    <ul>\n      {crew.length === 0 && <p>Nadie a bordo.</p>}\n')) },
  { workshop: P, step: 5, test: 0, what: 'if (!crew)', code: swap('crew.length === 0', '!crew') },
  { workshop: P, step: 5, test: 1, what: 'la condición siempre cierta', code: swap('crew.length === 0', 'crew.length >= 0') },

  { workshop: P, step: 6, test: 0, what: 'el nuevo al comienzo', code: swap('[...crew, action.member]', '[action.member, ...crew]') },
  { workshop: P, step: 6, test: 1, what: 'filter al revés', code: swap('member.id !== action.id', 'member.id === action.id') },
  { workshop: P, step: 6, test: 2, what: 'sin default', code: swap('    default:\n      return crew;\n', '') },
  { workshop: P, step: 6, test: 2, what: 'el default vacía la lista', code: swap('    default:\n      return crew;', '    default:\n      return [];') },
  { workshop: P, step: 6, test: 3, what: 'push', code: swap('      return [...crew, action.member];', '      crew.push(action.member);\n      return crew;') },
  {
    workshop: P,
    step: 6,
    test: 3,
    what: 'splice',
    code: swap('      return crew.filter((member) => member.id !== action.id);', '      crew.splice(crew.findIndex((member) => member.id === action.id), 1);\n      return crew;'),
  },

  { workshop: P, step: 7, test: 0, what: 'sin el título', code: swap('      <PanelTitle />\n', '') },
  { workshop: P, step: 7, test: 0, what: 'sin importar useReducer', code: swap("import { useReducer } from 'react';\n\n", '') },
  { workshop: P, step: 7, test: 0, what: 'onClick llama al dibujar', code: swap('onClick={() => onRemove(member.id)}', 'onClick={onRemove(member.id)}') },
  {
    workshop: P,
    step: 7,
    test: 1,
    what: 'con useState',
    code: chain(
      swap("import { useReducer } from 'react';", "import { useState } from 'react';"),
      swap('const [crew, dispatch] = useReducer(crewReducer, initial);', 'const [crew, setCrew] = useState(initial);'),
      swap("onRemove={(id) => dispatch({ type: 'remove', id })}", "onRemove={(id) => setCrew(crewReducer(crew, { type: 'remove', id }))}"),
    ),
  },
  { workshop: P, step: 7, test: 4, what: 'sin el aviso de la lista vacía', code: swap(IF_EMPTY, '') },
  { workshop: P, step: 7, test: 3, what: 'Quitar sin el id', code: swap('onClick={() => onRemove(member.id)}', 'onClick={() => onRemove()}') },
  { workshop: P, step: 7, test: 3, what: 'Quitar manda otra acción', code: swap("onRemove={(id) => dispatch({ type: 'remove', id })}", "onRemove={(id) => dispatch({ type: 'delete', id })}") },
  { workshop: P, step: 7, test: 3, what: 'Quitar con el tripulante entero', code: swap('onClick={() => onRemove(member.id)}', 'onClick={() => onRemove(member)}') },
  { workshop: P, step: 7, test: 2, what: 'el botón sin onClick', code: swap('<button onClick={() => onRemove(member.id)}>Quitar</button>', '<button>Quitar</button>') },
  { workshop: P, step: 7, test: 2, what: 'otro texto en el botón', code: swap('>Quitar</button>', '>Borrar</button>') },

  { workshop: K, step: 0, test: 0, what: 'resta a todos', code: swap("      return items.map((item) =>\n        item.id === action.id ? { ...item, units: Math.max(0, item.units - 1) } : item,\n      );", '      return items.map((item) => ({ ...item, units: Math.max(0, item.units - 1) }));') },
  { workshop: K, step: 0, test: 1, what: 'baja de 0', code: swap('Math.max(0, item.units - 1)', 'item.units - 1') },
  { workshop: K, step: 0, test: 2, what: 'restock reemplaza', code: swap('units: item.units + action.amount', 'units: action.amount') },
  { workshop: K, step: 0, test: 3, what: 'sin default', code: swap('    default:\n      return items;\n', '') },
  {
    workshop: K,
    step: 0,
    test: 4,
    what: 'muta el remedio',
    code: swap(
      "      return items.map((item) =>\n        item.id === action.id ? { ...item, units: Math.max(0, item.units - 1) } : item,\n      );",
      '      for (const item of items) {\n        if (item.id === action.id && item.units > 0) item.units -= 1;\n      }\n      return [...items];',
    ),
  },
  { workshop: K, step: 0, test: 5, what: 'sin las unidades', code: swap("{units === 0 ? 'Agotado' : units}", "{units === 0 ? 'Agotado' : ''}") },
  { workshop: K, step: 0, test: 6, what: 'el 0 y Agotado', code: swap("{units === 0 ? 'Agotado' : units}", "{units}{units === 0 && ' Agotado'}") },
  { workshop: K, step: 0, test: 7, what: 'sin key', code: swap('              key={item.id}\n', '') },
  { workshop: K, step: 0, test: 7, what: 'onClick llama al dibujar', code: swap('              onUse={() => dispatch({ type: \'use\', id: item.id })}', "              onUse={dispatch({ type: 'use', id: item.id })}") },
  { workshop: K, step: 0, test: 8, what: 'el botón sin onClick', code: swap('<button onClick={onUse}>Usar</button>', '<button>Usar</button>') },
  {
    workshop: K,
    step: 0,
    test: 10,
    what: 'con useState',
    code: chain(swap("import { useReducer } from 'react';", "import { useState } from 'react';"), swap('const [items, dispatch] = useReducer(kitReducer, initial);', 'const [items, setItems] = useState(initial);\n  const dispatch = (action) => setItems(kitReducer(items, action));')),
  },
  { workshop: K, step: 0, test: 9, what: 'Usar sin el id', code: swap("onUse={() => dispatch({ type: 'use', id: item.id })}", "onUse={() => dispatch({ type: 'use' })}") },
  { workshop: K, step: 0, test: 9, what: 'Usar manda restock', code: swap("onUse={() => dispatch({ type: 'use', id: item.id })}", "onUse={() => dispatch({ type: 'restock', id: item.id, amount: 1 })}") },
  { workshop: K, step: 0, test: 11, what: 'el ul aunque esté vacío', code: swap('{items.length === 0 ? (\n        <p>El botiquín está vacío.</p>\n      ) : (', '{items.length < 0 ? (\n        <p>El botiquín está vacío.</p>\n      ) : (') },
];

export const REACT_VARIANTS: readonly ReactVariant[] = [
  { workshop: P, step: 0, what: 'función flecha', code: swap(TITLE, 'const PanelTitle = () => <h1>Panel de la tripulación</h1>;') },
  { workshop: P, step: 0, what: 'flecha con cuerpo y export', code: swap(TITLE, 'export const PanelTitle = () => {\n  return <h1>Panel de la tripulación</h1>;\n};') },
  { workshop: P, step: 0, what: 'export default', code: swap('function PanelTitle()', 'export default function PanelTitle()') },
  { workshop: P, step: 0, what: 'en varias líneas', code: swap('return <h1>Panel de la tripulación</h1>;', 'return (\n    <h1>\n      Panel de la tripulación\n    </h1>\n  );') },
  { workshop: P, step: 0, what: 'dentro de un fragmento', code: swap('return <h1>Panel de la tripulación</h1>;', 'return (\n    <>\n      <h1>Panel de la tripulación</h1>\n    </>\n  );') },
  { workshop: P, step: 0, what: 'importando React', code: (s) => `import React from 'react';\n${s}` },
  { workshop: P, step: 0, what: 'el texto entre llaves', code: swap('<h1>Panel de la tripulación</h1>', "<h1>{'Panel de la tripulación'}</h1>") },

  {
    workshop: P,
    step: 1,
    what: 'props sin desestructurar',
    code: chain(swap('function CrewCard({ name, role })', 'function CrewCard(props)'), swap('<h2>{name}</h2>', '<h2>{props.name}</h2>'), swap('<p>{role}</p>', '<p>{props.role}</p>')),
  },
  { workshop: P, step: 1, what: 'desestructurar en el cuerpo', code: swap('function CrewCard({ name, role }) {\n', 'function CrewCard(props) {\n  const { name, role } = props;\n') },
  { workshop: P, step: 1, what: 'función flecha', code: chain(swap('function CrewCard({ name, role }) {', 'const CrewCard = ({ name, role }) => {'), swap('    </article>\n  );\n}\n', '    </article>\n  );\n};\n')) },
  { workshop: P, step: 1, what: 'con clase y en una línea', code: swap('  return (\n    <article>\n      <h2>{name}</h2>\n      <p>{role}</p>\n    </article>\n  );', '  return <article className="card"><h2>{name}</h2><p>{role}</p></article>;') },

  { workshop: P, step: 2, what: '??', code: chain(swap("{ name, role = 'Sin asignar' }", '{ name, role }'), swap('<p>{role}</p>', "<p>{role ?? 'Sin asignar'}</p>")) },
  { workshop: P, step: 2, what: '||', code: chain(swap("{ name, role = 'Sin asignar' }", '{ name, role }'), swap('<p>{role}</p>', "<p>{role || 'Sin asignar'}</p>")) },
  { workshop: P, step: 2, what: 'comillas dobles', code: swap("'Sin asignar'", '"Sin asignar"') },
  {
    workshop: P,
    step: 2,
    what: 'props y un if',
    code: swap("function CrewCard({ name, role = 'Sin asignar' }) {\n", "function CrewCard(props) {\n  const name = props.name;\n  let role = props.role;\n  if (role === undefined) {\n    role = 'Sin asignar';\n  }\n"),
  },

  { workshop: P, step: 3, what: 'la tarjeta con {...member}', code: swap('<CrewCard name={member.name} role={member.role} />', '<CrewCard {...member} />') },
  {
    workshop: P,
    step: 3,
    what: 'desestructurar en el map',
    code: chain(swap('crew.map((member) => (', 'crew.map(({ id, name, role }) => ('), swap('key={member.id}', 'key={id}'), swap('name={member.name} role={member.role}', 'name={name} role={role}')),
  },
  {
    workshop: P,
    step: 3,
    what: 'function en el map',
    code: swap(MAP, '{crew.map(function (member) {\n        return (\n          <li key={member.id}>\n            <CrewCard name={member.name} role={member.role} />\n          </li>\n        );\n      })}'),
  },
  {
    workshop: P,
    step: 3,
    what: 'la lista armada antes del return',
    code: chain(
      swap('function CrewList({ crew }) {\n  return (', 'function CrewList({ crew }) {\n  const rows = crew.map((member) => (\n    <li key={member.id}>\n      <CrewCard name={member.name} role={member.role} />\n    </li>\n  ));\n  return ('),
      swap(MAP, '{rows}'),
    ),
  },
  { workshop: P, step: 3, what: 'la key como texto', code: swap('key={member.id}', 'key={String(member.id)}') },

  { workshop: P, step: 4, what: 'un ternario con null', code: swap('{member.onDuty && <strong>De guardia</strong>}', '{member.onDuty ? <strong>De guardia</strong> : null}') },
  { workshop: P, step: 4, what: '=== true', code: swap('{member.onDuty && ', '{member.onDuty === true && ') },
  {
    workshop: P,
    step: 4,
    what: 'dentro de la tarjeta',
    code: chain(
      swap("function CrewCard({ name, role = 'Sin asignar' }) {", "function CrewCard({ name, role = 'Sin asignar', onDuty }) {"),
      swap('      <p>{role}</p>\n', '      <p>{role}</p>\n      {onDuty && <strong>De guardia</strong>}\n'),
      swap('          {member.onDuty && <strong>De guardia</strong>}\n', ''),
      swap('<CrewCard name={member.name} role={member.role} />', '<CrewCard name={member.name} role={member.role} onDuty={member.onDuty} />'),
    ),
  },

  { workshop: P, step: 5, what: '!crew.length', code: swap('crew.length === 0', '!crew.length') },
  { workshop: P, step: 5, what: 'un ternario', code: chain(swap(IF_EMPTY, ''), swap('  return (\n    <ul>', '  return crew.length === 0 ? (\n    <p>Nadie a bordo.</p>\n  ) : (\n    <ul>')) },
  {
    workshop: P,
    step: 5,
    what: 'dos && con length > 0',
    code: chain(
      swap(IF_EMPTY, ''),
      swap('  return (\n    <ul>', '  return (\n    <>\n      {crew.length === 0 && <p>Nadie a bordo.</p>}\n      {crew.length > 0 && (\n    <ul>'),
      swap('    </ul>\n  );', '    </ul>\n      )}\n    </>\n  );'),
    ),
  },

  {
    workshop: P,
    step: 6,
    what: 'con if',
    code: swap(REDUCER_BODY, "  if (action.type === 'add') {\n    return [...crew, action.member];\n  }\n  if (action.type === 'remove') {\n    return crew.filter((m) => m.id !== action.id);\n  }\n  return crew;"),
  },
  { workshop: P, step: 6, what: 'concat', code: swap('[...crew, action.member]', 'crew.concat([action.member])') },
  { workshop: P, step: 6, what: 'concat sin lista', code: swap('[...crew, action.member]', 'crew.concat(action.member)') },
  {
    workshop: P,
    step: 6,
    what: 'flecha, state y llaves en cada case',
    code: swap(
      `function crewReducer(crew, action) {\n${REDUCER_BODY}\n}`,
      "const crewReducer = (state, action) => {\n  switch (action.type) {\n    case 'add': {\n      return [...state, action.member];\n    }\n    case 'remove': {\n      return state.filter(({ id }) => id !== action.id);\n    }\n    default: {\n      return state;\n    }\n  }\n};",
    ),
  },
  { workshop: P, step: 6, what: 'copiar y después push', code: swap('      return [...crew, action.member];', '      const next = [...crew];\n      next.push(action.member);\n      return next;') },

  { workshop: P, step: 7, what: 'React.useReducer', code: chain(swap("import { useReducer } from 'react';", "import React from 'react';"), swap('useReducer(crewReducer, initial)', 'React.useReducer(crewReducer, initial)')) },
  { workshop: P, step: 7, what: 'import * as React', code: chain(swap("import { useReducer } from 'react';", "import * as React from 'react';"), swap('useReducer(crewReducer, initial)', 'React.useReducer(crewReducer, initial)')) },
  { workshop: P, step: 7, what: 'un fragmento', code: chain(swap('    <main>\n', '    <>\n'), swap('    </main>\n', '    </>\n')) },
  {
    workshop: P,
    step: 7,
    what: 'el manejador con nombre',
    code: chain(
      swap('  const [crew, dispatch] = useReducer(crewReducer, initial);\n', "  const [crew, dispatch] = useReducer(crewReducer, initial);\n  function handleRemove(id) {\n    dispatch({ type: 'remove', id });\n  }\n"),
      swap("onRemove={(id) => dispatch({ type: 'remove', id })}", 'onRemove={handleRemove}'),
    ),
  },
  { workshop: P, step: 7, what: 'onClick con llaves', code: swap('onClick={() => onRemove(member.id)}', 'onClick={() => {\n            onRemove(member.id);\n          }}') },
  { workshop: P, step: 7, what: 'el reductor como flecha', code: swap('function crewReducer(crew, action) {', 'const crewReducer = (crew, action) => {') },
  { workshop: P, step: 7, what: 'el reductor como función anónima', code: swap('function crewReducer(crew, action) {', 'const crewReducer = function (crew, action) {') },
  { workshop: P, step: 7, what: 'onClick con el evento', code: swap('onClick={() => onRemove(member.id)}', 'onClick={(event) => {\n            event.preventDefault();\n            onRemove(member.id);\n          }}') },
  { workshop: P, step: 7, what: 'export default del panel', code: swap('function CrewPanel({ initial })', 'export default function CrewPanel({ initial })') },

  { workshop: K, step: 0, what: 'el reductor como flecha', code: swap('function kitReducer(items, action) {', 'const kitReducer = (items, action) => {') },
  { workshop: K, step: 0, what: 'el reductor como función anónima', code: swap('function kitReducer(items, action) {', 'const kitReducer = function (items, action) {') },
  { workshop: K, step: 0, what: 'units > 0', code: swap("{units === 0 ? 'Agotado' : units}", "{units > 0 ? units : 'Agotado'}") },
  {
    workshop: K,
    step: 0,
    what: 'reductor con if y find',
    code: swap(
      "  switch (action.type) {\n    case 'use':\n      return items.map((item) =>\n        item.id === action.id ? { ...item, units: Math.max(0, item.units - 1) } : item,\n      );\n    case 'restock':\n      return items.map((item) =>\n        item.id === action.id ? { ...item, units: item.units + action.amount } : item,\n      );\n    default:\n      return items;\n  }",
      "  if (action.type === 'use') {\n    return items.map((item) => (item.id !== action.id || item.units === 0 ? item : { ...item, units: item.units - 1 }));\n  }\n  if (action.type === 'restock') {\n    return items.map((item) => (item.id === action.id ? { ...item, units: item.units + action.amount } : item));\n  }\n  return items;",
    ),
  },
  {
    workshop: K,
    step: 0,
    what: 'KitItem con un if',
    code: swap(
      "function KitItem({ name, units, onUse }) {\n  return (\n    <li>\n      {name}: {units === 0 ? 'Agotado' : units}\n      <button onClick={onUse}>Usar</button>\n    </li>\n  );\n}",
      "const KitItem = (props) => {\n  let left = props.units;\n  if (left === 0) left = 'Agotado';\n  return (\n    <li>\n      <span>{props.name}</span> <span>{left}</span> <button onClick={props.onUse}>Usar</button>\n    </li>\n  );\n};",
    ),
  },
  {
    workshop: K,
    step: 0,
    what: 'un fragmento y dos &&',
    code: chain(
      swap('    <section>\n', '    <>\n'),
      swap('    </section>\n', '    </>\n'),
      swap('{items.length === 0 ? (\n        <p>El botiquín está vacío.</p>\n      ) : (', '{items.length === 0 && <p>El botiquín está vacío.</p>}\n      {items.length > 0 && ('),
    ),
  },
];
