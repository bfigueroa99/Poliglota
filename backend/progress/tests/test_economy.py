"""Las monedas y las medallas en el servidor: el mismo cálculo que el navegador (economia.json lo comprueba), el saldo
de las compras nuevas en el PUT y la medalla destacada que sale en el ranking."""

import json
from pathlib import Path
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase

from content.models import Level
from content.tests.helpers import import_fixtures, make_level
from progress.economy import GRADES, coins_earned, content_index, medal_grade, settle_purchases
from progress.models import Progress
from progress.validation import (
    ACCESSORIES,
    DEFAULT_LOOK,
    MASCOT_UNLOCK,
    MASCOTS,
    RETIRED_SHOP_ITEMS,
    RETIRED_THEMES,
    SHOP_ITEMS,
    THEME_UNLOCK,
    THEMES,
)

from .helpers import ApiClient, sample_progress

User = get_user_model()
URL = "/api/progress/"
LEADERBOARD = "/api/leaderboard/"
FIXTURE = Path(__file__).parent / "fixtures" / "economia.json"
CATALOG = Path(__file__).parent / "fixtures" / "catalogo.json"
NOW = "2026-12-01T10:00:00.000Z"
# Un artículo de mentira de 150 monedas, para probar las compras: los saldos de abajo están calibrados a ese precio, y
# lo que vende la tienda de hoy cuesta menos. Las clases que lo usan lo agregan a SHOP_ITEMS.
ARTICULO = {"articulo": {"at": NOW, "price": 150}}


def load_cases() -> list[dict]:
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def played(stars=3, **flags) -> dict:
    return {"stars": stars, "completions": 1, "firstAt": NOW, "lastAt": NOW, **flags}


# Con el contenido de content/tests/fixtures, este progreso gana justo 150 monedas: Vim en épica (sus 3 niveles con 3
# estrellas y el jefe en legendario: 9 + 40), Rust y Mecanografía también en épica (un nivel con 3 estrellas, sin
# jefes: 3 + 40 cada una) y 3 misiones (15).
LEVELS_FOR_150 = {
    "vim/modos": played(),
    "vim/jefe-primeros-pasos": played(legendary=True),
    "vim/al-final": played(),
    "rust/modos": played(),
    "mecanografia/asdf": played(),
}
MONTHLY_FOR_150 = {"2026-12": {"quests": 3}}


class EconomiaCompartida(TestCase):
    """Los casos de economia.json, que también recorre frontend/src/core/coins.test.ts."""

    def test_los_casos_de_economia_json(self):
        cases = load_cases()
        self.assertTrue(cases)
        for case in cases:
            with self.subTest(case=case["name"]):
                index = {
                    t["id"]: [[(level["id"], level.get("boss", False)) for level in w["levels"]] for w in t["worlds"]]
                    for t in case["tracks"]
                }
                self.assertEqual(coins_earned(case["progress"], index), case["earned"])
                grades = {
                    t: GRADES[medal_grade(case["progress"], worlds, t) - 1]
                    for t, worlds in index.items()
                    if medal_grade(case["progress"], worlds, t)
                }
                self.assertEqual(grades, case["grades"])


