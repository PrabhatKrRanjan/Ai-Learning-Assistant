const parseOrigin = (value) => {
    if (!value || typeof value !== 'string') return null;
    try {
        const parsed = new URL(value.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return null;
        }
        return parsed.origin;
    } catch {
        return null;
    }
};

/**
 * Resolve the frontend base URL dynamically for emails and redirects.
 * - Uses the request Origin/Referer so dev (any port) and prod domains work automatically.
 * - In production, restricts dynamic origins to FRONTEND_URL when configured (comma-separated allowed).
 * - Never falls back to a hardcoded localhost URL in production.
 */
export const getFrontendUrl = (req) => {
    const configuredOrigins = (process.env.FRONTEND_URL || '')
        .split(',')
        .map(parseOrigin)
        .filter(Boolean);

    const requestOrigin =
        parseOrigin(req?.headers?.origin) ||
        parseOrigin(req?.headers?.referer);

    if (process.env.NODE_ENV === 'production') {
        if (requestOrigin && configuredOrigins.length > 0 && configuredOrigins.includes(requestOrigin)) {
            return requestOrigin;
        }
        if (configuredOrigins.length > 0) {
            return configuredOrigins[0];
        }
        if (requestOrigin) {
            return requestOrigin;
        }
        throw new Error('FRONTEND_URL is not configured in production.');
    }

    // Development / non-production: prefer the live request origin (e.g., localhost:5173 or :5174)
    return requestOrigin || configuredOrigins[0] || null;
};

export default getFrontendUrl;
