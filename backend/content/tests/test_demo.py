"""La animación de la lección (`Level.demo`): su forma, el orden en que se publica y cómo la sirve la API."""

import json

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, TestCase

from content import demo_rules
from content.models import Level
from content.sync import database_tracks

from .helpers import make_level

VALID = {
    "vim": {"kind": "vim", "start": "hola mundo", "cursor": [0, 0], "steps": [{"keys": "w", "say": "Salta."}, {"say": "Queda ahí."}]},
    "typing": {"kind": "typing", "steps": [{"text": "fff jjj", "say": "Índices."}, {"text": "ñandú", "say": "Con tilde."}]},
    "code": {
        "kind": "code",
        "syntax": "python",
        "code": "x = 5\nprint(x)",
        "steps": [
            {"line": 1, "hi": "x = 5", "vars": {"x": "5"}, "say": "Crea x."},
            {"line": 2, "out": "5", "say": "Imprime."},
            {"vars": {"x": None}, "err": "NameError", "say": "x ya no está."},
        ],
    },
    "terminal": {"kind": "terminal", "prompt": ">>>", "steps": [{"cmd": "1 + 1", "out": "2", "say": "Suma."}, {"out": "listo", "say": "Fin."}]},
    "table": {
        "kind": "table",
        "syntax": "sql",
        "code": "SELECT nombre\nFROM alumnos;",
        "table": {"name": "alumnos", "columns": ["nombre", "edad"], "rows": [["Ana", "20"]]},
        "steps": [
            {"line": 2, "rows": [0], "say": "Todas."},
            {"line": 1, "table": {"columns": ["nombre"], "rows": [["Ana"]]}, "cols": [0], "say": "El resultado."},
        ],
    },
    "board": {
        "kind": "board",
        "nodes": [
            {"id": "pc", "label": "PC", "x": 0, "y": 0},
            {"id": "dns", "label": "DNS", "x": 3, "y": 0, "shape": "round", "w": 1, "hidden": True},
        ],
        "edges": [{"from": "pc", "to": "dns", "id": "q", "label": "consulta", "dir": "both", "dashed": True, "hidden": True}],
        "steps": [
            {"show": ["dns", "q"], "on": ["pc"], "say": "Aparece."},
            {
                "set": {"dns": "DNS .53"},
                "move": {"pc": [1, 0]},
                "good": ["dns"],
                "send": [{"from": "pc", "to": "dns", "label": "¿ejemplo.com?"}],
                "say": "Pregunta.",
            },
        ],
    },
}


class DemoRulesTests(SimpleTestCase):
    def test_the_same_syntaxes_as_the_model(self):
        """Un lenguaje nuevo se suma en los dos lados del backend (y en la app: SYNTAXES de src/core/types.ts, que su
        prueba compara con esta lista)."""
        from content.models import Syntax

        self.assertEqual(sorted(demo_rules.SYNTAXES), sorted(Syntax.values))

    def test_valid_demos_of_every_kind(self):
        for kind, demo in VALID.items():
            with self.subTest(kind=kind):
                clean, errors = demo_rules.check(demo)
                self.assertEqual(errors, [])
                self.assertEqual(clean, demo)

    def test_orders_every_level_and_maps_like_jsonb(self):
        # Como llegaría de PostgreSQL (jsonb): las claves de cada objeto por largo y después por bytes.
        messy = {
            "steps": [
                {"say": "a", "vars": {"total": "0", "i": "1"}, "line": 1},
                {"say": "b", "out": "1", "line": 2},
            ],
            "code": "i = 1\nprint(i)",
            "kind": "code",
        }
        clean, errors = demo_rules.check(messy)
        self.assertEqual(errors, [])
        self.assertEqual(list(clean), ["kind", "code", "steps"])
        self.assertEqual(list(clean["steps"][0]), ["line", "vars", "say"])
        self.assertEqual(list(clean["steps"][0]["vars"]), ["i", "total"])
        board = demo_rules.ordered({"steps": [{"say": "x", "send": [{"label": "m", "to": "b", "from": "a"}]}], "nodes": [{"y": 0, "x": 0, "label": "A", "id": "a"}], "kind": "board"})
        self.assertEqual(list(board["nodes"][0]), ["id", "label", "x", "y"])
        self.assertEqual(list(board["steps"][0]["send"][0]), ["from", "to", "label"])

    def test_errors(self):
        cases = [
            ("no es un objeto", ["un paso"], "tiene que ser un objeto JSON"),
            ("tipo que no existe", {"kind": "cine", "steps": []}, "«kind» tiene que ser uno de"),
            ("un solo paso", {"kind": "terminal", "steps": [{"cmd": "ls", "say": "a"}]}, "de 2 a 10 pasos"),
            ("frase vacía", {"kind": "terminal", "steps": [{"cmd": "ls", "say": " "}, {"cmd": "ls", "say": "b"}]}, "falta la frase"),
            ("frase de dos líneas", {"kind": "terminal", "steps": [{"cmd": "ls", "say": "a\nb"}, {"cmd": "ls", "say": "b"}]}, "una línea"),
            ("campo desconocido", {"kind": "terminal", "color": "rojo", "steps": [{"cmd": "a", "say": "a"}, {"cmd": "b", "say": "b"}]}, "«color» no es un campo"),
            ("campo de otro tipo en un paso", {"kind": "terminal", "steps": [{"keys": "w", "say": "a"}, {"cmd": "b", "say": "b"}]}, "«keys» no es un campo"),
            ("terminal sin nada", {"kind": "terminal", "steps": [{"say": "a"}, {"cmd": "b", "say": "b"}]}, "necesita un comando"),
            ("vim sin texto", {"kind": "vim", "steps": [{"keys": "w", "say": "a"}, {"say": "b"}]}, "falta «start»"),
            ("typing sin texto", {"kind": "typing", "steps": [{"say": "a"}, {"text": "f", "say": "b"}]}, "falta «text»"),
            ("línea cero", {"kind": "code", "code": "x", "steps": [{"line": 0, "say": "a"}, {"line": 1, "say": "b"}]}, "número de línea desde 1"),
            ("variable que no es texto", {"kind": "code", "code": "x", "steps": [{"vars": {"x": 5}, "say": "a"}, {"line": 1, "say": "b"}]}, '{"nombre": "valor"}'),
            ("resaltado que no existe", {**VALID["code"], "syntax": "cobol"}, "«syntax» tiene que ser uno de"),
            ("fila corta", {**VALID["table"], "table": {"columns": ["a", "b"], "rows": [["1"]]}}, "cada fila tiene 2 celdas"),
            ("tablero sin piezas", {"kind": "board", "nodes": [], "steps": VALID["board"]["steps"]}, "«nodes» es una lista de piezas"),
            ("forma que no existe", {**VALID["board"], "nodes": [{"id": "a", "label": "A", "x": 0, "y": 0, "shape": "estrella"}]}, "una de: box"),
            ("movimiento sin lugar", {**VALID["board"], "steps": [{"move": {"pc": [1]}, "say": "a"}, {"say": "b"}]}, '{"id": [x, y]}'),
        ]
        for name, demo, message in cases:
            with self.subTest(name):
                _, errors = demo_rules.check(demo)
                self.assertTrue(any(message in e for e in errors), errors)


