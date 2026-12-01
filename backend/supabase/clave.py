"""Una contraseña nueva para el rol `poliglota` de Supabase, sin que viaje en claro.

    python3 backend/supabase/clave.py

Escribe dos cosas: la contraseña, para `POSTGRES_PASSWORD` en `.env`, y la línea SQL que se pega en el editor SQL de
Supabase. Esa línea lleva el verificador SCRAM-SHA-256 (lo que PostgreSQL guarda), no la contraseña: el panel, su
historial y los logs de la base nunca la ven. Es lo mismo que hace `\\password` de psql. Solo usa la biblioteca
estándar, así que corre con cualquier Python 3, sin el backend instalado.

Correrlo de nuevo cambia la contraseña: el backend deja de entrar hasta que `.env` tenga la nueva.
"""

import base64
import hashlib
import hmac
import secrets

ROLE = "poliglota"
# Las de PostgreSQL (`scram_iterations`, 4096 por omisión): cada inicio de sesión las recalcula, así que más vueltas
# hacen más lenta cada conexión nueva sin proteger mucho más una contraseña de 43 caracteres al azar.
ITERATIONS = 4096


def scram_sha256_verifier(password: str, salt: bytes, iterations: int = ITERATIONS) -> str:
    """El verificador que PostgreSQL guarda en pg_authid (RFC 5802 y RFC 7677, con SHA-256)."""

    def b64(data: bytes) -> str:
        return base64.b64encode(data).decode("ascii")

    salted = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    client_key = hmac.new(salted, b"Client Key", "sha256").digest()
    stored_key = hashlib.sha256(client_key).digest()
    server_key = hmac.new(salted, b"Server Key", "sha256").digest()
    return f"SCRAM-SHA-256${iterations}:{b64(salt)}${b64(stored_key)}:{b64(server_key)}"


def main() -> None:
    # Solo letras, números, - y _: no hay que escaparla ni en .env, ni en una URL de conexión, ni para SASLprep.
    password = secrets.token_urlsafe(32)
    verifier = scram_sha256_verifier(password, secrets.token_bytes(16))
    print("1. En el editor SQL de Supabase (sin la contraseña: solo su verificador):\n")
    print(f"   alter role {ROLE} password '{verifier}';\n")
    print("2. En .env, en el servidor (no la guardes en otro lado ni la subas al repo):\n")
    print(f"   POSTGRES_PASSWORD={password}")


if __name__ == "__main__":
    main()
