import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

/** Errores de PostgreSQL que se traducen a respuestas HTTP comprensibles. */
const ERRORES_PG: Record<string, [number, string]> = {
  '42501': [403, 'Operación no permitida'], // RLS o permisos
  '23505': [409, 'El registro ya existe'],
  '23503': [400, 'Referencia inválida'],
  '22P02': [400, 'Identificador inválido'],
  '23514': [400, 'Los datos no cumplen las reglas'],
};

@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (error instanceof HttpException) {
      const status = error.getStatus();
      const cuerpo = error.getResponse();
      res.status(status).json(typeof cuerpo === 'string' ? { statusCode: status, message: cuerpo } : { statusCode: status, ...cuerpo });
      return;
    }

    const codigo = (error as { code?: string })?.code;
    if (codigo && ERRORES_PG[codigo]) {
      const [status, message] = ERRORES_PG[codigo];
      res.status(status).json({ statusCode: status, message });
      return;
    }

    this.log.error(error instanceof Error ? error.stack ?? error.message : String(error));
    res.status(500).json({ statusCode: 500, message: 'Error interno' });
  }
}
