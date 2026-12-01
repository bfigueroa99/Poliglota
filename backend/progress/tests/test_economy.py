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
from progress.economy import GRADES, coins_earned, content_index, medal_grade, validate_purchases
from progress.models import Progress

from .helpers import ApiClient, sample_progress

User = get_user_model()
URL = "/api/progress/"
LEADERBOARD = "/api/leaderboard/"
FIXTURE = Path(__file__).parent / "fixtures" / "economia.json"
NOW = "2026-12-01T10:00:00.000Z"
HOLOGRAMA = {"holograma": {"at": NOW, "price": 150}}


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
    """Los bordes de `medal_grade` que economia.json no cubre."""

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


class Compras(ApiTestCase):
    def test_una_compra_sin_saldo_se_rechaza(self):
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
                response = self.put(purchases=HOLOGRAMA, **changes)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(
                    response.json()["errors"],
                    [f"No te alcanzan las monedas para «holograma»: cuesta 150 y tienes {balance}."],
                )
        self.assertFalse(Progress.objects.filter(user=self.user).exists())

    def test_una_compra_con_saldo_se_guarda(self):
        response = self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases=HOLOGRAMA)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Progress.objects.get(user=self.user).data["purchases"], HOLOGRAMA)

    def test_una_compra_vieja_no_se_revisa_otra_vez(self):
        progress = {"levels": LEVELS_FOR_150, "monthly": MONTHLY_FOR_150, "purchases": HOLOGRAMA}
        self.assertEqual(self.put(**progress).status_code, 200)
        # Vim suma un nivel: baja de épica a bronce y lo ganado, de 150 a 120.
        make_level("vim", "insertar", "al-principio")
        self.assertEqual(self.put(**progress).status_code, 200)
        # La misma compra, nueva para otro jugador, ya no alcanza.
        other = ApiClient(User.objects.create_user("bruno", password="x"))
        response = self.put(api=other, **progress)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json()["errors"], ["No te alcanzan las monedas para «holograma»: cuesta 150 y tienes 120."]
        )

    def test_una_compra_nueva_paga_el_precio_de_hoy(self):
        # Con saldo de sobra (5 meses de misiones: 465 monedas), igual tiene que pagar 150.
        monthly = {f"2026-0{m}": {"quests": 93} for m in range(1, 6)}
        for price in (0, 149, 151):
            with self.subTest(price=price):
                response = self.put(monthly=monthly, purchases={"holograma": {"at": NOW, "price": price}})
                self.assertEqual(response.status_code, 400)
                self.assertEqual(
                    response.json()["errors"], ["«purchases.holograma.price» tiene que ser 150, lo que cuesta hoy."]
                )

    def test_una_compra_ya_guardada_no_lee_el_contenido(self):
        self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases=HOLOGRAMA)
        # sesión, usuario, SAVEPOINT, bloquear la fila (con sus compras), UPDATE y RELEASE: ni la versión del
        # contenido ni sus niveles, porque no hay compra nueva que revisar.
        with self.assertNumQueries(6):
            response = self.put(levels=LEVELS_FOR_150, monthly=MONTHLY_FOR_150, purchases=HOLOGRAMA)
        self.assertEqual(response.status_code, 200)


