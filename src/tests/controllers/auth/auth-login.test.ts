import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../../server';
import { User } from '../../../models';
import { decodedJWT } from '../../../utils/jwt';
import { hashPassword } from '../../../utils/auth';

let mongo: MongoMemoryServer;

const credentials = {
  email: 'jmgametal@gmail.com',
  password: 'MiPassword123!',
};

let userId: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const hashed = await hashPassword(credentials.password);
  const user = await User.create({
    firstname: 'Juan',
    lastname: 'Gomez',
    email: credentials.email,
    password: hashed,
  });
  userId = user._id.toString();
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
}, 30_000);

describe('POST /api/auth/login', () => {
  it('returns 200 with a verifiable JWT and no password in the response', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, email: '  JMGaMETAL@gmail.com  ' });

    expect(res.status).toBe(200);
    expect(res.body.msg).toBe('Login successful.');
    expect(res.body.response.user).toEqual({
      _id: userId,
      firstname: 'Juan',
      lastname: 'Gomez',
      email: credentials.email,
    });
    expect(res.body.response.user).not.toHaveProperty('password');

    const decoded = decodedJWT(res.body.response.token);
    expect(typeof decoded).toBe('object');
    expect((decoded as { id: string }).id).toBe(userId);
  });

  it.each([
    [
      'unknown email',
      { email: 'otro@gmail.com', password: credentials.password },
    ],
    [
      'wrong password',
      { email: credentials.email, password: 'OtraPassword123!' },
    ],
  ])('returns the same uniform 401 for %s', async (_label, body) => {
    const res = await request(app).post('/api/auth/login').send(body);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ msg: 'Invalid credentials.' });
  });

  it.each([
    ['email', 'not-an-email', 'Email is not valid'],
    ['password', 'short', 'Password must be at least 8 characters long'],
    ['password', 'ñ'.repeat(40), 'Password must be at most 72 bytes'],
  ])('returns 400 when %s is %j', async (field, value, message) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, [field]: value });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].msg).toBe(message);
  });
});
