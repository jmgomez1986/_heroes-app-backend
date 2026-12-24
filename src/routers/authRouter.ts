import { Router } from 'express';
import { body } from 'express-validator';
import { AuthController } from '../controllers/AuthController';
import { handleInputErrors } from '../middleware/validation';
import { MAX_PASSWORD_BYTES } from '../utils/auth';
import { authenticate } from '../middleware/auth';

const router = Router();

// Reglas compartidas por register y login: el password se valida igual en
// ambos lados y nunca llega mas largo de lo que bcrypt puede hashear.
const passwordRules = () =>
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    // bail() corta la cadena de este campo si un validador anterior fallo:
    // no sigue validando ni acumula errores redundantes del mismo password.
    .bail()
    // `isLength` cuenta code points, no bytes UTF-8: con acentos o emojis
    // 72 caracteres pueden superar los 72 bytes que acepta bcrypt.
    .isLength({ max: MAX_PASSWORD_BYTES })
    .withMessage(
      `Password must be at most ${MAX_PASSWORD_BYTES} characters long`,
    )
    .bail()
    .custom(
      (value: string) => Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES,
    )
    .withMessage(`Password must be at most ${MAX_PASSWORD_BYTES} bytes`);

// /api/auth/register
router.post(
  '/register',
  body('firstname').trim().notEmpty().withMessage('Firstname is required'),
  body('lastname').trim().notEmpty().withMessage('Lastname is required'),
  body('email').trim().isEmail().withMessage('Email is not valid'),
  passwordRules(),
  handleInputErrors,
  AuthController.register,
);

// /api/auth/login
router.post(
  '/login',
  body('email').trim().isEmail().withMessage('Email is not valid'),
  passwordRules(),
  handleInputErrors,
  AuthController.login,
);

// /api/auth/me
router.get('/me', authenticate, AuthController.getMe);

export default router;
