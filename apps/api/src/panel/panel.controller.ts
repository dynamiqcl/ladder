import { Controller, Get, NotFoundException } from '@nestjs/common';
import { PanelInicio } from '@ladder/shared';
import { SesionActual, SesionOrg } from '../auth/sesion';
import { aResumen } from '../citaciones/citaciones.service';
import { Db } from '../db/db.service';

/** Resumen para la pantalla de inicio de la compañía. */
@Controller('panel')
export class PanelController {
  constructor(private readonly db: Db) {}

  @Get()
  panel(@SesionActual() s: SesionOrg): Promise<PanelInicio> {
    return this.db.enOrg(s, async (c) => {
      const org = (
        await c.query(
          `SELECT o.id, o.tipo, o.nombre, o.nombre_corto, padre.nombre AS padre_nombre
           FROM organizaciones o LEFT JOIN organizaciones padre ON padre.id = o.padre_id
           WHERE o.id = app_org_id()`,
        )
      ).rows[0];
      if (!org) throw new NotFoundException('Organización no encontrada');

      const dotacion = (
        await c.query(
          `SELECT count(*) FILTER (WHERE estado = 'activo')::int AS activos, count(*)::int AS total
           FROM membresias WHERE organizacion_id = app_org_id()`,
        )
      ).rows[0];

      const asistencia = (
        await c.query(
          `SELECT round(100.0 * count(*) FILTER (WHERE a.estado IN ('presente', 'atrasado')) / nullif(count(*), 0))::int AS pct,
                  count(DISTINCT c.id)::int AS citaciones
           FROM citaciones c LEFT JOIN asistencias a ON a.citacion_id = c.id
           WHERE c.organizacion_id = app_org_id() AND c.estado = 'cerrada' AND c.obligatoria
             AND c.inicio >= now() - interval '90 days'`,
        )
      ).rows[0];

      const proximas = await c.query(
        `SELECT c.id, c.tipo, c.titulo, c.lugar, c.inicio, c.fin, c.obligatoria, c.estado,
                count(a.id) FILTER (WHERE a.estado = 'presente')::int    AS presente,
                count(a.id) FILTER (WHERE a.estado = 'atrasado')::int    AS atrasado,
                count(a.id) FILTER (WHERE a.estado = 'justificado')::int AS justificado,
                count(a.id) FILTER (WHERE a.estado = 'ausente')::int     AS ausente,
                greatest(0, (SELECT count(*) FROM membresias m
                              WHERE m.organizacion_id = c.organizacion_id AND m.estado = 'activo') - count(a.id))::int AS sin_registro
         FROM citaciones c LEFT JOIN asistencias a ON a.citacion_id = c.id
         WHERE c.organizacion_id = app_org_id() AND c.estado = 'programada'
         GROUP BY c.id ORDER BY c.inicio ASC LIMIT 5`,
      );

      return {
        organizacion: {
          id: org.id,
          tipo: org.tipo,
          nombre: org.nombre,
          nombreCorto: org.nombre_corto,
          padreNombre: org.padre_nombre,
        },
        voluntariosActivos: dotacion.activos,
        voluntariosTotal: dotacion.total,
        proximasCitaciones: proximas.rows.map(aResumen),
        asistenciaPromedio90d: asistencia.pct,
        citacionesUltimos90d: asistencia.citaciones,
      };
    });
  }
}
