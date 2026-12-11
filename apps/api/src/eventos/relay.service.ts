import { Inject, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { CONFIG, Config } from '../config';
import { Db } from '../db/db.service';
import { PUBLICADOR_EVENTOS, PublicadorEventos } from './evento';

interface FilaEvento {
  id: string;
  tipo: string;
  organizacion_id: string;
  payload: Record<string, unknown>;
  creado_en: Date;
}

/**
 * Relay del outbox: cada pocos segundos toma eventos pendientes y los publica.
 * Si la publicación falla, el evento queda pendiente y se reintenta (máx. 5).
 * Con EVENTS_RELAY_INTERVAL_MS=0 se desactiva (p. ej. si el relay corre aparte).
 */
@Injectable()
export class RelayEventos implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('RelayEventos');
  private temporizador?: NodeJS.Timeout;
  private ocupado = false;

  constructor(
    private readonly db: Db,
    @Inject(PUBLICADOR_EVENTOS) private readonly publicador: PublicadorEventos,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onApplicationBootstrap() {
    const intervalo = this.config.EVENTS_RELAY_INTERVAL_MS;
    if (intervalo > 0) this.temporizador = setInterval(() => void this.procesar(), intervalo);
  }

  onApplicationShutdown() {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  /** Procesa un lote. Público para poder llamarlo en pruebas. */
  async procesar(): Promise<number> {
    if (this.ocupado) return 0;
    this.ocupado = true;
    try {
      return await this.db.conContexto({}, async (c) => {
        const { rows } = await c.query<FilaEvento>('SELECT * FROM eventos_tomar_pendientes($1)', [20]);
        for (const fila of rows) {
          try {
            await this.publicador.publicar({
              id: fila.id,
              tipo: fila.tipo,
              organizacionId: fila.organizacion_id,
              payload: fila.payload,
              creadoEn: fila.creado_en.toISOString(),
            });
            await c.query('SELECT eventos_marcar($1, NULL)', [fila.id]);
          } catch (e) {
            const mensaje = e instanceof Error ? e.message : String(e);
            this.log.warn(`Falló ${fila.tipo} (${fila.id}): ${mensaje}`);
            await c.query('SELECT eventos_marcar($1, $2)', [fila.id, mensaje.slice(0, 500)]);
          }
        }
        return rows.length;
      });
    } catch (e) {
      this.log.error(`Error en el relay: ${e instanceof Error ? e.message : String(e)}`);
      return 0;
    } finally {
      this.ocupado = false;
    }
  }
}
