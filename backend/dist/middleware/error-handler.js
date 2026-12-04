import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';
export const notFoundHandler = (req, _res, next) => {
    next(HttpError.notFound(`Route ${req.method} ${req.path} not found`));
};
export const errorHandler = (err, req, res, _next) => {
    const requestId = typeof req.id === 'string' || typeof req.id === 'number' ? String(req.id) : undefined;
    let status = 500;
    let body = {
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong', requestId },
    };
    if (err instanceof HttpError) {
        status = err.status;
        body = { error: { code: err.code, message: err.message, details: err.details, requestId } };
    }
    else if (err instanceof ZodError) {
        status = 400;
        body = {
            error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: err.issues, requestId },
        };
    }
    else if (err?.type === 'entity.parse.failed') {
        status = 400;
        body = { error: { code: 'INVALID_JSON', message: 'Malformed JSON body', requestId } };
    }
    else if (err?.type === 'entity.too.large') {
        status = 413;
        body = { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large', requestId } };
    }
    if (status >= 500) {
        req.log?.error({ err }, 'Unhandled error');
        // Expose the message only outside production to aid debugging.
        if (env.NODE_ENV !== 'production' && err instanceof Error) {
            body.error.details = err.message;
        }
    }
    res.status(status).json(body);
};
//# sourceMappingURL=error-handler.js.map