@mock.patch.dict("progress.validation.SHOP_ITEMS", {"otro": 40})
class PrecioGuardado(ApiTestCase):
    """El precio (y la fecha) de una compra ya guardada no se reescribe: si no, se podría lavar lo gastado en dos
    pasos (bajar a 0 el precio guardado y después comprar otra cosa con esas monedas). `otro` es un segundo artículo
    de mentira: hoy la tienda tiene uno solo."""

    LATER = "2026-12-05T10:00:00.000Z"

    def setUp(self):
        super().setUp()
        # 155 monedas: alcanza para Holograma y sobran 5, que no alcanzan para `otro` (40).
        self.base = {"levels": LEVELS_FOR_150, "monthly": {"2026-12": {"quests": 4}}}
        self.assertEqual(self.put(purchases=HOLOGRAMA, **self.base).status_code, 200)

    def stored_purchases(self):
        return Progress.objects.get(user=self.user).data["purchases"]

    def test_gana_el_registro_guardado(self):
        rewritten = {"holograma": {"at": self.LATER, "price": 0}}
        response = self.put(purchases=rewritten, **self.base)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.stored_purchases(), HOLOGRAMA)
        self.assertEqual(response.json()["progress"]["purchases"], HOLOGRAMA)

    def test_el_lavado_en_dos_pasos_no_compra(self):
        self.put(purchases={"holograma": {"at": NOW, "price": 0}}, **self.base)
        for holograma_price in (0, 150):  # con el precio reescrito y sin reescribir: lo mismo
            with self.subTest(holograma_price=holograma_price):
                purchases = {"holograma": {"at": NOW, "price": holograma_price}, "otro": {"at": NOW, "price": 40}}
                response = self.put(purchases=purchases, **self.base)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(
                    response.json()["errors"], ["No te alcanzan las monedas para «otro»: cuesta 40 y tienes 5."]
                )
        self.assertEqual(self.stored_purchases(), HOLOGRAMA)

    def test_lo_gastado_cuenta_el_precio_guardado(self):
        # Sin pasar por la API: aunque el progreso nuevo traiga el precio reescrito, cuenta el guardado.
        new = sample_progress(
            purchases={"holograma": {"at": NOW, "price": 0}, "otro": {"at": NOW, "price": 40}}, **self.base
        )
        stored = {"purchases": HOLOGRAMA}
        self.assertEqual(
            validate_purchases(new, stored, content_index()),
            ["No te alcanzan las monedas para «otro»: cuesta 40 y tienes 5."],
        )

    def test_el_mensaje_dice_el_precio_de_hoy(self):
        purchases = {**HOLOGRAMA, "otro": {"at": NOW, "price": 400}}
        response = self.put(purchases=purchases, **self.base)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json()["errors"],
            [
                "«purchases.otro.price» tiene que ser 40, lo que cuesta hoy.",
                "No te alcanzan las monedas para «otro»: cuesta 40 y tienes 5.",
            ],
        )


class MedallaDelRanking(ApiTestCase):
    def ranking(self, period):
        response = self.api.get(LEADERBOARD + f"?period={period}")
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_la_medalla_destacada_sale_en_el_ranking(self):
        look = {"theme": "papel", "mascot": "cursi", "medal": "vim"}
        response = self.put(levels={"vim/jefe-primeros-pasos": played(stars=2)}, look=look)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Progress.objects.get(user=self.user).medal, "vim:bronce")
        bronce = {"track": "vim", "grade": "bronce"}
        for period in ("week", "all"):
            with self.subTest(period=period):
                body = self.ranking(period)
                self.assertEqual(body["entries"], [{"rank": 1, "username": "ana", "xp": 100, "medal": bronce}])
                self.assertEqual(body["me"], {"rank": 1, "xp": 100, "medal": bronce})

    def test_una_medalla_sin_respaldo_no_sale(self):
        levels = {"vim/jefe-primeros-pasos": played()}
        self.put(levels=levels, look={"theme": "papel", "mascot": "cursi", "medal": "vim"})
        self.assertEqual(Progress.objects.get(user=self.user).medal, "vim:bronce")
        # Rust sin jugar no tiene grado, y «python» no es una pista del contenido: se guarda igual, sin medalla.
        for medal in ("rust", "python"):
            with self.subTest(medal=medal):
                cache.clear()
                response = self.put(levels=levels, look={"theme": "papel", "mascot": "cursi", "medal": medal})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(Progress.objects.get(user=self.user).medal, "")
                for period in ("week", "all"):
                    body = self.ranking(period)
                    self.assertIsNone(body["entries"][0]["medal"])
                    self.assertIsNone(body["me"]["medal"])
