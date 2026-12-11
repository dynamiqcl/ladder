# Arquitectura de Ladder

## Principio

Un **monolito modular** sobre servicios administrados. Un solo backend dividido en módulos de negocio, una base PostgreSQL compartida con aislamiento por organización y piezas intercambiables para todo lo que en AWS es un servicio aparte. El código de negocio no sabe si corre en tu computador o en AWS: solo cambian las variables de entorno.

## Local → AWS

| Pieza | Local (este prototipo) | AWS | Cómo se cambia |
|---|---|---|---|
| Base de datos | PostgreSQL 16 en Docker | Aurora PostgreSQL Serverless v2 | `DATABASE_URL`, `DATABASE_SSL=true` |
| Autenticación | JWT propio con RUT + contraseña (`AuthLocal`) | Amazon Cognito con passkeys u OTP (`AuthCognito`) | `AUTH_PROVIDER=cognito`, `COGNITO_*` |
| Eventos | Publicador en proceso (`PublicadorLocal`) | Amazon EventBridge (`PublicadorEventBridge`) | `EVENTS_PROVIDER=eventbridge` |
| Correo | SMTP a Mailpit (`CorreoSmtp`) | Amazon SES v2 (`CorreoSes`) | `MAIL_PROVIDER=ses`, `MAIL_FROM` |
| API | `nest start --watch` | ECS Fargate detrás de un ALB (`apps/api/Dockerfile`) | Imagen Docker |
| Web | Vite dev server con proxy `/api` | S3 + CloudFront; `/api/*` enrutado al ALB | `npm run build -w @ladder/web` |
| Migraciones | `npm run db:migrate` | Tarea única de ECS: `node dist/db/migrar.js` | `DATABASE_URL_OWNER` desde Secrets Manager |
| Secretos | `.env` | Secrets Manager inyectado en la tarea de ECS | Definición de tarea |

## Aislamiento entre compañías

Es la decisión más importante del sistema, por eso está en la base de datos y no solo en el código:

1. Cada tabla con datos de una compañía lleva `organizacion_id`.
2. La API se conecta como `ladder_app`: un rol que **no es dueño** de las tablas, **no tiene `BYPASSRLS`** y no puede borrar.
3. Cada petición corre en una transacción que fija `app.org_id` y `app.persona_id` (`Db.conContexto`).
4. Las políticas de Row-Level Security (`002_seguridad.sql`) solo devuelven y aceptan filas de la organización activa. Una consulta que olvide el `WHERE` no filtra datos de otra compañía.
5. Las pocas operaciones que necesitan mirar fuera de la organización (login, alta de una persona que ya existe en otra compañía, relay de eventos) pasan por funciones `SECURITY DEFINER` mínimas y revisadas.
6. `apps/api/test/aislamiento.test.ts` lo comprueba contra la base real.

La API sigue siendo la que verifica identidad y membresía (`GuardiaSesion`). RLS protege contra errores del código, no contra una API comprometida.

## Modelo de datos

```
organizaciones (cuerpo → compañías/brigadas)
      │
membresias ── persona + organización + rol de sistema + cargo + estado
      │
personas (una por RUT en toda la plataforma)

citaciones ── asistencias (una por persona y citación)
auditoria        (solo agregar)
eventos_salida   (outbox)
```

- **Rol de sistema** (`admin`, `oficial`, `voluntario`) define permisos en Ladder. **Cargo** (Director, Capitán, Teniente 1°…) es texto libre: cada cuerpo tiene su propia orgánica.
- Un voluntario que cambia de compañía conserva su `persona` y recibe una nueva `membresía`.

## Eventos (outbox)

Cada cambio relevante escribe un evento en `eventos_salida` **en la misma transacción**. El `RelayEventos` los toma cada 2 segundos y los publica:

- Local: los entrega a los manejadores en proceso (hoy `NotificarCitacion`, que envía los correos).
- AWS: los publica en EventBridge con `Source: cl.ladder.api` y `DetailType` = tipo del evento. Cada manejador se despliega como Lambda suscrita a su regla.

Eventos actuales: `citacion.creada`, `citacion.cancelada`, `asistencia.registrada`, `voluntario.incorporado`.

## Camino a AWS

1. **Cuentas**: AWS Organizations con cuentas `dev`, `staging`, `prod` y `seguridad`. IAM Identity Center para el acceso del equipo.
2. **Región**: la región de Chile abrió para clientes seleccionados en noviembre de 2026. Hasta tener Cognito y Aurora disponibles allá, partir en `sa-east-1` (São Paulo) con todo definido como código para poder moverse.
3. **Infraestructura como código** (siguiente paso): AWS CDK en TypeScript en `infra/aws/`, con stacks de red, datos (Aurora + RDS Proxy opcional), autenticación (Cognito), API (ECS Fargate + ALB), web (S3 + CloudFront + WAF) y mensajería (EventBridge + SES).
4. **Rol `ladder_app` en Aurora**: crear el rol con `NOBYPASSRLS` y su contraseña desde Secrets Manager antes de la primera migración (equivalente a `infra/local/postgres-init/01-roles.sql`).
5. **Cognito**: user pool en plan Essentials con passkeys; el RUT como nombre de usuario. Vincular cada usuario a su persona guardando el `sub` en `personas.auth_sub` (flujo de invitación o trigger post-confirmación).
6. **Despliegue**: GitHub Actions con OIDC hacia AWS (sin llaves guardadas): pruebas → imagen a ECR → tarea de migración → despliegue de ECS → `vite build` a S3 e invalidación de CloudFront.
7. **Operación**: CloudWatch (logs y alarmas), GuardDuty, CloudTrail, AWS Backup con copia a otra región.

## Pendiente del prototipo

- Infraestructura AWS en CDK y pipeline de despliegue.
- Flujo de Cognito en la web (hoy solo login local) y vinculación de usuarios.
- Límite de intentos de login y recuperación de contraseña.
- App móvil (React Native) y notificaciones push (AWS End User Messaging; Pinpoint ya no tiene soporte).
- Datos sensibles (ficha médica, grupo sanguíneo) con cifrado por columna en KMS y auditoría de lectura.
- Jerarquía cuerpo → compañías en los permisos (hoy cada membresía ve solo su organización).
- Módulos siguientes: guardias y cuarteleros, material mayor y menor, tesorería, exportación al Registro Nacional de Bomberos.
