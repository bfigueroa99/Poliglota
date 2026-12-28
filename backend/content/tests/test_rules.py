"""Exercise.clean() por tipo (el port de validateExercise) y el conteo de teclas de Vim."""

from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, TestCase

from content.models import Exercise
from content.vimkeys import key_count, parse_keys

from .helpers import make_level


def clean(kind, data, **fields):
    exercise = Exercise(kind=kind, prompt=fields.get("prompt", "Consigna"), explain=fields.get("explain", "Porque sí"), data=data)
    exercise.clean()
    return exercise


class ExerciseCleanValidTests(SimpleTestCase):
    def test_valid_exercises_of_every_kind(self):
        valid = {
            "choice": {"options": ["a", "b"], "answer": 1},
            "input": {"answers": ["i"], "caseSensitive": True},
            "order": {"lines": ["uno", "dos", "tres"]},
            "bug": {"code": ["x = 1", "y = x +"], "answer": 1},
            "fix": {"code": ["x = 1", "y = x +"], "answer": 1, "answers": ["y = x"], "lineFeedback": {"0": "Esa vale."}},
            "match": {"pairs": [["`git add`", "prepara"], ["`git commit`", "guarda"], ["`git status`", "muestra"]]},
            "vim": {"start": "hola mundo", "cursor": [0, 0], "target": "chao mundo", "par": 8, "solution": "ciwchao<Esc>"},
            "typing": {"text": "asdf ñlkj\n¡hola, qué tal!", "targetWpm": 30, "minAccuracy": 0.95},
            "trap": {
                "scene": "puente",
                "code": "puente.extender(___)",
                "options": ["10", "'10'"],
                "answer": 0,
                "outputs": ["extender(10): 10 tramos", "extender('10'): un texto no es un largo"],
                "feedback": {"1": "Entre comillas es un texto."},
            },
        }
        for kind, data in valid.items():
            with self.subTest(kind=kind):
                self.assertEqual(clean(kind, data).data, data)

    def test_normalizes_order_and_drops_empty_optionals(self):
        exercise = clean("input", {"caseSensitive": False, "placeholder": "", "answers": ["x"], "code": ""})
        self.assertEqual(exercise.data, {"answers": ["x"]})
        exercise = clean("choice", {"answer": 0, "options": ["a", "b"], "code": "print(1)"})
        self.assertEqual(list(exercise.data), ["code", "options", "answer"])
        exercise = clean("typing", {"minAccuracy": None, "targetWpm": 40, "text": "hola"})
        self.assertEqual(exercise.data, {"text": "hola", "targetWpm": 40})

    def test_vim_keeps_meaningful_empty_values(self):
        # Un target vacío es una meta (borrar todo) y cursor [0, 0] es explícito: no se tocan.
        data = {"start": "x", "cursor": [0, 0], "target": "", "par": 2, "solution": "dd"}
        self.assertEqual(clean("vim", data).data, data)

    def test_vim_target_cursor_alone_is_a_goal(self):
        clean("vim", {"start": "a b", "targetCursor": [0, 2], "par": 1, "solution": "w", "allowed": ["w"]})

    def test_typing_accepts_integer_accuracy(self):
        clean("typing", {"text": "sala", "targetWpm": 5, "minAccuracy": 1})
        clean("typing", {"text": "x" * 400, "targetWpm": 150})


