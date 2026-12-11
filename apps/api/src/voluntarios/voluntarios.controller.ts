import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { actualizarMembresiaSchema, crearVoluntarioSchema, ROLES_GESTION, Voluntario } from '@ladder/shared';
import { Roles, SesionActual, SesionOrg } from '../auth/sesion';
import { ZodPipe } from '../comun/zod.pipe';
import { VoluntariosService } from './voluntarios.service';

/** Nómina de la compañía. Solo oficiales y administradores (contiene datos personales). */
@Controller('voluntarios')
@Roles(...ROLES_GESTION)
export class VoluntariosController {
  constructor(private readonly servicio: VoluntariosService) {}

  @Get()
  listar(@SesionActual() s: SesionOrg): Promise<Voluntario[]> {
    return this.servicio.listar(s);
  }

  @Get(':personaId')
  obtener(@SesionActual() s: SesionOrg, @Param('personaId', ParseUUIDPipe) personaId: string): Promise<Voluntario> {
    return this.servicio.obtener(s, personaId);
  }

  @Post()
  crear(
    @SesionActual() s: SesionOrg,
    @Body(new ZodPipe(crearVoluntarioSchema)) body: z.output<typeof crearVoluntarioSchema>,
  ): Promise<Voluntario> {
    return this.servicio.crear(s, body);
  }

  @Patch(':personaId/membresia')
  actualizar(
    @SesionActual() s: SesionOrg,
    @Param('personaId', ParseUUIDPipe) personaId: string,
    @Body(new ZodPipe(actualizarMembresiaSchema)) body: z.output<typeof actualizarMembresiaSchema>,
  ): Promise<Voluntario> {
    return this.servicio.actualizar(s, personaId, body);
  }
}
