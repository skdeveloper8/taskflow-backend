import request from 'supertest';
import { createApp } from '../../src/api/app';
import { generateAccessToken } from '../../src/utils/jwt';
import { tenantDbService } from '../../src/config/tenantDatabase.service';

const app = createApp();

describe('Integration Tests: Multi-Tenant Security & Isolation', () => {
  const aliceUserId = '11111111-1111-1111-1111-111111111111';
  const acmeOrgId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const starlightOrgId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

  const aliceToken = generateAccessToken({
    userId: aliceUserId,
    email: 'alice@acme.com',
  });

  it('should reject access with 401 Unauthorized if no Bearer token is provided', async () => {
    const res = await request(app).get('/projects');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('should return 403 Forbidden when user attempts cross-tenant access to another organization', async () => {
    // Mock tenantDbService: Alice is NOT a member of starlightOrgId
    const mockFindOne = jest.fn().mockResolvedValue(null);
    jest.spyOn(tenantDbService, 'getDefaultDB').mockResolvedValue({
      getRepository: jest.fn().mockReturnValue({
        findOne: mockFindOne,
      }),
    } as any);

    const res = await request(app)
      .get('/projects')
      .set('Authorization', `Bearer ${aliceToken}`)
      .set('x-org-id', starlightOrgId);

    // Cross-tenant access MUST return 403 Forbidden
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('Forbidden');
    expect(res.body.code).toBe('FORBIDDEN');
    // Ensure no resource list or data is leaked
    expect(res.body.data).toBeUndefined();
  });
});
