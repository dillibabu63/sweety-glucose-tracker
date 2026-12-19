import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { loginSchema, registerSchema, validateWithZod } from '../validators/auth.validator.js';

const BCRYPT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role || 'patient',
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function serializeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role || 'patient',
    createdAt: row.created_at,
  };
}

export function createAuthRouter({ query }) {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    try {
      const { data, error, details } = validateWithZod(registerSchema, req.body);
      if (error) {
        return res.status(400).json({ error, details });
      }

      const existing = await query('SELECT id FROM users WHERE email = $1', [data.email]);
      if (existing.rowCount > 0) {
        return res.status(409).json({
          error: 'An account with this email already exists.',
          details: { email: 'An account with this email already exists.' },
        });
      }

      const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
      const inserted = await query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, role, created_at`,
        [data.name, data.email, passwordHash, data.role]
      );

      const user = serializeUser(inserted.rows[0]);
      const token = signToken(user);

      return res.status(201).json({ token, user });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const { data, error, details } = validateWithZod(loginSchema, req.body);
      if (error) {
        return res.status(400).json({ error, details });
      }

      const result = await query(
        'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = $1',
        [data.email]
      );
      if (result.rowCount === 0) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const row = result.rows[0];
      const isMatch = await bcrypt.compare(data.password, row.password_hash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = serializeUser(row);
      const token = signToken(user);

      return res.json({ token, user });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const result = await query(
        'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
        [req.user.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'User not found.' });
      }
      return res.json({ user: serializeUser(result.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