class Medallas(TestCase):
    """Los bordes de `medal_grade` de cerca. Los mismos bordes están en economia.json, que corren los dos lados."""

    WORLDS = [[("a1", False), ("a-jefe", True)], [("b1", False), ("b-jefe", True)]]

    def grade(self, levels, worlds=None):
        return medal_grade({"levels": levels}, self.WORLDS if worlds is None else worlds, "t")

    def test_el_bronce_es_el_jefe_del_primer_mundo(self):
        self.assertEqual(self.grade({"t/a1": played(), "t/b-jefe": played()}), 0)
        self.assertEqual(self.grade({"t/a-jefe": played()}), 1)
        self.assertEqual(self.grade({"t/a-jefe": played(skipped=True)}), 0)

    def test_sin_jefe_el_bronce_es_el_ultimo_nivel_del_primer_mundo_con_niveles(self):
        worlds = [[], [("x1", False), ("x2", False)], [("y1", False)]]
        self.assertEqual(self.grade({"t/x1": played()}, worlds), 0)
        self.assertEqual(self.grade({"t/x2": played()}, worlds), 1)

    def test_plata_oro_y_epica(self):
        all_played = {key: played(stars=2) for key in ("t/a1", "t/a-jefe", "t/b1", "t/b-jefe")}
        self.assertEqual(self.grade(all_played), 2)
        all_three = {key: played() for key in all_played}
        self.assertEqual(self.grade(all_three), 3)
        self.assertEqual(self.grade({**all_three, "t/a-jefe": played(legendary=True)}), 3)
        legendary = {**all_three, "t/a-jefe": played(legendary=True), "t/b-jefe": played(legendary=True)}
        self.assertEqual(self.grade(legendary), 4)
        # Uno saltado no cuenta como jugado: ni plata.
        self.assertEqual(self.grade({**legendary, "t/b1": played(skipped=True)}), 1)

    def test_una_pista_sin_niveles_no_da_medalla(self):
        self.assertEqual(self.grade({}, []), 0)
        self.assertEqual(self.grade({}, [[]]), 0)

    def test_dos_pistas_con_un_nivel_del_mismo_id(self):
        # Como «modos» en Vim y en Rust: cada pista lee solo sus claves del progreso.
        index = {"vim": [[("modos", False)]], "rust": [[("modos", False)]]}
        progress = {"levels": {"rust/modos": played()}}
        self.assertEqual(medal_grade(progress, index["vim"], "vim"), 0)
        self.assertEqual(medal_grade(progress, index["rust"], "rust"), 4)
        self.assertEqual(coins_earned(progress, index), 3 + 4 * 10)


