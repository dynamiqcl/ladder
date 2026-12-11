import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, types } from 'pg';
import { CONFIG, Config } from '../config';
import type { SesionOrg } from '../auth/sesion';

// Las columnas DATE se devuelven como texto "AAAA-MM-DD" (sin conversión de zona horaria).
types.setTypeParser(1082, (v) => v);

export interface ContextoDb {
  organizacionId?: string | null;
  personaId?: string | null;
}

/**
 * Acceso a PostgreSQL. Toda consulta corre dentro de una transacción que fija
 * app.org_id y app.persona_id: las políticas de Row-Level Security usan esos
 * valores para limitar las filas a la organización activa.
 */
@Injectable()
export class Db implements OnModuleDestroy {
  readonly pool: Pool;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: 10,
      ssl: config.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
    });
  }

  async conContexto<T>(ctx: ContextoDb, fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const cliente = await this.pool.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query("SELECT set_config('app.org_id', $1, true), set_config('app.persona_id', $2, true)", [
        ctx.organizacionId ?? '',
        ctx.personaId ?? '',
      ]);
      const resultado = await fn(cliente);
      await cliente.query('COMMIT');
      return resultado;
    } catch (e) {
      await cliente.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      cliente.release();
    }
  }

  /** Atajo para servicios que trabajan dentro de la organización de la sesión. */
  enOrg<T>(s: SesionOrg, fn: (c: PoolClient) => Promise<T>): Promise<T> {
    return this.conContexto({ organizacionId: s.organizacionId, personaId: s.personaId }, fn);
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
