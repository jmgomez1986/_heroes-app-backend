import mongoose, { Schema } from 'mongoose';
import { IUser } from '../dtos/user.dto';

const userSchema = new Schema<IUser>({
  firstName: {
    type: String,
    required: true,
    trim: true,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
});

export const User = mongoose.model<IUser>('User', userSchema, 'users');
