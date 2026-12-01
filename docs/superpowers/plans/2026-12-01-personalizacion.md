# Personalización: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development (recomendado) o
> superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`).

**Meta:** que cada jugador elija tema, mascota y medalla destacada, ganando lo que no viene de entrada con retos
temáticos, medallas por pista y una tienda con monedas del juego.

**Arquitectura:** las reglas (contadores, logros de los retos, medallas, monedas, catálogo de apariencia) son funciones
puras en `frontend/src/core/`, con su espejo en el backend donde el servidor tiene que decidir (validación, compras,
medalla del ranking). Los temas son una base de CSS común más una capa por tema, elegida con el atributo `data-skin` en
`<html>` y cargada a demanda. Las mascotas son una definición por mascota (dibujo y frases) detrás del mismo
`Mascot`/`MascotSays`.

**Stack:** React 19 + Vite + TypeScript (Vitest, Testing Library, axe-core, Playwright) y Django 6 (`manage.py test`).

**Diseño:** `docs/superpowers/specs/2026-12-01-personalizacion-design.md` (aprobado por Benjamin el 2026-12-01). Las
maquetas, en `docs/referencias/` (`futuro.html`, `mascotas.html`).

## Restricciones globales

- Todo en español (textos, comentarios, commits); identificadores en inglés.
- La puerta, `npm run verificar` en la raíz, en verde antes de cada commit. Termina en `verificar: VERDE`.
- Se trabaja en la rama `personalizacion`, creada desde `dev`; al final vuelve a `dev`. `master` no se toca.
- Cada commit termina con:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` y
  `Claude-Session: https://claude.ai/code/session_01CqYLDX7sDzfcDK37gCcosV`.
- Un campo nuevo de `Progress` (`frontend/src/core/game.ts`) también va a `backend/progress/validation.py`
  (`TOP_LEVEL_OPTIONAL` y su chequeo), con su prueba, y a `mergeProgress`.
- Las reglas de `core/` son funciones puras y llevan su prueba. Una prueba nueva tiene que fallar sin su cambio.
- Pantallas: Testing Library en jsdom (`frontend/src/test/utils.tsx`: `renderWithGame`, `seedProgress`, `network`,
  `axeViolations`), consultas por rol, teclas de verdad, y pasan axe.
- Ids: temas `papel` (por defecto), `holograma`, `mision`, `cristal`; nombres «Papel», «Holograma», «Misión
  espacial», «Cristal». Mascotas `cursi` (por defecto), `termi`, `tilde`, `patito`, `bichi`, `michi`.
- El atributo del tema es `data-skin`; `data-theme` sigue siendo solo claro u oscuro (lo pone también el visor de
  artefactos).
- Un tema no cambia textos ni nombres de la navegación.
- La mascota es decorativa (`aria-hidden`); nada se mueve con «reducir movimiento».
- Fuentes de `@fontsource` con versión exacta en `package.json`; nada se trae de afuera (CSP).
- Monedas: 1 por estrella de nivel jugado (no `skipped`), 1 por estrella de puzzle, 5 por misión cumplida (suma de
  `monthly[*].quests`), 10 por grado de medalla. Holograma cuesta 150.

## Lo que más puede morder (Review Focus)

1. **Dos dispositivos:** compra en el teléfono, el computador guarda un progreso más viejo. `mergeProgress` une las
   compras y los contadores; si el `look` fusionado apunta a algo que no se tiene, se ve lo de por defecto.
   (Tarea 5, `mergeProgress`; Tarea 4, compras.)
2. **El contenido cambia:** una pista suma niveles y una medalla baja de grado, o el saldo recalculado queda bajo lo
   gastado. El saldo se muestra en 0 (nunca negativo), lo comprado sigue siendo tuyo, y el servidor no rechaza un
   progreso por compras que ya tenía guardadas: solo revisa las nuevas. (Tarea 4 y Tarea 7.)
3. **La capa de un tema no carga** (sin conexión, o un despliegue nuevo borró el archivo viejo): la app sigue en Papel,
   que va siempre en el paquete principal, y no se rompe. (Tarea 8.)
4. **Sin `localStorage`** (modo privado, vista previa): el modo claro/oscuro y las marcas «Nuevo» no rompen nada.
   (Tarea 8 y Tarea 14.)
5. **Lo puesto ya no se tiene** (progreso importado de un archivo, «Borrar progreso», un `look` viejo):
   `currentLook` vuelve a lo de por defecto lo que no se tiene. (Tarea 5.)

---

## Parte A · Reglas y datos

### Tarea 1: Contadores del repaso y de «Encuentra el error»

**Archivos:**
- Modificar: `frontend/src/core/game.ts` (`Progress`, `LevelOutcome`, `applyOutcome`, `applyLegendary`,
  `applySession`, `mergeProgress`)
- Modificar: `frontend/src/screens/Player.tsx` (el `finish` de la partida, ~línea 262)
- Modificar: `backend/progress/validation.py`
- Pruebas: `frontend/src/core/game.test.ts` (o el archivo de pruebas de `game.ts` que ya exista para sesiones),
  `backend/progress/tests/test_progress.py`

**Interfaces:**
- Produce: `Progress.counts?: { review: number; bugs: number }`; `LevelOutcome.bugs?: number`;
  `applySession(..., extra: { combo?: number; seconds?: number; bugs?: number })`;
  `export function countsOf(p: Progress): { review: number; bugs: number }` (ceros si falta).

- [ ] **Paso 1: Pruebas que fallan**

```ts
it('el repaso cuenta sus aciertos; la práctica no', () => {
  const r = applySession(base, [ok('vim/a/00000001'), ok('vim/a/00000002'), bad('vim/a/00000003')], 'review', TRACKS, NOW);
  expect(countsOf(r.progress).review).toBe(2);
  const s = applySession(r.progress, [ok('vim/a/00000004')], 'practice', TRACKS, NOW);
  expect(countsOf(s.progress).review).toBe(2);
});
it('los errores encontrados se suman en niveles y sesiones', () => {
  const r = applyOutcome(base, { ...outcome, bugs: 2 }, TRACKS, NOW);
  expect(countsOf(r.progress).bugs).toBe(2);
  const s = applySession(r.progress, [ok('vim/a/00000001')], 'practice', TRACKS, NOW, false, { bugs: 1 });
  expect(countsOf(s.progress).bugs).toBe(3);
});
it('al fusionar, cada contador queda con el mayor', () => {
  expect(countsOf(mergeProgress(withCounts(5, 1), withCounts(2, 4)))).toEqual({ review: 5, bugs: 4 });
});
```

