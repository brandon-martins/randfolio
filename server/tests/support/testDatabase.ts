import { randomUUID } from 'node:crypto';

/** The longest database name Atlas accepts, in bytes. A local MongoDB allows more. */
export const ATLAS_DATABASE_NAME_LIMIT = 38;

/** A short name no other run will use, so reruns and parallel files never clash. */
export function testDatabaseName(): string {
  return `rf-test-${randomUUID().replaceAll('-', '').slice(0, 12)}`;
}

/** Points the address at a database of its own, whatever database the address named. */
export function uniqueDatabaseUri(address: string): string {
  if (!address) return address;
  const url = new URL(address);
  url.pathname = `/${testDatabaseName()}`;
  return url.toString();
}
