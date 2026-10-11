import type { IncomingMessage, ServerResponse } from 'http';

// NestJS → Vercel Serverless bridge.
//
// Vercel's Node.js runtime invokes the default export for every request that
// matches a rewrite in vercel.json. A Nest application is expensive to build
// (DI container + Prisma client), so we create it once per warm function
// instance and reuse it across invocations. We call app.init() (compiles the
// app and opens Prisma) instead of app.listen() because a serverless function
// must NOT bind a TCP port. The underlying Express instance returned by Nest
// is itself a (req, res) handler, so we can delegate directly to it.

type ExpressHandler = (req: IncomingMessage, res: ServerResponse) => unknown;

let expressHandler: ExpressHandler | undefined;

async function getHandler(): Promise<ExpressHandler> {
  if (expressHandler) return expressHandler;

  // Compiled CommonJS output produced by `nest build` (vercel.json buildCommand).
  // Required lazily at runtime so the module is only resolved after the build.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createApp } = require('../apps/api/dist/app');
  const app = await createApp();
  await app.init();
  // Nest's Express adapter is itself a (req, res) handler.
  const handler: ExpressHandler = app.getHttpAdapter().getInstance();
  expressHandler = handler;
  return handler;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const handle = await getHandler();
  return handle(req, res);
}
