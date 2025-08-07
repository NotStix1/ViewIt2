export class AppError extends Error {
    statusCode;
    code;
    constructor(message, statusCode = 500, code) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
        this.code = code;
    }
}
export const notFound = (message = 'Not Found') => new AppError(message, 404);
export const badRequest = (message = 'Bad Request') => new AppError(message, 400);
export const unauthorized = (message = 'Unauthorized') => new AppError(message, 401);
export const forbidden = (message = 'Forbidden') => new AppError(message, 403);
//# sourceMappingURL=errors.js.map