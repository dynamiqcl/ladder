import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { Logger } from '@nestjs/common';
import { Config } from '../config';
import { EventoDominio, ManejadorEvento, PublicadorEventos } from './evento';

/** Desarrollo local: entrega el evento directo a los manejadores registrados. */
export class PublicadorLocal implements PublicadorEventos {
  private readonly log = new Logger('EventosLocal');
  constructor(private readonly manejadores: ManejadorEvento[]) {}

  async publicar(evento: EventoDominio) {
    const interesados = this.manejadores.filter((m) => m.tipos.includes(evento.tipo));
    this.log.log(`${evento.tipo} → ${interesados.length} manejador(es)`);
    for (const m of interesados) await m.manejar(evento);
  }
}

/** AWS: publica en un bus de Amazon EventBridge. Las Lambdas se suscriben por tipo. */
export class PublicadorEventBridge implements PublicadorEventos {
  private readonly cliente: EventBridgeClient;
  constructor(private readonly config: Config) {
    this.cliente = new EventBridgeClient({ region: config.AWS_REGION });
  }

  async publicar(evento: EventoDominio) {
    const r = await this.cliente.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: this.config.EVENT_BUS_NAME,
            Source: 'cl.ladder.api',
            DetailType: evento.tipo,
            Detail: JSON.stringify(evento),
          },
        ],
      }),
    );
    if (r.FailedEntryCount) {
      throw new Error(`EventBridge rechazó el evento: ${r.Entries?.[0]?.ErrorMessage ?? 'sin detalle'}`);
    }
  }
}
