import type { Request, Response } from 'express';
import { User } from '../models';
import { hashPassword } from '../utils/auth';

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
}
