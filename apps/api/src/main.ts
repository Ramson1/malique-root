import { createApp } from './app';

// API bootstrap entry point for local / long-running server use.
// The Vercel serverless deployment reuses createApp() from ./app instead of
// calling listen() (see api/index.ts at the repository root).
async function bootstrap() {
  const app = await createApp();

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`Malique Oil & Gas API running on http://localhost:${port}`);
}
bootstrap();
