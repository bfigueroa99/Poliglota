# Skills vendorizadas

Copias fijas de skills de afuera: de dónde salieron y su sha256. Las escribe `elegir-skills`; un cambio local a una copia se anota aquí.

| skill | origen | licencia | sha256 del `SKILL.md` | traída de |
|---|---|---|---|---|
| `test-driven-development` | [obra/superpowers](https://github.com/obra/superpowers), tag `v7.0.2`, commit `22f0b46` | MIT | `19157c32f1d83a9406b12263cf7cf05f591ac6277ded66caa153dc02441d4d5b` | skillsf99 `fd7307c` (`skills/test-driven-development`), 2026-12-07 |
| `systematic-debugging` | [obra/superpowers](https://github.com/obra/superpowers), tag `v7.0.2`, commit `22f0b46` | MIT | `3e417e4a7bf639eb73dc5e673d2129451e666cf5ed9f53d9b55059dad29e4f6d` | skillsf99 `fd7307c` (`skills/systematic-debugging`), 2026-12-07 |
| `accessibility-review` | [anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins), commit `877a617` | Apache-2.0 | `b3558eb8dc7a006912327d27ffe4e3395aac02059852f038f32a6b28bb12c802` | skillsf99 `fd7307c` (`skills/accessibility-review`), 2026-12-07 |
| `engineering-code-review` | [anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins), commit `877a617` | Apache-2.0 | `38e6c2aaf4e314d12349e7e85f516718acdc6d67883488e361fab806eac551f4` | skillsf99 `fd7307c` (`skills/engineering-code-review`), 2026-12-07 |
| `asciify-engine` | [ayangabryl/asciify-engine](https://github.com/ayangabryl/asciify-engine), paquete de npm `asciify-engine@5.1.26` | MIT | `f52cd256edcaec5074e9fb0515a8ef3d5bc011666f1255ab072c9ad079097007` | skillsf99 `1fe2a1e` (`skills/asciify-engine`), 2026-12-11 |

## Fuera de las skills

- `.claude/hooks/guardia.py`: la guardia PreToolUse de los loops de Benjamin, v5, copiada sin cambios de
  `Municipalidad-San-Miguel/cit_sanmiguel` (`origin/dev` en `c50162d`, 2026-12-07). Lo propio de este repo va en
  `.claude/hooks/guardia.json` (protege `dev`); el código no se edita aquí. `python3 .claude/hooks/guardia.py
  --probar` corre sus casos, y `loop/test_loop.py` lo llama dentro de la puerta.
- `.claude/agents/revisor-loop.md`: propio de este repo (el revisor del paso 5 de la iteración).
