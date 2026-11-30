"""Lo que comparten los tests del contenido."""

import shutil
import tempfile
from pathlib import Path

from django.core.management import call_command

from content.models import Level, Track, World

FIXTURES = Path(__file__).parent / "fixtures" / "seeds"


def make_level(track_slug="vim", world_slug="mundo", level_slug="nivel") -> Level:
    track, _ = Track.objects.get_or_create(
        slug=track_slug,
        defaults={"name": track_slug.title(), "glyph": "Vi", "color": "#3fb950", "tagline": "Lema", "syntax": "vim"},
    )
    world, _ = World.objects.get_or_create(track=track, slug=world_slug, defaults={"title": "Mundo", "description": "D"})
    return Level.objects.create(world=world, slug=level_slug, title="Nivel", lesson="Una lección " * 5)


def import_fixtures(directory: Path = FIXTURES) -> None:
    call_command("import_content", dir=directory, stdout=_Null(), stderr=_Null())


class TempDirMixin:
    def setUp(self):
        super().setUp()
        self.tmp = Path(tempfile.mkdtemp(prefix="poliglota-tests-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)

    def copy_fixtures(self, name="seeds") -> Path:
        target = self.tmp / name
        shutil.copytree(FIXTURES, target)
        return target


class _Null:
    def write(self, *args, **kwargs):
        pass

    def flush(self):
        pass
