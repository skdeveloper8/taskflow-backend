import request from 'supertest';
import { createApp } from '../../src/api/app';
import { AuthService } from '../../src/modules/auth/auth.service';
import { UnauthorizedError } from '../../src/utils/errors';

const app = createApp();

describe('Integration Tests: Authentication & Session Flow', () => {
  it('GET /health should return 200 and healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('taskflow-api');
  });

  it('POST /auth/register should validate schema and reject invalid payloads', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details).toBeDefined();
  });

  it('POST /auth/login should reject invalid credentials with 401 and code UNAUTHORIZED', async () => {
    jest.spyOn(AuthService.prototype, 'login').mockRejectedValueOnce(
      new UnauthorizedError('Invalid email or password', 'UNAUTHORIZED')
    );

    const res = await request(app).post('/auth/login').send({
      email: 'nonexistent@acme.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('POST /auth/refresh should rotate refresh token and issue new access token', async () => {
    jest.spyOn(AuthService.prototype, 'refreshToken').mockResolvedValueOnce({
      tokens: {
        accessToken: 'mock.new.jwt.access.token',
        refreshToken: 'mock_new_rotated_refresh_token',
        tokenType: 'Bearer',
        expiresIn: '15m',
      },
    });

    const res = await request(app).post('/auth/refresh').send({
      refreshToken: 'mock_old_refresh_token',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.tokens.accessToken).toBe('mock.new.jwt.access.token');
    expect(res.body.data.tokens.refreshToken).toBe('mock_new_rotated_refresh_token');
  });
});
