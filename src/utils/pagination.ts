export interface OffsetPaginationParams {
  page?: number;
  limit?: number;
}

export interface OffsetPaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CursorPaginatedResult<T> {
  data: T[];
  next_cursor: string | null;
}

export function parsePaginationParams(query: Record<string, any>) {
  const rawPage = parseInt(query.page as string, 10);
  const page = isNaN(rawPage) ? 1 : Math.max(1, rawPage);

  const rawLimit = parseInt(query.limit as string, 10);
  const limit = Math.min(100, isNaN(rawLimit) ? 20 : Math.max(1, rawLimit));
  const skip = (page - 1) * limit;
  const cursor = (query.cursor as string) || null;

  return { page, limit, skip, cursor };
}

export function encodeCursor(payload: { id: string; createdAt: Date | string }): string {
  const jsonString = JSON.stringify({
    id: payload.id,
    createdAt: typeof payload.createdAt === 'string' ? payload.createdAt : payload.createdAt.toISOString(),
  });
  return Buffer.from(jsonString).toString('base64url');
}

export function decodeCursor(cursor: string): { id: string; createdAt: Date } | null {
  try {
    const jsonString = Buffer.from(cursor, 'base64url').toString('utf-8');
    const parsed = JSON.parse(jsonString);
    if (parsed.id && parsed.createdAt) {
      return { id: parsed.id, createdAt: new Date(parsed.createdAt) };
    }
    return null;
  } catch {
    return null;
  }
}
