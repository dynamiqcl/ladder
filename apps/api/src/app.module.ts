import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { CitacionesController } from './citaciones/citaciones.controller';
import { CitacionesService } from './citaciones/citaciones.service';
import { FiltroErrores } from './comun/filtro-errores';
import { DbModule } from './db/db.module';
import { EventosModule } from './eventos/eventos.module';
import { PanelController } from './panel/panel.controller';
import { SaludController } from './salud.controller';
import { VoluntariosController } from './voluntarios/voluntarios.controller';
import { VoluntariosService } from './voluntarios/voluntarios.service';

/**
 * Monolito modular: cada carpeta es un módulo de negocio que comparte la base
 * de datos pero no las tablas de los demás. Si algún día un módulo necesita
 * escalar aparte, se puede extraer sin reescribir el resto.
 */
@Module({
  imports: [DbModule, AuthModule, EventosModule],
  controllers: [SaludController, PanelController, VoluntariosController, CitacionesController],
  providers: [VoluntariosService, CitacionesService, { provide: APP_FILTER, useClass: FiltroErrores }],
})
export class AppModule {}
