import type { PoolClient } from 'pg';
import type { SesionOrg } from '../auth/sesion';

/** Deja constancia de quién hizo qué. Se llama dentro de la misma transacción del cambio. */
export async function auditar(
  c: PoolClient,
  s: SesionOrg,
  accion: string,
  entidad: string,
  entidadId: string | null,
  detalle: Record<string, unknown> = {},
) {
  await c.query(
    `INSERT INTO auditoria (organizacion_id, persona_id, accion, entidad, entidad_id, detalle)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [s.organizacionId, s.personaId, accion, entidad, entidadId, JSON.stringify(detalle)],
  );
}

/**
 * Registra un evento de dominio en el outbox (tabla eventos_salida), en la misma
 * transacción que el cambio. Así nunca se publica un evento de algo que no se
 * guardó, ni se pierde un evento de algo que sí se guardó.
 */
export async function emitirEvento(c: PoolClient, organizacionId: string, tipo: string, payload: Record<string, unknown>) {
  await c.query('INSERT INTO eventos_salida (organizacion_id, tipo, payload) VALUES ($1, $2, $3)', [
    organizacionId,
    tipo,
    JSON.stringify(payload),
  ]);
}
