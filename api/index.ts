import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp, type EvoAppRuntime } from '../server.ts';

let runtimePromise: Promise<EvoAppRuntime> | undefined;

/** Adaptador Node/Vercel: reutiliza exactamente las rutas y guards de `server.ts`. */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  process.env.NODE_ENV ||= 'production';
  runtimePromise ||= createApp();
  try {
    const { app } = await runtimePromise;
    app(req, res);
  } catch (error) {
    runtimePromise = undefined;
    console.error('[SERVERLESS_INIT_ERROR]', error instanceof Error ? error.message : String(error));
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: 'SERVICE_INITIALIZATION_FAILED' }));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}
