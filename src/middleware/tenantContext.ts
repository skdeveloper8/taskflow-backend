import { Request, Response, NextFunction } from 'express';
import { DataSource } from 'typeorm';
import { tenantDbService } from '../config/tenantDatabase.service';
import { OrgMember } from '../database/entities/OrgMember';
import { OrgRole } from '../database/enums/OrgRole';
import { ForbiddenError, BadRequestError, UnauthorizedError } from '../utils/errors';

// Extend Express Request with tenant database connection
declare global {
  namespace Express {
    interface Request {
      db?: DataSource;
      tenant?: {
        orgId: string;
        role: 'org_admin' | 'member';
      };
    }
  }
}

/**
 * Tenant Middleware matching your @ship/database pattern:
 * 
 * 1. Reads tenant identifier from 'x-tenant-id' (or 'x-org-id' fallback, route param :orgId).
 * 2. Connects to the Company DB (DEFAULT_DB) to verify the user belongs to this tenant.
 * 3. Prevents cross-tenant access with 403 Forbidden.
 * 4. Resolves the tenant database connection pool and binds it to `req.db`.
 * 5. Injects `req.tenant = { orgId, role }`.
 */
export async function tenantContext(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required before tenant resolution');
    }

    // 1. Resolve tenant ID from x-tenant-id header, x-org-id, route param, or query
    const rawTenantId =
      (req.headers['x-tenant-id'] as string) ||
      (req.headers['x-org-id'] as string) ||
      req.params.orgId ||
      (req.query.orgId as string) ||
      (req.query.tenantId as string);

    // 2. Query the Company / Default Database to verify tenant membership
    const defaultDb = await tenantDbService.getDefaultDB();
    const memberRepo = defaultDb.getRepository(OrgMember);

    let targetTenantId = rawTenantId;

    // If no explicit tenant ID is provided, look up the user's primary organization from Company DB
    if (!targetTenantId) {
      const defaultMembership = await memberRepo.findOne({
        where: { userId: req.user.id },
        order: { createdAt: 'ASC' },
      });

      if (!defaultMembership) {
        throw new ForbiddenError('You do not belong to any organization yet');
      }

      targetTenantId = defaultMembership.orgId;
    }

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(targetTenantId)) {
      throw new BadRequestError('Invalid tenant ID format');
    }

    // 3. Verify user membership in Company DB
    const membership = await memberRepo.findOne({
      where: {
        orgId: targetTenantId,
        userId: req.user.id,
      },
    });

    if (!membership) {
      // Cross-tenant access attempt: Reject with 403 Forbidden without leaking resource data
      throw new ForbiddenError('Forbidden: Access to this organization or its resources is denied');
    }

    // 4. Resolve the tenant's TypeORM DataSource pool and attach to req.db
    req.db = await tenantDbService.getDB(targetTenantId);

    const normalizedRole: 'org_admin' | 'member' =
      membership.role === OrgRole.OWNER || membership.role === OrgRole.ADMIN
        ? 'org_admin'
        : 'member';

    req.tenant = {
      orgId: membership.orgId,
      role: normalizedRole,
    };

    next();
  } catch (error) {
    next(error);
  }
}
