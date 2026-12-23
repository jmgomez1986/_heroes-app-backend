import type { Types } from 'mongoose';

export interface IUser {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
}

// Shape seguro para response / payload del JWT: nunca incluye password
export interface IPublicUser {
  _id: Types.ObjectId;
  firstname: string;
  lastname: string;
  email: string;
}
