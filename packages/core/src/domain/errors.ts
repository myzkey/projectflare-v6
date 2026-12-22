export class ApplicationError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    /** Data the client needs to recover, e.g. the current revision on a conflict. Sent in the error body. */
    public readonly details?: Record<string, unknown>,
  ) {
    super(code);
  }
}
