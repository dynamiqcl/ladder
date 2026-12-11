import { Body, Controller, Get, HttpCode, Inject, NotFoundException, Post } from '@nestjs/common';
import { loginSchema, LoginRespuesta, SesionUsuario } from '@ladder/shared';
import { z } from 'zod';
import { ZodPipe } from '../comun/zod.pipe';
import { Db } from '../db/db.service';
import { AuthLocal } from './auth-local';
import { PROVEEDOR_AUTH, ProveedorAuth } from './proveedor-auth';
import { Publico, Sesion, SesionActual, SinOrganizacion } from './sesion';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(PROVEEDOR_AUTH) private readonly auth: ProveedorAuth,
    private readonly db: Db,
  ) {}

  /** Solo existe con AUTH_PROVIDER=local. Con Cognito, la web inicia sesión directo contra Cognito. */
  @Publico()
  @Post('login')
  @HttpCode(200)
  login(@Body(new ZodPipe(loginSchema)) body: z.output<typeof loginSchema>): Promise<LoginRespuesta> {
    if (!(this.auth instanceof AuthLocal)) {
      throw new NotFoundException('El inicio de sesión local está desactivado; usa Amazon Cognito');
    }
    return this.auth.login(body.rut, body.password);
  }

  /** Persona autenticada y organizaciones a las que pertenece. */
  @SinOrganizacion()
  @Get('sesion')
  async sesion(@SesionActual() s: Sesion): Promise<SesionUsuario> {
    return this.db.conContexto({ personaId: s.personaId }, async (c) => {
      const persona = (
        await c.query('SELECT id, rut, nombres, apellidos, email FROM personas WHERE id = app_persona_id()')
      ).rows[0];
      if (!persona) throw new NotFoundException('Persona no encontrada');

      const membresias = await c.query(
        `SELECT m.rol, m.cargo, m.estado,
                o.id, o.tipo, o.nombre, o.nombre_corto, padre.nombre AS padre_nombre
         FROM membresias m
         JOIN organizaciones o ON o.id = m.organizacion_id
         LEFT JOIN organizaciones padre ON padre.id = o.padre_id
         WHERE m.persona_id = app_persona_id() AND m.estado IN ('activo', 'honorario')
         ORDER BY o.nombre`,
      );
      return {
        persona,
        membresias: membresias.rows.map((r) => ({
          organizacion: {
            id: r.id,
            tipo: r.tipo,
            nombre: r.nombre,
            nombreCorto: r.nombre_corto,
            padreNombre: r.padre_nombre,
          },
          rol: r.rol,
          cargo: r.cargo,
          estado: r.estado,
        })),
      };
    });
  }
}
