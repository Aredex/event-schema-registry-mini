import type { ErrorCode } from '../contracts/envelope';

/** Error tipado del dominio (ver 07-contratos-interfaces.md, tabla de errores). */
export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly path?: string;

  constructor(code: ErrorCode, message: string, path?: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.path = path;
  }
}
