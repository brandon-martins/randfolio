import { z } from 'zod';

/** Settings read from the environment, checked and typed. */
export interface Config {
  /** Port the API listens on. */
  port: number;
  /** True to run on the in-memory store instead of MongoDB. */
  useMockData: boolean;
}

/** Thrown when the environment is missing something or holds a bad value. */
export class ConfigError extends Error {
  /** Creates a configuration error with a message that names the setting. */
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  // Off unless asked for, so a production deploy never runs on a store that forgets everything.
  USE_MOCK_DATA: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

/** Reads and checks the settings in `env`, throwing a ConfigError that lists every problem. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new ConfigError(`Invalid environment. ${problems.join(' ')}`);
  }
  return { port: result.data.PORT, useMockData: result.data.USE_MOCK_DATA };
}
