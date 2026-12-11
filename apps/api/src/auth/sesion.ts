import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { RolSistema } from '@ladder/shared';

/** Sesión autenticada, sin organización elegida todavía. */
export interface Sesion {
  personaId: string;
  organizacionId: string | null;
  rol: RolSistema | null;
}

/** Sesión dentro de una organización (rutas normales). */
export interface SesionOrg {
  personaId: string;
  organizacionId: string;
  rol: RolSistema;
}

export const ES_PUBLICO = 'ladder:publico';
export const SIN_ORGANIZACION = 'ladder:sin-organizacion';
export const ROLES = 'ladder:roles';

/** La ruta no requiere token. */
export const Publico = () => SetMetadata(ES_PUBLICO, true);

/** La ruta requiere token pero no el encabezado X-Organizacion-Id. */
export const SinOrganizacion = () => SetMetadata(SIN_ORGANIZACION, true);

/** Solo estos roles de sistema pueden usar la ruta. */
export const Roles = (...roles: RolSistema[]) => SetMetadata(ROLES, roles);

/** Inyecta la sesión en el controlador. */
export const SesionActual = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<{ sesion: Sesion }>().sesion;
});
