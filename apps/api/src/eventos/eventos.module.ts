import { Module } from '@nestjs/common';
import { CONFIG, Config } from '../config';
import { CORREO, crearCorreo } from '../correo/correo';
import { MANEJADORES_EVENTOS, ManejadorEvento, PUBLICADOR_EVENTOS } from './evento';
import { NotificarCitacion } from './notificar-citacion';
import { PublicadorEventBridge, PublicadorLocal } from './publicadores';
import { RelayEventos } from './relay.service';

@Module({
  providers: [
    { provide: CORREO, inject: [CONFIG], useFactory: crearCorreo },
    NotificarCitacion,
    {
      provide: MANEJADORES_EVENTOS,
      inject: [NotificarCitacion],
      useFactory: (...manejadores: ManejadorEvento[]) => manejadores,
    },
    {
      provide: PUBLICADOR_EVENTOS,
      inject: [CONFIG, MANEJADORES_EVENTOS],
      useFactory: (config: Config, manejadores: ManejadorEvento[]) =>
        config.EVENTS_PROVIDER === 'eventbridge' ? new PublicadorEventBridge(config) : new PublicadorLocal(manejadores),
    },
    RelayEventos,
  ],
  exports: [RelayEventos],
})
export class EventosModule {}
