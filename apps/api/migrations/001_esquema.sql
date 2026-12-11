-- Ladder: esquema base multi-organización.
-- Todas las tablas con datos de una compañía llevan organizacion_id.
-- Las políticas de Row-Level Security están en 002_seguridad.sql.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ladder_app') THEN
    RAISE EXCEPTION 'Falta el rol ladder_app. En local lo crea infra/local/postgres-init/01-roles.sql; en AWS ver docs/ARCHITECTURE.md';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Tipos del dominio (deben coincidir con packages/shared/src/dominio.ts)
-- ---------------------------------------------------------------------------
CREATE TYPE tipo_organizacion AS ENUM ('cuerpo', 'compania', 'brigada');
CREATE TYPE rol_sistema       AS ENUM ('admin', 'oficial', 'voluntario');
CREATE TYPE estado_membresia  AS ENUM ('activo', 'honorario', 'suspendido', 'retirado');
CREATE TYPE tipo_citacion     AS ENUM ('academia', 'ejercicio', 'reunion', 'guardia', 'ceremonia', 'otro');
CREATE TYPE estado_citacion   AS ENUM ('programada', 'cerrada', 'cancelada');
CREATE TYPE estado_asistencia AS ENUM ('presente', 'atrasado', 'justificado', 'ausente');

-- ---------------------------------------------------------------------------
-- Contexto de la sesión. La API lo fija al inicio de cada transacción con
-- set_config('app.org_id', ..., true) y set_config('app.persona_id', ..., true).
-- ---------------------------------------------------------------------------
CREATE FUNCTION app_org_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.org_id', true), '')::uuid $$;

CREATE FUNCTION app_persona_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.persona_id', true), '')::uuid $$;

CREATE FUNCTION tocar_actualizado_en() RETURNS trigger
  LANGUAGE plpgsql
  AS $$ BEGIN NEW.actualizado_en := now(); RETURN NEW; END $$;

-- ---------------------------------------------------------------------------
-- Organizaciones: cuerpos, compañías y brigadas, en jerarquía.
-- ---------------------------------------------------------------------------
CREATE TABLE organizaciones (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo           tipo_organizacion NOT NULL,
  nombre         text NOT NULL,
  nombre_corto   text,
  padre_id       uuid REFERENCES organizaciones (id),
  configuracion  jsonb NOT NULL DEFAULT '{}'::jsonb,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CHECK (padre_id IS NULL OR padre_id <> id)
);
CREATE INDEX organizaciones_padre_idx ON organizaciones (padre_id);
CREATE TRIGGER organizaciones_actualizado BEFORE UPDATE ON organizaciones
  FOR EACH ROW EXECUTE FUNCTION tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Personas: una por RUT en toda la plataforma. Si un voluntario cambia de
-- compañía se agrega una membresía nueva y conserva su historial.
-- ---------------------------------------------------------------------------
CREATE TABLE personas (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rut              text NOT NULL UNIQUE CHECK (rut ~ '^[1-9][0-9]{0,7}-[0-9K]$'),
  nombres          text NOT NULL,
  apellidos        text NOT NULL,
  email            text,
  telefono         text,
  fecha_nacimiento date,
  auth_sub         text UNIQUE, -- "sub" del usuario en Amazon Cognito
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER personas_actualizado BEFORE UPDATE ON personas
  FOR EACH ROW EXECUTE FUNCTION tocar_actualizado_en();

-- Solo para AUTH_PROVIDER=local. En AWS las credenciales viven en Cognito.
-- La API no tiene permisos sobre esta tabla: la lee por auth_credencial_por_rut().
CREATE TABLE credenciales_locales (
  persona_id     uuid PRIMARY KEY REFERENCES personas (id) ON DELETE CASCADE,
  password_hash  text NOT NULL,
  actualizado_en timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Membresías: persona + organización + rol de sistema + cargo bomberil.
-- ---------------------------------------------------------------------------
CREATE TABLE membresias (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizaciones (id),
  persona_id      uuid NOT NULL REFERENCES personas (id),
  rol             rol_sistema NOT NULL DEFAULT 'voluntario',
  cargo           text,
  estado          estado_membresia NOT NULL DEFAULT 'activo',
  numero_registro text,
  fecha_ingreso   date NOT NULL,
  fecha_salida    date,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacion_id, persona_id)
);
CREATE INDEX membresias_persona_idx ON membresias (persona_id);
CREATE TRIGGER membresias_actualizado BEFORE UPDATE ON membresias
  FOR EACH ROW EXECUTE FUNCTION tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Citaciones y asistencia ("pasar lista").
-- ---------------------------------------------------------------------------
CREATE TABLE citaciones (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizaciones (id),
  tipo            tipo_citacion NOT NULL,
  titulo          text NOT NULL,
  descripcion     text,
  lugar           text,
  inicio          timestamptz NOT NULL,
  fin             timestamptz,
  obligatoria     boolean NOT NULL DEFAULT true,
  estado          estado_citacion NOT NULL DEFAULT 'programada',
  creada_por      uuid REFERENCES personas (id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  CHECK (fin IS NULL OR fin > inicio),
  UNIQUE (id, organizacion_id)
);
CREATE INDEX citaciones_org_inicio_idx ON citaciones (organizacion_id, inicio DESC);
CREATE TRIGGER citaciones_actualizado BEFORE UPDATE ON citaciones
  FOR EACH ROW EXECUTE FUNCTION tocar_actualizado_en();

CREATE TABLE asistencias (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL,
  citacion_id     uuid NOT NULL,
  persona_id      uuid NOT NULL REFERENCES personas (id),
  estado          estado_asistencia NOT NULL,
  observacion     text,
  registrado_por  uuid REFERENCES personas (id),
  registrado_en   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (citacion_id, persona_id),
  -- La asistencia siempre pertenece a la misma organización que su citación.
  FOREIGN KEY (citacion_id, organizacion_id)
    REFERENCES citaciones (id, organizacion_id) ON DELETE CASCADE
);
CREATE INDEX asistencias_org_persona_idx ON asistencias (organizacion_id, persona_id);

-- ---------------------------------------------------------------------------
-- Auditoría: registro de solo-agregar de quién hizo qué (Ley 21.719).
-- ---------------------------------------------------------------------------
CREATE TABLE auditoria (
  id              bigserial PRIMARY KEY,
  organizacion_id uuid NOT NULL,
  persona_id      uuid,
  accion          text NOT NULL,
  entidad         text NOT NULL,
  entidad_id      uuid,
  detalle         jsonb NOT NULL DEFAULT '{}'::jsonb,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_org_fecha_idx ON auditoria (organizacion_id, creado_en DESC);

-- ---------------------------------------------------------------------------
-- Outbox de eventos de dominio. Se escribe en la misma transacción que el
-- cambio; un relay los publica (en local: en proceso; en AWS: EventBridge).
-- ---------------------------------------------------------------------------
CREATE TABLE eventos_salida (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL,
  tipo            text NOT NULL,
  payload         jsonb NOT NULL,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  intentos        integer NOT NULL DEFAULT 0,
  procesado_en    timestamptz,
  ultimo_error    text
);
CREATE INDEX eventos_salida_pendientes_idx ON eventos_salida (creado_en) WHERE procesado_en IS NULL;
