import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { HEADER_ORGANIZACION, RolSistema } from '@ladder/shared';
import { Db } from '../db/db.service';
import { PROVEEDOR_AUTH, ProveedorAuth } from './proveedor-auth';
import { ES_PUBLICO, ROLES, Sesion, SIN_ORGANIZACION } from './sesion';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guardia global. Para cada petición:
 *  1. Verifica el token (local o Cognito).
 *  2. Lee la organización activa del encabezado X-Organizacion-Id.
 *  3. Confirma que la persona tiene membresía vigente ahí y obtiene su rol.
 *  4. Aplica @Roles(...) si la ruta lo declara.
 */
@Injectable()
export class GuardiaSesion implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(PROVEEDOR_AUTH) private readonly auth: ProveedorAuth,
    private readonly db: Db,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const meta = <T>(clave: string) => this.reflector.getAllAndOverride<T>(clave, [ctx.getHandler(), ctx.getClass()]);
    if (meta<boolean>(ES_PUBLICO)) return true;

    const req = ctx.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; sesion?: Sesion }>();
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Falta el token de acceso');

    let personaId: string;
    try {
      ({ personaId } = await this.auth.verificar(token));
    } catch {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }

    const sesion: Sesion = { personaId, organizacionId: null, rol: null };
    req.sesion = sesion;
    if (meta<boolean>(SIN_ORGANIZACION)) return true;

    const organizacionId = req.headers[HEADER_ORGANIZACION];
    if (!organizacionId || !UUID.test(organizacionId)) {
      throw new BadRequestException('Falta el encabezado X-Organizacion-Id');
    }

    const rol = await this.db.conContexto({ personaId }, async (c) => {
      const r = await c.query<{ rol: RolSistema }>(
        `SELECT rol FROM membresias
         WHERE persona_id = $1 AND organizacion_id = $2 AND estado IN ('activo', 'honorario')`,
        [personaId, organizacionId],
      );
      return r.rows[0]?.rol;
    });
    if (!rol) throw new ForbiddenException('No perteneces a esta organización');

    sesion.organizacionId = organizacionId;
    sesion.rol = rol;

    const permitidos = meta<RolSistema[] | undefined>(ROLES);
    if (permitidos && !permitidos.includes(rol)) {
      throw new ForbiddenException('Tu rol no permite esta acción');
    }
    return true;
  }
}
