import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";

/**
 * Middleware factory: validate request body against a Zod schema.
 * On failure, returns 400 with structured field errors.
 */
export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const errors = err.errors.map((e) => ({
          field: e.path.join("."),
          message: e.message,
        }));
        res.status(400).json({ error: "Validation failed", details: errors });
        return;
      }
      next(err);
    }
  };
}

/**
 * Global error handler middleware.
 * Must be the last middleware registered in Express.
 */
export function errorHandler(
  err: Error & { status?: number; code?: string },
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  console.error(`[Error] ${req.method} ${req.path}:`, err.message);

  // Prisma unique constraint violation
  if (err.code === "P2002") {
    res.status(409).json({ error: "A record with this value already exists" });
    return;
  }

  // Prisma record not found
  if (err.code === "P2025") {
    res.status(404).json({ error: "Record not found" });
    return;
  }

  const status = err.status || 500;
  const message =
    process.env.NODE_ENV === "production" && status === 500
      ? "An unexpected error occurred"
      : err.message;

  res.status(status).json({ error: message });
}

/**
 * 404 Not Found handler — catch-all for undefined routes.
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
}
