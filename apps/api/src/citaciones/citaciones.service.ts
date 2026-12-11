import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import {
  CitacionDetalle,
  CitacionResumen,
  crearCitacionSchema,
  ESTADOS_ASISTENCIA,
  EstadoAsistencia,
  FilaAsistencia,
  registrarAsistenciaSchema,
} from '@ladder/shared';
import { SesionOrg } from '../auth/sesion';
import { auditar, emitirEvento } from '../comun/registro';
import { Db } from '../db/db.service';

type CrearCitacion = z.output<typeof crearCitacionSchema>;
type RegistrarAsistencia = z.output<typeof registrarAsistenciaSchema>;
export type Periodo = 'pendientes' | 'historial';

const SELECT_RESUMEN = `
  SELECT c.id, c.tipo, c.titulo, c.lugar, c.inicio, c.fin, c.obligatoria, c.estado,
         count(a.id) FILTER (WHERE a.estado = 'presente')::int    AS presente,
         count(a.id) FILTER (WHERE a.estado = 'atrasado')::int    AS atrasado,
         count(a.id) FILTER (WHERE a.estado = 'justificado')::int AS justificado,
         count(a.id) FILTER (WHERE a.estado = 'ausente')::int     AS ausente,
         greatest(0, (SELECT count(*) FROM membresias m
                       WHERE m.organizacion_id = c.organizacion_id AND m.estado = 'activo') - count(a.id))::int AS sin_registro
  FROM citaciones c
  LEFT JOIN asistencias a ON a.citacion_id = c.id
  WHERE c.organizacion_id = app_org_id()`;

export function aResumen(r: Record<string, any>): CitacionResumen {
  return {
    id: r.id,
    tipo: r.tipo,
    titulo: r.titulo,
    lugar: r.lugar,
    inicio: r.inicio.toISOString(),
    fin: r.fin ? r.fin.toISOString() : null,
    obligatoria: r.obligatoria,
    estado: r.estado,
    conteo: {
      presente: r.presente,
      atrasado: r.atrasado,
      justificado: r.justificado,
      ausente: r.ausente,
      sinRegistro: r.estado === 'programada' ? r.sin_registro : 0,
    },
  };
}

@Injectable()
export class CitacionesService {
  constructor(private readonly db: Db) {}

  listar(s: SesionOrg, periodo: Periodo): Promise<CitacionResumen[]> {
    const filtro = periodo === 'pendientes' ? "c.estado = 'programada'" : "c.estado <> 'programada'";
    const orden = periodo === 'pendientes' ? 'ASC' : 'DESC';
    return this.db.enOrg(s, async (c) => {
      const r = await c.query(`${SELECT_RESUMEN} AND ${filtro} GROUP BY c.id ORDER BY c.inicio ${orden} LIMIT 100`);
      return r.rows.map(aResumen);
    });
  }

  obtener(s: SesionOrg, id: string): Promise<CitacionDetalle> {
    return this.db.enOrg(s, (c) => this.obtenerEn(c, s, id));
  }

  private async obtenerEn(c: PoolClient, s: SesionOrg, id: string): Promise<CitacionDetalle> {
    const cab = await c.query(
      `SELECT c.*, nullif(concat_ws(' ', p.nombres, p.apellidos), '') AS creada_por_nombre
       FROM citaciones c LEFT JOIN personas p ON p.id = c.creada_por
       WHERE c.id = $1 AND c.organizacion_id = app_org_id()`,
      [id],
    );
    const fila = cab.rows[0];
    if (!fila) throw new NotFoundException('Citación no encontrada');

    const lista = await c.query(
      `SELECT p.id AS persona_id, p.rut, p.nombres, p.apellidos, m.cargo, a.estado, a.observacion
       FROM membresias m
       JOIN personas p ON p.id = m.persona_id
       LEFT JOIN asistencias a ON a.citacion_id = $1 AND a.persona_id = m.persona_id
       WHERE m.organizacion_id = app_org_id()
         -- Programada: toda la dotación activa. Cerrada o cancelada: solo quienes quedaron registrados.
         AND (a.id IS NOT NULL OR ($2 AND m.estado = 'activo'))
       ORDER BY p.apellidos, p.nombres`,
      [id, fila.estado === 'programada'],
    );
    let filas: FilaAsistencia[] = lista.rows.map((r) => ({
      personaId: r.persona_id,
      rut: r.rut,
      nombres: r.nombres,
      apellidos: r.apellidos,
      cargo: r.cargo,
      estado: r.estado,
      observacion: r.observacion,
    }));

    const conteo = Object.fromEntries(ESTADOS_ASISTENCIA.map((e) => [e, 0])) as Record<EstadoAsistencia, number>;
    let sinRegistro = 0;
    for (const f of filas) {
      if (f.estado) conteo[f.estado]++;
      else sinRegistro++;
    }

    // Un voluntario ve los totales, pero en la lista solo su propia fila.
    if (s.rol === 'voluntario') filas = filas.filter((f) => f.personaId === s.personaId);

    return {
      id: fila.id,
      tipo: fila.tipo,
      titulo: fila.titulo,
      descripcion: fila.descripcion,
      lugar: fila.lugar,
      inicio: fila.inicio.toISOString(),
      fin: fila.fin ? fila.fin.toISOString() : null,
      obligatoria: fila.obligatoria,
      estado: fila.estado,
      creadaPor: fila.creada_por_nombre,
      conteo: { ...conteo, sinRegistro },
      lista: filas,
    };
  }

