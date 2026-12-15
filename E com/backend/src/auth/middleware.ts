import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { AgentRole, AnyRole, AuthPrincipal, HumanRole, Permission } from '../types';
import { hasPermission, logAudit, ROLE_PERMISSIONS } from './rbac';
import { queryOne } from '../db/database';

declare global {
  namespace Express {
    interface Request {
      principal?: AuthPrincipal;
    }
  }
}

interface TokenPayload {
  sub: string;
  name: string;
  role: AnyRole;
  actorType: 'HUMAN' | 'AGENT';
}

export function signHumanToken(user: { id: number; email: string; name: string; role: HumanRole }): string {
  return jwt.sign(
    {
      sub: user.email,
      name: user.name,
      role: user.role,
      actorType: 'HUMAN',
    } satisfies TokenPayload,
    env.jwtSecret,
    { expiresIn: '12h' }
  );
}

export function signAgentToken(agent: { agent_id: string; name: string; role: AgentRole }): string {
  return jwt.sign(
    {
      sub: agent.agent_id,
      name: agent.name,
      role: agent.role,
      actorType: 'AGENT',
    } satisfies TokenPayload,
    env.agentJwtSecret,
    { expiresIn: '6h' }
  );
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const agentToken = req.headers['x-agent-token'];
  if (typeof agentToken === 'string' && agentToken.trim()) {
    return agentToken.trim();
  }
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

export function authenticateAny(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);

  if (token) {
    // Try human JWT
    try {
      const decoded = jwt.verify(token, env.jwtSecret) as TokenPayload;
      if (decoded.actorType === 'HUMAN') {
        req.principal = {
          actorType: 'HUMAN',
          id: decoded.sub,
          name: decoded.name,
          role: decoded.role,
          permissions: ROLE_PERMISSIONS[decoded.role] || [],
        };
        next();
        return;
      }
    } catch {
      // Not a human JWT, try agent JWT
    }

    try {
      const decoded = jwt.verify(token, env.agentJwtSecret) as TokenPayload;
      if (decoded.actorType === 'AGENT') {
        req.principal = {
          actorType: 'AGENT',
          id: decoded.sub,
          name: decoded.name,
          role: decoded.role,
          permissions: ROLE_PERMISSIONS[decoded.role] || [],
        };
        next();
        return;
      }
    } catch {
      // Invalid token
    }
  }

  // Also support direct Agent API Key header for machine-to-machine / MCP calls
  const agentId = req.headers['x-agent-id'];
  const agentKey = req.headers['x-agent-key'];
  if (typeof agentId === 'string' && typeof agentKey === 'string') {
    const agent = queryOne<{ agent_id: string; name: string; api_key_hash: string; role: AgentRole; active: number }>(
      'SELECT agent_id, name, api_key_hash, role, active FROM agents WHERE agent_id = ?',
      [agentId]
    );
    if (agent && agent.active === 1 && bcrypt.compareSync(agentKey, agent.api_key_hash)) {
      req.principal = {
        actorType: 'AGENT',
        id: agent.agent_id,
        name: agent.name,
        role: agent.role,
        permissions: ROLE_PERMISSIONS[agent.role] || [],
      };
      next();
      return;
    }
  }

  res.status(401).json({
    error: 'Authentication required',
    hint: 'Provide a valid Human JWT (Bearer), Agent JWT (Bearer / X-Agent-Token), or X-Agent-Id + X-Agent-Key headers.',
  });
}

export function authenticateAgentOnly(req: Request, res: Response, next: NextFunction): void {
  authenticateAny(req, res, () => {
    if (!req.principal || req.principal.actorType !== 'AGENT') {
      res.status(403).json({
        error: 'Agent authentication required',
        hint: 'Use /api/agent/auth/login with agentId + apiKey to obtain an Agent JWT.',
      });
      return;
    }
    next();
  });
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.principal) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!hasPermission(req.principal.role, permission)) {
      logAudit({
        principal: req.principal,
        action: permission,
        resource: req.originalUrl,
        details: `Role ${req.principal.role} lacks permission ${permission}`,
        status: 'DENIED',
      });
      res.status(403).json({
        error: 'Forbidden: insufficient RBAC permissions',
        role: req.principal.role,
        requiredPermission: permission,
      });
      return;
    }

    next();
  };
}
