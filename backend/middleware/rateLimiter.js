import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

// Rate limiter for AI endpoints to protect Gemini API token usage
export const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 30, // 30 AI requests per 15 min per user/IP
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?._id?.toString() || ipKeyGenerator(req.ip),
    message: {
        success: false,
        error: 'Too many AI requests. Please wait a few minutes and try again.',
        statusCode: 429,
    },
});

// Rate limiter for public auth endpoints (login, register, forgot/reset password)
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // 20 requests per 15 min per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: 'Too many authentication attempts. Please try again later.',
        statusCode: 429,
    },
});
