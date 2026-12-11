import { UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import type { LoginRespuesta } from '@ladder/shared';
import { Config } from '../config';
import { Db } from '../db/db.service';
import { IdentidadVerificada, ProveedorAuth } from './proveedor-auth';

const EMISOR = 'ladder-local';
const DURACION_HORAS = 12;
// Hash de relleno para que un RUT inexistente tarde lo mismo que uno real.
const HASH_RELLENO = bcrypt.hashSync('relleno-sin-uso', 10);

/** Autenticación de desarrollo: RUT + contraseña contra credenciales_locales. */
export class AuthLocal implements ProveedorAuth {
  readonly nombre = 'local' as const;
  private readonly clave: Uint8Array;

  constructor(config: Config, private readonly db: Db) {
    this.clave = new TextEncoder().encode(config.LOCAL_JWT_SECRET);
  }

  async login(rut: string, password: string): Promise<LoginRespuesta> {
    const fila = await this.db.conContexto({}, async (c) => {
      const r = await c.query<{ persona_id: string; password_hash: string }>(
        'SELECT persona_id, password_hash FROM auth_credencial_por_rut($1)',
        [rut],
      );
      return r.rows[0];
    });
    const valida = await bcrypt.compare(password, fila?.password_hash ?? HASH_RELLENO);
    if (!fila || !valida) throw new UnauthorizedException('RUT o contraseña incorrectos');

    const expira = new Date(Date.now() + DURACION_HORAS * 3600_000);
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(fila.persona_id)
      .setIssuer(EMISOR)
      .setIssuedAt()
      .setExpirationTime(Math.floor(expira.getTime() / 1000))
      .sign(this.clave);
    return { token, expiraEn: expira.toISOString() };
  }

  async verificar(token: string): Promise<IdentidadVerificada> {
    const { payload } = await jwtVerify(token, this.clave, { issuer: EMISOR, algorithms: ['HS256'] });
    if (!payload.sub) throw new Error('Token sin sujeto');
    return { personaId: payload.sub };
  }
}
