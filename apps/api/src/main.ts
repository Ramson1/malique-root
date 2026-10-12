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
    // Deployed Vercel frontends (kept as defaults so production works even if
    // the CORS_ORIGINS env var is not configured on a given deployment).
    'https://malique.vercel.app', // admin
    'https://malique-secretary.vercel.app', // staff/secretary POS portal
    'https://malique-rider.vercel.app', // rider app
    'https://malique-website.vercel.app', // customer web store
  ];
  const extra = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return [...defaults, ...extra];
}

// API bootstrap entry point. This single file both creates the Nest app
// (NestFactory.create) AND binds it (app.listen), which is exactly what
// Vercel's zero-configuration NestJS support looks for: it detects this
// file as the server entrypoint, intercepts app.listen(), and transparently
// turns the whole Nest router into a single Vercel Function serving every
// route. The same file drives local / long-running servers via
// `pnpm --filter @malique/api dev`.
async function bootstrap() {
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

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`Malique Oil & Gas API running on http://localhost:${port}`);
}
bootstrap();
