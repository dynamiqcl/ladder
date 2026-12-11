/**
 * Vocabulario del dominio bomberil que comparten la API y la web.
 * Los valores coinciden con los tipos ENUM de la base de datos (migrations/).
 */

export const TIPOS_ORGANIZACION = ['cuerpo', 'compania', 'brigada'] as const;
export type TipoOrganizacion = (typeof TIPOS_ORGANIZACION)[number];

/**
 * Rol de sistema: define qué puede hacer la persona dentro de la plataforma.
 * Es distinto del cargo bomberil (Director, Capitán, etc.), que es solo informativo
 * y configurable por cada organización.
 */
export const ROLES_SISTEMA = ['admin', 'oficial', 'voluntario'] as const;
export type RolSistema = (typeof ROLES_SISTEMA)[number];

export const ESTADOS_MEMBRESIA = ['activo', 'honorario', 'suspendido', 'retirado'] as const;
export type EstadoMembresia = (typeof ESTADOS_MEMBRESIA)[number];

export const TIPOS_CITACION = ['academia', 'ejercicio', 'reunion', 'guardia', 'ceremonia', 'otro'] as const;
export type TipoCitacion = (typeof TIPOS_CITACION)[number];

export const ESTADOS_CITACION = ['programada', 'cerrada', 'cancelada'] as const;
export type EstadoCitacion = (typeof ESTADOS_CITACION)[number];

export const ESTADOS_ASISTENCIA = ['presente', 'atrasado', 'justificado', 'ausente'] as const;
export type EstadoAsistencia = (typeof ESTADOS_ASISTENCIA)[number];

/** Estados que cuentan como asistencia efectiva para los porcentajes. */
export const ASISTENCIA_EFECTIVA: readonly EstadoAsistencia[] = ['presente', 'atrasado'];

export const ETIQUETAS = {
  rol: { admin: 'Administrador', oficial: 'Oficial', voluntario: 'Voluntario' } satisfies Record<RolSistema, string>,
  estadoMembresia: {
    activo: 'Activo',
    honorario: 'Honorario',
    suspendido: 'Suspendido',
    retirado: 'Retirado',
  } satisfies Record<EstadoMembresia, string>,
  tipoCitacion: {
    academia: 'Academia',
    ejercicio: 'Ejercicio',
    reunion: 'Reunión',
    guardia: 'Guardia',
    ceremonia: 'Ceremonia',
    otro: 'Otro',
  } satisfies Record<TipoCitacion, string>,
  estadoCitacion: {
    programada: 'Programada',
    cerrada: 'Cerrada',
    cancelada: 'Cancelada',
  } satisfies Record<EstadoCitacion, string>,
  estadoAsistencia: {
    presente: 'Presente',
    atrasado: 'Atrasado',
    justificado: 'Justificado',
    ausente: 'Ausente',
  } satisfies Record<EstadoAsistencia, string>,
} as const;

/** Roles que pueden crear y modificar información de la compañía. */
export const ROLES_GESTION: readonly RolSistema[] = ['admin', 'oficial'];

/** Nombre del encabezado HTTP que indica la organización activa. */
export const HEADER_ORGANIZACION = 'x-organizacion-id';
