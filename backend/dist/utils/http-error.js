/**
 * Errors thrown deliberately by application code. The error middleware turns these
 * into JSON responses; anything else is treated as an unexpected 500.
 */
export class HttpError extends Error {
    status;
    code;
    details;
    constructor(status, code, message, details) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
        this.name = 'HttpError';
    }
    static badRequest(message = 'Bad request', details) {
        return new HttpError(400, 'BAD_REQUEST', message, details);
    }
    static unauthorized(message = 'Authentication required') {
        return new HttpError(401, 'UNAUTHORIZED', message);
    }
    static forbidden(message = 'You do not have permission to do that') {
        return new HttpError(403, 'FORBIDDEN', message);
    }
    static notFound(message = 'Resource not found') {
        return new HttpError(404, 'NOT_FOUND', message);
    }
    static conflict(message = 'Conflict') {
        return new HttpError(409, 'CONFLICT', message);
    }
}
//# sourceMappingURL=http-error.js.map