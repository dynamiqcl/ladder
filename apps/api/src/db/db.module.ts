import { Global, Module } from '@nestjs/common';
import { CONFIG, cargarConfig } from '../config';
import { Db } from './db.service';

@Global()
@Module({
  providers: [{ provide: CONFIG, useFactory: cargarConfig }, Db],
  exports: [CONFIG, Db],
})
export class DbModule {}
