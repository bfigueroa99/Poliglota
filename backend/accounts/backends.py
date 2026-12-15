"""El login no distingue mayúsculas en el nombre, como el registro (`RegisterForm.clean_username` usa `iexact`).

El teclado del teléfono pone la mayúscula inicial (o la quita según el campo): con el `ModelBackend` de Django, quien
creó «ana» no entraba escribiendo «Ana», y quien creó «Ana» no entraba escribiendo «ana».
"""

from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.core.exceptions import PermissionDenied


class CaseInsensitiveModelBackend(ModelBackend):
    """Tiene la última palabra: si dice que no, `authenticate` no prueba el ModelBackend que sigue en la lista
    (está solo para que valgan las sesiones abiertas con él), que repetiría la consulta y el hash."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        User = get_user_model()
        if username is None:
            username = kwargs.get(User.USERNAME_FIELD)
        if username is None or password is None:
            return None
        field = User.USERNAME_FIELD
        # Una sola consulta. Dos nombres que solo cambian en mayúsculas son cuentas de antes de que el registro lo
        # impidiera: ahí manda el nombre exacto, como antes.
        matches = list(User._default_manager.filter(**{f"{field}__iexact": username}))
        if len(matches) > 1:
            matches = [u for u in matches if getattr(u, field) == username]
        if len(matches) != 1:
            # Hashear igual, para que no se sepa por el tiempo de respuesta si el nombre existe (como ModelBackend).
            User().set_password(password)
            raise PermissionDenied
        user = matches[0]
        if user.check_password(password) and self.user_can_authenticate(user):
            return user
        raise PermissionDenied
