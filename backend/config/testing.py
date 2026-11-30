"""El runner de tests: ajustes que solo tienen sentido al correr `manage.py test`."""

import warnings

from django.conf import settings
from django.test.runner import DiscoverRunner
from django.test.utils import override_settings


class TestRunner(DiscoverRunner):
    def setup_test_environment(self, **kwargs):
        super().setup_test_environment(**kwargs)
        # Los tests corren sin variables de entorno (sin DJANGO_DEBUG ni DJANGO_SECRET_KEY): una clave fija les basta,
        # porque nunca sirven tráfico real. Se asigna sin restaurarla al final: al desactivar un override_settings,
        # Django volvería a leer la clave vacía y fallaría.
        settings.SECRET_KEY = "clave-solo-para-los-tests"
        self._test_settings = override_settings(
            # PBKDF2 con cientos de miles de vueltas hace lentísimo cada usuario de prueba.
            PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
            # El manifiesto de WhiteNoise existe solo después de collectstatic; los tests del admin no lo necesitan.
            STORAGES={
                "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
                "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
            },
        )
        self._test_settings.enable()
        # Los tests no corren collectstatic, así que WhiteNoise avisa que no existe staticfiles/: es esperable.
        warnings.filterwarnings("ignore", message="No directory at", category=UserWarning)

    def teardown_test_environment(self, **kwargs):
        self._test_settings.disable()
        super().teardown_test_environment(**kwargs)
