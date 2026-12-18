import { randomBytes } from 'node:crypto';
import { z } from 'zod';

/** Settings read from the environment, checked and typed. */
export interface Config {
  /** Port the API listens on. */
  port: number;
  /** True to run on the in-memory store instead of MongoDB. */
  useMockData: boolean;
  /** The MongoDB connection string; always present when mock data is off. */
  mongodbUri: string | undefined;
  /** The secret that signs session tokens. */
  jwtSecret: string;
  /** True in production, where the session cookie is marked Secure. */
  secureCookies: boolean;
}

/** Thrown when the environment is missing something or holds a bad value. */
export class ConfigError extends Error {
  /** Creates a configuration error with a message that names the setting. */
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

// A line such as `JWT_SECRET=` in a .env file means "not set", not "an empty secret".
const blankIsUnset = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.string().optional(),
  // Off unless asked for, so a production deploy never runs on a store that forgets everything.
  USE_MOCK_DATA: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  MONGODB_URI: z.preprocess(
    blankIsUnset,
    z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://')
      .optional(),
  ),
  JWT_SECRET: z.preprocess(
    blankIsUnset,
    z.string().min(32, 'must be at least 32 characters.').optional(),
  ),
});

/** Reads and checks the settings in `env`, throwing a ConfigError that lists every problem. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env);
  const problems = result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  if (!result.success) throw new ConfigError(`Invalid environment. ${problems.join(' ')}`);

  const { PORT, NODE_ENV, USE_MOCK_DATA, MONGODB_URI, JWT_SECRET } = result.data;
  if (!USE_MOCK_DATA) {
    if (!MONGODB_URI) problems.push('MONGODB_URI is required unless USE_MOCK_DATA=true.');
    if (!JWT_SECRET) problems.push('JWT_SECRET is required unless USE_MOCK_DATA=true.');
  }
  if (problems.length > 0) throw new ConfigError(`Invalid environment. ${problems.join(' ')}`);

  return {
    port: PORT,
    useMockData: USE_MOCK_DATA,
    mongodbUri: MONGODB_URI,
    // Mock data dies with the process, so a throwaway secret that does the same is fine.
    jwtSecret: JWT_SECRET ?? randomBytes(48).toString('base64url'),
    secureCookies: NODE_ENV === 'production',
  };
}
