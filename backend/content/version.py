"""La versión del contenido: con ella, la API sabe si lo que guardó en la caché sigue al día.

Cada vez que se guarda o se borra una pista, un mundo, un nivel o un ejercicio (desde el admin, al importar o desde
cualquier código que use `save()` o `delete()`), la versión cambia en la misma transacción que el cambio: quien lee
la versión nueva lee también el contenido nuevo. Lo que no pasa por `save()` ni `delete()` (un `QuerySet.update()`,
un `bulk_create`, un `bulk_update`) no la cambia: en el contenido solo los usa la importación (`content.sync`), dentro
de `one_change()`, que la cambia una vez al final.
"""

import uuid
from contextlib import contextmanager
from contextvars import ContextVar

from django.db.models.signals import post_delete, post_save

from .models import ContentVersion, Exercise, Level, Track, World

CONTENT_MODELS = (Track, World, Level, Exercise)
SINGLETON = 1

# Dentro de `one_change()` (la importación) los cambios no cambian la versión uno por uno: se cambia una vez al final.
_batched = ContextVar("content_changes_batched", default=False)


def current() -> str:
    """La versión de ahora. Vacía si el contenido nunca cambió desde que se creó la base."""
    return ContentVersion.objects.filter(pk=SINGLETON).values_list("version", flat=True).first() or ""


def bump() -> None:
    """Cambia la versión. Al azar y no un contador: nunca vuelve a un valor que una caché ya tenga guardado."""
    new = uuid.uuid4().hex
    if ContentVersion.objects.filter(pk=SINGLETON).update(version=new):
        return
    # La fila se crea con el primer cambio. Si otro la creó recién, entre la actualización y aquí, se actualiza.
    _, created = ContentVersion.objects.get_or_create(pk=SINGLETON, defaults={"version": new})
    if not created:
        ContentVersion.objects.filter(pk=SINGLETON).update(version=new)


@contextmanager
def one_change():
    """Para muchos cambios seguidos: adentro no se cambia la versión con cada fila; al salir sin error, una vez.

    Va dentro de la transacción de esos cambios, como en `content.sync.import_seeds`: si algo falla, se deshacen
    los cambios y la versión queda como estaba.
    """
    token = _batched.set(True)
    try:
        yield
    finally:
        _batched.reset(token)
    bump()


def _content_changed(sender, **kwargs) -> None:
    if not _batched.get():
        bump()


def connect_signals() -> None:
    """La conecta `ContentConfig.ready()`. Borrar en cascada también avisa por cada fila borrada."""
    for model in CONTENT_MODELS:
        uid = f"content-version-{model._meta.label_lower}"
        post_save.connect(_content_changed, sender=model, dispatch_uid=uid + "-save")
        post_delete.connect(_content_changed, sender=model, dispatch_uid=uid + "-delete")
