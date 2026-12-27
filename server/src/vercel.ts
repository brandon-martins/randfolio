import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { consoleLogger, type Logger } from './logger.js';
import type { RateLimitOptions } from './middleware/rateLimit.js';
import { createStore } from './store/index.js';
import type { Store } from './store/types.js';

/** What the serverless entry needs from its surroundings; tests supply their own. */
export interface HandlerOptions {
  /** The settings, as `process.env` holds them. */
  env?: Record<string, string | undefined>;
  /** Opens the store; tests supply a cheap one. */
  openStore?: typeof createStore;
  /** Where start-up failures are recorded. */
  logger?: Logger;
  /** Overrides the limit on the whole API; tests use a tiny one. */
  rateLimit?: RateLimitOptions;
}

/** A request handler Vercel can call, with a way to let go of the store. */
export type VercelHandler = ((req: IncomingMessage, res: ServerResponse) => Promise<void>) & {
  /** Closes the store, if one was opened. Tests use it; the platform never calls it. */
  close: () => Promise<void>;
};

/**
 * Builds the handler for Vercel. The app and its database connection are made on the first request
 * and kept for every later request this instance serves, so a warm instance does not reconnect.
 * A start-up that fails is not kept, so the next request tries again.
 */
export function createVercelHandler(options: HandlerOptions = {}): VercelHandler {
  const logger = options.logger ?? consoleLogger;
  const openStore = options.openStore ?? createStore;
  let started: Promise<{ app: Express; store: Store }> | null = null;

  const start = async (): Promise<{ app: Express; store: Store }> => {
    const config = loadConfig(options.env ?? process.env);
    const store = await openStore(config);
    const app = createApp({
      store,
      auth: { jwtSecret: config.jwtSecret, secureCookies: config.secureCookies },
      logger,
      ...(options.rateLimit ? { rateLimit: options.rateLimit } : {}),
      // Vercel puts exactly one proxy in front of the function and sets X-Forwarded-For itself.
      trustProxy: 1,
    });
    return { app, store };
  };

  const handler = (async (req, res) => {
    try {
      started ??= start();
      const { app } = await started;
      // Vercel may stop the function once the handler returns, so wait until the response is done.
      await new Promise<void>((resolve) => {
        res.once('close', resolve);
        app(req, res);
      });
    } catch (error) {
      started = null;
      // The cause goes to the log. The visitor learns only that the server is not ready.
      logger.error('The API could not start.', error);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      const message =
        error instanceof ConfigError
          ? 'The server is not configured.'
          : 'The server could not start. Try again shortly.';
      res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message } }));
    }
  }) as VercelHandler;

  handler.close = async () => {
    const pending = started;
    started = null;
    if (pending) await (await pending).store.close();
  };
  return handler;
}

/** The handler Vercel runs, reading its settings from the environment. */
export default createVercelHandler();
