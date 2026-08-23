import { Request, Response, NextFunction } from 'express';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

/**
 * Middleware factory that enforces RBAC roles within the current tenant context.
 * 
 * Example:
 * router.delete('/projects/:id', authenticate, tenantContext, requireRole(['org_admin']), deleteProject);
 */
export function requireRole(allowedRoles: Array<'org_admin' | 'member'>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.tenant) {
      throw new UnauthorizedError('Tenant context required before role verification');
    }

    if (!allowedRoles.includes(req.tenant.role)) {
      throw new ForbiddenError(
        `Forbidden: Insufficient privileges. Required role: [${allowedRoles.join(', ')}], current role: ${req.tenant.role}`
      );
    }

    next();
  };
}

/**
 * Helper middleware requiring org_admin permissions.
 */
export const requireAdmin = requireRole(['org_admin']);
