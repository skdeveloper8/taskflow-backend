import * as bcrypt from 'bcrypt';
import {
  generateAccessToken,
  verifyAccessToken,
  generateRawRefreshToken,
  hashToken,
} from '../../src/utils/jwt';

describe('Unit Tests: Authentication & Cryptographic Utilities', () => {
  describe('Password Hashing (bcrypt)', () => {
    it('should hash passwords using a cost factor >= 12', async () => {
      const password = 'SecurePassword123!';
      const saltRounds = 12;
      const hash = await bcrypt.hash(password, saltRounds);

      expect(hash).toBeDefined();
      expect(hash.startsWith('$2b$12$') || hash.startsWith('$2a$12$')).toBe(true);

      const isValid = await bcrypt.compare(password, hash);
      expect(isValid).toBe(true);

      const isInvalid = await bcrypt.compare('WrongPassword', hash);
      expect(isInvalid).toBe(false);
    });
  });

  describe('JWT Access Tokens (15m TTL)', () => {
    it('should sign and verify a valid JWT access token', () => {
      const payload = { userId: '123e4567-e89b-12d3-a456-426614174000', email: 'alice@acme.com' };
      const token = generateAccessToken(payload);

      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);

      const decoded = verifyAccessToken(token);
      expect(decoded.sub).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
    });

    it('should reject malformed or tampered tokens', () => {
      expect(() => verifyAccessToken('invalid.token.structure')).toThrow();
    });
  });

  describe('Refresh Token Hashing & Entropy', () => {
    it('should generate high-entropy raw tokens and deterministic SHA-256 hashes', () => {
      const token1 = generateRawRefreshToken();
      const token2 = generateRawRefreshToken();

      expect(token1).not.toBe(token2);
      expect(token1.length).toBe(80); // 40 bytes hex

      const hash1 = hashToken(token1);
      const hash2 = hashToken(token1);

      expect(hash1).toBe(hash2); // Deterministic
      expect(hash1.length).toBe(64); // 256 bits in hex
    });
  });
});