class IndiceDelContenido(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        import_fixtures()

    def test_pistas_mundos_y_niveles_en_el_orden_del_contenido(self):
        index = content_index()
        self.assertEqual(list(index), ["vim", "rust", "mecanografia"])
        self.assertEqual(index["vim"], [[("modos", False), ("jefe-primeros-pasos", True)], [("al-final", False)]])
        self.assertEqual(index["rust"], [[("modos", False)]])

    def test_se_guarda_hasta_que_cambia_el_contenido(self):
        first = content_index()
        with self.assertNumQueries(1):  # solo la versión del contenido
            self.assertEqual(content_index(), first)
        make_level("rust", "primeros-pasos", "variables")
        self.assertEqual(content_index()["rust"], [[("modos", False), ("variables", False)]])
        # Manda el orden, no el id: modos pasa al final.
        modos = Level.objects.get(world__track__slug="rust", slug="modos")
        modos.order = 1
        modos.save()
        self.assertEqual(content_index()["rust"], [[("variables", False), ("modos", False)]])


class ApiTestCase(TestCase):
    """Con el contenido de content/tests/fixtures y un jugador con sesión."""

    def setUp(self):
        # El tope de guardados seguidos, el ranking y el índice del contenido se guardan en la caché del proceso.
        cache.clear()
        self.addCleanup(cache.clear)
        import_fixtures()
        self.user = User.objects.create_user("ana", password="x")
        self.api = ApiClient(self.user)

    def put(self, api=None, **changes):
        return (api or self.api).put(URL, {"progress": sample_progress(xp=100, **changes)})


@mock.patch.dict("progress.validation.SHOP_ITEMS", {"articulo": 150})
class Compras(ApiTestCase):
    """Una compra nueva se cobra a lo que cuesta hoy si lo ganado alcanza; si no, se guarda el progreso sin ella. Las
    compras nunca dan un 400: el resto del progreso (la XP, los niveles, la racha) se guarda igual, y el navegador
    adopta lo que el servidor guardó."""

    def saved(self):
        return Progress.objects.get(user=self.user).data

    def put_xp(self, xp, **changes):
        return self.api.put(URL, {"progress": sample_progress(xp=xp, **changes)})

    def test_una_compra_sin_saldo_no_se_guarda(self):
        cases = [
            ({"levels": {}}, 0),
            # Una moneda menos que el precio: una misión menos (−5) y 4 estrellas de puzzles (+4).
            (
                {
                    "levels": LEVELS_FOR_150,
                    "monthly": {"2026-12": {"quests": 2}},
                    "puzzles": {"laberinto/uno": {"stars": 3, "at": NOW}, "regex/dos": {"stars": 1, "at": NOW}},
                },
                149,
            ),
        ]
        for changes, balance in cases:
            with self.subTest(balance=balance):
                Progress.objects.filter(user=self.user).delete()
                response = self.put(purchases=ARTICULO, **changes)
                self.assertEqual(response.status_code, 200)
                self.assertNotIn("purchases", response.json()["progress"])
                self.assertNotIn("purchases", self.saved())
                self.assertEqual(self.saved()["xp"], 100)

    def test_una_compra_con_saldo_se_guarda(self):
        response = self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases=ARTICULO)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.saved()["purchases"], ARTICULO)

    def test_un_precio_distinto_no_bloquea_la_xp(self):
        # Una pestaña abierta antes de que cambiara el precio: la compra llega con otro número. Se cobra lo de hoy, que
        # alcanza, y la XP que subió se guarda con ella.
        self.assertEqual(self.put_xp(100, levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150).status_code, 200)
        response = self.put_xp(
            150, levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases={"articulo": {"at": NOW, "price": 149}}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["purchases"], ARTICULO)
        self.assertEqual(self.saved()["purchases"], ARTICULO)
        self.assertEqual(Progress.objects.get(user=self.user).xp, 150)

    def test_sin_saldo_tampoco_bloquea_la_xp(self):
        self.assertEqual(self.put_xp(100).status_code, 200)
        for xp in (150, 200):  # y el guardado siguiente, igual
            with self.subTest(xp=xp):
                response = self.put_xp(xp, purchases=ARTICULO)
                self.assertEqual(response.status_code, 200)
                self.assertNotIn("purchases", response.json()["progress"])
                self.assertEqual((Progress.objects.get(user=self.user).xp, self.saved()["xp"]), (xp, xp))

    def test_una_compra_vieja_no_se_revisa_otra_vez(self):
        progress = {"levels": LEVELS_FOR_150, "monthly": MONTHLY_FOR_150, "purchases": ARTICULO}
        self.assertEqual(self.put(**progress).status_code, 200)
        # Vim suma un nivel: baja de épica a bronce y lo ganado, de 150 a 120.
        make_level("vim", "insertar", "al-principio")
        response = self.put(**progress)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["purchases"], ARTICULO)
        # La misma compra, nueva para otro jugador, ya no alcanza: su progreso se guarda sin ella.
        other_user = User.objects.create_user("bruno", password="x")
        response = self.put(api=ApiClient(other_user), **progress)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("purchases", Progress.objects.get(user=other_user).data)

    def test_una_compra_nueva_paga_el_precio_de_hoy(self):
        # Con saldo de sobra (5 meses de misiones: 465 monedas), igual paga 150: ni menos ni más.
        monthly = {f"2026-0{m}": {"quests": 93} for m in range(1, 6)}
        for price in (0, 149, 151):
            with self.subTest(price=price):
                Progress.objects.filter(user=self.user).delete()
                response = self.put(monthly=monthly, purchases={"articulo": {"at": NOW, "price": price}})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["progress"]["purchases"], ARTICULO)
                self.assertEqual(self.saved()["purchases"], ARTICULO)

    def test_una_compra_ya_guardada_no_lee_el_contenido(self):
        self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases=ARTICULO)
        # sesión, usuario, SAVEPOINT, bloquear la fila (con sus compras), UPDATE y RELEASE: ni la versión del
        # contenido ni sus niveles, porque no hay compra nueva que revisar.
        with self.assertNumQueries(6):
            response = self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases=ARTICULO)
        self.assertEqual(response.status_code, 200)


