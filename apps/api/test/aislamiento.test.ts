/**
 * Pruebas de aislamiento entre organizaciones (Row-Level Security).
 * Requieren la base local migrada y con semilla: npm run db:reset
 *
 * Se conectan como ladder_app (el mismo rol que usa la API) y comprueban que,
 * aun con consultas SIN filtro por organización, PostgreSQL no deja ver ni
 * escribir datos de otra compañía.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';
import { cargarConfig } from '../src/config';

const config = cargarConfig();
const app = new Client({ connectionString: config.DATABASE_URL });
const owner = new Client({ connectionString: config.DATABASE_URL_OWNER });

let primera: string;
let segunda: string;
let directora: string; // admin 1ª, oficial 2ª
let directorSegunda: string; // admin 2ª
let voluntaria: string; // voluntaria 1ª

async function comoApp<T>(org: string | null, persona: string | null, fn: () => Promise<T>): Promise<T> {
  await app.query('BEGIN');
  try {
    await app.query("SELECT set_config('app.org_id', $1, true), set_config('app.persona_id', $2, true)", [org ?? '', persona ?? '']);
    return await fn();
  } finally {
    await app.query('ROLLBACK');
  }
}

beforeAll(async () => {
  await app.connect();
  await owner.connect();
  const org = async (corto: string) =>
    (await owner.query('SELECT id FROM organizaciones WHERE nombre_corto = $1', [corto])).rows[0].id as string;
  const persona = async (rut: string) => (await owner.query('SELECT id FROM personas WHERE rut = $1', [rut])).rows[0].id as string;
  primera = await org('1ª Compañía');
  segunda = await org('2ª Compañía');
  directora = await persona('11111111-1');
  voluntaria = await persona('33333333-3');
  directorSegunda = await persona('44444444-4');
});

afterAll(async () => {
  await app.end();
  await owner.end();
});

describe('aislamiento entre compañías', () => {
  it('la API corre con un rol sin privilegios', async () => {
    const r = await app.query('SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user');
    expect(r.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
  });

  it('sin contexto no se ve ninguna fila', async () => {
    await comoApp(null, null, async () => {
      for (const tabla of ['citaciones', 'asistencias', 'membresias', 'personas', 'organizaciones', 'auditoria']) {
        const r = await app.query(`SELECT count(*)::int AS n FROM ${tabla}`);
        expect(r.rows[0].n, tabla).toBe(0);
      }
    });
  });

  it('una consulta sin WHERE solo devuelve citaciones de la compañía activa', async () => {
    await comoApp(segunda, directorSegunda, async () => {
      const r = await app.query('SELECT DISTINCT organizacion_id FROM citaciones');
      expect(r.rows.map((x) => x.organizacion_id)).toEqual([segunda]);
    });
  });

  it('no se puede insertar en otra compañía', async () => {
    await comoApp(segunda, directorSegunda, async () => {
      await expect(
        app.query(
          "INSERT INTO citaciones (organizacion_id, tipo, titulo, inicio) VALUES ($1, 'reunion', 'Intrusa', now())",
          [primera],
        ),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it('no se puede modificar una citación de otra compañía', async () => {
    const ajena = (await owner.query('SELECT id FROM citaciones WHERE organizacion_id = $1 LIMIT 1', [primera])).rows[0].id;
    await comoApp(segunda, directorSegunda, async () => {
      const r = await app.query("UPDATE citaciones SET titulo = 'Hackeada' WHERE id = $1", [ajena]);
      expect(r.rowCount).toBe(0);
    });
  });

  it('solo se ven personas de la compañía activa', async () => {
    await comoApp(segunda, directorSegunda, async () => {
      const r = await app.query('SELECT id FROM personas WHERE id = $1', [voluntaria]);
      expect(r.rowCount).toBe(0);
    });
    await comoApp(primera, directora, async () => {
      const r = await app.query('SELECT id FROM personas WHERE id = $1', [voluntaria]);
      expect(r.rowCount).toBe(1);
    });
  });

  it('las credenciales locales no son accesibles para la API', async () => {
    await comoApp(primera, directora, async () => {
      await expect(app.query('SELECT * FROM credenciales_locales')).rejects.toThrow(/permission denied/);
    });
  });

  it('la API no puede borrar datos', async () => {
    await comoApp(primera, directora, async () => {
      await expect(app.query('DELETE FROM asistencias')).rejects.toThrow(/permission denied/);
    });
  });

  it('un voluntario no puede registrar personas', async () => {
    await comoApp(primera, voluntaria, async () => {
      await expect(
        app.query("SELECT persona_registrar('12345678-5', 'X', 'Y', NULL, NULL, NULL)"),
      ).rejects.toThrow(/Sin permisos/);
    });
  });

  it('cada persona ve solo sus propias membresías fuera de la compañía activa', async () => {
    await comoApp(null, directora, async () => {
      const r = await app.query('SELECT DISTINCT organizacion_id FROM membresias ORDER BY 1');
      expect(r.rows.map((x) => x.organizacion_id).sort()).toEqual([primera, segunda].sort());
      const otras = await app.query('SELECT count(*)::int AS n FROM membresias WHERE persona_id <> $1', [directora]);
      expect(otras.rows[0].n).toBe(0);
    });
  });
});