```python
def test_counts_se_valida(self):
    self.assertEqual(validate_progress(sample_progress(counts={"review": 3, "bugs": 0})), [])
    self.assertTrue(validate_progress(sample_progress(counts={"review": -1, "bugs": 0})))
    self.assertTrue(validate_progress(sample_progress(counts={"review": 1})))          # falta bugs
    self.assertTrue(validate_progress(sample_progress(counts={"review": 1, "bugs": 0, "x": 1})))
```

- [ ] **Paso 2: Correrlas y ver que fallan**

Run: `cd frontend && npx vitest run src/core/game.test.ts` y `cd backend && python3 manage.py test progress`
Esperado: FAIL (`countsOf` no existe; `counts` es un campo desconocido).

- [ ] **Paso 3: Implementar**

`counts` solo aparece en el progreso cuando algo suma (como `boosts`). `applyOutcome`/`applyLegendary` suman
`o.bugs`; `applySession` suma `right` a `review` solo con `kind === 'review'` y `extra.bugs` siempre. En `Player.tsx`,
`bugs` = cuántos índices de `firstTry` son de un ejercicio `kind === 'bug'`, para niveles y sesiones (el reto del día y
la prueba para saltar mundos no lo pasan). Backend: `"counts"` en `TOP_LEVEL_OPTIONAL`, objeto con exactamente
`review` y `bugs`, enteros de 0 a 1 000 000.

- [ ] **Paso 4: Correrlas y ver que pasan.** Mismos comandos. Esperado: PASS.
- [ ] **Paso 5: Puerta y commit** — `npm run verificar` → `verificar: VERDE`;
  `git commit -m "Contadores de aciertos en el repaso y de errores encontrados"` (con las líneas de autoría).

### Tarea 2: Logros de los retos de las mascotas

**Archivos:**
- Modificar: `frontend/src/core/game.ts` (`Achievement`, `ACHIEVEMENTS`)
- Modificar: `frontend/src/ui/Icons.tsx` (`ACHIEVEMENT_ICONS`)
- Pruebas: `frontend/src/core/game.test.ts` (o `achievements.test.ts` si existe), `frontend/src/ui/identity.test.tsx`
  ya exige un ícono por logro.

**Interfaces:**
- Consume: `countsOf` (Tarea 1).
- Produce: `Achievement.goal?: (p: Progress, tracks: TrackLike[]) => { current: number; target: number }` y estos
  logros (id · título · descripción · regla):
  - `michi` · «Gato en el teclado» · «Termina diez niveles de Vim.» · 10 niveles jugados de `vim`
  - `tilde` · «Dedos con tilde» · «Termina cinco niveles de Mecanografía.» · 5 jugados de `mecanografia`
  - `termi` · «Fontanero» · «Resuelve tres puzzles de Tuberías de Bash.» · 3 claves `tuberias/*` en `puzzles`
  - `patito` · «Pato de goma» · «Acierta veinte ejercicios en el repaso.» · `countsOf(p).review >= 20`
  - `bichi` · «Cazabichos» · «Encuentra quince errores en «Encuentra el error».» · `countsOf(p).bugs >= 15`
  - y `goal` también en los que abren temas: `mundo` (el mundo más avanzado: niveles jugados / niveles del mundo) y
    `perfeccionista` (`perfectLevels` / 10).
- «Jugado» = está en `levels` y no es `skipped` (la regla `played` que ya usan los logros).

- [ ] **Paso 1: Pruebas que fallan**

```ts
it.each([
  ['michi', playedLevels('vim', 10)], ['tilde', playedLevels('mecanografia', 5)],
  ['termi', solvedPuzzles('tuberias', 3)], ['patito', withCounts(20, 0)], ['bichi', withCounts(0, 15)],
])('%s se gana en el umbral y no antes', (id, p) => {
  const a = ACHIEVEMENTS.find((x) => x.id === id)!;
  expect(a.check(p, TRACKS)).toBe(true);
  const g = a.goal!(p, TRACKS);
  expect(g.current).toBeGreaterThanOrEqual(g.target);
  expect(a.check(oneLess(id, p), TRACKS)).toBe(false);
});
it('un nivel saltado con la prueba no cuenta para Michi', () => {
  expect(ACHIEVEMENTS.find((x) => x.id === 'michi')!.check(playedLevels('vim', 9, { skipped: 1 }), TRACKS)).toBe(false);
});
it('el avance de Perfeccionista y Explorador', () => {
  expect(byId('perfeccionista').goal!(perfect(4), TRACKS)).toEqual({ current: 4, target: 10 });
  expect(byId('mundo').goal!(playedLevels('vim', 2), TRACKS)).toEqual({ current: 2, target: VIM_WORLD_1_SIZE });
});
```

(`playedLevels`, `solvedPuzzles`, `withCounts`, `oneLess`, `perfect` son ayudas locales de la prueba.)

- [ ] **Paso 2: Ver que fallan.** `cd frontend && npx vitest run src/core src/ui/identity.test.tsx` → FAIL.
- [ ] **Paso 3: Implementar** los seis logros (con `goal`) y sus íconos en `ACHIEVEMENT_ICONS` (familia `reto`).
- [ ] **Paso 4: Ver que pasan.** Mismo comando → PASS.
- [ ] **Paso 5: Puerta y commit** — `Logros de los retos: Michi, Tilde, Termi, Patito y Bichi`.

### Tarea 3: Medallas por pista

**Archivos:**
- Crear: `frontend/src/core/medals.ts`, `frontend/src/core/medals.test.ts`
- Modificar: `frontend/src/core/types.ts` (`TrackLike`: `levels: { id: string; title: string; boss?: boolean }[]`)
- Modificar: `frontend/src/core/game.ts` (`AppliedResult.newMedals`, `finish`, logro `epica`)
- Modificar: `frontend/src/ui/Icons.tsx` (ícono de `epica`)

**Interfaces:**
- Produce:
  - `export type MedalGrade = 'bronce' | 'plata' | 'oro' | 'epica'`;
    `export const MEDAL_GRADES: MedalGrade[] = ['bronce', 'plata', 'oro', 'epica']`
  - `export function medalGrade(p: Progress, track: TrackLike): MedalGrade | null`
  - `export function medalGrades(p: Progress, tracks: TrackLike[]): Record<string, MedalGrade>` (solo las ganadas)
  - `export function nextMedal(p: Progress, track: TrackLike): { grade: MedalGrade; current: number; target: number } | null`
    (`null` con la épica)
  - `export function gradeCount(g: MedalGrade | null): number` (0 a 4)
  - `AppliedResult.newMedals: { trackId: string; grade: MedalGrade }[]` (los grados que subieron en esta sesión, el
    más alto de cada pista)
  - Logro `epica` · «Épica» · «Gana tu primera medalla épica.»

