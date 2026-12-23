import bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;
export const MAX_PASSWORD_BYTES = 72;

export const hashPassword = async (password: string): Promise<string> => {
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new Error(`Password must be at most ${MAX_PASSWORD_BYTES} bytes`);
  }
  return bcrypt.hash(password, BCRYPT_ROUNDS);
};

export const comparePassword = async (
  password: string,
  passwordHashed: string,
): Promise<boolean> => bcrypt.compare(password, passwordHashed);
