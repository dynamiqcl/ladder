import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { actualizarMembresiaSchema, crearVoluntarioSchema, Voluntario } from '@ladder/shared';
import { SesionOrg } from '../auth/sesion';
import { auditar, emitirEvento } from '../comun/registro';
import { Db } from '../db/db.service';

type CrearVoluntario = z.output<typeof crearVoluntarioSchema>;
type ActualizarMembresia = z.output<typeof actualizarMembresiaSchema>;

// Nota: el filtro explícito por organización es necesario además de RLS, porque
// la política de membresías también deja ver las membresías propias en otras compañías.
const SELECT_VOLUNTARIO = `
  SELECT m.id AS membresia_id, p.id AS persona_id, p.rut, p.nombres, p.apellidos, p.email, p.telefono,
         m.cargo, m.rol, m.estado, m.numero_registro, m.fecha_ingreso,
         (SELECT round(100.0 * count(*) FILTER (WHERE a.estado IN ('presente', 'atrasado')) / nullif(count(*), 0))::int
            FROM asistencias a JOIN citaciones c ON c.id = a.citacion_id
           WHERE a.persona_id = p.id AND a.organizacion_id = m.organizacion_id
             AND c.estado = 'cerrada' AND c.obligatoria AND c.inicio >= now() - interval '90 days'
         ) AS asistencia_pct
  FROM membresias m
  JOIN personas p ON p.id = m.persona_id
  WHERE m.organizacion_id = app_org_id()`;

function aVoluntario(r: Record<string, any>): Voluntario {
  return {
    personaId: r.persona_id,
    membresiaId: r.membresia_id,
    rut: r.rut,
    nombres: r.nombres,
    apellidos: r.apellidos,
    email: r.email,
    telefono: r.telefono,
    cargo: r.cargo,
    rol: r.rol,
    estado: r.estado,
    numeroRegistro: r.numero_registro,
    fechaIngreso: r.fecha_ingreso,
    asistenciaPct90d: r.asistencia_pct,
  };
}

@Injectable()
export class VoluntariosService {
  constructor(private readonly db: Db) {}

  listar(s: SesionOrg): Promise<Voluntario[]> {
    return this.db.enOrg(s, async (c) => {
      const r = await c.query(`${SELECT_VOLUNTARIO}
        ORDER BY CASE m.estado WHEN 'activo' THEN 0 WHEN 'honorario' THEN 1 ELSE 2 END, p.apellidos, p.nombres`);
      return r.rows.map(aVoluntario);
    });
  }

  obtener(s: SesionOrg, personaId: string): Promise<Voluntario> {
    return this.db.enOrg(s, (c) => this.obtenerEn(c, personaId));
  }

  private async obtenerEn(c: PoolClient, personaId: string): Promise<Voluntario> {
    const r = await c.query(`${SELECT_VOLUNTARIO} AND p.id = $1`, [personaId]);
    if (!r.rows[0]) throw new NotFoundException('Voluntario no encontrado');
    return aVoluntario(r.rows[0]);
  }

  async crear(s: SesionOrg, d: CrearVoluntario): Promise<Voluntario> {
    if (d.rol === 'admin' && s.rol !== 'admin') {
      throw new ForbiddenException('Solo un administrador puede crear otros administradores');
    }
    return this.db.enOrg(s, async (c) => {
      const personaId = (
        await c.query<{ id: string }>('SELECT persona_registrar($1, $2, $3, $4, $5, $6) AS id', [
          d.rut,
          d.nombres,
          d.apellidos,
          d.email ?? null,
          d.telefono ?? null,
          d.fechaNacimiento ?? null,
        ])
      ).rows[0].id;

      const yaEsta = await c.query('SELECT 1 FROM membresias WHERE organizacion_id = app_org_id() AND persona_id = $1', [personaId]);
      if (yaEsta.rowCount) throw new ConflictException('Esta persona ya está registrada en la compañía');

      const membresiaId = (
        await c.query<{ id: string }>(
          `INSERT INTO membresias (organizacion_id, persona_id, rol, cargo, numero_registro, fecha_ingreso)
           VALUES (app_org_id(), $1, $2, $3, $4, $5) RETURNING id`,
          [personaId, d.rol, d.cargo ?? null, d.numeroRegistro ?? null, d.fechaIngreso],
        )
      ).rows[0].id;

      await auditar(c, s, 'crear', 'membresia', membresiaId, { personaId, rol: d.rol });
      await emitirEvento(c, s.organizacionId, 'voluntario.incorporado', { personaId, membresiaId });
      return this.obtenerEn(c, personaId);
    });
  }

  async actualizar(s: SesionOrg, personaId: string, d: ActualizarMembresia): Promise<Voluntario> {
    if (d.rol === 'admin' && s.rol !== 'admin') {
      throw new ForbiddenException('Solo un administrador puede asignar el rol de administrador');
    }
    if (personaId === s.personaId && d.rol && d.rol !== s.rol) {
      throw new ForbiddenException('No puedes cambiar tu propio rol');
    }

    const campos: string[] = [];
    const valores: unknown[] = [personaId];
    const agregar = (columna: string, valor: unknown) => {
      valores.push(valor);
      campos.push(`${columna} = $${valores.length}`);
    };
    if (d.cargo !== undefined) agregar('cargo', d.cargo || null);
    if (d.rol !== undefined) agregar('rol', d.rol);
    if (d.numeroRegistro !== undefined) agregar('numero_registro', d.numeroRegistro || null);
    if (d.estado !== undefined) {
      agregar('estado', d.estado);
      campos.push(`fecha_salida = ${d.estado === 'retirado' ? 'current_date' : 'NULL'}`);
    }

    return this.db.enOrg(s, async (c) => {
      const actual = await c.query<{ id: string; rol: string }>(
        'SELECT id, rol FROM membresias WHERE organizacion_id = app_org_id() AND persona_id = $1 FOR UPDATE',
        [personaId],
      );
      if (!actual.rows[0]) throw new NotFoundException('Voluntario no encontrado');
      if (actual.rows[0].rol === 'admin' && s.rol !== 'admin') {
        throw new ForbiddenException('Solo un administrador puede modificar a otro administrador');
      }

      await c.query(
        `UPDATE membresias SET ${campos.join(', ')} WHERE organizacion_id = app_org_id() AND persona_id = $1`,
        valores,
      );
      await auditar(c, s, 'actualizar', 'membresia', actual.rows[0].id, { cambios: d });
      return this.obtenerEn(c, personaId);
    });
  }
}
