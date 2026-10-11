import { createApp } from './app';

// API bootstrap entry point. Vercel's zero-configuration NestJS support
// detects this file (apps/api/src/main.ts) as the server entrypoint, runs
// `app.listen()` and transparently turns the whole Nest router into a single
// Vercel Function that serves every route. The same file is used for local /
// long-running servers (`pnpm --filter @malique/api dev`).
async function bootstrap() {
  const app = await createApp();

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`Malique Oil & Gas API running on http://localhost:${port}`);
}
bootstrap();
