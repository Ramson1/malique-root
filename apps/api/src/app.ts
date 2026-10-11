import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

// Origins allowed to call the API with credentials. Local-dev defaults are
// always included; production frontends are supplied through the
// CORS_ORIGINS env var (comma-separated) so deployments work without a code
// change (e.g. https://malique.vercel.app,https://api-admin.vercel.app).
function resolveCorsOrigins(): string[] {
  const defaults = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:3003',
  ];
  const extra = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return [...defaults, ...extra];
}

// Creates and configures the Nest application instance WITHOUT binding a TCP
// port. main.ts calls app.listen() for local / long-running server use; the
// Vercel handler calls app.init() and reuses the underlying Express instance,
// which already conforms to the (req, res) serverless signature.
export async function createApp() {
  const app = await NestFactory.create(AppModule);

  // CORS
  app.enableCors({
    origin: resolveCorsOrigins(),
    credentials: true,
  });

  // Cookie parser
  app.use(cookieParser());

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  return app;
}
