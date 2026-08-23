import { Response } from 'express';

export interface SuccessResponseOptions<T = any> {
  res: Response;
  statusCode?: number;
  message?: string;
  data?: T;
  meta?: Record<string, any>;
  [key: string]: any;
}

/**
 * Standardized success response helper (matching your @ship/api-helper successResponse pattern).
 */
export function sendSuccess<T = any>(options: SuccessResponseOptions<T>): void {
  const { res, statusCode = 200, message, data, meta, ...rest } = options;

  res.status(statusCode).json({
    status: 'success',
    statusCode,
    ...(message ? { message } : {}),
    ...(data !== undefined ? { data } : {}),
    ...(meta ? { meta } : {}),
    ...rest,
  });
}