Reglas (el diseño, «Las medallas épicas»): bronce = el nivel `boss` del primer mundo jugado (si el mundo no tiene jefe,
su último nivel); plata = todos los niveles de la pista jugados; oro = plata y 3 estrellas en todos; épica = oro y
`legendary` en todos los niveles `boss`. «Jugado» = no `skipped`. El avance de `nextMedal`: bronce 0/1 o 1/1; plata
niveles jugados / total; oro niveles con 3 estrellas / total; épica jefes legendarios / jefes.

- [ ] **Paso 1: Pruebas que fallan** (`medals.test.ts`, con una pista de prueba de dos mundos con un jefe cada uno):

```ts
it('sin el jefe del primer mundo no hay medalla', () => expect(medalGrade(played(['a1']), T)).toBeNull());
it('bronce con el jefe del primer mundo', () => expect(medalGrade(played(['a1', 'aJ']), T)).toBe('bronce'));
it('un jefe saltado con la prueba no da bronce', () => expect(medalGrade(skipped(['aJ']), T)).toBeNull());
it('plata, oro y épica', () => {
  expect(medalGrade(played(ALL, 2), T)).toBe('plata');
  expect(medalGrade(played(ALL, 3), T)).toBe('oro');
  expect(medalGrade(legendaryBosses(played(ALL, 3)), T)).toBe('epica');
});
it('el avance hacia el grado siguiente', () => {
  expect(nextMedal(played(['a1', 'aJ', 'b1']), T)).toEqual({ grade: 'plata', current: 3, target: ALL.length });
  expect(nextMedal(legendaryBosses(played(ALL, 3)), T)).toBeNull();
});
it('una partida que sube de grado lo anuncia una vez', () => {
  const r = applyOutcome(played(['a1']), outcomeFor('aJ'), [T], NOW);
  expect(r.newMedals).toEqual([{ trackId: T.id, grade: 'bronce' }]);
  expect(applyOutcome(r.progress, outcomeFor('aJ'), [T], NOW).newMedals).toEqual([]);
});
```

- [ ] **Paso 2: Ver que fallan.** `npx vitest run src/core/medals.test.ts` → FAIL.
- [ ] **Paso 3: Implementar** `medals.ts`; en `finish`, `newMedals` compara `medalGrades` de antes y después; el
  logro `epica` usa `medalGrades`.
- [ ] **Paso 4: Ver que pasan** (y que `tsc --noEmit` acepta el `boss` opcional en `TrackLike`).
- [ ] **Paso 5: Puerta y commit** — `Medallas por pista: bronce, plata, oro y épica`.

### Tarea 4: Monedas y tienda

**Archivos:**
- Crear: `frontend/src/core/coins.ts`, `frontend/src/core/coins.test.ts`
- Crear: `backend/progress/tests/fixtures/economia.json` (casos compartidos por las pruebas de los dos lados)
- Modificar: `frontend/src/core/game.ts` (`Progress.purchases`, `AppliedResult.coins`, `finish`, `mergeProgress`)

**Interfaces:**
- Consume: `medalGrades`, `gradeCount` (Tarea 3).
- Produce:
  - `export type ShopItemId = 'holograma'`;
    `export const SHOP_ITEMS: Record<ShopItemId, { name: string; price: number }> = { holograma: { name: 'Holograma', price: 150 } }`
    (el único lugar de los precios en la app; qué tema abre cada artículo lo dice `THEMES` en la Tarea 5)
  - `export const COINS_PER_QUEST = 5; export const COINS_PER_GRADE = 10;`
  - `Progress.purchases?: Partial<Record<ShopItemId, { at: string; price: number }>>`
  - `export function coinsEarned(p: Progress, tracks: TrackLike[]): number`
  - `export function coinsSpent(p: Progress): number` (suma de `price` de las compras)
  - `export function coinBalance(p: Progress, tracks: TrackLike[]): number` (nunca negativo)
  - `export function buy(p: Progress, item: ShopItemId, tracks: TrackLike[], now: Date): Progress | null`
    (`null` si ya es tuyo o no alcanza)
  - `AppliedResult.coins: number` (monedas ganadas con la sesión: `coinsEarned` después − antes)
- `economia.json`: `[{ "name", "progress", "tracks": [{ "id", "worlds": [{ "levels": [{ "id", "boss" }] }] }],
  "earned", "grades": { "<pista>": "<grado>" } }]`, con al menos: progreso vacío (0), estrellas de niveles con uno
  `skipped`, puzzles, `monthly` de dos meses, una pista en plata y otra en épica.

- [ ] **Paso 1: Pruebas que fallan**

```ts
const CASES = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/progress/tests/fixtures/economia.json'), 'utf8'));
it.each(CASES)('$name: monedas y medallas', ({ progress, tracks, earned, grades }) => {
  expect(coinsEarned(progress, tracks)).toBe(earned);
  expect(medalGrades(progress, tracks)).toEqual(grades);
});
it('comprar descuenta el precio y no se compra dos veces', () => {
  const rich = withEarned(160);
  const p = buy(rich, 'holograma', TRACKS, NOW)!;
  expect(p.purchases).toEqual({ holograma: { at: NOW.toISOString(), price: 150 } });
  expect(coinBalance(p, TRACKS)).toBe(10);
  expect(buy(p, 'holograma', TRACKS, NOW)).toBeNull();
  expect(buy(withEarned(149), 'holograma', TRACKS, NOW)).toBeNull();
});
it('si lo ganado baja de lo gastado, el saldo es 0 y lo comprado sigue', () => {
  const p = { ...withEarned(10), purchases: { holograma: { at: 'x', price: 150 } } };
  expect(coinBalance(p, TRACKS)).toBe(0);
});
it('una partida dice cuántas monedas dio', () => {
  expect(applyOutcome(emptyProgress(), threeStarOutcome, TRACKS, NOW).coins).toBe(3);
});
it('al fusionar se unen las compras, con la fecha más temprana', () => {
  expect(mergeProgress(bought('2026-12-02'), bought('2026-12-01')).purchases?.holograma?.at).toBe('2026-12-01');
  expect(mergeProgress(bought('2026-12-02'), emptyProgress()).purchases?.holograma).toBeDefined();
});
```

- [ ] **Paso 2: Ver que fallan.** `npx vitest run src/core/coins.test.ts` → FAIL.
- [ ] **Paso 3: Implementar** `coins.ts`, `purchases` y `coins` en `finish`, y la fusión de `purchases`.
- [ ] **Paso 4: Ver que pasan.**
- [ ] **Paso 5: Puerta y commit** — `Monedas del juego y la tienda (Holograma a 150)`. (El backend las valida en la
  Tarea 7; hasta entonces un progreso con `purchases` no se guarda en el servidor, así que esta tarea y la 6 y la 7 se
  publican juntas: no se empuja la rama antes de la 7.)

