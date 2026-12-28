"""El contenido del juego: pistas, mundos, niveles y ejercicios (el modelo de `src/core/types.ts`).

Los ids públicos (`slug`) de pistas y niveles son parte de la clave del progreso guardado (`pista/nivel`): una vez
publicados no se renombran, porque el progreso de los jugadores apunta a ellos.
"""

from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models

from . import demo_rules, exercise_rules

KEBAB_CASE = RegexValidator(
    r"^[a-z0-9]+(-[a-z0-9]+)*\Z",
    "Usa kebab-case: minúsculas sin tildes, números y guiones simples (el doble guion separa pista y nivel en la URL).",
)
HEX_COLOR = RegexValidator(r"^#[0-9a-fA-F]{6}\Z", "El color tiene que ser #rrggbb.")
SLUG_HELP = "En kebab-case. Es parte de la clave del progreso guardado: una vez publicado, no se renombra."
ORDER_HELP = "Posición en la lista: los menores van primero."
MIN_LESSON_LENGTH = 40


class Syntax(models.TextChoices):
    """Los lenguajes que sabe resaltar la app (`SyntaxId`)."""

    VIM = "vim", "Vim"
    RUST = "rust", "Rust"
    RATTLE = "rattle", "Rattle"
    ANTT = "antt", "AnTT"
    PYTHON = "python", "Python"
    JAVASCRIPT = "javascript", "JavaScript"
    TYPESCRIPT = "typescript", "TypeScript"
    GO = "go", "Go"
    C = "c", "C"
    CPP = "cpp", "C++"
    SQL = "sql", "SQL"
    BASH = "bash", "Bash"
    JAVA = "java", "Java"
    KOTLIN = "kotlin", "Kotlin"
    DOCKERFILE = "dockerfile", "Dockerfile"
    YAML = "yaml", "YAML"
    PLAIN = "plain", "Texto plano"


class Area(models.TextChoices):
    """Las secciones del inicio en que se agrupan las pistas (`TrackArea`)."""

    TOOLS = "tools", "Herramientas"
    LANGUAGES = "languages", "Lenguajes"
    COMPUTING = "computing", "Ciencias de la computación"


class Track(models.Model):
    slug = models.CharField("id", max_length=50, unique=True, validators=[KEBAB_CASE], help_text=SLUG_HELP)
    name = models.CharField("nombre", max_length=100)
    glyph = models.CharField("glifo", max_length=4, help_text="Una o dos letras para el icono de la pista.")
    color = models.CharField("color", max_length=7, validators=[HEX_COLOR], help_text="En hex: #rrggbb.")
    tagline = models.CharField("lema", max_length=200)
    syntax = models.CharField(
        "resaltado", max_length=20, choices=Syntax.choices, help_text="El lenguaje con que se resalta el código."
    )
    area = models.CharField(
        "área",
        max_length=20,
        choices=Area.choices,
        default=Area.LANGUAGES,
        help_text="La sección del inicio en que aparece.",
    )
    order = models.PositiveIntegerField("orden", default=0, help_text=ORDER_HELP)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "pista"
        verbose_name_plural = "pistas"

    def __str__(self):
        return self.name


class World(models.Model):
    track = models.ForeignKey(Track, on_delete=models.CASCADE, related_name="worlds", verbose_name="pista")
    slug = models.CharField("id", max_length=80, validators=[KEBAB_CASE], help_text="En kebab-case, único en la pista.")
    title = models.CharField("título", max_length=200)
    description = models.TextField("descripción")
    order = models.PositiveIntegerField("orden", default=0, help_text=ORDER_HELP)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "mundo"
        verbose_name_plural = "mundos"
        constraints = [
            models.UniqueConstraint(
                fields=["track", "slug"],
                name="world_slug_unique_in_track",
                violation_error_message="Ya hay un mundo con este id en la pista.",
            )
        ]

    def __str__(self):
        return f"{self.track.name} › {self.title}"