class ExerciseCleanInvalidTests(SimpleTestCase):
    def assertInvalid(self, kind, data, expected):
        with self.assertRaises(ValidationError) as ctx:
            clean(kind, data)
        messages = " | ".join(ctx.exception.message_dict.get("data", []))
        self.assertIn(expected, messages)

    def test_choice(self):
        self.assertInvalid("choice", {"options": ["a"], "answer": 0}, "al menos 2 opciones")
        self.assertInvalid("choice", {"options": ["a", "a"], "answer": 0}, "opciones repetidas")
        self.assertInvalid("choice", {"options": ["a", "b"], "answer": 2}, "La respuesta 2 no es una opción")
        self.assertInvalid("choice", {"options": ["a", "b"], "answer": True}, "«answer» tiene que ser un entero")
        self.assertInvalid("choice", {"options": ["a", "b"]}, "Falta «answer»")
        self.assertInvalid("choice", {"options": "a,b", "answer": 0}, "«options» tiene que ser una lista de textos")

    def test_input(self):
        self.assertInvalid("input", {"answers": []}, "Faltan respuestas aceptadas")
        self.assertInvalid("input", {"answers": ["  "]}, "Faltan respuestas aceptadas")
        self.assertInvalid("input", {"answers": ["x"], "caseSensitive": "sí"}, "«caseSensitive» tiene que ser true o false")

    def test_order(self):
        self.assertInvalid("order", {"lines": ["a", "b"]}, "al menos 3 líneas")
        self.assertInvalid("order", {"lines": ["a", "b", "a"]}, "líneas repetidas")

    def test_trap(self):
        base = {"scene": "laser", "code": "if ___:", "options": ["a", "b"], "answer": 0, "outputs": ["sí", "no"]}
        self.assertInvalid("trap", {**base, "scene": "volcan"}, "La escena «volcan» no existe")
        self.assertInvalid("trap", {**base, "code": "if a:"}, "exactamente un hueco ___ (tiene 0)")
        self.assertInvalid("trap", {**base, "code": "___ = ___"}, "exactamente un hueco ___ (tiene 2)")
        self.assertInvalid("trap", {**base, "options": ["a"], "outputs": ["sí"]}, "al menos 2 opciones")
        self.assertInvalid("trap", {**base, "options": ["a", "x\ny"]}, "fragmento de una línea")
        self.assertInvalid("trap", {**base, "answer": 2}, "La respuesta 2 no es una opción")
        self.assertInvalid("trap", {**base, "outputs": ["sí"]}, "Hay 1 salidas para 2 opciones")
        self.assertInvalid("trap", {**base, "outputs": ["sí", " "]}, "Una salida de la consola está vacía")
        self.assertInvalid("trap", {**base, "feedback": {"0": "es la correcta"}}, "es la respuesta correcta")
        self.assertInvalid("trap", {k: v for k, v in base.items() if k != "outputs"}, "Falta «outputs»")

    def test_bug(self):
        self.assertInvalid("bug", {"code": ["solo una"], "answer": 0}, "al menos 2 líneas")
        self.assertInvalid("bug", {"code": ["a", "b"], "answer": 5}, "La línea 5 no existe")
        self.assertInvalid("bug", {"code": "a\nb", "answer": 0}, "«code» tiene que ser una lista de líneas")

    def test_fix_needs_a_line_and_real_corrections(self):
        fix = {"code": ["let a = 1", "", "if (a = 1) {}"], "answer": 2, "answers": ["if (a === 1) {}"]}
        self.assertEqual(clean("fix", fix).data, fix)
        for changes, expected in [
            ({"answers": None}, "Falta «answers»"),
            ({"answers": []}, "Faltan correcciones aceptadas"),
            ({"answers": [" "]}, "Faltan correcciones aceptadas"),
            ({"answers": ["if (a) {\n}"]}, "una sola línea"),
            ({"answers": ["if(a=1){}"]}, "ya vale como corregida"),
            ({"answer": 1}, "no puede estar en blanco"),
            ({"answer": 9}, "La línea 9 no existe"),
            ({"lineFeedback": {"2": "Ahí."}}, "es la respuesta correcta"),
        ]:
            with self.subTest(expected=expected):
                self.assertInvalid("fix", {**fix, **changes}, expected)

    def test_match_needs_three_to_five_distinct_pairs(self):
        match = {"pairs": [["a", "uno"], ["b", "dos"], ["c", "tres"]]}
        self.assertEqual(clean("match", match).data, match)
        for pairs, expected in [
            (None, "Falta «pairs»"),
            ("a=uno", "«pairs» tiene que ser una lista de pares"),
            ([["a", "uno"], ["b"], ["c", "tres"]], "«pairs» tiene que ser una lista de pares"),
            ([["a", "uno"], ["b", 2], ["c", "tres"]], "«pairs» tiene que ser una lista de pares"),
            ([["a", "uno"], ["b", "dos"]], "Emparejar lleva de 3 a 5 pares"),
            ([[str(i), str(i)] for i in range(6)], "Emparejar lleva de 3 a 5 pares"),
            ([["a", "uno"], ["b", " "], ["c", "tres"]], "ninguno vacío"),
            ([["a", "uno"], ["b", "dos\ny tres"], ["c", "tres"]], "va en una sola línea"),
            ([["a", "uno"], ["a ", "dos"], ["c", "tres"]], "«a» se repite en la columna izquierda"),
            ([["a", "uno"], ["b", "uno"], ["c", "tres"]], "«uno» se repite en la columna derecha"),
            ([["a", "uno"], ["a", "uno"], ["c", "tres"]], "se repite en la columna izquierda"),
        ]:
            with self.subTest(expected=expected):
                data = {} if pairs is None else {"pairs": pairs}
                self.assertInvalid("match", data, expected)

    def test_vim(self):
        base = {"start": "hola", "target": "chao", "par": 8, "solution": "ciwchao<Esc>"}
        self.assertInvalid("vim", {**base, "par": 7}, "La solución usa 8 teclas y el par es 7")
        self.assertInvalid("vim", {k: v for k, v in base.items() if k != "target"}, "necesita una meta")
        self.assertInvalid("vim", {**base, "cursor": [-1, 0]}, "«cursor» tiene que ser una posición")
        self.assertInvalid("vim", {**base, "targetCursor": [0]}, "«targetCursor» tiene que ser una posición")
        self.assertInvalid("vim", {**base, "cursor": [0, 1.5]}, "«cursor» tiene que ser una posición")
        self.assertInvalid("vim", {**base, "allowed": []}, "«allowed» no puede estar vacía")
        self.assertInvalid("vim", {**base, "allowed": "hjkl"}, "«allowed» tiene que ser una lista de teclas")
        self.assertInvalid("vim", {**base, "solution": ""}, "«solution» tiene que ser texto no vacío")
        self.assertInvalid("vim", {**base, "start": 5}, "«start» tiene que ser texto")
        self.assertInvalid("vim", {**base, "start": None}, "Falta «start»")  # null cuenta como ausente

    def test_typing(self):
        base = {"text": "hola mundo", "targetWpm": 30}
        self.assertInvalid("typing", {**base, "text": ""}, "entre 1 y 400 caracteres")
        self.assertInvalid("typing", {**base, "text": "x" * 401}, "entre 1 y 400 caracteres")
        self.assertInvalid("typing", {**base, "text": "a\tb"}, "sin tabulaciones")
        self.assertInvalid("typing", {**base, "text": "é"}, "solo puede tener caracteres imprimibles")
        self.assertInvalid("typing", {**base, "text": "hola \nchao"}, "Sin espacios al final de una línea")
        self.assertInvalid("typing", {**base, "text": "\nhola"}, "Sin espacios al final de una línea")
        self.assertInvalid("typing", {**base, "text": "hola\n"}, "Sin espacios al final de una línea")
        self.assertInvalid("typing", {**base, "targetWpm": 4}, "«targetWpm» va de 5 a 150")
        self.assertInvalid("typing", {**base, "targetWpm": 151}, "«targetWpm» va de 5 a 150")
        self.assertInvalid("typing", {**base, "minAccuracy": 0}, "«minAccuracy» tiene que ser mayor que 0")
        self.assertInvalid("typing", {**base, "minAccuracy": 1.5}, "«minAccuracy» tiene que ser mayor que 0")
        self.assertInvalid("typing", {**base, "minAccuracy": True}, "«minAccuracy» tiene que ser un número")

    def test_unknown_fields_and_bad_data(self):
        self.assertInvalid("order", {"lines": ["a", "b", "c"], "answer": 0}, "«answer» no es un campo de un ejercicio order")
        self.assertInvalid("bug", ["a", "b"], "tienen que ser un objeto JSON")

    def test_blank_prompt_and_explain(self):
        with self.assertRaises(ValidationError) as ctx:
            clean("order", {"lines": ["a", "b", "c"]}, prompt="   ", explain="\n")
        self.assertEqual(set(ctx.exception.message_dict), {"prompt", "explain"})


