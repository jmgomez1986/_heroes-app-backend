import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { User } from '../models';
import { decodedJWT } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: InstanceType<typeof User>;
    }
  }
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const bearer = req.headers.authorization;
  if (!bearer) return res.status(401).json({ msg: 'Not authorized.' });

  const [scheme, token] = bearer.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return res.status(401).json({ msg: 'Invalid token.' });
  }

  // Token malformado, expirado, con otro secreto o sin `id`: todos son
  // credenciales invalidas. Respuesta 401 uniforme, sin filtrar el motivo
  // ni dejar la request colgada sin llamar a next().
  let id: string;
  try {
    const decoded = decodedJWT(token);
    if (typeof decoded !== 'object' || typeof decoded.id !== 'string') {
      return res.status(401).json({ msg: 'Invalid token.' });
    }
    id = decoded.id;
  } catch {
    return res.status(401).json({ msg: 'Invalid token.' });
  }

  // Un id que no sea ObjectId haria fallar findById con un CastError.
  if (!Types.ObjectId.isValid(id)) {
    return res.status(401).json({ msg: 'Invalid token.' });
  }

  // `password` ya queda fuera por select: false en el schema.
  const user = await User.findById(id).select('-__v');
  if (!user) return res.status(401).json({ msg: 'Invalid token.' });

  req.user = user;
  next();
};