class Level(models.Model):
    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name="levels", verbose_name="mundo")
    slug = models.CharField("id", max_length=80, validators=[KEBAB_CASE], help_text=SLUG_HELP + " Único en la pista.")
    title = models.CharField("título", max_length=200)
    lesson = models.TextField(
        "lección", help_text="Se lee antes de los ejercicios. Mini-markdown, como en docs/CONTENIDO.md."
    )
    demo = models.JSONField(
        "animación",
        null=True,
        blank=True,
        default=None,
        help_text=(
            "La lección en movimiento, en JSON: un tipo de escena (vim, typing, code, terminal, table o board) y de 2 a "
            "10 pasos, cada uno con su frase («say»). La forma está en docs/CONTENIDO.md, «La animación». Aquí se "
            "revisa la forma; lo que nombra cada paso y las teclas de Vim los revisa la puerta (npm run verificar), "
            "después de exportar el contenido."
        ),
    )
    boss = models.BooleanField("jefe", default=False, help_text="El repaso que cierra el mundo: da un logro.")
    order = models.PositiveIntegerField("orden", default=0, help_text=ORDER_HELP)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "nivel"
        verbose_name_plural = "niveles"

    def __str__(self):
        return f"{self.world.track.name} › {self.title}"

    def clean(self):
        errors = {}
        if self.lesson and len(self.lesson.strip()) < MIN_LESSON_LENGTH:
            errors["lesson"] = f"La lección es demasiado corta (al menos {MIN_LESSON_LENGTH} caracteres)."
        if self.demo is not None:
            demo, problems = demo_rules.check(self.demo)
            if problems:
                errors["demo"] = problems
            else:
                # Se guarda ordenada, como los datos de un ejercicio, aunque PostgreSQL (jsonb) no conserva el orden de
                # las claves: el de la API y el de las semillas lo pone `demo_rules.ordered` al serializar.
                self.demo = demo
        if errors:
            raise ValidationError(errors)

    def validate_unique(self, exclude=None):
        """Los ids de nivel no se repiten dentro de la pista, aunque estén en mundos distintos.

        La base de datos no puede exigirlo (la pista está a un salto, en el mundo), así que se revisa aquí: lo usan
        los formularios del admin. El importador revisa lo mismo sobre las semillas antes de escribir.
        """
        super().validate_unique(exclude=exclude)
        if exclude and "slug" in exclude:
            return
        try:
            world = self.world
        except World.DoesNotExist:
            return
        if world.track_id is None or not self.slug:
            return
        clash = Level.objects.filter(world__track_id=world.track_id, slug=self.slug).select_related("world")
        if self.pk is not None:
            clash = clash.exclude(pk=self.pk)
        other = clash.first()
        if other is not None:
            raise ValidationError(
                {"slug": f"Ya hay un nivel «{self.slug}» en esta pista (en el mundo «{other.world.title}»)."}
            )


class ContentVersion(models.Model):
    """Una sola fila, que cambia con cada cambio del contenido (content/version.py).

    La API del contenido guarda sus respuestas en la caché junto a esta versión, y la compara en cada petición. Vive
    en la base y no en la caché a propósito: la caché es memoria de cada worker de gunicorn, así que un cambio hecho
    en otro worker (el que atendió el admin) o en otro proceso (`import_content`) no la podría vaciar; esta fila, en
    cambio, la leen todos.
    """

    version = models.CharField("versión", max_length=32)

    class Meta:
        verbose_name = "versión del contenido"
        verbose_name_plural = "versiones del contenido"

    def __str__(self):
        return self.version


class ContentImport(models.Model):
    """Cada importación de las semillas (`sync.import_seeds`): así el arranque sabe si trae algo nuevo.

    `seeds_hash` es la huella de las semillas importadas. Si al arrancar las semillas tienen la misma, no se importa
    nada y lo editado en el admin sobrevive al reinicio; si cambió (un `git pull` con contenido nuevo), se importan.
    `previous` guarda el contenido que la importación reemplazó, pero solo si tenía algo que no venía de las semillas
    de la importación anterior (cambios del admin, o una base sin registro): lo demás ya está en git. Es texto JSON y
    no un JSONField porque jsonb reordena las claves, y lo recuperado tiene que volver idéntico a como estaba.
    """

    seeds_hash = models.CharField("huella de las semillas", max_length=64)
    imported_at = models.DateTimeField("importada", auto_now_add=True)
    previous = models.TextField(
        "contenido reemplazado",
        blank=True,
        help_text="Las pistas que había antes, si tenían cambios que no estaban en las semillas. Se recuperan con "
        "manage.py export_content --from-import <número> --dir /tmp/semillas.",
    )

    class Meta:
        ordering = ["-pk"]
        verbose_name = "importación del contenido"
        verbose_name_plural = "importaciones del contenido"

    def __str__(self):
        return f"Importación {self.pk} ({self.imported_at:%Y-%m-%d %H:%M})"


