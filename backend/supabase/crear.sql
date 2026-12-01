-- El rol y el esquema de Políglota en un proyecto de Supabase. Se corre una vez, como `postgres`: en el editor SQL
-- del panel o con el conector de Supabase. La contraseña va aparte, con `python3 backend/supabase/clave.py` (ver
-- «Con Supabase» en backend/README.md).
--
-- Por qué un rol y un esquema propios, y no `postgres` en `public`: Supabase publica `public` en su API REST (la
-- Data API), y lo que `postgres` crea ahí queda, por omisión, con todos los permisos para los roles `anon` y
-- `authenticated`. Las tablas de Django (auth_user con los hashes de las contraseñas, django_session con las
-- sesiones) quedarían al alcance de cualquiera con la clave pública del proyecto. Lo que el rol `poliglota` crea en
-- el esquema `poliglota` no recibe esos permisos, ni `anon` ni `authenticated` pueden entrar al esquema, y la API no
-- lo publica. Además, el backend no puede tocar lo de Supabase (auth, storage…): solo lo suyo.

begin;

-- Sin contraseña no entra: se la pone clave.py, para que la contraseña en claro no pase por el panel ni por un log.
create role poliglota login;

-- Desde PostgreSQL 16, quien crea un rol solo lo administra. Para crear el esquema a su nombre, `postgres` tiene que
-- ser miembro (y así también puede restaurar un respaldo con los dueños de cada tabla).
grant poliglota to postgres;

create schema poliglota authorization poliglota;

-- Las tablas de Django van al esquema propio. Y el tope de 10 s por consulta de config/settings.py, también aquí: el
-- pooler de Supabase puede no pasarle a PostgreSQL las `options` de la conexión, y lo que se fija en el rol se
-- aplica igual. `migrate_locked` se lo quita a su propia sesión.
alter role poliglota set search_path = poliglota;
alter role poliglota set statement_timeout = '10s';

commit;
