import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Publico } from './auth/sesion';
import { Db } from './db/db.service';

/** Usado por el health check del Application Load Balancer en AWS. */
@Controller('salud')
export class SaludController {
  constructor(private readonly db: Db) {}

  @Publico()
  @Get()
  async salud() {
    try {
      await this.db.pool.query('SELECT 1');
      return { estado: 'ok', hora: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException({ estado: 'sin base de datos' });
    }
  }
}
