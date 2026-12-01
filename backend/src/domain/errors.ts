// Typed errors. The global error handler turns these into JSON responses with the right HTTP code.

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code = 'APP_ERROR',
    public details?: unknown,
  ) {
    super(message);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, message, 'BAD_REQUEST', details);
  }
}

export class ValidationError extends AppError {
  constructor(details: unknown) {
    super(422, 'Validation failed', 'VALIDATION_ERROR', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Please log in to continue') {
    super(401, message, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do this') {
    super(403, message, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(entity = 'Record') {
    super(404, `${entity} not found`, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message, 'CONFLICT');
  }
}

/** A business rule was broken (e.g. assigning a vehicle that is in maintenance). */
export class BusinessRuleError extends AppError {
  constructor(message: string) {
    super(422, message, 'BUSINESS_RULE');
  }
}