  async crear(s: SesionOrg, d: CrearCitacion): Promise<CitacionDetalle> {
    return this.db.enOrg(s, async (c) => {
      const id = (
        await c.query<{ id: string }>(
          `INSERT INTO citaciones (organizacion_id, tipo, titulo, descripcion, lugar, inicio, fin, obligatoria, creada_por)
           VALUES (app_org_id(), $1, $2, $3, $4, $5, $6, $7, app_persona_id()) RETURNING id`,
          [d.tipo, d.titulo, d.descripcion || null, d.lugar || null, d.inicio, d.fin ?? null, d.obligatoria],
        )
      ).rows[0].id;

      await auditar(c, s, 'crear', 'citacion', id, { titulo: d.titulo, inicio: d.inicio });
      await emitirEvento(c, s.organizacionId, 'citacion.creada', {
        citacionId: id,
        tipo: d.tipo,
        titulo: d.titulo,
        inicio: d.inicio,
        lugar: d.lugar || null,
        notificar: d.notificar,
      });
      return this.obtenerEn(c, s, id);
    });
  }

  /** "Pasar lista": registra o corrige asistencia. Con cerrar=true, quien falte queda ausente. */
  async registrarAsistencia(s: SesionOrg, id: string, d: RegistrarAsistencia): Promise<CitacionDetalle> {
    return this.db.enOrg(s, async (c) => {
      const cit = await c.query<{ estado: string }>(
        'SELECT estado FROM citaciones WHERE id = $1 AND organizacion_id = app_org_id() FOR UPDATE',
        [id],
      );
      if (!cit.rows[0]) throw new NotFoundException('Citación no encontrada');
      if (cit.rows[0].estado === 'cancelada') throw new ConflictException('La citación está cancelada');

      const ids = [...new Set(d.registros.map((r) => r.personaId))];
      const validos = await c.query<{ persona_id: string }>(
        'SELECT persona_id FROM membresias WHERE organizacion_id = app_org_id() AND persona_id = ANY($1::uuid[])',
        [ids],
      );
      if (validos.rowCount !== ids.length) {
        throw new BadRequestException('Hay personas que no pertenecen a la compañía');
      }

      await c.query(
        `INSERT INTO asistencias (organizacion_id, citacion_id, persona_id, estado, observacion, registrado_por)
         SELECT app_org_id(), $1, x.persona_id, x.estado::estado_asistencia, nullif(x.observacion, ''), app_persona_id()
         FROM unnest($2::uuid[], $3::text[], $4::text[]) AS x(persona_id, estado, observacion)
         ON CONFLICT (citacion_id, persona_id) DO UPDATE
           SET estado = EXCLUDED.estado, observacion = EXCLUDED.observacion,
               registrado_por = EXCLUDED.registrado_por, registrado_en = now()`,
        [id, d.registros.map((r) => r.personaId), d.registros.map((r) => r.estado), d.registros.map((r) => r.observacion ?? '')],
      );

      if (d.cerrar) {
        await c.query(
          `INSERT INTO asistencias (organizacion_id, citacion_id, persona_id, estado, registrado_por)
           SELECT app_org_id(), $1, m.persona_id, 'ausente', app_persona_id()
           FROM membresias m WHERE m.organizacion_id = app_org_id() AND m.estado = 'activo'
           ON CONFLICT (citacion_id, persona_id) DO NOTHING`,
          [id],
        );
        await c.query("UPDATE citaciones SET estado = 'cerrada' WHERE id = $1", [id]);
      }

      await auditar(c, s, d.cerrar ? 'cerrar_lista' : 'registrar_asistencia', 'citacion', id, { registros: d.registros.length });
      await emitirEvento(c, s.organizacionId, 'asistencia.registrada', {
        citacionId: id,
        registros: d.registros.length,
        cerrada: d.cerrar,
      });
      return this.obtenerEn(c, s, id);
    });
  }

  async cancelar(s: SesionOrg, id: string): Promise<CitacionDetalle> {
    return this.db.enOrg(s, async (c) => {
      const r = await c.query(
        "UPDATE citaciones SET estado = 'cancelada' WHERE id = $1 AND organizacion_id = app_org_id() AND estado = 'programada' RETURNING id",
        [id],
      );
      if (!r.rowCount) throw new ConflictException('Solo se puede cancelar una citación programada');
      await auditar(c, s, 'cancelar', 'citacion', id);
      await emitirEvento(c, s.organizacionId, 'citacion.cancelada', { citacionId: id });
      return this.obtenerEn(c, s, id);
    });
  }
}
