import type { Request, Response } from 'express';
import { User } from '../models';
import { comparePassword, hashPassword } from '../utils/auth';
import { generateJWT } from '../utils/jwt';

export class AuthController {
  static register = async (req: Request, res: Response) => {
    const { firstname, lastname, email, password } = req.body;
    // Normalizamos igual que el schema (lowercase + trim) para que el check
    // y el indice unico coincidan con lo que realmente se guarda.
    const normalizedEmail = String(email).trim().toLowerCase();

    // En Mongoose el filtro es el objeto directo. `findOne({ where: ... })`
    // es sintaxis de Sequelize y no encuentra nada: busca un campo 'where'.
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res
        .status(409)
        .json({ msg: 'User already exists with this email.' });
    }

    // Whitelist contra mass assignment: nunca copiar req.body completo.
    const hashedPassword = await hashPassword(password);
    await User.create({
      firstname,
      lastname,
      email: normalizedEmail,
      password: hashedPassword,
    });

    // Sin try/catch exponiendo el error interno: Express 5 delega cualquier
    // rejection al errorHandler global (E11000 -> 409, resto -> 500 generico).
    return res.status(201).json({ msg: 'Account created successfully.' });
  };

  static login = async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    // `password` tiene select: false en el schema: hay que pedirlo explícito.
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+password',
    );

    // Mismo mensaje y status para email inexistente y password incorrecto:
    // no reveles si la cuenta existe (user enumeration).
    const passwordCorrect = user
      ? await comparePassword(password, user.password)
      : false;
    if (!user || !passwordCorrect) {
      return res.status(401).json({ msg: 'Invalid credentials.' });
    }

    // Sin try/catch que oculte fallos: Express 5 delega cualquier rejection
    // al errorHandler global, que loguea el error y no filtra su detalle.
    return res.status(200).json({
      msg: 'Login successful.',
      response: {
        user: {
          _id: user._id,
          firstname: user.firstname,
          lastname: user.lastname,
          email: user.email,
        },
        token: generateJWT(user._id.toString()),
      },
    });
  };

  static getMe = async (req: Request, res: Response) => {
    const user = req.user!;
    return res.status(200).json({
      _id: user._id,
      firstname: user.firstname,
      lastname: user.lastname,
      email: user.email,
    });
  };
}
