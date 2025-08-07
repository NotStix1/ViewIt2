import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from './errors.js';

export function sendOk(res: Response, data: unknown = { status: 'ok' }) {
  return res.status(200).json(data);
}

export function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'ValidationError',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.name,
      message: err.message,
      code: err.code,
    });
  }

  // Fallback
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  return res.status(500).json({ error: 'InternalServerError', message });
}