import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

/**
 * Configuración por variables de entorno (12-factor).
 * En local se leen desde el archivo .env en la raíz del repo.
 * En AWS las entrega la definición de tarea de ECS (y Secrets Manager para secretos).
 */
const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    WEB_ORIGIN: z.string().default('http://localhost:5173'),

    DATABASE_URL: z.string().min(1),
    DATABASE_URL_OWNER: z.string().optional(),
    DATABASE_SSL: z.enum(['true', 'false']).default('false'),

    AUTH_PROVIDER: z.enum(['local', 'cognito']).default('local'),
    LOCAL_JWT_SECRET: z.string().optional(),
    COGNITO_USER_POOL_ID: z.string().optional(),
    COGNITO_CLIENT_ID: z.string().optional(),

    EVENTS_PROVIDER: z.enum(['local', 'eventbridge']).default('local'),
    EVENT_BUS_NAME: z.string().default('ladder-events'),
    EVENTS_RELAY_INTERVAL_MS: z.coerce.number().int().min(0).default(2000),
    AWS_REGION: z.string().default('sa-east-1'),

    MAIL_PROVIDER: z.enum(['smtp', 'ses']).default('smtp'),
    MAIL_FROM: z.string().default('Ladder <no-responder@ladder.local>'),
    SMTP_HOST: z.string().default('localhost'),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
  })
  .superRefine((c, ctx) => {
    if (c.AUTH_PROVIDER === 'local') {
      if (!c.LOCAL_JWT_SECRET || c.LOCAL_JWT_SECRET.length < 16) {
        ctx.addIssue({ code: 'custom', path: ['LOCAL_JWT_SECRET'], message: 'Requerido (mínimo 16 caracteres) con AUTH_PROVIDER=local' });
      }
      if (c.NODE_ENV === 'production') {
        ctx.addIssue({ code: 'custom', path: ['AUTH_PROVIDER'], message: 'En producción usa AUTH_PROVIDER=cognito' });
      }
    }
    if (c.AUTH_PROVIDER === 'cognito' && (!c.COGNITO_USER_POOL_ID || !c.COGNITO_CLIENT_ID)) {
      ctx.addIssue({ code: 'custom', path: ['COGNITO_USER_POOL_ID'], message: 'Requerido con AUTH_PROVIDER=cognito' });
    }
  });

export type Config = z.infer<typeof esquema>;
export const CONFIG = Symbol('CONFIG');

let cache: Config | undefined;

/** Carga el .env local si existe (no pisa variables ya definidas) y valida. */
export function cargarConfig(): Config {
  if (cache) return cache;
  const candidatos = [process.env.LADDER_ENV_FILE, '.env', '../../.env'].filter(Boolean) as string[];
  const archivo = candidatos.map((p) => resolve(process.cwd(), p)).find((p) => existsSync(p));
  if (archivo) process.loadEnvFile(archivo);

  const r = esquema.safeParse(process.env);
  if (!r.success) {
    const detalle = r.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuración inválida:\n${detalle}\n(¿Copiaste .env.example a .env?)`);
  }
  cache = r.data;
  return cache;
}
