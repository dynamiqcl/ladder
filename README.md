# Ladder

Plataforma de gestión para compañías y cuerpos de bomberos: nómina de voluntarios, citaciones y "pasar lista", con cada compañía aislada de las demás.

Este repositorio es el **prototipo local**. Corre completo en tu computador y está diseñado para subirse a AWS sin reescribirlo: cada pieza local tiene su equivalente en AWS detrás de una interfaz (ver [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

## Qué hace hoy

- **Ingreso con RUT** (validación de dígito verificador) y selector de compañía si perteneces a más de una.
- **Inicio** de la compañía: dotación activa, asistencia de los últimos 90 días y próximas citaciones.
- **Citaciones**: crear academias, ejercicios, reuniones, guardias o ceremonias, con aviso por correo a la dotación activa.
- **Pasar lista**: marcar presente, atrasado, justificado o ausente desde el celular; al cerrar la lista, quien no fue marcado queda ausente.
- **Voluntarios** (oficiales y administradores): nómina, alta por RUT, cargo, estado y permisos.
- **Voluntarios sin cargo de gestión** ven las citaciones y solo su propia asistencia.
- **Auditoría** de cada cambio y **eventos de dominio** (outbox) listos para Amazon EventBridge.
- **Aislamiento entre compañías en la base de datos** con Row-Level Security de PostgreSQL, cubierto por pruebas.

## Requisitos

- Node.js 22 o superior
- Docker con Docker Compose (para PostgreSQL y el visor de correos)

## Puesta en marcha

```bash
cp .env.example .env        # configuración local
npm install
npm run infra:up            # PostgreSQL 16 + Mailpit en Docker
npm run db:migrate          # crea el esquema y las políticas de seguridad
npm run db:seed             # datos ficticios: 1 cuerpo, 2 compañías
```

En dos terminales:

```bash
npm run dev:api             # API en http://localhost:3000/api
npm run dev:web             # Web en http://localhost:5173
```

Abre http://localhost:5173. Los correos que envía la plataforma se ven en http://localhost:8025 (Mailpit).

### Usuarios de prueba

Contraseña de todos: `ladder123`

| RUT | Quién | Para probar |
|---|---|---|
| 11.111.111-1 | Directora 1ª (admin) y oficial en la 2ª | Selector de compañía |
| 22.222.222-2 | Capitán 1ª (oficial) | Crear citaciones y pasar lista |
| 33.333.333-3 | Voluntaria 1ª | Vista de voluntario |
| 44.444.444-4 | Director 2ª (admin) | Que no ve nada de la 1ª |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run infra:up` / `infra:down` | Levanta o detiene PostgreSQL y Mailpit |
| `npm run db:migrate` | Aplica migraciones pendientes |
| `npm run db:seed` | Recarga los datos ficticios (borra los actuales) |
| `npm run db:reset` | Borra todo, migra y carga la semilla |
| `npm test` | Pruebas de RUT y de aislamiento entre compañías (requiere la base con semilla) |
| `npm run typecheck` | Revisión de tipos de API y web |
| `npm run build` | Compila shared, API y web |

## Estructura

```
apps/
  api/          NestJS · monolito modular (auth, voluntarios, citaciones, panel, eventos)
    migrations/ SQL: esquema y Row-Level Security
    test/       pruebas de aislamiento entre compañías
    Dockerfile  imagen para Amazon ECS Fargate
  web/          React + Vite + Tailwind · se publica estática en S3 + CloudFront
packages/
  shared/       RUT, vocabulario del dominio, esquemas zod y tipos (usados por API y web)
infra/local/    inicialización de PostgreSQL para Docker
docs/           arquitectura y camino a AWS
```

## Datos

La semilla es **ficticia** (nombres, RUT y correos inventados; dominio `correo.test`). No cargues datos reales de voluntarios en un entorno local.
