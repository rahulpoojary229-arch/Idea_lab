export class HttpError extends Error {
  constructor(status, message, code = 'http_error', retryAfter) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
