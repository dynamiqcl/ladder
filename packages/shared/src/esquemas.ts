import { z } from 'zod';
import {
  ESTADOS_ASISTENCIA,
  ESTADOS_MEMBRESIA,
  ROLES_SISTEMA,
  TIPOS_CITACION,
} from './dominio';
import { normalizarRut, validarRut } from './rut';

/** RUT validado y normalizado a "12345678-5". */
export const rutSchema = z
  .string()
  .trim()
  .refine(validarRut, { error: 'RUT inválido' })
  .transform(normalizarRut);

const textoOpcional = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => (v ? v : undefined));

export const loginSchema = z.object({
  rut: rutSchema,
  password: z.string().min(1, 'Ingresa tu contraseña'),
});
export type LoginInput = z.input<typeof loginSchema>;

export const crearVoluntarioSchema = z.object({
  rut: rutSchema,
  nombres: z.string().trim().min(1, 'Requerido').max(100),
  apellidos: z.string().trim().min(1, 'Requerido').max(100),
  email: z
    .string()
    .trim()
    .email('Correo inválido')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  telefono: textoOpcional,
  fechaNacimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  numeroRegistro: textoOpcional,
  cargo: textoOpcional,
  rol: z.enum(ROLES_SISTEMA).default('voluntario'),
  fechaIngreso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD'),
});
export type CrearVoluntarioInput = z.input<typeof crearVoluntarioSchema>;

export const actualizarMembresiaSchema = z
  .object({
    cargo: z.string().trim().max(100).nullable().optional(),
    rol: z.enum(ROLES_SISTEMA).optional(),
    estado: z.enum(ESTADOS_MEMBRESIA).optional(),
    numeroRegistro: z.string().trim().max(50).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Nada que actualizar' });
export type ActualizarMembresiaInput = z.input<typeof actualizarMembresiaSchema>;

export const crearCitacionSchema = z
  .object({
    tipo: z.enum(TIPOS_CITACION),
    titulo: z.string().trim().min(3, 'Mínimo 3 caracteres').max(150),
    descripcion: z.string().trim().max(2000).optional(),
    lugar: z.string().trim().max(200).optional(),
    inicio: z.string().datetime({ offset: true, error: 'Fecha y hora inválidas' }),
    fin: z.string().datetime({ offset: true, error: 'Fecha y hora inválidas' }).optional(),
    obligatoria: z.boolean().default(true),
    notificar: z.boolean().default(true),
  })
  .refine((v) => !v.fin || new Date(v.fin) > new Date(v.inicio), {
    error: 'El término debe ser posterior al inicio',
    path: ['fin'],
  });
export type CrearCitacionInput = z.input<typeof crearCitacionSchema>;

export const registrarAsistenciaSchema = z.object({
  registros: z
    .array(
      z.object({
        personaId: z.uuid(),
        estado: z.enum(ESTADOS_ASISTENCIA),
        observacion: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(500),
  cerrar: z.boolean().default(false),
});
export type RegistrarAsistenciaInput = z.input<typeof registrarAsistenciaSchema>;
