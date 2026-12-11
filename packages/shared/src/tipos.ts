import type {
  EstadoAsistencia,
  EstadoCitacion,
  EstadoMembresia,
  RolSistema,
  TipoCitacion,
  TipoOrganizacion,
} from './dominio';

/** Respuestas de la API. Las fechas viajan como strings ISO 8601. */

export interface OrganizacionResumen {
  id: string;
  tipo: TipoOrganizacion;
  nombre: string;
  nombreCorto: string | null;
  padreNombre: string | null;
}

export interface MiMembresia {
  organizacion: OrganizacionResumen;
  rol: RolSistema;
  cargo: string | null;
  estado: EstadoMembresia;
}

export interface SesionUsuario {
  persona: { id: string; rut: string; nombres: string; apellidos: string; email: string | null };
  membresias: MiMembresia[];
}

export interface LoginRespuesta {
  token: string;
  expiraEn: string;
}

export interface Voluntario {
  personaId: string;
  membresiaId: string;
  rut: string;
  nombres: string;
  apellidos: string;
  email: string | null;
  telefono: string | null;
  cargo: string | null;
  rol: RolSistema;
  estado: EstadoMembresia;
  numeroRegistro: string | null;
  fechaIngreso: string;
  asistenciaPct90d: number | null;
}

export interface CitacionResumen {
  id: string;
  tipo: TipoCitacion;
  titulo: string;
  lugar: string | null;
  inicio: string;
  fin: string | null;
  obligatoria: boolean;
  estado: EstadoCitacion;
  conteo: Record<EstadoAsistencia, number> & { sinRegistro: number };
}

export interface FilaAsistencia {
  personaId: string;
  rut: string;
  nombres: string;
  apellidos: string;
  cargo: string | null;
  estado: EstadoAsistencia | null;
  observacion: string | null;
}

export interface CitacionDetalle extends CitacionResumen {
  descripcion: string | null;
  creadaPor: string | null;
  lista: FilaAsistencia[];
}

export interface PanelInicio {
  organizacion: OrganizacionResumen;
  voluntariosActivos: number;
  voluntariosTotal: number;
  proximasCitaciones: CitacionResumen[];
  asistenciaPromedio90d: number | null;
  citacionesUltimos90d: number;
}

export interface ErrorApi {
  statusCode: number;
  message: string;
  detalles?: unknown;
}