### Tarea 5: Catálogo de apariencia y lo que tiene puesto el jugador

**Archivos:**
- Crear: `frontend/src/core/cosmetics.ts`, `frontend/src/core/cosmetics.test.ts`
- Modificar: `frontend/src/core/game.ts` (`Progress.look`, `mergeProgress`)

**Interfaces:**
- Consume: logros (Tarea 2), `medalGrade` (Tarea 3), `SHOP_ITEMS` (Tarea 4).
- Produce:
  - `export type ThemeId = 'papel' | 'holograma' | 'mision' | 'cristal'`
  - `export type MascotId = 'cursi' | 'termi' | 'tilde' | 'patito' | 'bichi' | 'michi'`
  - `export type Unlock = { by: 'default' } | { by: 'achievement'; id: string } | { by: 'shop'; item: ShopItemId }`
  - `export const THEMES: { id: ThemeId; name: string; unlock: Unlock }[]` — papel default; holograma shop
    `holograma`; mision achievement `mundo`; cristal achievement `perfeccionista`
  - `export const MASCOTS: { id: MascotId; name: string; unlock: Unlock }[]` — cursi default; termi `termi`; tilde
    `tilde`; patito `patito`; bichi `bichi`; michi `michi` (achievements)
  - `export interface Look { theme: ThemeId; mascot: MascotId; medal: string | null }`;
    `export const DEFAULT_LOOK: Look = { theme: 'papel', mascot: 'cursi', medal: null }`
  - `Progress.look?: Look`
  - `export function owns(p: Progress, unlock: Unlock): boolean`
  - `export function currentLook(p: Progress, tracks: TrackLike[]): Look` (lo que no se tiene vuelve a lo de por
    defecto; una medalla de una pista sin grado, a `null`)
  - `export function setLook(p: Progress, patch: Partial<Look>, tracks: TrackLike[]): Progress` (ignora lo que no se
    tiene)

- [ ] **Paso 1: Pruebas que fallan**

```ts
it('sin look, Papel y Cursi sin medalla', () => expect(currentLook(emptyProgress(), TRACKS)).toEqual(DEFAULT_LOOK));
it('no se puede poner lo que no se tiene', () => {
  expect(setLook(emptyProgress(), { theme: 'holograma', mascot: 'bichi' }, TRACKS).look ?? DEFAULT_LOOK).toEqual(DEFAULT_LOOK);
});
it('un look guardado que ya no se tiene vuelve a lo de por defecto', () => {
  expect(currentLook({ ...emptyProgress(), look: { theme: 'cristal', mascot: 'michi', medal: 'vim' } }, TRACKS)).toEqual(DEFAULT_LOOK);
});
it('comprado, ganado o con medalla, se puede poner', () => {
  const p = setLook(boughtHolograma(withAchievement('michi', bronzeIn('vim'))), { theme: 'holograma', mascot: 'michi', medal: 'vim' }, TRACKS);
  expect(currentLook(p, TRACKS)).toEqual({ theme: 'holograma', mascot: 'michi', medal: 'vim' });
});
it('al fusionar manda el look de este navegador (el primero), como dailyGoal', () => {
  expect(mergeProgress(withLook('holograma'), withLook('papel')).look?.theme).toBe('holograma');
});
```

- [ ] **Paso 2: Ver que fallan.** → FAIL.
- [ ] **Paso 3: Implementar** `cosmetics.ts` y `look` en `Progress` y `mergeProgress` (`a.look ?? b.look`).
- [ ] **Paso 4: Ver que pasan.**
- [ ] **Paso 5: Puerta y commit** — `Catálogo de temas y mascotas, y lo que tiene puesto cada jugador`.

### Tarea 6: El backend valida la forma de `look` y `purchases`

**Archivos:**
- Modificar: `backend/progress/validation.py`
- Pruebas: `backend/progress/tests/test_progress.py`

**Interfaces:**
- Produce: en `validation.py`, `THEMES = ("papel", "holograma", "mision", "cristal")`,
  `MASCOTS = ("cursi", "termi", "tilde", "patito", "bichi", "michi")`, `SHOP_ITEMS = {"holograma": 150}`,
  `THEME_UNLOCK = {"papel": None, "holograma": ("shop", "holograma"), "mision": ("achievement", "mundo"), "cristal": ("achievement", "perfeccionista")}`,
  `MASCOT_UNLOCK = {"cursi": None, "termi": ("achievement", "termi"), ...}` (los mismos que `cosmetics.ts`).

Reglas: `look` es un objeto con exactamente `theme`, `mascot` y `medal` (`medal` es `null` o un id de pista en
kebab-case); tema y mascota conocidos y tenidos (el logro está en `achievements` o el artículo en `purchases`).
`purchases`: claves de `SHOP_ITEMS`, cada una con exactamente `at` (`ISO_TIME`) y `price` (entero de 0 a 100 000).
La medalla no se valida aquí (necesita el contenido: Tarea 7).

- [ ] **Paso 1: Pruebas que fallan**

```python
def test_look_valido(self):
    p = sample_progress(look={"theme": "papel", "mascot": "cursi", "medal": None})
    self.assertEqual(validate_progress(p), [])
def test_look_con_algo_que_no_se_tiene(self):
    self.assertTrue(validate_progress(sample_progress(look={"theme": "holograma", "mascot": "cursi", "medal": None})))
    self.assertTrue(validate_progress(sample_progress(look={"theme": "papel", "mascot": "michi", "medal": None})))
def test_look_con_lo_ganado_y_lo_comprado(self):
    p = sample_progress(achievements={"michi": NOW}, purchases={"holograma": {"at": NOW, "price": 150}},
                        look={"theme": "holograma", "mascot": "michi", "medal": "vim"})
    self.assertEqual(validate_progress(p), [])
def test_compras_desconocidas_o_mal_formadas(self):
    self.assertTrue(validate_progress(sample_progress(purchases={"oro": {"at": NOW, "price": 1}})))
    self.assertTrue(validate_progress(sample_progress(purchases={"holograma": {"at": NOW}})))
    self.assertTrue(validate_progress(sample_progress(purchases={"holograma": {"at": NOW, "price": -5}})))
```

- [ ] **Paso 2: Ver que fallan.** `cd backend && python3 manage.py test progress` → FAIL.
- [ ] **Paso 3: Implementar** (con el docstring del módulo al día).
- [ ] **Paso 4: Ver que pasan.**
- [ ] **Paso 5: Puerta y commit** — `El servidor valida el tema, la mascota y las compras`.

### Tarea 7: Saldo y medalla del ranking en el servidor

