import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { HEADER_ORGANIZACION } from '@ladder/shared';
import { AppModule } from './app.module';
import { cargarConfig } from './config';

async function iniciar() {
  const config = cargarConfig();
  const app = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: config.WEB_ORIGIN.split(',').map((o) => o.trim()),
    allowedHeaders: ['authorization', 'content-type', HEADER_ORGANIZACION],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  app.enableShutdownHooks();

  await app.listen(config.PORT, '0.0.0.0');
  new Logger('Ladder').log(
    `API en http://localhost:${config.PORT}/api (auth=${config.AUTH_PROVIDER}, eventos=${config.EVENTS_PROVIDER}, correo=${config.MAIL_PROVIDER})`,
  );
}

iniciar().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