class FeedbackTests(SimpleTestCase):
    """Comentarios por respuesta incorrecta: `feedback` en choice (por opción) y `lineFeedback` en bug (por línea)."""

    CHOICE = {"options": ["a", "b", "c"], "answer": 0}
    BUG = {"code": ["x = 1", "y = x +", "print(y)"], "answer": 1}

    def assertInvalid(self, kind, data, expected):
        with self.assertRaises(ValidationError) as ctx:
            clean(kind, data)
        self.assertIn(expected, " | ".join(ctx.exception.message_dict.get("data", [])))

    def test_valid_feedback_goes_after_the_answer(self):
        data = clean("choice", {"feedback": {"2": "No: c es otra cosa.", "1": "Casi."}, **self.CHOICE}).data
        self.assertEqual(list(data), ["options", "answer", "feedback"])
        # Las claves quedan en orden numérico, el mismo que devuelve PostgreSQL: exportar no cambia con la base.
        self.assertEqual(data["feedback"], {"1": "Casi.", "2": "No: c es otra cosa."})
        self.assertEqual(list(data["feedback"]), ["1", "2"])
        data = clean("bug", {"lineFeedback": {"2": "Esa imprime bien."}, **self.BUG}).data
        self.assertEqual(list(data), ["code", "answer", "lineFeedback"])
        many = {"options": [str(n) for n in range(12)], "answer": 0, "feedback": {"10": "x", "2": "y", "11": "z"}}
        self.assertEqual(list(clean("choice", many).data["feedback"]), ["2", "10", "11"])

    def test_empty_feedback_is_dropped(self):
        self.assertEqual(clean("choice", {**self.CHOICE, "feedback": {}}).data, self.CHOICE)
        self.assertEqual(clean("bug", {**self.BUG, "lineFeedback": {}}).data, self.BUG)

    def test_out_of_range_keys(self):
        self.assertInvalid("choice", {**self.CHOICE, "feedback": {"3": "x"}}, "«feedback»: la opción 3 no existe (van de 0 a 2).")
        self.assertInvalid("bug", {**self.BUG, "lineFeedback": {"5": "x"}}, "«lineFeedback»: la línea 5 no existe (van de 0 a 2).")

    def test_key_equal_to_the_answer(self):
        self.assertInvalid("choice", {**self.CHOICE, "feedback": {"0": "Bien."}}, "«feedback»: la opción 0 es la respuesta correcta")
        self.assertInvalid("bug", {**self.BUG, "lineFeedback": {"1": "Ahí."}}, "«lineFeedback»: la línea 1 es la respuesta correcta")

    def test_bad_keys_texts_and_shapes(self):
        for key in ("uno", "01", "-1", " 1", "1.0", ""):
            with self.subTest(key=key):
                self.assertInvalid("choice", {**self.CHOICE, "feedback": {key: "x"}}, f"la clave «{key}» no es un índice")
        for text in ("", "   ", 5, None):
            with self.subTest(text=text):
                self.assertInvalid("bug", {**self.BUG, "lineFeedback": {"0": text}}, "el comentario de la línea 0 tiene que ser texto no vacío")
        self.assertInvalid("choice", {**self.CHOICE, "feedback": ["x", "y"]}, "«feedback» tiene que ser un objeto")
        self.assertInvalid("order", {"lines": ["a", "b", "c"], "feedback": {"1": "x"}}, "«feedback» no es un campo de un ejercicio order")


