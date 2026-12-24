import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { authenticate } from '../../middleware/auth';
import { User } from '../../models';
import { hashPassword } from '../../utils/auth';
import { generateJWT } from '../../utils/jwt';

let mongo: MongoMemoryServer;
let userId: string;

const app = express();
app.get('/protected', authenticate, (_req, res) =>
  res.status(200).json({ ok: true }),
);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const user = await User.create({
    firstname: 'Juan',
    lastname: 'Gomez',
    email: 'auth@test.com',
    password: await hashPassword('MiPassword123!'),
  });
  userId = user._id.toString();
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
}, 30_000);

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('authenticate middleware', () => {
  it('returns 401 when the Authorization header is missing', async () => {
    const res = await request(app).get('/protected');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ msg: 'Not authorized.' });
  });

  it.each(['Basic abc123', 'Bearer', 'Bearer '])(
    'returns 401 for an invalid header/scheme %j',
    async (header) => {
      const res = await request(app)
        .get('/protected')
        .set('Authorization', header);

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ msg: 'Invalid token.' });
    },
  );

  it.each([
    ['malformed token', 'not-a-jwt'],
    ['wrong secret', jwt.sign({ id: userId }, 'otro-secreto')],
    [
      'expired token',
      jwt.sign({ id: userId }, process.env.JWT_SECRET!, { expiresIn: '-1s' }),
    ],
    ['payload without id', jwt.sign({ foo: 'bar' }, process.env.JWT_SECRET!)],
    ['non-ObjectId id', generateJWT('not-an-objectid')],
    ['deleted user', generateJWT(new Types.ObjectId().toString())],
  ])('returns 401 without leaking internals for %s', async (_label, token) => {
    const res = await request(app).get('/protected').set(bearer(token));

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ msg: 'Invalid token.' });
  });

  it('calls next() with a valid token', async () => {
    const res = await request(app)
      .get('/protected')
      .set(bearer(generateJWT(userId)));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
