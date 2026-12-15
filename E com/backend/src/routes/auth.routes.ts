import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { execute, queryAll, queryOne } from '../db/database';
import { authenticateAny, requirePermission, signHumanToken } from '../auth/middleware';
import { logAudit, ROLE_PERMISSIONS } from '../auth/rbac';
import { HumanRole } from '../types';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email or password format' });
    return;
  }

  const { email, password } = parsed.data;
  const user = queryOne<{
    id: number;
    email: string;
    name: string;
    password_hash: string;
    role: HumanRole;
  }>('SELECT id, email, name, password_hash, role FROM users WHERE email = ?', [email]);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    logAudit({
      actorType: 'HUMAN',
      actorId: email,
      actorRole: 'UNKNOWN',
      action: 'human:login',
      resource: '/api/auth/login',
      details: 'Invalid credentials',
      status: 'DENIED',
    });
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signHumanToken(user);
  logAudit({
    actorType: 'HUMAN',
    actorId: user.email,
    actorRole: user.role,
    action: 'human:login',
    resource: '/api/auth/login',
    details: 'Login successful',
    status: 'ALLOWED',
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      permissions: ROLE_PERMISSIONS[user.role],
    },
  });
});

router.get('/me', authenticateAny, (req, res) => {
  res.json({ principal: req.principal });
});

router.get('/users', authenticateAny, requirePermission('users:manage'), (_req, res) => {
  const users = queryAll('SELECT id, email, name, role, created_at FROM users ORDER BY id ASC');
  res.json({ users });
});

const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'INVENTORY_MANAGER', 'ANALYST']),
});

router.post('/users', authenticateAny, requirePermission('users:manage'), (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', issues: parsed.error.issues });
    return;
  }

  const { email, name, password, role } = parsed.data;
  const existing = queryOne('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) {
    res.status(409).json({ error: 'User with this email already exists' });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = execute('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)', [
    email,
    name,
    hash,
    role,
  ]);

  logAudit({
    principal: req.principal,
    action: 'users:create',
    resource: '/api/auth/users',
    details: `Created user ${email} with role ${role}`,
    status: 'ALLOWED',
  });

  res.status(201).json({
    user: { id: result.lastInsertRowid, email, name, role },
  });
});

router.get('/audit-logs', authenticateAny, requirePermission('audit:read'), (req, res) => {
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const logs = queryAll('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?', [limit]);
  res.json({ logs });
});

export default router;