class ExerciseFullCleanTests(TestCase):
    def test_full_clean_rejects_unknown_kind_and_saves_normalized_data(self):
        level = make_level()
        exercise = Exercise(level=level, kind="dibujo", prompt="P", explain="E", data={})
        with self.assertRaises(ValidationError) as ctx:
            exercise.full_clean()
        self.assertIn("kind", ctx.exception.message_dict)

        exercise = Exercise(level=level, kind="input", prompt="P", explain="E", data={"answers": ["a"], "code": ""})
        exercise.full_clean()
        exercise.save()
        exercise.refresh_from_db()
        self.assertEqual(exercise.data, {"answers": ["a"]})


class VimKeysTests(SimpleTestCase):
    def test_counts_like_parse_keys_in_typescript(self):
        cases = {
            "w": 1,
            "ciwhola<Esc>": 8,
            "ihola <Esc>": 7,
            "<C-r>": 1,
            ":s/a/b/g<CR>": 9,
            "a<b": 3,  # un < suelto es literal
            "<lt>": 1,
            "<>": 2,
            "<foo>": 5,  # nombre desconocido: cinco teclas literales
            "😀": 2,  # JavaScript cuenta unidades UTF-16
            "<C-😀>": 6,
        }
        for notation, count in cases.items():
            with self.subTest(notation=notation):
                self.assertEqual(key_count(notation), count)

    def test_named_keys(self):
        self.assertEqual(parse_keys("dw<Esc>"), ["d", "w", "Esc"])
        self.assertEqual(parse_keys("<c-R><C-[><Space><BAR><bslash>"), ["C-r", "Esc", " ", "|", "\\"])
        self.assertEqual(parse_keys("<lt>"), ["<"])
