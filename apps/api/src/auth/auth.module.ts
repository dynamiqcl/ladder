import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CONFIG, Config } from '../config';
import { Db } from '../db/db.service';
import { AuthCognito } from './auth-cognito';
import { AuthController } from './auth.controller';
import { AuthLocal } from './auth-local';
import { GuardiaSesion } from './guardia-sesion';
import { PROVEEDOR_AUTH } from './proveedor-auth';

@Module({
  controllers: [AuthController],
  providers: [
    {
      provide: PROVEEDOR_AUTH,
      inject: [CONFIG, Db],
      useFactory: (config: Config, db: Db) =>
        config.AUTH_PROVIDER === 'cognito' ? new AuthCognito(config, db) : new AuthLocal(config, db),
    },
    { provide: APP_GUARD, useClass: GuardiaSesion },
  ],
})
export class AuthModule {}
