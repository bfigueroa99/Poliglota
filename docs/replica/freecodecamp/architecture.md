# Arquitectura: los Talleres y la Certificación

Paso 2 del proceso `replica-*` (skill `replica-architect`). Parte de `recon.md` y `features.csv`.

Dos piezas nuevas, sobre lo que ya existe (el worker de los juegos de programar, el reproductor de ejercicios, el
progreso sincronizado):

- **Talleres** (`frontend/src/workshops/`, `screens/Workshops.tsx`): un programa que se arma paso a paso, con pruebas
  en cada paso, y su **lab**, el mismo tipo de programa sin guía. Una sección propia en la barra: `#talleres`.
- **Certificación** (`core/certification.ts`, `core/exams.ts`, `screens/Certification.tsx`, `backend/progress/`): por
  pista, con requisitos, un examen, el compromiso de honestidad, el certificado y su comprobación pública.

## 1. La pila

No hay pila nueva.

| capa | elección | por qué |
| --- | --- | --- |
| contenido de los talleres | TypeScript en `src/workshops/content/`, como las katas del Banco | las pruebas son funciones (`check`), no datos; una prueba de Vitest corre cada paso de verdad |
| correr el código | el worker de los programas (`puzzles/codigo/programs.worker.ts`), con un juego más (`taller`) en `codigo/games.ts` | JavaScript y Python ya corren ahí, aislados de la página y con tope de tiempo; Python se carga una vez para todos |
| pruebas de un paso | en la página, con lo que el worker devuelve (`StepRun`: salida, error, variables y llamadas) | así el worker no carga el contenido de los talleres: el paso le dice qué mirar (`inspect`) como JSON |
| examen | el reproductor (`screens/Player.tsx`) en un modo nuevo, `exam` | ya sabe mostrar y corregir todos los tipos de ejercicio, Vim y mecanografía incluidos |
| progreso | tres campos opcionales: `workshops`, `exams`, `certificates` | se validan estrictos en el backend y se fusionan entre dispositivos como los demás |
| verificación | un modelo nuevo, `Certificate`, y dos rutas (`POST /api/certificates/`, `GET /api/certificates/<código>/`) | el código tiene que vivir en el servidor: un certificado que solo dice el navegador no se puede comprobar |

## 2. Datos

```
Progress.workshops      id del taller -> { steps, at, doneAt? }
                        los pasos aprobados (siempre los primeros), cuándo el primero y cuándo el último
Progress.exams          pista -> { best, total, lastDay, passedAt? }
Progress.certificates   pista -> { at, name }             (pide exams[pista].passedAt)
Certificate (Django)    user, track_id, code (único, 10 de 31 símbolos), name, issued_at, created_at
                        uno por jugador y pista
borradores              localStorage, `poliglota.taller.<id>.<paso>`: lo escrito en cada paso (no viaja)
```

Lo que se escribe en dos lados (los talleres que pide cada pista con sus pasos, el examen de 20 con 18 para aprobar, el
nombre de 2 a 60 caracteres) lo ata `backend/progress/tests/fixtures/certificacion.json`, que corren las pruebas del
frontend y del backend.

## 3. Reglas

- **Un paso** da 5 XP la primera vez, y el último paso de un taller da 20 más (40 un lab, que va sin guía). Sostiene
  la racha: es algo nuevo. Volver a aprobar un paso hecho no da nada. Para las misiones, un acierto y su tiempo.
- **El examen**: 20 ejercicios de todos los mundos de la pista, por turnos, con a lo más 5 textos de mecanografía. Sin
  vidas ni ayudas; cada pregunta se responde una vez (la equivocada no vuelve al final). Sale bien lo que sale limpio a
  la primera: Vim dentro del par y sin ver la solución, la mecanografía en la meta. Se aprueba con 18. Reprobado, se
  vuelve a rendir otro día. Cada acierto da lo de una práctica; aprobar por primera vez, 100 más. Lo que salió mal
  entra al repaso.
- **La certificación pide** todos los niveles de la pista (los saltados con la prueba de un mundo cuentan: el examen
  comprueba lo que se sabe) y, en JavaScript, TypeScript, SQL y Python, sus talleres y labs; después, el examen.
- **El certificado** se reclama con un nombre y el compromiso de honestidad. No da XP; da el logro «Certificado».

## 4. Seguridad

- El código del jugador corre en su navegador, en el worker, sin ver la página ni el progreso (como en el Banco). Los
  nombres que un paso pide mirar los escribe el contenido y se revisan como identificadores antes de armar la función.
- El servidor no le cree al botón: emite un certificado solo si el progreso **que tiene guardado** trae el reclamo, el
  examen aprobado, todos los niveles de la pista (contra el contenido de la base) y los talleres que pide. El
  progreso lo sigue escribiendo el navegador (como la XP): alguien que edite su progreso a mano puede reclamar sin
  jugar. Lo mismo que con el ranking; el certificado dice qué respaldaba el progreso, no que alguien lo vigiló.
- La comprobación pública muestra el nombre elegido, la pista y la fecha. Nada más de la cuenta.
- 30 pedidos de certificado por minuto por jugador; el código tiene unos 50 bits, no se adivina.

## 5. Pantallas

| ruta | pantalla |
| --- | --- |
| `#talleres` | el índice por lenguaje: cada taller y lab con su avance y el enlace a la certificación de la pista |
| `#taller-<id>` | instrucciones y pruebas del paso a un lado; editor (Ctrl+Enter comprueba), botón «Comprobar» y consola al otro; «Seguir al paso n» con el foco |
| `#certificacion-<pista>` | los requisitos con su estado y su enlace, y el reclamo |
| `#examen-<pista>` | el reproductor en modo `exam` |
| `#certificado-<pista>` | el certificado, para imprimir (solo él, sin la barra) y con su enlace si hay cuenta |
| `#verificar-<código>` | la comprobación pública |

El mapa de cada pista dice en una línea qué falta para su certificación, y el perfil lista las ganadas.
