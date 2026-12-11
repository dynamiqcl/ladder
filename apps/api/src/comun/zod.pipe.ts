import { BadRequestException, PipeTransform } from '@nestjs/common';
import type { z, ZodType } from 'zod';

/** Valida el cuerpo de la petición con los esquemas compartidos (@ladder/shared). */
export class ZodPipe<T extends ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly esquema: T) {}

  transform(valor: unknown): z.output<T> {
    const r = this.esquema.safeParse(valor);
    if (!r.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: r.error.issues[0]?.message ?? 'Datos inválidos',
        detalles: r.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
      });
    }
    return r.data;
  }
}
