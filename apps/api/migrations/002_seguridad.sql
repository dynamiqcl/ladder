-- Ladder: aislamiento entre organizaciones con Row-Level Security.
--
-- La API se conecta como ladder_app, que no es dueño de las tablas y no tiene
-- BYPASSRLS. Por eso, aunque una consulta olvide filtrar por organización,
-- PostgreSQL solo devuelve filas de la organización activa (app.org_id).
--
-- Las funciones SECURITY DEFINER son la única puerta para operaciones que
-- necesitan ver más allá de la organización activa (login, alta de una persona
-- que ya existe en otra compañía, relay de eventos). Cada una hace lo mínimo.

-- ---------------------------------------------------------------------------
-- Funciones auxiliares (corren con los permisos del dueño del esquema)
-- ---------------------------------------------------------------------------

-- Organizaciones donde la persona de la sesión tiene membresía vigente,
-- más sus organizaciones padre (para mostrar "Primera Compañía · Cuerpo X").
CREATE FUNCTION app_organizaciones_visibles() RETURNS SETOF uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$
    WITH mias AS (
      SELECT organizacion_id AS id
      FROM membresias
      WHERE persona_id = app_persona_id() AND estado IN ('activo', 'honorario')
    )
    SELECT id FROM mias
    UNION
    SELECT o.padre_id FROM organizaciones o JOIN mias m ON m.id = o.id WHERE o.padre_id IS NOT NULL
    UNION
    SELECT app_org_id() WHERE app_org_id() IS NOT NULL
  $$;

-- Login local: devuelve el hash de la contraseña para un RUT.
CREATE FUNCTION auth_credencial_por_rut(p_rut text)
  RETURNS TABLE (persona_id uuid, password_hash text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$
    SELECT p.id, c.password_hash
    FROM personas p JOIN credenciales_locales c ON c.persona_id = p.id
    WHERE p.rut = p_rut
  $$;

-- Login con Cognito: traduce el "sub" del token a la persona de Ladder.
CREATE FUNCTION auth_persona_por_sub(p_sub text) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$ SELECT id FROM personas WHERE auth_sub = p_sub $$;

-- Alta de un voluntario. Si el RUT ya existe (p. ej. viene de otra compañía)
-- reutiliza la persona sin sobrescribir sus datos. Solo un admin u oficial
-- activo de la organización de la sesión puede llamarla.
CREATE FUNCTION persona_registrar(
  p_rut text, p_nombres text, p_apellidos text, p_email text, p_telefono text, p_fecha_nacimiento date
) RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
  DECLARE
    v_id uuid;
  BEGIN
    IF app_org_id() IS NULL OR app_persona_id() IS NULL THEN
      RAISE EXCEPTION 'Sin contexto de organización' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM membresias
      WHERE persona_id = app_persona_id() AND organizacion_id = app_org_id()
        AND rol IN ('admin', 'oficial') AND estado = 'activo'
    ) THEN
      RAISE EXCEPTION 'Sin permisos para registrar personas' USING ERRCODE = '42501';
    END IF;

    INSERT INTO personas (rut, nombres, apellidos, email, telefono, fecha_nacimiento)
    VALUES (p_rut, p_nombres, p_apellidos, p_email, p_telefono, p_fecha_nacimiento)
    ON CONFLICT (rut) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM personas WHERE rut = p_rut;
    END IF;
    RETURN v_id;
  END
  $$;

-- Relay de eventos: toma un lote de eventos pendientes de todas las
-- organizaciones (bloqueándolos para que dos procesos no tomen los mismos).
CREATE FUNCTION eventos_tomar_pendientes(p_limite integer)
  RETURNS SETOF eventos_salida
  LANGUAGE sql SECURITY DEFINER SET search_path = public
  AS $$
    SELECT * FROM eventos_salida
    WHERE procesado_en IS NULL AND intentos < 5
    ORDER BY creado_en
    LIMIT p_limite
    FOR UPDATE SKIP LOCKED
  $$;

CREATE FUNCTION eventos_marcar(p_id uuid, p_error text) RETURNS void
  LANGUAGE sql SECURITY DEFINER SET search_path = public
  AS $$
    UPDATE eventos_salida
    SET intentos = intentos + 1,
        procesado_en = CASE WHEN p_error IS NULL THEN now() ELSE NULL END,
        ultimo_error = p_error
    WHERE id = p_id
  $$;

