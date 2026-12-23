import type { Types } from 'mongoose';

export interface IUser {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

// Shape seguro para response / payload del JWT: nunca incluye password
export interface IPublicUser {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
}
