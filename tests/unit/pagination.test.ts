import {
  parsePaginationParams,
  encodeCursor,
  decodeCursor,
} from '../../src/utils/pagination';

describe('Unit Tests: Pagination Utilities', () => {
  describe('Offset Pagination Parser', () => {
    it('should parse valid page and limit with defaults', () => {
      const result = parsePaginationParams({});
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.skip).toBe(0);
      expect(result.cursor).toBeNull();
    });

    it('should calculate skip correctly for custom page and limit', () => {
      const result = parsePaginationParams({ page: '3', limit: '15' });
      expect(result.page).toBe(3);
      expect(result.limit).toBe(15);
      expect(result.skip).toBe(30); // (3 - 1) * 15
    });

    it('should clamp limit to a maximum of 100', () => {
      const result = parsePaginationParams({ limit: '500' });
      expect(result.limit).toBe(100);
    });

    it('should enforce positive integers for page and limit', () => {
      const result = parsePaginationParams({ page: '-5', limit: '0' });
      expect(result.page).toBe(1);
      expect(result.limit).toBe(1);
    });
  });

  describe('Cursor Pagination Encoder/Decoder', () => {
    it('should encode and decode cursor payload losslessly', () => {
      const date = new Date('2026-08-22T10:00:00.000Z');
      const id = 'task-uuid-12345';

      const cursor = encodeCursor({ id, createdAt: date });
      expect(typeof cursor).toBe('string');

      const decoded = decodeCursor(cursor);
      expect(decoded).not.toBeNull();
      expect(decoded!.id).toBe(id);
      expect(decoded!.createdAt.toISOString()).toBe(date.toISOString());
    });

    it('should return null for malformed cursor strings', () => {
      expect(decodeCursor('invalid-base64-random-string')).toBeNull();
    });
  });
});
