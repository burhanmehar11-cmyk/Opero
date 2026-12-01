/** Error codes shared by local repositories and (later) the cloud API contract. */
export type ErrorCode =
  | 'validation'
  | 'not_found'
  | 'conflict'
  | 'limit'
  | 'auth'
  | 'quota'
  | 'offline'
  | 'provider_unavailable';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;

export function errorMessage(e: unknown): string {
  if (isAppError(e)) return e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong.';
}