class PrecioGuardado(ApiTestCase):
    """El precio (y la fecha) de una compra ya guardada no se reescribe: si no, se podría lavar lo gastado en dos
    pasos (bajar a 0 el precio guardado y después comprar otra cosa con esas monedas). `otro` es un segundo artículo
    de mentira, como `articulo`."""

    LATER = "2026-12-05T10:00:00.000Z"

    def setUp(self):
        super().setUp()
        # En setUp, que también compra: un decorador de la clase solo cubre los métodos de prueba.
        shop = mock.patch.dict("progress.validation.SHOP_ITEMS", {"articulo": 150, "otro": 40})
        shop.start()
        self.addCleanup(shop.stop)
        # 155 monedas: alcanza para el artículo y sobran 5, que no alcanzan para `otro` (40).
        self.base = {"levels": LEVELS_FOR_150, "monthly": {"2026-12": {"quests": 4}}}
        self.assertEqual(self.put(purchases=ARTICULO, **self.base).status_code, 200)

    def stored_purchases(self):
        return Progress.objects.get(user=self.user).data["purchases"]

    def test_gana_el_registro_guardado(self):
        rewritten = {"articulo": {"at": self.LATER, "price": 0}}
        response = self.put(purchases=rewritten, **self.base)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.stored_purchases(), ARTICULO)
        self.assertEqual(response.json()["progress"]["purchases"], ARTICULO)

    def test_el_lavado_en_dos_pasos_no_compra(self):
        self.put(purchases={"articulo": {"at": NOW, "price": 0}}, **self.base)
        for articulo_price in (0, 150):  # con el precio reescrito y sin reescribir: lo mismo
            with self.subTest(articulo_price=articulo_price):
                purchases = {"articulo": {"at": NOW, "price": articulo_price}, "otro": {"at": NOW, "price": 40}}
                response = self.put(purchases=purchases, **self.base)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["progress"]["purchases"], ARTICULO)
        self.assertEqual(self.stored_purchases(), ARTICULO)

    def test_lo_gastado_cuenta_el_precio_guardado(self):
        # Sin pasar por la API: aunque el progreso nuevo traiga el precio reescrito, cuenta el guardado.
        new = sample_progress(
            purchases={"articulo": {"at": NOW, "price": 0}, "otro": {"at": NOW, "price": 40}}, **self.base
        )
        stored = {"purchases": ARTICULO}
        settled = settle_purchases(new, stored, content_index())
        self.assertEqual(list(settled["purchases"]), ["articulo"])

    def test_lo_que_alcanza_paga_lo_de_hoy_aunque_mande_otro_precio(self):
        # 12 misiones: 195 monedas; después del artículo quedan 45, que alcanzan para `otro`.
        base = {**self.base, "monthly": {"2026-12": {"quests": 12}}}
        for price in (1, 400):
            with self.subTest(price=price):
                purchases = {**ARTICULO, "otro": {"at": self.LATER, "price": price}}
                response = self.put(purchases=purchases, **base)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(self.stored_purchases(), {**ARTICULO, "otro": {"at": self.LATER, "price": 40}})
                # De vuelta a solo el artículo guardado: en la vuelta siguiente, `otro` es nuevo otra vez.
                stored = sample_progress(xp=100, purchases=ARTICULO, **base)
                Progress.objects.filter(user=self.user).update(data=stored)


