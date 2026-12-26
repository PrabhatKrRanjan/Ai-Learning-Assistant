# Backend — AI Learning Assistant API

REST API built with Node.js (ESM), Express 5, Mongoose 9, Google Gemini (`@google/genai`), Cloudinary, Multer, and HTTPS/SMTP email delivery (Brevo, Resend, or Nodemailer).

For the full product overview, screenshots, architecture, and deployment guide, see the [root README](../README.md).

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
- In Cloudinary, enable **Settings -> Security -> Allow delivery of PDF and ZIP files** so uploaded PDFs render inline in the browser viewer.
- **Email delivery**: Render free tier blocks outbound SMTP ports (`25`/`465`/`587`). Set `BREVO_API_KEY` (recommended — free 300/day, single verified Gmail sender) or `RESEND_API_KEY` for HTTPS delivery over port `443`. When neither is set, `sendEmail.js` falls back to pooled Gmail SMTP (`EMAIL_USER` / `EMAIL_PASS`) with explicit timeouts, or prints a console preview in non-production.
- **Password policy**: Registration, password reset, and change-password enforce strong passwords (8+ characters, letter, number, special character) via `express-validator` without affecting existing account logins.

## Folder Summary

- `config/` — MongoDB (`db.js`), Cloudinary (`cloudinary.js`), and Multer upload filters for PDFs and multi-image note photos (`multer.js`)
- `controllers/` — Request handlers for auth, documents (PDF, image OCR, topic packs), flashcards, quizzes, AI (study notes, chat, saved AI actions), and progress (including 70-day heatmap)
- `middleware/` — JWT guard (`auth.js`), rate limiters (`rateLimiter.js`), centralized error handler (`errorHandler.js` including `LIMIT_FILE_COUNT` and `LIMIT_FILE_SIZE`)
- `models/` — Mongoose schemas:
  - `User` — Accounts, hashed password, password reset token/expiry
  - `Document` — Supports `sourceType: 'pdf' | 'images' | 'topic'`, `sourceImages[]`, `topicMeta`, `chapters[]`, and page/photo/module-tagged `chunks[]`
  - `StudyNote` — Cached chapter-wise notes + Mermaid diagrams (unique index on `{ userId, documentId, chapterIndex, depth }`)
  - `AIAction` — Persistent history of generated summaries and concept explanations (indexed on `{ userId, documentId, createdAt: -1 }`)
  - `Flashcard` — Flashcard sets with per-card review count, starring, and optional chapter scoping
  - `Quiz` — MCQ quizzes with normalized grading, explanations, and optional chapter scoping
  - `ChatHistory` — Persisted per-document chat messages with `relevantChunks` and `relevantPages`
- `routes/` — Express route definitions mounted under `/api/*`
- `utils/`:
  - `geminiService.js` — Strict `responseSchema` generation, Vision OCR batching (`extractTextFromImages`), topic pack builder (`generateTopicStudyPack`), two-pass chapter notes, transient retry, and Mermaid completeness/repair logic
  - `emailTemplates.js` — Editorial Light HTML + plain-text templates (`buildWelcomeEmail`, `buildResetPasswordEmail`) with `#0D3330` header, `#0F766E` buttons, separate greeting line, and feature overview
  - `sendEmail.js` — Priority router: Brevo HTTPS API -> Resend HTTPS API -> pooled Nodemailer SMTP with timeouts -> dev console preview
  - `pdfParser.js` — Per-page PDF extraction wrapper (`pdf-parse` v2)
  - `textChunker.js` — Page-aware chunking, outline input builder, and hyphenation-aware keyword retrieval
  - `getFrontendUrl.js` — Dynamic environment-aware origin resolver

## Route Groups

- `/api/auth` — Non-blocking register (background welcome email), login, profile, change password, forgot/reset password
- `/api/documents` — Upload PDF (`POST /upload`), upload up to 10 note photos for OCR (`POST /upload-images`), create topic study pack (`POST /create-topic`), list, retrieve (with live counts including `aiActionCount`), cascade delete (Cloudinary PDF/images + `StudyNote` + `AIAction` + `Flashcard` + `Quiz` + `ChatHistory`)
- `/api/ai` — Chapter outline, cached chapter study notes + Mermaid diagrams, summary (saved), concept explanation (saved), saved AI Actions history list/delete (`GET/DELETE /actions-history`), chat with page/photo citations, chapter/difficulty-scoped flashcard & quiz generation
- `/api/flashcards` — Set listing, review tracking, starring, deletion
- `/api/quizzes` — List all or per-document, take, submit (normalized grading), graded results, deletion
- `/api/progress` — Dashboard overview stats, study streak, 70-day activity `heatmap[]`, `totalStudyNotes`, and recent activity