**Archivos:**
- Crear: `backend/progress/economy.py`, `backend/progress/tests/test_economy.py`
- Modificar: `backend/progress/views.py` (el `PUT` de `progress`), `backend/progress/store.py` (`save_progress`),
  `backend/progress/models.py` (columna nueva), una migración nueva en `backend/progress/migrations/`,
  `backend/progress/leaderboard.py`
- Pruebas: `backend/progress/tests/test_leaderboard.py`

**Interfaces:**
- Consume: `economia.json` (Tarea 4), `SHOP_ITEMS` de `validation.py` (Tarea 6).
- Produce:
  - `def content_index() -> dict[str, list[list[tuple[str, bool]]]]` — pista → mundos → `(nivel, boss)`, en el orden
    del contenido (`order`, `id`), desde la base (`Track`, `World`, `Level`); cacheado por `ContentVersion`.
  - `def medal_grade(progress: dict, worlds: list[list[tuple[str, bool]]]) -> int` (0 a 4)
  - `def coins_earned(progress: dict, index) -> int`; `def coins_spent(progress: dict) -> int`
  - `def validate_purchases(new: dict, stored: dict | None, index) -> list[str]` — solo las compras que no estaban en
    `stored`: cada una tiene que pagar el precio de hoy (`SHOP_ITEMS`), y si con ellas `coins_spent > coins_earned`,
    un error «No te alcanzan las monedas para …». Las que ya estaban guardadas no se revisan otra vez.
  - `Progress.medal = CharField(max_length=60, blank=True)` con `"<pista>:<grado>"` o `""`.
  - En `leaderboard`, cada entrada (y `me`) suma `"medal": {"track": str, "grade": str} | None`.

Algoritmos: los mismos de `coins.ts` y `medals.ts`; `economia.json` es la prueba de que coinciden. `save_progress`
calcula la medalla de `look.medal` con `content_index()` y guarda `""` si el progreso no la respalda (no rechaza).

- [ ] **Paso 1: Pruebas que fallan**

```python
class EconomiaCompartida(TestCase):
    def test_los_casos_de_economia_json(self):
        for case in load_cases():  # backend/progress/tests/fixtures/economia.json
            index = {t["id"]: [[(l["id"], l.get("boss", False)) for l in w["levels"]] for w in t["worlds"]] for t in case["tracks"]}
            self.assertEqual(coins_earned(case["progress"], index), case["earned"], case["name"])
            grades = {t: GRADES[medal_grade(case["progress"], ws) - 1] for t, ws in index.items() if medal_grade(case["progress"], ws)}
            self.assertEqual(grades, case["grades"], case["name"])

class Compras(ApiTestCase):
    def test_una_compra_sin_saldo_se_rechaza(self): ...      # PUT con purchases y 0 estrellas → 400
    def test_una_compra_con_saldo_se_guarda(self): ...       # 150 estrellas en el contenido sembrado → 200
    def test_una_compra_vieja_no_se_revisa_otra_vez(self): ... # guardada antes; el contenido baja lo ganado → 200
    def test_una_compra_nueva_paga_el_precio_de_hoy(self): ...  # price 0 con saldo de sobra → 400

class MedallaDelRanking(ApiTestCase):
    def test_la_medalla_destacada_sale_en_el_ranking(self): ...  # look.medal con bronce real → {"track", "grade"}
    def test_una_medalla_sin_respaldo_no_sale(self): ...          # look.medal sin grado → None, y el PUT es 200
```

(Los cuerpos siguen el estilo de `test_leaderboard.py` y `helpers.py`; el contenido sale de `content/tests/fixtures`.)

- [ ] **Paso 2: Ver que fallan.** `python3 manage.py test progress` → FAIL.
- [ ] **Paso 3: Implementar**, con `python3 manage.py makemigrations progress` para la columna.
- [ ] **Paso 4: Ver que pasan.**
- [ ] **Paso 5: Puerta y commit** — `El servidor revisa el saldo de las compras y muestra la medalla destacada`.
  Desde aquí la rama se puede empujar.

## Parte B · Temas

### Tarea 8: Base común y capa de Holograma, sin cambio visual

**Archivos:**
- Modificar: `frontend/src/styles.css` (queda la base: estructura y componentes, solo con tokens)
- Crear: `frontend/src/themes/holograma.css` (tokens oscuro y claro, `@font-face` y detalles propios, todo bajo
  `:root[data-skin='holograma']`), `frontend/src/themes/index.ts`, `frontend/src/themes/index.test.ts`
- Modificar: `frontend/src/main.tsx`, `frontend/src/state.tsx` (aplicar el look al cambiar)
- Modificar: `frontend/src/ui/styles.test.ts` (sus reglas valen para cada archivo de `themes/`)

**Interfaces:**
- Consume: `ThemeId`, `currentLook` (Tarea 5).
- Produce:
  - `export type ColorMode = 'auto' | 'light' | 'dark'`; `export function loadColorMode(): ColorMode`;
    `export function saveColorMode(m: ColorMode): void` (en `localStorage` `poliglota:modo:v1`, con try/catch como
    `ui/sound.ts`)
  - `export function applySkin(theme: ThemeId): Promise<void>` — carga la capa (`import('./holograma.css')` y las
    demás) y después pone `data-skin`; si la carga falla, deja `papel` y no lanza.
  - `export function applyColorMode(m: ColorMode): void` — `auto` quita `data-theme` (salvo que lo haya puesto el
    visor de artefactos al cargar: se respeta el valor inicial); `light`/`dark` lo ponen.
  - `main.tsx` llama `applySkin(currentLook(loadProgress(), []).theme)` y `applyColorMode(loadColorMode())` antes del
    primer render (con `await`, para no mostrar Papel un instante).

En esta tarea Papel todavía no existe como capa: `data-skin='holograma'` es lo que se ve para todos, igual que hoy.

- [ ] **Paso 1: Capturas de referencia antes de tocar nada.** Con el build actual, una prueba de Playwright temporal
  (fuera del repo, en el scratchpad) que guarda `toHaveScreenshot` de: inicio nuevo, inicio con progreso, mapa de Vim,
  una partida, resultado, práctica, puzzles, un puzzle, perfil y ranking, en 1280 y 390 px, en oscuro y en claro.
  Run: `npx playwright test <temporal> --update-snapshots`.
- [ ] **Paso 2: Pruebas que fallan** (`themes/index.test.ts`, jsdom):

