"""`manage.py clear_expired_invites`: borra los códigos y las solicitudes de la racha con amigos que ya vencieron."""

from django.core.management.base import BaseCommand

from friends.service import clear_expired


class Command(BaseCommand):
    help = (
        "Borra los códigos para compartir la racha y las solicitudes sin respuesta que ya vencieron. Nadie los veía ni "
        "servían: solo ocupaban lugar. También las rachas del día de días pasados. Se puede correr las veces que sea, también con la app en uso."
    )

    def handle(self, *args, **options):
        invites, requests = clear_expired()
        self.stdout.write(f"Borrados: códigos vencidos, {invites}; solicitudes vencidas, {requests}.")
