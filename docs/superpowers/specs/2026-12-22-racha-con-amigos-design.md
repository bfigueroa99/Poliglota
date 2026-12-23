# Racha con amigos: compartir lo mínimo, con el sí de los dos

Diseño, 2026-12-22 (issue #181, aprobado por Benjamin ese día). Estado: primer tramo construido; lo que falta está en
«Segundo tramo».

## Para qué

Duolingo dice que quien tiene al menos una racha con amigos completa más seguido su lección del día. Aquí se quiere eso
sin lo que presiona: sin ligas, sin avisos y sin recordatorios. Se ve solo en el perfil.

## Con quién hay que tener cuidado

Políglota no pide la edad ni un correo, así que puede haber menores y no hay forma de saberlo. Se diseña como si los
hubiera: ante la duda, lo más reservado. Lo que se quiere evitar, y cómo:

| Abuso | Qué lo impide |
|---|---|
| Buscar o listar jugadores | No hay búsqueda ni sugerencias. Ninguna ruta acepta un nombre de usuario |
| Un desconocido le escribe a un menor | No hay mensajes ni texto libre. Para pedir algo hay que tener un código que esa persona dio en mano |
| Un código encontrado o filtrado | Sirve una vez, vence en 7 días y solo deja una solicitud: quien lo creó ve quién es y decide |
| Saber de quién es un código | Quien lo usa no ve el nombre hasta que lo aceptan |
| Probar códigos en serie | 31^10 combinaciones, 10 intentos cada 10 minutos por jugador y la misma respuesta para todo código que no sirve |
| Mirar o tocar lo de otros con su id | Los ids son al azar y toda consulta parte de «las mías»: lo ajeno responde 404, igual que lo que no existe |
| Seguir insistiendo | Bloquear corta en los dos sentidos. Al bloqueado no se le avisa, y no lo distingue de un código malo |
| Averiguar cuánto o cuándo juega | Solo se ven los días compartidos, hasta ayer. La racha del otro se mira una vez por día y no cambia hasta el siguiente: consultar a cada rato no dice nada |

## Qué ve cada uno

| | Del otro ve |
|---|---|
| Nadie en especial | Nada |
| Quien usó un código | Que su solicitud está enviada y qué día. No de quién era |
| Quien creó el código | El nombre de usuario de quien lo usó |
| Los dos, ya aceptados | El nombre de usuario y los días de racha compartida, hasta ayer |

Nunca: si el otro ya jugó hoy, su racha propia, su XP, sus niveles, sus medallas o con quién más comparte. El ranking
público no cambia: ya muestra la XP de los 20 primeros con hasta 30 segundos de atraso, y ahí sí se nota cuándo juega cada
uno.

## Modelo de datos (`backend/friends/models.py`)

- **Friendship**: `inviter` (creó el código), `guest` (lo usó), `created_at` y `accepted_on` (vacío = solicitud). Una por
  pareja, en cualquier orden (`UNIQUE (LEAST, GREATEST)`), y nunca con uno mismo.
- **FriendInvite**: el código vigente de una persona, uno a la vez, con su vencimiento.
- **FriendBlock**: quién bloqueó a quién.
- **DailyStreak**: la racha de una persona como la ven los demás en un día; una fila por persona.

Las cuatro se borran con la cuenta. Dejar, rechazar y retirar borran la fila: no queda historial de con quién se compartió.
La migración `friends/0001_initial` solo crea estas tablas; `manage.py migrate friends zero` las quita sin tocar las
cuentas ni el progreso.

## Permisos

| Acción | Quién puede |
|---|---|
| Ver la lista, crear o anular su código, usar uno | Cualquiera con sesión, sobre lo suyo |
| Aceptar | Solo quien creó el código |
| Rechazar, retirar o dejar | Cualquiera de los dos |
| Bloquear | Quien ya sabe el nombre del otro: los dos si están aceptados, o quien recibió la solicitud |
| Desbloquear | Solo quien bloqueó |

Quien mandó una solicitud no puede bloquearla: la lista de bloqueos le diría de quién era el código.

Topes: 5 rachas compartidas por persona (los de Duolingo), 5 solicitudes sin responder, y las solicitudes vencen a los 14
días. Los cambios bloquean las dos filas de usuario, siempre en el mismo orden, para que dos pestañas no pasen los topes
ni dejen una pareja repetida.

## La cuenta

La racha compartida no se guarda: es lo que tienen en común la racha vigente de cada uno, desde el día en que los dos
aceptaron y hasta ayer (`backend/friends/streak.py`). Se descartó un contador propio: habría que corregirlo cada vez que alguien juega
sin conexión y sube tarde, o cuando dos dispositivos se fusionan. Calcularla usa dos campos de cada progreso (`streak` y
`freezes`), que salen de la base sin leer el resto.

Un protector o una racha recuperada jugando valen igual que en la propia: si nadie la perdió, la compartida sigue.

**Hasta ayer, y una mirada por día** (provisional, 2026-12-23: Benjamin decide si se abre). La primera versión contaba hoy y
decía si los dos ya habían jugado: quien consultara seguido sabía a qué hora jugaba el otro. Contar hasta ayer no basta,
porque al gastar un protector, recuperar la racha o subir lo jugado sin conexión la cuenta también cambia en el momento. Por
eso la racha del otro se guarda la primera vez que alguien pregunta en el día, y esa se muestra hasta el siguiente. La propia
sí va al día. El día es el del servidor: con uno que mandara el navegador, pedir el de mañana diría si el otro ya jugó hoy.
Una racha se da por cortada con un día de margen, por los husos y por lo que se juega sin conexión.

## Segundo tramo

- **Un enlace** (`#amigos-<código>`) además del código escrito. Hecho en el Loop 145: abrirlo solo llena el campo, y enviar
  la solicitud sigue siendo un botón.
- **Un festejo** al cumplir 7, 30 o 100 días compartidos, solo en el perfil. Hecho en el Loop 166: la fila de esa persona lo
  dice mientras la racha compartida vaya de N a N+6 días (`core/friendStreak.ts`), sin guardar nada ni avisar. Si la racha se
  corta y vuelve a empezar, el festejo se repite.
- **Mostrar si hoy ya jugaron los dos**, si Benjamin lo quiere, quizás solo cuando ambos lo enciendan.
- **Apagarlo del todo**: un ajuste «No quiero compartir mi racha» que deje la cuenta fuera, y uno del servidor para una
  instalación escolar. El del servidor está hecho en el Loop 169: con `DJANGO_FRIEND_STREAK=0` todas las rutas responden 404,
  también sin sesión, y la app no muestra la tarjeta. Solo lo dice a quien llega con un enlace o ya la estaba mirando. Lo
  guardado no se borra: al encenderla vuelve como estaba. El de cada cuenta está hecho en el Loop 172: al final de la tarjeta, con un
  «sí» antes, termina sus amistades, sus solicitudes y su código sin avisarle a nadie, y mientras siga así nadie le puede
  pedir nada. A diferencia del servidor, sí borra: es la cuenta la que pidió quedar fuera. Los bloqueos quedan.
- **Limpieza**: las solicitudes y los códigos vencidos no se muestran ni sirven, y los pisa el siguiente intento, pero la fila
  queda en la base. Hecho en el Loop 146: `manage.py clear_expired_invites`, una vez por semana junto a `clearsessions`.
- **Borrar la cuenta** desde la app: hoy solo se puede en el admin (con ella se van las amistades).