class LoPuestoQueNoSeTiene(ApiTestCase):
    """Un tema o una mascota puestos que el jugador no tiene (un archivo importado, o el tema de una compra que no
    alcanzó) se guardan con lo de entrada en su lugar, y el resto del progreso igual: el navegador adopta la
    respuesta."""

    def look(self, **changes):
        return {**DEFAULT_LOOK, "medal": None, **changes}

    def test_un_tema_de_antes_se_guarda_como_atlas(self):
        # Quedó solo Atlas (2026-12-11). Un navegador que todavía no recargó, o un progreso guardado con uno de los temas
        # de antes, no se rechaza: se guarda con Atlas, y el resto del look igual. También quien compró Holograma o ganó
        # Misión espacial.
        for theme in ("cristal", "papel", "holograma", "mision"):
            with self.subTest(theme=theme):
                Progress.objects.filter(user=self.user).delete()
                response = self.put(achievements={"mundo": NOW}, look=self.look(theme=theme, medal="vim", at=NOW))
                self.assertEqual(response.status_code, 200)
                expected = self.look(medal="vim", at=NOW)
                self.assertEqual(response.json()["progress"]["look"], expected)
                self.assertEqual(Progress.objects.get(user=self.user).data["look"], expected)

    def test_una_mascota_de_antes_de_peuco_se_guarda_como_peuco(self):
        # Las doce de antes se quitaron. Un navegador que todavía no recargó, o un progreso guardado con una de ellas,
        # no se rechaza: se guarda con Peuco, y el resto del look igual.
        for mascot in ("prisma", "cursi", "termi", "michi", "semi"):
            with self.subTest(mascot=mascot):
                Progress.objects.filter(user=self.user).delete()
                response = self.put(achievements={"michi": NOW}, look=self.look(mascot=mascot, medal="vim", at=NOW))
                self.assertEqual(response.status_code, 200)
                expected = self.look(medal="vim", at=NOW)
                self.assertEqual(response.json()["progress"]["look"], expected)
                self.assertEqual(Progress.objects.get(user=self.user).data["look"], expected)

    def test_lo_que_se_tiene_queda_puesto(self):
        look = self.look(medal="vim", at=NOW)
        response = self.put(look=look)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["look"], look)

    def test_un_accesorio_sin_comprar_se_guarda_sin_el(self):
        response = self.put(look=self.look(accessory="corona", at=NOW))
        self.assertEqual(response.status_code, 200)
        expected = self.look(accessory=None, at=NOW)
        self.assertEqual(response.json()["progress"]["look"], expected)
        self.assertEqual(Progress.objects.get(user=self.user).data["look"], expected)

    def test_un_accesorio_comprado_queda_puesto(self):
        # 40 monedas: las 3 misiones (15) y las estrellas de los niveles de LEVELS_FOR_150 alcanzan para los lentes.
        look = self.look(accessory="lentes")
        response = self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases={"lentes": {"at": NOW, "price": 40}}, look=look)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["look"], look)

    def test_el_accesorio_de_una_compra_que_no_alcanza_tampoco_queda(self):
        response = self.put(purchases={"corona": {"at": NOW, "price": 120}}, look=self.look(accessory="corona"))
        self.assertEqual(response.status_code, 200)
        progress = response.json()["progress"]
        self.assertNotIn("purchases", progress)
        self.assertEqual(progress["look"], self.look(accessory=None))


class LoQueYaNoSeVende(ApiTestCase):
    """El tema Holograma se compraba en la tienda y ya no está (quedó solo Atlas). Su compra guardada no se rechaza ni se
    borra, pero no cuenta como gastada: quien lo compró recupera sus 150 monedas. Y no se puede comprar otra vez."""

    HOLOGRAMA = {"holograma": {"at": NOW, "price": 150}}

    def saved(self):
        return Progress.objects.get(user=self.user).data

    def test_la_compra_guardada_queda_y_devuelve_sus_monedas(self):
        # 155 monedas. Con Holograma guardado y contado como gastado quedarían 5, y la corona (120) no alcanzaría.
        base = {"levels": LEVELS_FOR_150, "monthly": {"2026-12": {"quests": 4}}}
        self.assertEqual(self.put(**base).status_code, 200)
        Progress.objects.filter(user=self.user).update(data=sample_progress(purchases=self.HOLOGRAMA, **base))
        corona = {"corona": {"at": NOW, "price": 120}}
        response = self.put(purchases={**self.HOLOGRAMA, **corona}, **base)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.saved()["purchases"], {**self.HOLOGRAMA, **corona})

    def test_no_se_compra_otra_vez(self):
        # Un navegador que todavía no recargó la pide: el progreso se guarda sin ella, con la XP que trae.
        monthly = {f"2026-0{m}": {"quests": 93} for m in range(1, 6)}
        response = self.put(monthly=monthly, purchases=self.HOLOGRAMA)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("purchases", response.json()["progress"])
        self.assertNotIn("purchases", self.saved())
        self.assertEqual(self.saved()["xp"], 100)


