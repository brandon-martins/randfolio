import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { createStore } from './store/index.js';

/** Starts the API and shuts it down cleanly on SIGINT or SIGTERM. */
async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const store = await createStore(config);
  const app = createApp({
    store,
    auth: { jwtSecret: config.jwtSecret, secureCookies: config.secureCookies },
  });

  const server = app.listen(config.port, () => {
    console.log(`RandFolio API listening on port ${config.port} with the ${store.kind} store.`);
  });

  const shutdown = (): void => {
    server.close(() => {
      store.close().then(
        () => process.exit(0),
        () => process.exit(1),
      );
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  // A bad environment is an operator mistake, so print the message without a stack trace.
  if (error instanceof ConfigError) console.error(error.message);
  else console.error('The server failed to start.', error);
  process.exit(1);
});
