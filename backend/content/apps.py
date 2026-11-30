from django.apps import AppConfig


class ContentConfig(AppConfig):
    name = "content"
    verbose_name = "Contenido"

    def ready(self):
        # Cada cambio del contenido cambia su versión: así la API no sirve desde la caché algo que ya cambió.
        from .version import connect_signals

        connect_signals()
