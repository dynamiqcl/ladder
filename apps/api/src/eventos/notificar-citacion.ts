import { Inject, Injectable, Logger } from '@nestjs/common';
import { ETIQUETAS, TipoCitacion } from '@ladder/shared';
import { CORREO, Correo } from '../correo/correo';
import { Db } from '../db/db.service';
import { EventoDominio, ManejadorEvento } from './evento';

interface PayloadCitacion {
  citacionId: string;
  tipo: TipoCitacion;
  titulo: string;
  inicio: string;
  lugar: string | null;
  notificar: boolean;
}

const formatoFecha = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'full',
  timeStyle: 'short',
  hour12: false,
  timeZone: 'America/Santiago',
});

/** Al crear una citación, avisa por correo a los voluntarios activos de la compañía. */
@Injectable()
export class NotificarCitacion implements ManejadorEvento {
  readonly tipos = ['citacion.creada'] as const;
  private readonly log = new Logger('NotificarCitacion');

  constructor(
    private readonly db: Db,
    @Inject(CORREO) private readonly correo: Correo,
  ) {}

  async manejar(evento: EventoDominio) {
    const p = evento.payload as unknown as PayloadCitacion;
    if (!p.notificar) return;

    const { compania, destinatarios } = await this.db.conContexto({ organizacionId: evento.organizacionId }, async (c) => {
      const org = await c.query<{ nombre: string }>('SELECT nombre FROM organizaciones WHERE id = $1', [evento.organizacionId]);
      const dest = await c.query<{ email: string; nombres: string }>(
        `SELECT p.email, p.nombres FROM membresias m JOIN personas p ON p.id = m.persona_id
         WHERE m.organizacion_id = $1 AND m.estado = 'activo' AND p.email IS NOT NULL`,
        [evento.organizacionId],
      );
      return { compania: org.rows[0]?.nombre ?? 'tu compañía', destinatarios: dest.rows };
    });

    const cuando = formatoFecha.format(new Date(p.inicio));
    const tipo = ETIQUETAS.tipoCitacion[p.tipo] ?? p.tipo;
    for (const d of destinatarios) {
      await this.correo.enviar({
        para: d.email,
        asunto: `Citación: ${p.titulo}`,
        texto: [
          `Hola ${d.nombres}:`,
          '',
          `${compania} te cita a: ${p.titulo} (${tipo}).`,
          `Cuándo: ${cuando}`,
          p.lugar ? `Dónde: ${p.lugar}` : null,
          '',
          'Si no puedes asistir, avisa a tu oficial para justificar.',
          '— Ladder',
        ]
          .filter((l) => l !== null)
          .join('\n'),
      });
    }
    this.log.log(`Citación "${p.titulo}" notificada a ${destinatarios.length} voluntario(s)`);
  }
}