REVOKE ALL ON FUNCTION app_organizaciones_visibles() FROM PUBLIC;
REVOKE ALL ON FUNCTION auth_credencial_por_rut(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION auth_persona_por_sub(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION persona_registrar(text, text, text, text, text, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION eventos_tomar_pendientes(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION eventos_marcar(uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app_org_id(), app_persona_id(), app_organizaciones_visibles() TO ladder_app;
GRANT EXECUTE ON FUNCTION auth_credencial_por_rut(text), auth_persona_por_sub(text) TO ladder_app;
GRANT EXECUTE ON FUNCTION persona_registrar(text, text, text, text, text, date) TO ladder_app;
GRANT EXECUTE ON FUNCTION eventos_tomar_pendientes(integer), eventos_marcar(uuid, text) TO ladder_app;

-- ---------------------------------------------------------------------------
-- Permisos de tabla para la API (lo mínimo; nada de DELETE)
-- ---------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO ladder_app;
GRANT SELECT                 ON organizaciones TO ladder_app;
GRANT SELECT, UPDATE         ON personas       TO ladder_app;
GRANT SELECT, INSERT, UPDATE ON membresias     TO ladder_app;
GRANT SELECT, INSERT, UPDATE ON citaciones     TO ladder_app;
GRANT SELECT, INSERT, UPDATE ON asistencias    TO ladder_app;
GRANT SELECT, INSERT         ON auditoria      TO ladder_app;
GRANT SELECT, INSERT         ON eventos_salida TO ladder_app;
GRANT USAGE ON SEQUENCE auditoria_id_seq TO ladder_app;
-- credenciales_locales: sin permisos (solo vía auth_credencial_por_rut).

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------
ALTER TABLE organizaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE personas       ENABLE ROW LEVEL SECURITY;
ALTER TABLE credenciales_locales ENABLE ROW LEVEL SECURITY;
ALTER TABLE membresias     ENABLE ROW LEVEL SECURITY;
ALTER TABLE citaciones     ENABLE ROW LEVEL SECURITY;
ALTER TABLE asistencias    ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria      ENABLE ROW LEVEL SECURITY;
ALTER TABLE eventos_salida ENABLE ROW LEVEL SECURITY;

CREATE POLICY organizaciones_lectura ON organizaciones FOR SELECT TO ladder_app
  USING (id IN (SELECT app_organizaciones_visibles()));

-- Una persona ve sus propios datos y los de quienes pertenecen a la organización activa.
CREATE POLICY personas_lectura ON personas FOR SELECT TO ladder_app
  USING (
    id = app_persona_id()
    OR id IN (SELECT m.persona_id FROM membresias m WHERE m.organizacion_id = app_org_id())
  );
CREATE POLICY personas_edicion ON personas FOR UPDATE TO ladder_app
  USING (id IN (SELECT m.persona_id FROM membresias m WHERE m.organizacion_id = app_org_id()))
  WITH CHECK (id IN (SELECT m.persona_id FROM membresias m WHERE m.organizacion_id = app_org_id()));

-- Membresías: las de la organización activa, más las propias (para elegir compañía).
CREATE POLICY membresias_lectura ON membresias FOR SELECT TO ladder_app
  USING (organizacion_id = app_org_id() OR persona_id = app_persona_id());
CREATE POLICY membresias_alta ON membresias FOR INSERT TO ladder_app
  WITH CHECK (organizacion_id = app_org_id());
CREATE POLICY membresias_edicion ON membresias FOR UPDATE TO ladder_app
  USING (organizacion_id = app_org_id()) WITH CHECK (organizacion_id = app_org_id());

CREATE POLICY citaciones_org ON citaciones FOR ALL TO ladder_app
  USING (organizacion_id = app_org_id()) WITH CHECK (organizacion_id = app_org_id());

CREATE POLICY asistencias_org ON asistencias FOR ALL TO ladder_app
  USING (organizacion_id = app_org_id()) WITH CHECK (organizacion_id = app_org_id());

CREATE POLICY auditoria_org ON auditoria FOR ALL TO ladder_app
  USING (organizacion_id = app_org_id()) WITH CHECK (organizacion_id = app_org_id());

CREATE POLICY eventos_org ON eventos_salida FOR ALL TO ladder_app
  USING (organizacion_id = app_org_id()) WITH CHECK (organizacion_id = app_org_id());
