/**
 * Aplica las migraciones SQL de apps/api/migrations en orden.
 * Corre con DATABASE_URL_OWNER (dueño del esquema).
 *
 *   npm run db:migrate            aplica las pendientes
 *   npm run db:reset              borra todo, migra y carga la semilla (solo desarrollo)
 *
 * En AWS se ejecuta como tarea única de ECS antes de desplegar la API:
 *   node dist/db/migrar.js
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Client } from 'pg';
import { cargarConfig } from '../config';

const DIR_MIGRACIONES = resolve(__dirname, '../../migrations');

async function main() {
  const config = cargarConfig();
  const url = config.DATABASE_URL_OWNER;
  if (!url) throw new Error('Falta DATABASE_URL_OWNER');

  const cliente = new Client({
    connectionString: url,
    ssl: config.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  await cliente.connect();

  try {
    if (process.argv.includes('--reset')) {
      if (config.NODE_ENV === 'production') throw new Error('--reset está prohibido en producción');
      console.log('Borrando el esquema public...');
      await cliente.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    }

    await cliente.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        nombre     text PRIMARY KEY,
        aplicada_en timestamptz NOT NULL DEFAULT now()
      )`);

    const aplicadas = new Set(
      (await cliente.query<{ nombre: string }>('SELECT nombre FROM schema_migrations')).rows.map((r) => r.nombre),
    );
    const archivos = readdirSync(DIR_MIGRACIONES).filter((f) => f.endsWith('.sql')).sort();

    let nuevas = 0;
    for (const archivo of archivos) {
      if (aplicadas.has(archivo)) continue;
      const sql = readFileSync(join(DIR_MIGRACIONES, archivo), 'utf8');
      process.stdout.write(`Aplicando ${archivo}... `);
      await cliente.query('BEGIN');
      try {
        await cliente.query(sql);
        await cliente.query('INSERT INTO schema_migrations (nombre) VALUES ($1)', [archivo]);
        await cliente.query('COMMIT');
        console.log('ok');
        nuevas++;
      } catch (e) {
        await cliente.query('ROLLBACK');
        console.log('error');
        throw e;
      }
    }
    console.log(nuevas ? `${nuevas} migración(es) aplicada(s).` : 'La base de datos ya está al día.');
  } finally {
    await cliente.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
