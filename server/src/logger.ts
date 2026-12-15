/** The only logging the server needs: unexpected failures. */
export interface Logger {
  /** Records an unexpected failure with its cause. */
  error: (message: string, cause?: unknown) => void;
}

/** Writes to the console; the default outside tests. */
export const consoleLogger: Logger = {
  error: (message, cause) => {
    if (cause === undefined) console.error(message);
    else console.error(message, cause);
  },
};

/** Discards everything; used by tests that expect failures. */
export const silentLogger: Logger = {
  error: () => {},
};
