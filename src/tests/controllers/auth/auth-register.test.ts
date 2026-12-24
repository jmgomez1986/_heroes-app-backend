import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../../server';
import { User } from '../../../models';
import { comparePassword } from '../../../utils/auth';

let mongo: MongoMemoryServer;

const validUser = {
  firstname: 'Juan',
  lastname: 'Gomez',
  email: 'jmgametal@gmail.com',
  password: 'MiPassword123!',
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
}, 30_000);

describe('POST /api/auth/register', () => {
  it('creates a user with a hashed password and normalized email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: '  JMGaMETAL@gmail.com  ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ msg: 'Account created successfully.' });

    const created = await User.findOne({ email: 'jmgametal@gmail.com' })
      .select('+password')
      .lean();
    expect(created).not.toBeNull();
    expect(created?.firstname).toBe('Juan');
    expect(created?.lastname).toBe('Gomez');
    expect(created?.password).not.toBe(validUser.password);
    expect(await comparePassword(validUser.password, created!.password)).toBe(
      true,
    );
  });

  it('returns 409 without leaking internals when the email already exists', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'JMGaMETAL@gmail.com' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ msg: 'User already exists with this email.' });
  });

  it.each([
    ['firstname', '   ', 'Firstname is required'],
    ['lastname', '', 'Lastname is required'],
    ['email', 'not-an-email', 'Email is not valid'],
    ['password', 'short', 'Password must be at least 8 characters long'],
    ['password', 'a'.repeat(73), 'Password must be at most 72 characters long'],
    // 40 caracteres 'ñ' = 80 bytes UTF-8: pasa isLength pero no el check de bytes
    ['password', 'ñ'.repeat(40), 'Password must be at most 72 bytes'],
  ])('returns 400 when %s is %j', async (field, value, message) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, [field]: value });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].msg).toBe(message);
  });
});
