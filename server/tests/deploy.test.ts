import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

interface Rewrite {
  source: string;
  destination: string;
}
interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}
const config = JSON.parse(read('vercel.json')) as {
  buildCommand: string;
  outputDirectory: string;
  rewrites: Rewrite[];
  headers: HeaderRule[];
  functions: Record<string, { includeFiles: string }>;
};

/** The headers sent with every page, as one lookup. */
function pageHeaders(): Record<string, string> {
  const rule = config.headers.find((item) => item.source.includes('(?!api/)'));
  return Object.fromEntries((rule?.headers ?? []).map((item) => [item.key, item.value]));
}

describe('vercel.json', () => {
  it('builds every workspace and serves the client build', () => {
    expect(config.buildCommand).toBe('npm run build');
    expect(config.outputDirectory).toBe('client/dist');
    expect(JSON.parse(read('package.json')).scripts.build).toContain('--workspaces');
  });

  it('sends API paths to the function and every other path to the app, API first', () => {
    expect(config.rewrites).toEqual([
      { source: '/api/(.*)', destination: '/api' },
      { source: '/((?!api/).*)', destination: '/index.html' },
    ]);
    const spa = new RegExp(`^${config.rewrites[1]?.source}$`);
    expect(spa.test('/deals/abc123')).toBe(true);
    expect(spa.test('/api/health')).toBe(false);
  });

  it('ships the compiled server with the function, since dist is not in the repository', () => {
    expect(config.functions['api/index.js']?.includeFiles).toBe('{core,server}/dist/**');
    expect(read('api/index.js')).toContain("from '../server/dist/vercel.js'");
    expect(read('.gitignore')).toMatch(/^dist\/$/m);
  });

  it('allows exactly the inline theme script in the page, by its hash', () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(read('client/index.html'))?.[1];
    expect(script).toBeDefined();
    const hash = createHash('sha256')
      .update(script ?? '')
      .digest('base64');
    expect(pageHeaders()['Content-Security-Policy']).toContain(`'sha256-${hash}'`);
  });

  it('has a policy that allows only this site and no framing, plugins or outside scripts', () => {
    const policy = pageHeaders()['Content-Security-Policy'] ?? '';
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("connect-src 'self'");
    const scripts = /script-src ([^;]*)/.exec(policy)?.[1] ?? '';
    expect(scripts).not.toContain('unsafe-inline');
    expect(scripts).not.toContain('unsafe-eval');
    expect(scripts).not.toMatch(/https?:/);
  });

  it('sends the other security headers with every page', () => {
    const headers = pageHeaders();
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBeDefined();
    expect(headers['Permissions-Policy']).toBeDefined();
    expect(headers['Strict-Transport-Security']).toMatch(/max-age=\d+/);
  });

  it('keeps the long cache for the hashed files in assets only', () => {
    const rule = config.headers.find((item) => item.source === '/assets/(.*)');
    expect(rule?.headers).toEqual([
      { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
    ]);
  });

  it('has a real robots.txt, since the app rewrite would otherwise answer with the page', () => {
    const robots = read('client/public/robots.txt');
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).toMatch(/^Disallow: \/api\/$/m);
    expect(robots).not.toContain('<');
  });
});
