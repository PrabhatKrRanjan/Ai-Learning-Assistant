# Backend — AI Learning Assistant API

REST API built with Node.js (ESM), Express 5, Mongoose 9, Google Gemini (`@google/genai`), Cloudinary, and Nodemailer.

For full project overview, architecture, and deployment instructions, see the [root README](../README.md).

## Scripts

```bash
npm run dev     # Start server with Nodemon
npm start       # Start production server (node server.js)
```

## Environment Setup

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Key notes:
- `MONGO_DB_NAME` defaults to `ai_learning_assistant` in `config/db.js`.
- `FRONTEND_URL` accepts a single URL or a comma-separated allowlist for production CORS and password reset links.
- In Cloudinary, enable **Settings -> Security -> Allow delivery of PDF and ZIP files** for inline browser viewing.
- When `EMAIL_USER` / `EMAIL_PASS` are omitted in non-production, welcome and password-reset emails are printed to the server console.
- Registration, password reset, and change-password enforce strong passwords (8+ characters, letter, number, special character) via `express-validator` without affecting existing account logins.

## Folder Summary

- `config/` — MongoDB, Cloudinary, and Multer configuration
- `controllers/` — Request handlers for auth, documents, flashcards, quizzes, AI, and progress
- `middleware/` — JWT guard (`auth.js`), rate limiters (`rateLimiter.js`), centralized error handler (`errorHandler.js`)
- `models/` — Mongoose schemas (`User`, `Document`, `StudyNote`, `Flashcard`, `Quiz`, `ChatHistory`)
- `routes/` — Express route definitions mounted under `/api/*`
- `utils/` — Gemini two-pass & self-healing Mermaid service, per-page PDF parser (`pdf-parse` v2), page-aware text chunker, email helper, dynamic origin resolver

## Route Groups

- `/api/auth` — Register (sends welcome email), login, profile, change password, forgot/reset password
- `/api/documents` — Upload PDF to Cloudinary, list, retrieve, cascade delete (including `StudyNote`)
- `/api/ai` — Chapter outline, cached chapter study notes + Mermaid diagrams, summary, chat with page citations, concept explanation, chapter/difficulty-scoped flashcard & quiz generation (rate-limited)
- `/api/flashcards` — Set listing, review tracking, starring, deletion
- `/api/quizzes` — List all or per-document, take, submit, graded results, deletion
- `/api/progress` — Dashboard overview stats, study streak, and recent activity
