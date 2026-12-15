import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';

export type HumanRole = 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST';
export type AgentRole = 'AGENT_ADMIN' | 'AGENT_MANAGER' | 'AGENT_READONLY';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: HumanRole;
  };
  agent?: {
    id: string;
    name: string;
    role: AgentRole;
  };
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret';
const AGENT_JWT_SECRET = process.env.AGENT_JWT_SECRET || 'dev-agent-jwt-secret';

export async function logAudit(
  actorType: 'HUMAN' | 'AGENT',
  actorId: string,
  action: string,
  resource: string,
  details?: string
) {
  try {
    await prisma.auditLog.create({
      data: { actorType, actorId, action, resource, details },
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}

export function requireHumanAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthRequest['user'];
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireHumanRole(...allowedRoles: HumanRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden: insufficient permissions',
        requiredRoles: allowedRoles,
        yourRole: req.user.role,
      });
    }
    next();
  };
}

export async function requireAgentAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const apiKey = req.headers['x-api-key'] as string | undefined;
  const authHeader = req.headers.authorization;

  if (apiKey) {
    const agent = await prisma.agent.findUnique({ where: { apiKey } });
    if (!agent || !agent.isActive) {
      return res.status(401).json({ error: 'Invalid or inactive agent API key' });
    }
    await prisma.agent.update({
      where: { id: agent.id },
      data: { lastUsedAt: new Date() },
    });
    req.agent = { id: agent.id, name: agent.name, role: agent.role as AgentRole };
    return next();
  }

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    try {
      const payload = jwt.verify(token, AGENT_JWT_SECRET) as AuthRequest['agent'];
      req.agent = payload;
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired agent token' });
    }
  }

  return res.status(401).json({
    error: 'Agent authentication required. Provide x-api-key header or Bearer token.',
  });
}

export function requireAgentRole(...allowedRoles: AgentRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.agent) {
      return res.status(401).json({ error: 'Agent authentication required' });
    }
    if (!allowedRoles.includes(req.agent.role)) {
      return res.status(403).json({
        error: 'Forbidden: agent role lacks permission for this action',
        requiredRoles: allowedRoles,
        agentRole: req.agent.role,
      });
    }
    next();
  };
}