class LevelDemoTests(TestCase):
    def test_full_clean_saves_the_demo(self):
        # Se compara lo que dice, no el orden de sus claves: PostgreSQL (jsonb) no lo guarda. El orden de la API y de
        # las semillas lo pone `demo_rules.ordered` al serializar (lo prueba DemoApiTests).
        level = make_level()
        level.demo = {"steps": [{"say": "Salta.", "keys": "w"}, {"say": "Vuelve.", "keys": "b"}], "start": "hola mundo", "kind": "vim"}
        level.full_clean()
        level.save()
        level.refresh_from_db()
        self.assertEqual(level.demo, {"kind": "vim", "start": "hola mundo", "steps": [{"keys": "w", "say": "Salta."}, {"keys": "b", "say": "Vuelve."}]})

    def test_full_clean_rejects_a_bad_demo(self):
        level = make_level()
        level.demo = {"kind": "vim", "start": "x", "steps": [{"keys": "w"}]}
        with self.assertRaises(ValidationError) as caught:
            level.full_clean()
        self.assertIn("demo", caught.exception.message_dict)

    def test_no_demo_is_valid(self):
        level = make_level()
        level.full_clean()
        self.assertIsNone(level.demo)


class DemoApiTests(TestCase):
    def setUp(self):
        # Las respuestas del contenido se guardan en la caché del proceso, que sobrevive entre tests.
        cache.clear()
        self.addCleanup(cache.clear)

    def test_published_after_the_lesson_and_left_out_of_the_summary(self):
        level = make_level()
        level.demo = VALID["vim"]
        level.boss = True
        level.full_clean()
        level.save()
        make_level(level_slug="sin-animacion")
        track = self.client.get("/api/tracks/vim/").json()["track"]
        levels = track["worlds"][0]["levels"]
        self.assertEqual(list(levels[0]), ["id", "title", "lesson", "demo", "boss", "exercises"])
        self.assertEqual(levels[0]["demo"], VALID["vim"])
        self.assertNotIn("demo", levels[1])
        summary = self.client.get("/api/tracks/?summary=1").json()
        self.assertNotIn("demo", json.dumps(summary))

    def test_a_demo_stored_in_any_key_order_is_published_and_exported_in_api_order(self):
        # Lo que devolvería PostgreSQL: jsonb guarda las claves en otro orden. Se escribe sin pasar por clean(), así
        # llega desordenada con cualquier base, también dentro de los pasos.
        level = make_level()
        steps = [{"say": "Salta.", "keys": "w"}, {"say": "Queda ahí."}]
        Level.objects.filter(pk=level.pk).update(demo={"steps": steps, "start": "hola mundo", "kind": "vim", "cursor": [0, 0]})
        demo = self.client.get("/api/tracks/vim/").json()["track"]["worlds"][0]["levels"][0]["demo"]
        self.assertEqual(list(demo), ["kind", "start", "cursor", "steps"])
        self.assertEqual(list(demo["steps"][0]), ["keys", "say"])
        # `export_content` escribe lo mismo que publica la API, en el mismo orden.
        exported = database_tracks()[0]["worlds"][0]["levels"][0]["demo"]
        self.assertEqual(json.dumps(exported), json.dumps(demo))