class ExerciseKind(models.TextChoices):
    CHOICE = "choice", "Elegir una opción"
    INPUT = "input", "Escribir la respuesta"
    ORDER = "order", "Ordenar líneas"
    BUG = "bug", "Encontrar el error"
    FIX = "fix", "Arreglar el error"
    MATCH = "match", "Emparejar"
    VIM = "vim", "Reto de Vim"
    TYPING = "typing", "Mecanografía"
    TRAP = "trap", "Trampa (salva a Peuco)"


DATA_HELP = (
    "Los campos propios del tipo, en JSON (los marcados con ? son opcionales). "
    "choice: code?, options, answer (índice desde 0), feedback? (un comentario por opción incorrecta: "
    '{"1": "…"}). '
    "input: code? (con el hueco ___), answers, placeholder?, caseSensitive?. "
    "order: lines (en el orden correcto). "
    "bug: code (lista de líneas), answer (índice desde 0), lineFeedback? (un comentario por línea sin el error: "
    '{"0": "…"}). '
    "fix: code (lista de líneas), answer (la línea con el error), answers (sus correcciones aceptadas), lineFeedback?. "
    "match: pairs (de 3 a 5 pares [izquierda, derecha], en el orden correcto; la app baraja cada columna). "
    "vim: start, cursor? [fila, columna], target?, targetCursor?, par, solution, allowed?. "
    "typing: text, targetWpm, minAccuracy?. "
    "trap: scene (puente, laser, esclusa, reactor, compactadora o teletransporte), code (con un solo hueco ___), "
    "options (lo que puede ir en el hueco), answer (la que salva a Peuco), outputs (lo que imprime la consola con "
    'cada opción, en el mismo orden), feedback? ({"1": "…"}). '
    "Aquí se revisan la forma, las respuestas y que el par alcance para la solución, pero la solución de un reto "
    "de Vim solo la puede ejecutar el motor de TypeScript: después de editar retos de Vim, exporta el contenido "
    "(manage.py export_content) y corre la puerta (npm run verificar)."
)


class Exercise(models.Model):
    level = models.ForeignKey(Level, on_delete=models.CASCADE, related_name="exercises", verbose_name="nivel")
    order = models.PositiveIntegerField("orden", default=0, help_text=ORDER_HELP)
    kind = models.CharField("tipo", max_length=10, choices=ExerciseKind.choices)
    prompt = models.TextField("consigna", help_text="Una o dos frases. Admite el mini-markdown.")
    explain = models.TextField(
        "explicación", help_text="Por qué la respuesta es esa. Se muestra siempre después de responder."
    )
    hint = models.TextField("pista", blank=True, help_text="Opcional: una ayuda que el jugador puede pedir.")
    data = models.JSONField("datos", default=dict, blank=True, help_text=DATA_HELP)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "ejercicio"
        verbose_name_plural = "ejercicios"

    def __str__(self):
        prompt = self.prompt if len(self.prompt) <= 60 else self.prompt[:59] + "…"
        return f"{self.get_kind_display()}: {prompt}"

    def clean(self):
        """Revisa los campos propios del tipo, como `validateExercise` en `src/content/validate.ts`."""
        errors = {}
        # Vacíos del todo ya los rechaza la validación del campo; aquí, los que son solo espacios.
        if self.prompt and not self.prompt.strip():
            errors["prompt"] = "Falta la consigna."
        if self.explain and not self.explain.strip():
            errors["explain"] = "Falta la explicación."
        data, problems = exercise_rules.check_data(self.kind, self.data)
        if problems:
            errors["data"] = problems
        else:
            # Se guarda normalizado (orden de la API, sin opcionales vacíos) para que exportar dé siempre lo mismo.
            self.data = data
        if errors:
            raise ValidationError(errors)