class CatalogoCompartido(TestCase):
    """catalogo.json, que también recorre frontend/src/core/cosmetics.test.ts: los precios de la tienda, los temas y
    las mascotas con lo que abre cada uno y lo de entrada, iguales en el navegador y aquí. Si se cambia un lado solo,
    falla una de las dos suites."""

    def setUp(self):
        self.catalog = json.loads(CATALOG.read_text(encoding="utf-8"))

    def test_los_precios(self):
        self.assertEqual(SHOP_ITEMS, self.catalog["shop"])

    def test_lo_que_ya_no_esta(self):
        self.assertEqual(list(RETIRED_THEMES), self.catalog["retiredThemes"])
        self.assertEqual(list(RETIRED_SHOP_ITEMS), self.catalog["retiredShop"])

    def test_los_temas_y_las_mascotas_con_lo_que_abre_cada_uno(self):
        for name, ids, unlocks in (("themes", THEMES, THEME_UNLOCK), ("mascots", MASCOTS, MASCOT_UNLOCK)):
            with self.subTest(name):
                expected = self.catalog[name]
                self.assertEqual(list(ids), [item["id"] for item in expected])
                self.assertEqual([{"id": key, "unlock": as_unlock(rule)} for key, rule in unlocks.items()], expected)

    def test_lo_de_entrada(self):
        self.assertEqual(DEFAULT_LOOK, self.catalog["default"])

    def test_los_accesorios_se_abren_con_su_compra(self):
        expected = self.catalog["accessories"]
        self.assertEqual(list(ACCESSORIES), [item["id"] for item in expected])
        self.assertEqual([{"id": a, "unlock": {"by": "shop", "item": a}} for a in ACCESSORIES], expected)
        for accessory in ACCESSORIES:
            self.assertIn(accessory, SHOP_ITEMS)


def as_unlock(rule) -> dict:
    """Un desbloqueo de validation.py escrito como en el navegador (`Unlock` de frontend/src/core/cosmetics.ts)."""
    if rule is None:
        return {"by": "default"}
    kind, key = rule
    return {"by": "achievement", "id": key} if kind == "achievement" else {"by": "shop", "item": key}


class MedallaDelRanking(ApiTestCase):
    def ranking(self, period):
        response = self.api.get(LEADERBOARD + f"?period={period}")
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_la_medalla_destacada_sale_en_el_ranking(self):
        look = {"theme": "atlas", "mascot": "peuco", "medal": "vim"}
        response = self.put(levels={"vim/jefe-primeros-pasos": played(stars=2)}, look=look)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Progress.objects.get(user=self.user).medal, "vim:bronce")
        bronce = {"track": "vim", "grade": "bronce"}
        for period in ("week", "all"):
            with self.subTest(period=period):
                body = self.ranking(period)
                self.assertEqual(body["entries"], [{"rank": 1, "username": "ana", "xp": 100, "medal": bronce}])
                self.assertEqual(body["me"], {"rank": 1, "xp": 100, "medal": bronce})

    def test_con_la_hora_de_la_eleccion_la_medalla_sale_igual(self):
        look = {"theme": "atlas", "mascot": "peuco", "medal": "vim", "at": NOW}
        response = self.put(levels={"vim/jefe-primeros-pasos": played(stars=2)}, look=look)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["look"], look)
        self.assertEqual(Progress.objects.get(user=self.user).medal, "vim:bronce")
        self.assertEqual(self.ranking("all")["me"]["medal"], {"track": "vim", "grade": "bronce"})

    def test_una_medalla_sin_respaldo_no_sale(self):
        levels = {"vim/jefe-primeros-pasos": played()}
        self.put(levels=levels, look={"theme": "atlas", "mascot": "peuco", "medal": "vim"})
        self.assertEqual(Progress.objects.get(user=self.user).medal, "vim:bronce")
        # Rust sin jugar no tiene grado, y «python» no es una pista del contenido: se guarda igual, sin medalla.
        for medal in ("rust", "python"):
            with self.subTest(medal=medal):
                cache.clear()
                response = self.put(levels=levels, look={"theme": "atlas", "mascot": "peuco", "medal": medal})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(Progress.objects.get(user=self.user).medal, "")
                for period in ("week", "all"):
                    body = self.ranking(period)
                    self.assertIsNone(body["entries"][0]["medal"])
                    self.assertIsNone(body["me"]["medal"])
