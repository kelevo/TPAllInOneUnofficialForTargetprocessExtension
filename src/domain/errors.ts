export type TpErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTH_ERROR'
  | 'NETWORK_ERROR'
  | 'READ_ONLY_VIOLATION'
  | 'UNKNOWN_ERROR';

export class TpDomainError extends Error {
  public readonly code: TpErrorCode;

  public constructor(message: string, code: TpErrorCode = 'UNKNOWN_ERROR') {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class TpValidationError extends TpDomainError {
  public constructor(message: string) {
    super(message, 'VALIDATION_ERROR');
  }
}

export class TpAuthError extends TpDomainError {
  public readonly statusCode?: number;

  public constructor(message: string, statusCode?: number) {
    super(message, 'AUTH_ERROR');
    this.statusCode = statusCode;
  }
}

export class TpNetworkError extends TpDomainError {
  public readonly statusCode?: number;

  public constructor(message: string, statusCode?: number) {
    super(message, 'NETWORK_ERROR');
    this.statusCode = statusCode;
  }
}

export class TpReadOnlyViolationError extends TpDomainError {
  public readonly attemptedMethod: string;

  public constructor(attemptedMethod: string) {
    super(
      `Operación bloqueada: el transporte HTTP solo permite el método GET (se intentó "${attemptedMethod}").`,
      'READ_ONLY_VIOLATION'
    );
    this.attemptedMethod = attemptedMethod;
  }
}
