import type { Response } from "express";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public isOperational = true
  ) {
    super(message);
    this.name = "AppError";
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, public details?: string[]) {
    super(400, message);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, `${resource} not found`);
    this.name = "NotFoundError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(401, message);
    this.name = "UnauthorizedError";
  }
}

export function handleRouteError(
  res: Response,
  error: unknown,
  defaultMessage = "An unexpected error occurred"
): void {
  console.error(`[Error] ${defaultMessage}:`, error);

  if (error instanceof AppError) {
    const response: { error: string; details?: string[] } = {
      error: error.message,
    };
    if (error instanceof ValidationError && error.details) {
      response.details = error.details;
    }
    res.status(error.statusCode).json(response);
    return;
  }

  if (error instanceof Error) {
    res.status(500).json({ error: error.message || defaultMessage });
    return;
  }

  res.status(500).json({ error: defaultMessage });
}

export function assertDefined<T>(
  value: T | null | undefined,
  resourceName: string
): asserts value is T {
  if (value === null || value === undefined) {
    throw new NotFoundError(resourceName);
  }
}
