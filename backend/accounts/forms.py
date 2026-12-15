"""El registro: nombre de usuario y contraseña, con los validadores de Django. Los mensajes de la contraseña son los
de Django en español, salvo el de similitud con el nombre; ese, los del nombre y los topes de largo son propios (ver
USERNAME_INVALID y PASSWORD_TOO_SIMILAR)."""

from django import forms
from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.forms import UsernameField
from django.core.exceptions import ValidationError

User = get_user_model()

# Nadie escribe una contraseña más larga; el tope evita que los validadores y el hash trabajen con textos de
# cientos de KB que alguien mande solo para cargar el servidor. El login aplica el mismo tope (accounts/views.py).
MAX_PASSWORD_LENGTH = 256
USERNAME_TAKEN = "Ya existe un usuario con ese nombre."
# Los mensajes que el jugador lee bajo el formulario, en el tú de la app. Los de Django en español tienen una errata
# («Introduza») y dicen «menos de 150 caracteres» cuando 150 sí vale.
USERNAME_INVALID = (
    "El nombre de usuario solo puede tener letras (también con tilde o ñ), números y los caracteres @ . + - _, sin espacios."
)
# La traducción de Django dice «La contraseña es demasiado similar a la de nombre de usuario.».
PASSWORD_TOO_SIMILAR = "La contraseña se parece demasiado a tu nombre de usuario."


def own_password_message(error):
    """El mensaje propio de un error de los validadores de contraseña, si lo tiene; si no, el de Django."""
    if error.code == "password_too_similar":
        return ValidationError(PASSWORD_TOO_SIMILAR, code=error.code)
    return error


class RegisterForm(forms.ModelForm):
    password = forms.CharField(
        strip=False,
        max_length=MAX_PASSWORD_LENGTH,
        error_messages={"max_length": "La contraseña puede tener hasta %(limit_value)d caracteres (tiene %(show_value)d)."},
    )

    class Meta:
        model = User
        fields = ["username"]
        field_classes = {"username": UsernameField}
        error_messages = {
            "username": {
                "invalid": USERNAME_INVALID,
                "max_length": "El nombre de usuario puede tener hasta %(limit_value)d caracteres (tiene %(show_value)d).",
            }
        }

    def clean_username(self):
        username = self.cleaned_data["username"]
        # «Ana» y «ana» se verían iguales en el ranking: no se deja registrar una variante en mayúsculas de otro.
        if User.objects.filter(username__iexact=username).exists():
            raise ValidationError(USERNAME_TAKEN, code="unique")
        return username

    def _post_clean(self):
        # Después de que el formulario copió el nombre al usuario: el validador de similitud lo compara con él.
        super()._post_clean()
        password = self.cleaned_data.get("password")
        if password:
            # Si el nombre no pasó su revisión (ya existe, por ejemplo), el formulario no lo copió: la contraseña se
            # compara igual con lo que se escribió (normalizado como lo hace UsernameField), para que el jugador vea
            # los dos errores en el mismo envío. Un nombre más largo que el tope no se compara: el validador de
            # similitud no trabaja con textos de cientos de KB (como MAX_PASSWORD_LENGTH).
            user = self.instance
            typed = self.data.get("username")
            if not user.username and isinstance(typed, str):
                typed = User.normalize_username(typed.strip())
                if 0 < len(typed) <= User._meta.get_field("username").max_length:
                    user = User(username=typed)
            try:
                password_validation.validate_password(password, user)
            except ValidationError as error:
                self.add_error("password", [own_password_message(item) for item in error.error_list])

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data["password"])
        if commit:
            user.save()
        return user