```ts
it('applySkin pone data-skin cuando la capa cargó', async () => {
  await applySkin('holograma');
  expect(document.documentElement.dataset.skin).toBe('holograma');
});
it('si la capa no carga, queda papel y no lanza', async () => {
  failNextImport();
  await expect(applySkin('cristal')).resolves.toBeUndefined();
  expect(document.documentElement.dataset.skin).toBe('papel');
});
it('el modo se guarda y, sin localStorage, es automático', () => {
  saveColorMode('dark'); expect(loadColorMode()).toBe('dark');
  breakLocalStorage(); expect(loadColorMode()).toBe('auto'); expect(() => saveColorMode('light')).not.toThrow();
});
```

  Y en `styles.test.ts`: para cada `themes/*.css`, el bloque claro de la consulta y el de `[data-theme='light']`
  declaran las mismas variables con los mismos valores, y solo redefinen variables que el bloque oscuro del tema
  declara.
- [ ] **Paso 3: Ver que fallan.** `npx vitest run src/themes src/ui/styles.test.ts` → FAIL.
- [ ] **Paso 4: Implementar** la separación: a `holograma.css` va lo que es de Holograma (valores de los tokens, las
  `@font-face`, `clip-path` de esquinas, brillos, línea de escaneo, cuadrícula del fondo); en `styles.css` queda lo
  común. La guía es el diff `git diff 43238ca ad0fb40 -- frontend/src/styles.css`: lo que cambió por la identidad va a
  la capa; el marcado nuevo de ad0fb40 (`Icons.tsx`, `common.tsx`, `TrackMap.tsx`, `Home.tsx`) queda para todos.
- [ ] **Paso 5: Ver que pasan** las pruebas, y comparar con las capturas del paso 1:
  Run: `npx playwright test <temporal>` → todas iguales (sin `--update-snapshots`).
- [ ] **Paso 6: Puerta, e2e y commit** — `npm run verificar` y `npm run e2e` (25 pasan);
  `Los temas: base común y la capa de Holograma`.

### Tarea 9: Papel, el tema por defecto

**Archivos:**
- Crear: `frontend/src/themes/papel.css` (importado siempre desde `main.tsx`: es el que no puede fallar)
- Modificar: `frontend/package.json` (vuelven `@fontsource-variable/bricolage-grotesque` y `@fontsource/dm-mono`,
  versión exacta, las de 43238ca: `5.3.0`)
- Modificar: `frontend/src/themes/index.ts` (por defecto `papel`)

**Interfaces:** ninguna nueva; `applySkin('papel')` pone `data-skin='papel'`.

- [ ] **Paso 1: Capturas de Papel en 43238ca.** `git worktree add <scratch>/papel 43238ca`, build y las mismas
  capturas de la Tarea 8, paso 1 (son la referencia de cómo se ve Papel).
- [ ] **Paso 2: Prueba que falla**: en `themes/index.test.ts`, sin look guardado `main` deja `data-skin='papel'`; en
  `styles.test.ts`, `papel.css` cumple las mismas reglas que las otras capas.
- [ ] **Paso 3: Implementar** `papel.css` portando de `git show 43238ca:frontend/src/styles.css` los tokens, las
  fuentes y los detalles propios (cuadrícula de cuaderno, borde a mano, esquina doblada, resaltador), sobre el marcado
  de hoy. Las insignias de pista muestran el logo (no las letras «Vi», «Rs»).
- [ ] **Paso 4: Ver que pasan**, y comparar a ojo las capturas nuevas de Papel con las del paso 1 (mismas pantallas,
  1280 y 390, claro y oscuro): mismo papel, mismas fuentes, mismos detalles; diferencias solo donde el marcado es
  nuevo (logos, puzzles).
- [ ] **Paso 5: Puerta, e2e y commit** — `Papel vuelve como tema por defecto`.

### Tarea 10: Misión espacial y Cristal

**Archivos:**
- Crear: `frontend/src/themes/mision.css`, `frontend/src/themes/cristal.css`
- Modificar: `frontend/package.json` — Misión espacial: Unbounded (títulos), Inter (texto), IBM Plex Mono (código);
  Cristal: Sora (títulos), Inter (texto), JetBrains Mono (código, ya instalada). Paquetes de `@fontsource`
  (variables si existen), cada uno con su versión exacta.

- [ ] **Paso 1: Prueba que falla**: las dos capas cumplen las reglas de `styles.test.ts`, y `applySkin` las carga.
- [ ] **Paso 2: Implementar** a partir de las maquetas B y C de `docs/referencias/futuro.html` (paleta, fuentes,
  paneles), cada una en oscuro y en claro. Solo el aspecto: ningún texto cambia. Las fuentes con `ascent-override`,
  `descent-override` y, si hace falta, `size-adjust`, para que las cajas midan como en Holograma.
- [ ] **Paso 3: Ver que pasan**, y capturas de las mismas pantallas para revisarlas a ojo.
- [ ] **Paso 4: Puerta y commit** — `Temas Misión espacial y Cristal`.

### Tarea 11: Las ocho paletas, probadas en el navegador

**Archivos:**
- Crear: `frontend/e2e/estatico/temas.e2e.ts`, `frontend/e2e/paginas/temas.ts` (pone un tema y un modo sembrando el
  progreso con lo comprado/ganado)

- [ ] **Paso 1: La prueba** (falla si algún tema no pasa):

```ts
for (const theme of ['papel', 'holograma', 'mision', 'cristal'] as const)
  for (const mode of ['light', 'dark'] as const)
    test(`${theme} en ${mode}: axe sin faltas y sin scroll horizontal en 360 px`, async ({ page }) => {
      await sembrarTema(page, theme, mode);
      for (const ruta of RUTAS) {           // inicio, mapa de Vim, una partida, práctica, puzzles, perfil, ranking
        await page.goto(ruta);
        expect(await axe(page)).toEqual([]);  // axe-core inyectado desde node_modules, con color-contrast
        await sinScrollHorizontal(page, `${theme}/${mode} ${ruta}`);
      }
    });
test('el tema elegido sigue al recargar', async ({ page }) => { /* elegir en la vitrina, recargar, data-skin igual */ });
```

  (La de «sigue al recargar» se completa en la Tarea 14, cuando exista la vitrina.)
- [ ] **Paso 2: Correrla.** `npm run e2e -- temas` → arreglar en la capa que corresponda hasta que pase.
- [ ] **Paso 3: Puerta y commit** — `Prueba en el navegador de las ocho paletas`.

## Parte C · Mascotas

### Tarea 12: Una mascota cualquiera detrás de `Mascot`

**Archivos:**
- Crear: `frontend/src/ui/mascots/types.ts`, `frontend/src/ui/mascots/cursi.tsx` (de `git show
  43238ca:frontend/src/ui/Mascot.tsx`), `frontend/src/ui/mascots/termi.tsx` (de la `Mascot.tsx` de hoy),
  `frontend/src/ui/mascots/index.ts`
