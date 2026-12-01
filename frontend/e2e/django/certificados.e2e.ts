// La certificación contra Django: con la cuenta abierta, el certificado reclamado en la app recibe del servidor su
// código, y otra persona (otro navegador, sin cuenta) lo comprueba con el enlace.

import { pista } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { Perfil } from '../paginas/Perfil';

const C = pista('c');

test('el certificado reclamado recibe su código del servidor, y otra persona lo comprueba con el enlace', async ({ page, nuevoDispositivo }) => {
  const perfil = new Perfil(page);
  await perfil.abrir();
  await perfil.crearCuenta(nombreUnico('ada'), CLAVE);
  await perfil.esperarGuardado();

  // Lo jugado en C, como si se hubiera hecho en este navegador: todos los niveles y el examen aprobado ayer.
  await page.evaluate((levelIds) => {
    const key = 'poliglota:progreso:v1';
    const p = JSON.parse(localStorage.getItem(key) ?? '{}');
    const at = new Date(Date.now() - 86_400_000).toISOString();
    for (const id of levelIds) p.levels[`c/${id}`] = { stars: 3, completions: 1, firstAt: at, lastAt: at };
    p.exams = { c: { best: 19, total: 20, lastDay: at.slice(0, 10), passedAt: at } };
    localStorage.setItem(key, JSON.stringify(p));
  }, C.worlds.flatMap((w) => w.levels.map((l) => l.id)));
  await page.reload();
  await expect.poll(async () => (await progresoEnElServidor(page))?.exams?.c?.passedAt).toBeTruthy();

  await page.goto('/#certificacion-c');
  await page.getByLabel('El nombre que va en el certificado').fill('Ada Lovelace');
  await page.getByRole('checkbox', { name: /Compromiso de honestidad/ }).check();
  await page.getByRole('button', { name: 'Reclamar el certificado' }).click();
  await page.getByRole('link', { name: 'Ver el certificado' }).click();

  const enlace = page.getByRole('article', { name: 'Certificación de C' }).getByRole('link', { name: /#verificar-/ });
  await expect(enlace).toBeVisible({ timeout: 15_000 });
  const url = await enlace.getAttribute('href');
  expect(url).toMatch(/#verificar-[2-9A-HJKMNP-Z]{10}$/);

  const otra = await nuevoDispositivo();
  await otra.goto(url!);
  await expect(otra.getByRole('heading', { level: 1, name: 'Certificado válido' })).toBeVisible();
  await expect(otra.getByText(/ganó la certificación de/)).toContainText('Ada Lovelace ganó la certificación de C en Políglota');
});
