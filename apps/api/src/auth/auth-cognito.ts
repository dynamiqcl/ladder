import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { Config } from '../config';
import { Db } from '../db/db.service';
import { IdentidadVerificada, ProveedorAuth } from './proveedor-auth';

/**
 * Autenticación en AWS: el usuario inicia sesión en Amazon Cognito (RUT como
 * nombre de usuario, passkeys u OTP) y la web envía el access token.
 * Aquí se valida la firma contra las llaves públicas del user pool y se
 * traduce el "sub" de Cognito a la persona de Ladder (personas.auth_sub).
 */
export class AuthCognito implements ProveedorAuth {
  readonly nombre = 'cognito' as const;
  private readonly verificador;

  constructor(config: Config, private readonly db: Db) {
    this.verificador = CognitoJwtVerifier.create({
      userPoolId: config.COGNITO_USER_POOL_ID!,
      clientId: config.COGNITO_CLIENT_ID!,
      tokenUse: 'access',
    });
  }

  async verificar(token: string): Promise<IdentidadVerificada> {
    const payload = await this.verificador.verify(token);
    const personaId = await this.db.conContexto({}, async (c) => {
      const r = await c.query<{ id: string | null }>('SELECT auth_persona_por_sub($1) AS id', [payload.sub]);
      return r.rows[0]?.id;
    });
    if (!personaId) throw new Error('El usuario de Cognito no está vinculado a una persona de Ladder');
    return { personaId };
  }
}