- Modificar: `frontend/src/ui/Mascot.tsx` (queda como la entrada: `Mascot`, `MascotSays`, `pickLine`)
- Modificar: las pantallas que usan `MASCOT_LINES`: `App.tsx`, `screens/Puzzles.tsx`, `Home.tsx`, `Ranking.tsx`,
  `PuzzlePlay.tsx`, `LevelPlayer.tsx`, `Dojo.tsx`, `Sessions.tsx`, `Player.tsx`, `Guide.tsx`
- Pruebas: `frontend/src/ui/identity.test.tsx`

**Interfaces:**
- Consume: `MascotId`, `currentLook` (Tarea 5).
- Produce:
  - `export type LineCategory = 'bienvenida' | 'celebra' | 'anima' | 'sinVidas' | 'legendarioFallido' | 'pruebaFallida' | 'sesion' | 'repasoVacio' | 'sinServidor' | 'puzzles'`
  - `export interface MascotDef { id: MascotId; name: string; tagline: string; Figure: (p: { mood: MascotMood; size: number }) => ReactElement; lines: Record<LineCategory, string[]> }`
  - `export const MASCOT_DEFS: Record<MascotId, MascotDef>` (en esta tarea solo `cursi` y `termi`; las demás caen en
    `cursi` hasta la Tarea 13)
  - `export function useMascot(): MascotDef` (la puesta, desde `useGame()`)
  - `export function useMascotLine(category: LineCategory, seed: string): string`
  - `Mascot`/`MascotSays` dibujan la mascota puesta; aceptan `mascot?: MascotId` para la vitrina.

- [ ] **Paso 1: Pruebas que fallan**

```ts
it.each(Object.values(MASCOT_DEFS))('$name es decorativa en sus cinco caras', (m) => {
  for (const mood of MOODS) {
    const { container, unmount } = render(<Mascot mascot={m.id} mood={mood} />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg')).toHaveClass(`is-${mood}`, `mascot-${m.id}`);
    unmount();
  }
});
it.each(Object.values(MASCOT_DEFS))('$name tiene al menos tres frases en cada momento', (m) => {
  for (const c of CATEGORIES) expect(m.lines[c].length, `${m.id}/${c}`).toBeGreaterThanOrEqual(3);
});
it('la bienvenida la dice la mascota puesta', async () => {
  seedProgress({ look: { theme: 'papel', mascot: 'termi', medal: null }, achievements: { termi: NOW } });
  renderWithGame(<Home />);
  expect(document.querySelector('.mascot-termi')).not.toBeNull();
});
```

- [ ] **Paso 2: Ver que fallan.**
- [ ] **Paso 3: Implementar**; las pantallas pasan de `pickLine(MASCOT_LINES.x, seed)` a `useMascotLine('x', seed)`.
  El trazo y los efectos de cada mascota usan variables del tema (`--mascot-stroke`, `--mascot-glow`…), definidas en
  cada capa; los colores propios de la mascota, en su archivo.
- [ ] **Paso 4: Ver que pasan**, también las pruebas de pantallas que ya miraban la mascota.
- [ ] **Paso 5: Puerta y commit** — `Mascotas intercambiables: Cursi y Termi`.

### Tarea 13: Tilde, Patito, Bichi y Michi

**Archivos:**
- Crear: `frontend/src/ui/mascots/tilde.tsx`, `patito.tsx`, `bichi.tsx`, `michi.tsx`
- Modificar: `frontend/src/ui/mascots/index.ts`

- [ ] **Paso 1:** las pruebas de la Tarea 12 ya cubren a las cuatro en cuanto entran a `MASCOT_DEFS`: agregarlas y
  ver que fallan (no existen).
- [ ] **Paso 2: Implementar** cada una desde su dibujo en `docs/referencias/mascotas.html` (SVG con sus cinco caras:
  contento, celebrando, pensando, sorprendido, durmiendo), con poco movimiento y nada con «reducir movimiento». Sus
  frases, con la voz de la hoja: Tilde juguetona y orgullosa del idioma; Patito calmo, de pocas palabras, a veces solo
  «cuac»; Bichi irónica y cómplice, se burla de los bugs y nunca de quien se equivoca; Michi relajada y presumida, se
  atribuye tus aciertos. Español neutro, tuteo, sin adjetivos con género.
- [ ] **Paso 3: Ver que pasan**; capturas de las seis en los cuatro temas (una hoja) para revisarlas a ojo.
- [ ] **Paso 4: Puerta y commit** — `Mascotas nuevas: Tilde, Patito, Bichi y Michi`.

## Parte D · Pantallas

### Tarea 14: La vitrina del perfil y la tienda

**Archivos:**
- Crear: `frontend/src/screens/profile/Showcase.tsx`, `frontend/src/screens/profile/Showcase.test.tsx`
- Modificar: `frontend/src/screens/Profile.tsx` (la vitrina va arriba de «Ajustes»; el modo, dentro de «Ajustes»)
- Modificar: `frontend/src/core/storage.ts` (`loadSeen(): Set<string>`, `saveSeen(ids: Set<string>): void`, clave
  `poliglota:vitrina-vista:v1`, con try/catch)

**Interfaces:**
- Consume: `THEMES`, `MASCOTS`, `owns`, `currentLook`, `setLook` (Tarea 5); `coinBalance`, `buy`, `SHOP_ITEMS`
  (Tarea 4); `Achievement.goal` (Tarea 2); `applySkin`, `saveColorMode`, `applyColorMode` (Tarea 8).
- Produce: la sección con el título «Tu estilo», tres grupos con su `h3`: «Temas», «Mascotas» y «Tienda».

Comportamiento: cada tarjeta es un botón (`aria-pressed` la puesta). Lo que falta, deshabilitado, con texto «Se abre
con «Perfeccionista»: 4 de 10» (no solo un candado). La primera vez que se ve algo recién abierto, la marca «Nuevo».
En «Tienda», Holograma con «150 monedas · Comprar»; sin saldo, «Te faltan 40 monedas». Comprar abre una confirmación
(«¿Comprar Holograma por 150 monedas? Te quedan 40.») con «Comprar» y «Cancelar»; Esc cancela y el foco vuelve al
botón. Lo comprado se pone al tiro. En «Ajustes», «Modo» con un `select`: Automático, Claro, Oscuro.

- [ ] **Paso 1: Pruebas que fallan** (Testing Library, teclas de verdad, axe):

