import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { ZodError } from 'zod';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Handle Zod Schema Validation Errors
  if (err instanceof ZodError) {
    const formattedDetails: Record<string, string> = {};
    err.errors.forEach((e) => {
      const field = e.path.join('.') || 'body';
      formattedDetails[field] = e.message;
    });

    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: formattedDetails,
    });
    return;
  }

  // Handle Custom Operational App Errors
  if (err instanceof AppError || (err as any).statusCode) {
    const statusCode = (err as AppError).statusCode || (err as any).statusCode || 500;
    const code = (err as AppError).code || (err as any).code || 'INTERNAL_ERROR';
    res.status(statusCode).json({
      error: err.message,
      code,
      details: (err as AppError).details || {},
    });
    return;
  }

  // Handle Unhandled / Internal Server Errors
  console.error('🔥 [Unhandled Error]:', err);

  res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    code: 'INTERNAL_SERVER_ERROR',
    details: {},
  });
}
