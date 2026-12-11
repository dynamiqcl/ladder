import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import {
  CitacionDetalle,
  CitacionResumen,
  crearCitacionSchema,
  registrarAsistenciaSchema,
  ROLES_GESTION,
} from '@ladder/shared';
import { Roles, SesionActual, SesionOrg } from '../auth/sesion';
import { ZodPipe } from '../comun/zod.pipe';
import { CitacionesService, Periodo } from './citaciones.service';

@Controller('citaciones')
export class CitacionesController {
  constructor(private readonly servicio: CitacionesService) {}

  @Get()
  listar(@SesionActual() s: SesionOrg, @Query('periodo') periodo?: string): Promise<CitacionResumen[]> {
    const p: Periodo = periodo === 'historial' ? 'historial' : 'pendientes';
    return this.servicio.listar(s, p);
  }

  @Get(':id')
  obtener(@SesionActual() s: SesionOrg, @Param('id', ParseUUIDPipe) id: string): Promise<CitacionDetalle> {
    return this.servicio.obtener(s, id);
  }

  @Post()
  @Roles(...ROLES_GESTION)
  crear(
    @SesionActual() s: SesionOrg,
    @Body(new ZodPipe(crearCitacionSchema)) body: z.output<typeof crearCitacionSchema>,
  ): Promise<CitacionDetalle> {
    return this.servicio.crear(s, body);
  }

  @Put(':id/asistencia')
  @Roles(...ROLES_GESTION)
  registrarAsistencia(
    @SesionActual() s: SesionOrg,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(registrarAsistenciaSchema)) body: z.output<typeof registrarAsistenciaSchema>,
  ): Promise<CitacionDetalle> {
    return this.servicio.registrarAsistencia(s, id, body);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  @Roles(...ROLES_GESTION)
  cancelar(@SesionActual() s: SesionOrg, @Param('id', ParseUUIDPipe) id: string): Promise<CitacionDetalle> {
    return this.servicio.cancelar(s, id);
  }
}