```ts
it('lo que falta dice cómo se abre y cuánto falta', async () => {
  seedProgress(perfect(4));
  renderWithGame(<Profile />);
  expect(screen.getByRole('button', { name: /Cristal/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /Cristal/ })).toHaveAccessibleDescription(/Perfeccionista.*4 de 10/);
});
it('elegir una mascota la pone y queda marcada', async () => { /* teclado: Tab hasta Michi, Enter → aria-pressed */ });
it('comprar Holograma pide confirmación, descuenta y lo pone', async () => { /* saldo 160 → Comprar → dialog → Comprar → saldo 10, data-skin holograma */ });
it('Esc cancela la compra y el foco vuelve a Comprar', async () => { /* … */ });
it('sin saldo no compra: dice cuánto falta', () => { /* saldo 110 → «Te faltan 40 monedas» */ });
it('lo recién abierto lleva «Nuevo» solo la primera vez', () => { /* render, desmontar, render → sin «Nuevo» */ });
it('sin localStorage la vitrina funciona igual (sin recordar lo visto)', () => { /* localStorage que lanza → sin error */ });
it('el modo Oscuro pone data-theme dark', async () => { /* select Modo → Oscuro */ });
it('sin faltas de axe', async () => expect(await axeViolations(container)).toEqual([]));
```

- [ ] **Paso 2: Ver que fallan.**
- [ ] **Paso 3: Implementar.** Completar en `temas.e2e.ts` la prueba «el tema elegido sigue al recargar».
- [ ] **Paso 4: Ver que pasan** (y `npm run e2e -- temas`).
- [ ] **Paso 5: Puerta y commit** — `La vitrina del perfil: temas, mascotas, tienda y modo`.

### Tarea 15: Medallas épicas en el perfil y al ganarlas

**Archivos:**
- Crear: `frontend/src/ui/TrackMedal.tsx` (`TrackMedal`), `frontend/src/ui/TrackMedal.test.tsx`
- Crear: `frontend/src/screens/profile/MedalShelf.tsx`
- Modificar: `frontend/src/screens/Player.tsx` y `frontend/src/screens/PuzzlePlay.tsx` (el cierre: medalla nueva,
  monedas ganadas, «Probarla» en los logros que abren algo)
- Modificar: `frontend/src/screens/Profile.tsx` (el estante, después de la vitrina)

**Interfaces:**
- Consume: `medalGrade`, `nextMedal`, `MEDAL_GRADES`, `AppliedResult.newMedals`, `AppliedResult.coins`,
  `THEMES`/`MASCOTS` (para saber qué logro abre algo), `setLook`.
- Produce: `TrackMedal({ trackId, grade, size, locked? })`: SVG decorativo con el logo de la pista
  (`trackMark` de `ui/TrackLogo.tsx`), el disco del grado (bronce, plata, oro; la épica con el color de la pista y un
  brillo que la recorre, quieto con «reducir movimiento») y su cinta. Usa la clase `track-medal` (no `medal`: ese
  nombre ya es de los íconos de logros). Texto accesible al lado, no dentro: «Medalla de oro de Rust».

Comportamiento: el estante «Medallas» muestra las 11 pistas: las ganadas con su grado; las que faltan, en silueta,
con «Plata: 12 de 28 niveles». Cada medalla ganada tiene «Destacar» (`aria-pressed`), que llama `setLook({ medal })`.
Al cerrar una partida con `newMedals`, antes de los logros, un bloque «¡Medalla de oro en Rust!» con la medalla
grande y la mascota puesta celebrando (`useMascotLine('celebra', …)`). Las monedas ganadas van junto a la XP
(«+3 monedas»). Un logro de `MASCOTS`/`THEMES` en «Logros nuevos» lleva el enlace «Probarla» (mascota) o «Probarlo»
(tema) a `#perfil`.

- [ ] **Paso 1: Pruebas que fallan**

```ts
it('el estante muestra lo ganado y cuánto falta', () => { /* bronce en vim; silueta en rust con «Bronce: 0 de 1» */ });
it('destacar una medalla la pone en el look', async () => { /* Destacar → aria-pressed, progress.look.medal === 'vim' */ });
it('la partida que da una medalla la festeja con la mascota', async () => { /* jugar el jefe del mundo 1 → «¡Medalla de bronce en Vim!» */ });
it('el cierre dice las monedas ganadas', async () => { /* «+3 monedas» */ });
it('un logro que abre una mascota invita a probarla', async () => { /* «Gato en el teclado» → enlace «Probarla» a #perfil */ });
it('las medallas son decorativas y su texto está al lado', () => { /* svg aria-hidden; «Medalla de oro de Rust» visible */ });
```

- [ ] **Paso 2: Ver que fallan.**
- [ ] **Paso 3: Implementar.**
- [ ] **Paso 4: Ver que pasan**, con axe.
- [ ] **Paso 5: Puerta y commit** — `Medallas épicas: el estante del perfil y el festejo al ganarlas`.

### Tarea 16: Monedas en la barra de arriba y medalla en el ranking

**Archivos:**
- Modificar: `frontend/src/App.tsx` (la `topbar`: un `chip` de monedas antes del de rango, con ícono propio en
  `ui/Icons.tsx` y texto para lectores «N monedas»)
- Modificar: `frontend/src/api.ts` (`LeaderboardEntry.medal?: { track: string; grade: MedalGrade } | null`, y `me`)
- Modificar: `frontend/src/screens/Ranking.tsx` (la medalla chica junto al nombre, con su texto accesible)
- Pruebas: las de `App`/`Ranking` que existan (`*.test.tsx`), y `e2e/estatico/movil.e2e.ts` (360 px sin desborde
  con el chip nuevo)

- [ ] **Paso 1: Pruebas que fallan**

```ts
it('la barra muestra el saldo', () => { /* 160 ganadas → chip «160» con «160 monedas» para lectores */ });
it('el ranking muestra la medalla destacada', async () => { /* network: entry.medal = {track:'rust', grade:'oro'} → «Medalla de oro de Rust» junto al nombre */ });
it('sin medalla no hay hueco ni texto', async () => { /* medal: null */ });
```

- [ ] **Paso 2: Ver que fallan.**
- [ ] **Paso 3: Implementar.**
- [ ] **Paso 4: Ver que pasan**, y `npm run e2e` completo (el de 360 px incluido).
- [ ] **Paso 5: Puerta y commit** — `Monedas en la barra de arriba y medalla destacada en el ranking`.

### Tarea 17: Documentación y cierre

**Archivos:**
- Modificar: `README.md` (qué se puede personalizar y cómo se gana), `docs/DISEÑO.md` (temas como capas, mascotas,
  economía calculada y por qué), `backend/README.md` (campos nuevos del progreso, `medal` en el ranking, el rechazo
  por saldo)
- Modificar: el diseño (`Estado: implementado`)

- [ ] **Paso 1:** escribir lo anterior.
- [ ] **Paso 2:** `npm run verificar` → VERDE; `npm run e2e` → todas pasan (las 25 de antes más las de temas).
- [ ] **Paso 3:** commit `Documentación de la personalización`; empujar `personalizacion`; fusionar en `dev`
  (`git checkout dev && git merge --no-ff personalizacion`), puerta otra vez, empujar `dev`.
