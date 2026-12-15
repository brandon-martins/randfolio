import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '../src/errors.js';
import { createErrorHandler, notFoundHandler } from '../src/middleware/errorHandler.js';
import { parseDealInputs } from '../src/schemas.js';

const validDeal = {
  purchasePrice: 1_500_000,
  deposit: 150_000,
  interestRate: 10.75,
  termYears: 20,
  monthlyRent: 12_000,
  monthlyCosts: 2_500,
  otherBuyingCosts: 0,
};

/** A small app that wires the real error handling to routes that fail in each way. */
function testApp(error = vi.fn()) {
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.post('/deal', (req, res) => {
    res.json(parseDealInputs(req.body));
  });
  app.get('/http-error', () => {
    throw new HttpError(409, 'BAD_REQUEST', 'Already exists.');
  });
  app.get('/async-failure', async () => {
    await Promise.resolve();
    throw new Error('secret database password is hunter2');
  });
  app.use(notFoundHandler);
  app.use(createErrorHandler({ error }));
  return app;
}

describe('error handling', () => {
  it('returns a valid body unchanged', async () => {
    const res = await request(testApp()).post('/deal').send(validDeal);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(validDeal);
  });

  it('maps a validation failure to 400 with the field path', async () => {
    const res = await request(testApp())
      .post('/deal')
      .send({ ...validDeal, deposit: 2_000_000 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details).toEqual([
      { path: 'deposit', message: 'Deposit cannot exceed the price.' },
    ]);
  });

  it('rejects a field the schema does not know', async () => {
    const res = await request(testApp())
      .post('/deal')
      .send({ ...validDeal, ownerId: 'someone-else' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects a body that is not JSON content', async () => {
    const res = await request(testApp()).post('/deal').type('text/plain').send('hello');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('maps malformed JSON to 400 INVALID_JSON', async () => {
    const res = await request(testApp())
      .post('/deal')
      .type('application/json')
      .send('{"purchasePrice": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('maps an oversized body to 413', async () => {
    const res = await request(testApp())
      .post('/deal')
      .send({ ...validDeal, padding: 'x'.repeat(2_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('keeps the status and code of an HttpError', async () => {
    const res = await request(testApp()).get('/http-error');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'BAD_REQUEST', message: 'Already exists.' } });
  });

  it('hides the cause of an unexpected failure and logs it', async () => {
    const error = vi.fn();
    const res = await request(testApp(error)).get('/async-failure');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
    expect(error).toHaveBeenCalledOnce();
  });

  it('does not log client mistakes', async () => {
    const error = vi.fn();
    await request(testApp(error)).post('/deal').send({});
    await request(testApp(error)).get('/missing');
    expect(error).not.toHaveBeenCalled();
  });
});
