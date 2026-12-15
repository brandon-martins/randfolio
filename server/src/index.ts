import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { createStore } from './store/index.js';

/** Starts the API and shuts it down cleanly on SIGINT or SIGTERM. */
function main(): void {
  const config = loadConfig(process.env);
  const store = createStore(config);
  const app = createApp({ store });

  const server = app.listen(config.port, () => {
    console.log(`Randfolio API listening on port ${config.port} with the ${store.kind} store.`);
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

try {
  main();
} catch (error) {
  // A bad environment is an operator mistake, so print the message without a stack trace.
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
