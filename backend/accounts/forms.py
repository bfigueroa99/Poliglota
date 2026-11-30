"""El registro: nombre de usuario y contraseña, con los validadores de Django (y sus mensajes en español)."""

from django import forms
from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.forms import UsernameField
from django.core.exceptions import ValidationError

User = get_user_model()

# Nadie escribe una contraseña más larga; el tope evita que los validadores y el hash trabajen con textos de
# cientos de KB que alguien mande solo para cargar el servidor. El login aplica el mismo tope (accounts/views.py).
MAX_PASSWORD_LENGTH = 256
USERNAME_TAKEN = "Ya existe un usuario con ese nombre."


class RegisterForm(forms.ModelForm):
    password = forms.CharField(strip=False, max_length=MAX_PASSWORD_LENGTH)

    class Meta:
        model = User
        fields = ["username"]
        field_classes = {"username": UsernameField}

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
            try:
                password_validation.validate_password(password, self.instance)
            except ValidationError as error:
                self.add_error("password", error)

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data["password"])
        if commit:
            user.save()
        return user
