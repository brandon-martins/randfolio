import { Router, type RequestHandler } from 'express';
import type { z } from 'zod';
import { HttpError } from '../errors.js';
import { currentUser } from '../middleware/session.js';
import { idSchema } from '../schemas.js';
import type { NewRecord, OwnedRecord, RecordChanges, Repository } from '../store/types.js';

/** What a record router needs to serve one kind of record. */
export interface RecordRouterOptions<T extends OwnedRecord> {
  /** Where the records are kept. */
  repository: Repository<T>;
  /** Lets only signed-in users through. */
  requireUser: RequestHandler;
  /** Checks the body of a create request. */
  createSchema: z.ZodType<NewRecord<T>>;
  /** Checks the body of a change request. */
  changeSchema: z.ZodType<{ [K in keyof RecordChanges<T>]?: RecordChanges<T>[K] | undefined }>;
  /** How many records one user may have. */
  limit: number;
  /** The record's name in singular and plural, used for JSON keys and messages. */
  names: { singular: string; plural: string };
}

/** Everything about a record except who owns it, which the browser has no use for. */
function toPublic<T extends OwnedRecord>(record: T): Omit<T, 'ownerId'> {
  const copy: Partial<T> = { ...record };
  delete copy.ownerId;
  return copy as Omit<T, 'ownerId'>;
}

/** A malformed id cannot belong to any record, so it is a plain "not found". */
function parseId(value: unknown, singular: string): string {
  const id = idSchema.safeParse(value);
  if (!id.success) throw new HttpError(404, 'NOT_FOUND', `No such ${singular}.`);
  return id.data;
}

/**
 * Builds list, create, read, change and delete routes for one kind of record. Every route is
 * behind sign-in and passes the signed-in user's id to the repository, so a user can only ever
 * reach their own records. A guest's records expire with the guest.
 */
export function createRecordRouter<T extends OwnedRecord>(options: RecordRouterOptions<T>): Router {
  const { repository, names } = options;
  const router = Router();
  router.use(options.requireUser);

  router.get('/', async (_req, res) => {
    const records = await repository.list(currentUser(res).id);
    res.json({ [names.plural]: records.map(toPublic) });
  });

  router.post('/', async (req, res) => {
    const user = currentUser(res);
    // Never `req.body` itself: only what the schema kept goes to the store.
    const data = options.createSchema.parse(req.body);
    // Two requests at the same instant could each pass this check, so the cap can be exceeded by
    // a record or two. That is acceptable for a limit that only guards against abuse.
    if ((await repository.count(user.id)) >= options.limit) {
      throw new HttpError(
        409,
        'LIMIT_REACHED',
        `You can keep up to ${options.limit} ${names.plural}. Delete one to add another.`,
      );
    }
    const record = await repository.create(user.id, data, {
      expiresAt: user.isGuest ? user.expiresAt : null,
    });
    res.status(201).json({ [names.singular]: toPublic(record) });
  });

  router.get('/:id', async (req, res) => {
    const id = parseId(req.params.id, names.singular);
    const record = await repository.findById(currentUser(res).id, id);
    if (!record) throw new HttpError(404, 'NOT_FOUND', `No such ${names.singular}.`);
    res.json({ [names.singular]: toPublic(record) });
  });

  router.patch('/:id', async (req, res) => {
    const id = parseId(req.params.id, names.singular);
    const parsed = options.changeSchema.parse(req.body);
    // Keys the person did not send are absent, but the type cannot say so; drop any undefined.
    const changes = Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => value !== undefined),
    ) as RecordChanges<T>;
    const record = await repository.update(currentUser(res).id, id, changes);
    if (!record) throw new HttpError(404, 'NOT_FOUND', `No such ${names.singular}.`);
    res.json({ [names.singular]: toPublic(record) });
  });

  router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id, names.singular);
    const removed = await repository.remove(currentUser(res).id, id);
    if (!removed) throw new HttpError(404, 'NOT_FOUND', `No such ${names.singular}.`);
    res.status(204).end();
  });

  return router;
}
