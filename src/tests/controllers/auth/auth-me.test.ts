import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../../server';
import { User } from '../../../models';
import { hashPassword } from '../../../utils/auth';
import { generateJWT } from '../../../utils/jwt';

let mongo: MongoMemoryServer;
let userId: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const user = await User.create({
    firstname: 'Juan',
    lastname: 'Gomez',
    email: 'me@test.com',
    password: await hashPassword('MiPassword123!'),
  });
  userId = user._id.toString();
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
}, 30_000);

describe('GET /api/auth/me', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ msg: 'Not authorized.' });
  });

  it('returns 401 with an invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-jwt');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ msg: 'Invalid token.' });
  });

  it('returns the current user without the password hash', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${generateJWT(userId)}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      _id: userId,
      firstname: 'Juan',
      lastname: 'Gomez',
      email: 'me@test.com',
    });
    expect(res.body).not.toHaveProperty('password');
  });
});
