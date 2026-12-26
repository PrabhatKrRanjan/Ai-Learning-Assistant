# AI Learning Assistant

A full-stack MERN study workspace that turns **PDFs**, **handwritten note photos (Vision OCR)**, or **any single topic** into structured, interactive learning guides powered by Google Gemini. Generate chapter-wise study notes with rich Mermaid diagrams, export complete study booklets (PDF/Print, offline HTML with embedded SVGs, or Markdown), chat with page or photo citations, save AI summaries and concept explanations, practice flashcards, take graded quizzes, and track consistency on a 10-week study heatmap.

**Live Application:** https://ai-learning-assistant.pages.dev  
**API Base URL:** https://ai-learning-assistant-ozk1.onrender.com

![AI Learning Assistant Dashboard — Editorial Light](./docs/screenshots/dashboard-light.png)

---

## Table of Contents

- [Screenshots](#screenshots)
- [Overview](#overview)
- [Features](#features)
  - [Three Ways to Create a Study Set](#three-ways-to-create-a-study-set)
  - [Two-Pass Chapter Study Notes and Mermaid Diagrams](#two-pass-chapter-study-notes-and-mermaid-diagrams)
  - [Grounded Chat and Saved AI Actions](#grounded-chat-and-saved-ai-actions)
  - [Flashcards, Quizzes, and Dashboard Analytics](#flashcards-quizzes-and-dashboard-analytics)
  - [Design System, Themes, and Mobile UX](#design-system-themes-and-mobile-ux)
  - [Authentication and Production Email Delivery](#authentication-and-production-email-delivery)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Deployment](#deployment)
- [Security and Performance](#security-and-performance)
- [Engineering Trade-offs and Roadmap](#engineering-trade-offs-and-roadmap)
- [Author](#author)

---

## Screenshots

All screenshots below are captured directly from the live production deployment (`https://ai-learning-assistant.pages.dev`).

### Study Notes & Interactive Mermaid Diagrams
![Chapter-wise Study Notes with Mermaid Diagram](./docs/screenshots/study-notes-light.png)

### Expanded Diagram Modal
![Expanded Mermaid Flowchart Modal](./docs/screenshots/mermaid-diagram-light.png)

### AI Actions with Persistent Saved History
![AI Actions Tab with Saved History](./docs/screenshots/ai-actions-light.png)

### Dark Focus Theme & Mobile Experience
| Dark Focus Dashboard (Desktop) | Mobile Dashboard with Bottom Nav (`390x844`) |
| :---: | :---: |
| ![Dashboard Dark Focus](./docs/screenshots/dashboard-dark.png) | ![Mobile Dark Focus](./docs/screenshots/mobile-dark.png) |

### Authentication
![Sign In Page](./docs/screenshots/login.png)

---

## Overview

The project is organized as an npm workspaces monorepo with a **React 19 + Vite 8** frontend on **Cloudflare Pages** and a **Node.js + Express 5** API on **Render**. Uploaded PDFs and note photos live persistently in **Cloudinary**, extracted text, study notes, diagrams, saved AI action history, flashcards, quizzes, chat history, and user accounts live in **MongoDB Atlas**, and transactional emails (welcome and password reset) are delivered over HTTPS via **Brevo** (with Resend and Gmail SMTP fallbacks).

---

## Features

### Three Ways to Create a Study Set

A unified **`CreateStudySetModal`** (`PDF | Photos | Topic`) lets learners start from whatever material they already have:

1. **PDF Upload (`sourceType: 'pdf'`)**
   - Upload PDFs up to 10 MB validated by Multer and stored persistently in Cloudinary.
   - Asynchronous background per-page text extraction (`pdf-parse` v2.4.5 `pages[]`) and page-tagged overlapping word-based chunking (500 words per chunk, 50-word overlap) with status polling (`processing` -> `ready` / `failed`).
   - Side-by-side inline PDF viewer and extracted text view on the study set page.

2. **Note Photos — Vision OCR (`sourceType: 'images'`)**
   - Upload up to **10 handwritten or printed note photos** (`JPEG`, `PNG`, `WEBP`, up to 5 MB each).
   - Drag/reorder or remove photos before submitting inside the modal.
   - Photos upload to Cloudinary with automatic **partial rollback cleanup** if an upload fails midway.
   - Background **batched Gemini Vision OCR** (`extractTextFromImages()`, 2–3 images per call, strict JSON schema) transcribes text per photo and chunks it with `Photo X` provenance tags.
   - Dedicated **`ImageGalleryViewer`** (Prev/Next controls, thumbnail strip, full-image link) alongside an OCR review disclaimer and transcribed text pane.

3. **Topic Study Packs (`sourceType: 'topic'`)**
   - Start learning **without uploading any file** by entering a topic name, optional focus notes, difficulty level (`Beginner`, `Intermediate`, `Interview Prep`), and module count (`3–6` modules).
   - Gemini generates a structured syllabus with module titles, hints, key topics, and Markdown `referenceContent` stored as chunks (`generateTopicStudyPack()`).
   - Displays a **Syllabus Roadmap** alongside the Markdown baseline and clearly labels content as AI-generated rather than file-grounded.

Cascade deletion removes the document from MongoDB, deletes the PDF or every `sourceImages[]` asset from Cloudinary, and cleans up associated `StudyNote`, `AIAction`, `Flashcard`, `Quiz`, and `ChatHistory` records.

---

### Two-Pass Chapter Study Notes and Mermaid Diagrams

- **Pass 1 (Chapter Outline)**: Detects logical chapters/modules and exact page ranges via strict `responseSchema` JSON, with deterministic normalization (`normalizeChapters()`) ensuring contiguous, non-overlapping coverage from page 1 to `numPages`.
- **Pass 2 (Chapter Notes)**: Generates `Detailed Notes` or `Quick Revision` guides containing overview, Markdown notes (tables normalized safely via `normalizeMarkdownTables()`), key concepts with examples, formulas/code snippets, mnemonics, exam/interview tips, and quick-recap checklists. Cached in MongoDB via a unique compound index (`{ userId, documentId, chapterIndex, depth }`) so quota is never spent twice.
- **Single & Batch Generation Controls**: Generate one chapter at a time or run `Generate All (N)` with a confirmation modal, live stop control, overlapping-request prevention, and automatic pause on rate limits (`429`) or consecutive transient errors (`502`/`503`).
- **Rich Self-Healing Mermaid Diagrams**:
  - Generates 0–2 detailed diagrams per chapter (`flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`, `mindmap`) with `subgraph` groupings, labeled transition arrows, decision diamonds, and a numbered **How to read this diagram** walkthrough — or cleanly skips diagrams when a chapter is pure prose.
  - Quote-free JSON generation, server-side completeness validation (`isMermaidComplete()`), and plain-text repair fallback (`repairDiagramPlainText()`) prevent JSON escaping truncation.
  - Client-side `sanitizeMermaidCode()` auto-quotes labels safely and deduplicates repeated subgraph edges; `normalizeWalkthrough()` removes accidental double numbering.
  - Theme-aware rendering automatically updates diagrams when switching between **Editorial Light** and **Dark Focus**, and an **Expand / Zoom** modal renders via `createPortal`.
- **Portal-Positioned Export Menu (`ExportMenu.jsx`)**: Minimal `Export` (chapter) and `Export Book (N)` (cached chapters) dropdowns rendered via `createPortal` with upward auto-flip and viewport clamping:
  - **Save as PDF / Print** through an isolated hidden `<iframe>` print bridge (always forced Light, eliminating scroll/clipping issues and popup blockers).
  - **Offline Booklet (`.html`)** with embedded rendered SVG diagrams and walkthrough steps.
  - **Markdown (`.md`)** ready for Notion, Obsidian, or GitHub.

---

### Grounded Chat and Saved AI Actions

- **Document Chat**: Context-aware Q&A backed by hyphenation-aware keyword chunk retrieval (`split(/[\s\-_/]+/)` + question stop-word filtering so terms like `Cache-Control` match accurately), persisted conversation history, source-aware citation pills (`Page X` for PDFs, `Photo X` for note photos, hidden for generated topics), and syntax-highlighted Markdown rendering.
- **AI Actions (`Generate Summary` & `Explain a Concept`) with Persistent Saved History**:
  - Every generated summary and concept explanation is stored automatically in MongoDB (`AIAction` model / `aiactions` collection).
  - Dedicated **Saved History** panel below the action cards with:
    - Live filter pills (`All`, `Summaries`, `Concepts`) and counts
    - Live saved count badge on the **AI Actions** tab
    - Type badges, `Page X` / `Photo X` citation pills, relative timestamps, and preview snippets
    - **View** modal (formatted Markdown + copy button), one-click **Copy**, and inline **Delete** confirmation

---

### Flashcards, Quizzes, and Dashboard Analytics

- **Flashcards**: Generate decks from a full study set or a specific chapter with difficulty selection (`easy`, `medium`, `hard`, `mixed`). Browse all sets across `/flashcards`, study with an interactive flip-card viewer, star favorites, and track review counts.
- **Quizzes**: Dedicated `/quizzes` page with `All` / `Completed` / `Pending` filters, chapter and difficulty scoping, step-by-step quiz taking, automatic grading with normalized answer matching (`Q1`/`Option 1` label handling), and per-question result reviews with explanations.
- **Dashboard**:
  - **Quick Start bar** (`Drop PDF | Snap Photos | From Topic`) linking straight into the matching tab of `CreateStudySetModal`
  - **`Continue Studying` hero card** showing active study set progress (`X of Y detailed modules generated`, progress bar, and direct `Resume Studying` action)
  - **10-week (70-day) Study Activity heatmap** computed from real document access, study note generation, quiz completions, and flashcard reviews
  - **KPI strip** (Study Sets, Avg Quiz Score, Cards Reviewed, Study Streak) with clickable navigation and a **Study Library** row

---

### Design System, Themes, and Mobile UX

- **Dual Theme System (`ThemeContext.jsx`)**:
  - **Editorial Light** (default): Warm Alabaster `#FAF9F6` canvas, `#FFFFFF` cards, `#E7E5E0` hairline borders, Forest Teal `#0F766E` accent.
  - **Dark Focus**: Obsidian `#0B0F14` canvas, `#131A23` cards, `#1F2937` borders, Emerald `#10B981` accent.
  - Zero-flash inline boot script in `frontend/index.html` restores the saved theme before first paint.
- **Typography**: `Space Grotesk` (`--font-display`) for headings, `Plus Jakarta Sans` for readable prose, and `JetBrains Mono` for badges, counters, and code blocks.
- **Mobile & Tablet Responsive**:
  - Fixed mobile **`BottomNav`** (`Home | Library | Cards | Quiz | Profile`) with safe-area inset padding.
  - Horizontal scrollable chapter chip strip on mobile inside `StudyNotesTab`.
  - Mobile Sign Out button inside `ProfilePage`.
  - Desktop split editorial brand panel (`AuthLayout.jsx`) highlighting all four core module groups on auth routes.
- **Custom Branding**: Custom SVG favicon, cleaned asset tree, and forced light `@media print` styling.

---

### Authentication and Production Email Delivery

- JWT authentication with `bcrypt` hashing, session persistence, protected routes, and automatic 401 expiry handling.
- **Strong Password Policy** (8+ characters, at least 1 letter, 1 digit, and 1 special character) enforced consistently on registration, password reset, and authenticated password changes with a live client-side checklist (existing logins remain unaffected).
- **Non-Blocking Signup**: `POST /api/auth/register` creates the user, signs the JWT, and immediately returns `201` while dispatching the welcome email asynchronously in the background so registration is instant.
- **Render-Compatible HTTPS Email Delivery (`sendEmail.js`)**:
  - Render free tier blocks outbound SMTP ports (`25`/`465`/`587`), so `sendEmail.js` prioritizes HTTPS APIs over port `443` using Node's native `fetch` with a `15s` timeout:
    1. **Brevo** (`BREVO_API_KEY`) — recommended (free 300 emails/day, single verified Gmail sender works with no custom domain)
    2. **Resend** (`RESEND_API_KEY`) — free 3,000 emails/month with verified sender/domain
    3. **Gmail SMTP (`nodemailer`) fallback** — pooled singleton transporter with explicit timeouts (`10s` connect/greeting, `15s` socket) for local development
    4. Console preview in non-production when no provider is configured
- **Redesigned Editorial Light Email Templates (`emailTemplates.js`)**:
  - Styled to match the app (`#FAF9F6` canvas, `#FFFFFF` card, `#E7E5E0` border, `#0D3330` dark-teal brand header, solid `#0F766E` buttons).
  - Separate greeting line (`Hi <Name>,` below the heading), numbered 4-module onboarding checklist in welcome emails, and a 15-minute expiry box + monospace fallback URL in password-reset emails.
  - Reset links resolve dynamically from request origin and the production `FRONTEND_URL` allowlist (`getFrontendUrl.js`).

---

## Architecture

```mermaid
flowchart LR
    User["Browser / Mobile"] --> FE["Cloudflare Pages<br/>React 19 + Vite"]
    FE -->|"REST API (JWT + CORS)"| BE["Render<br/>Express 5 API"]
    BE --> DB["MongoDB Atlas<br/>ai_learning_assistant"]
    BE --> CLD["Cloudinary<br/>PDFs & Note Photos"]
    BE --> GEM["Google Gemini API<br/>gemini-2.5-flash"]
    BE --> MAIL["Brevo / Resend HTTPS API<br/>(Port 443) or SMTP"]
```

### Creation Flows
- **PDF**: `POST /api/documents/upload` uploads to Cloudinary, saves `status: "processing"`, returns `201`, and extracts per-page text + overlapping chunks in the background before deleting the temp file.
- **Photos (OCR)**: `POST /api/documents/upload-images` uploads up to 10 images to Cloudinary (with partial rollback cleanup on error), saves `status: "processing"`, returns `201`, and runs batched Gemini Vision OCR in the background to produce `Photo X` chunks.
- **Topic Pack**: `POST /api/documents/create-topic` generates a 3–6 module structured syllabus and Markdown baseline via Gemini in one pass, saving `status: "ready"` with pre-populated `chapters[]` and chunks.

---

## Tech Stack

### Frontend
- React 19, Vite 8, React Router v7
- Tailwind CSS v4 (`Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`)
- Axios (JWT request interceptor, 401 handler, 150s timeout for Render cold starts)
- `lucide-react`, `react-hot-toast`, `moment`
- `react-markdown`, `remark-gfm`, `react-syntax-highlighter`, `mermaid` (lazy-loaded)

### Backend
- Node.js (ESM), Express 5
- MongoDB & Mongoose 9
- Google GenAI SDK (`@google/genai`) with structured JSON output (`responseSchema`) and Vision OCR
- Cloudinary (`cloudinary`) for PDF and note photo storage
- Multer & `pdf-parse` v2 for upload handling and per-page extraction
- JWT (`jsonwebtoken`), `bcrypt`, `express-validator`, `express-rate-limit`, `nodemailer`, native `fetch` (Brevo / Resend)

---

## Project Structure

```text
Ai-Learning-Assistant/
├── package.json                       # Monorepo workspace scripts
├── README.md                          # Project documentation
├── docs/
│   └── screenshots/                   # Production screenshots embedded in README
├── backend/
│   ├── README.md                      # Backend-specific reference
│   ├── .env.example                   # Backend environment template
│   ├── package.json
│   ├── server.js                      # Express app, CORS allowlist, routes, error handler
│   ├── config/
│   │   ├── cloudinary.js              # Cloudinary client configuration
│   │   ├── db.js                      # MongoDB Atlas connection (explicit dbName)
│   │   └── multer.js                  # PDF (10MB) & multi-image (10x5MB) upload filters
│   ├── controllers/
│   │   ├── aiController.js            # Outline, notes, summary, explain, saved history, chat, gen
│   │   ├── authControllers.js         # Non-blocking register, login, profile, password reset
│   │   ├── documentControllers.js     # PDF, image OCR, topic pack, list, detail, cascade delete
│   │   ├── flashcardControllers.js    # Sets CRUD, review, star toggle
│   │   ├── progressController.js      # Dashboard stats, streak, 70-day heatmap, recent activity
│   │   └── quizControllers.js         # List all/by doc, take, submit, normalized results, delete
│   ├── middleware/
│   │   ├── auth.js                    # JWT bearer authentication guard
│   │   ├── errorHandler.js            # Centralized errors (incl. LIMIT_FILE_COUNT/SIZE)
│   │   └── rateLimiter.js             # Per-user AI quota & per-IP auth rate limiters
│   ├── models/
│   │   ├── AIAction.js                # Saved summaries & concept explanations
│   │   ├── ChatHistory.js             # Persisted document chat messages + citations
│   │   ├── Document.js                # PDF, images, and topic study sets + chapters/chunks
│   │   ├── Flashcard.js
│   │   ├── Quiz.js
│   │   ├── StudyNote.js               # Cached chapter notes & Mermaid diagrams
│   │   └── User.js
│   ├── routes/
│   │   ├── aiRoutes.js
│   │   ├── authRoutes.js
│   │   ├── documentRoutes.js
│   │   ├── flashcardRoutes.js
│   │   ├── progressRoutes.js
│   │   └── quizRoutes.js
│   └── utils/
│       ├── emailTemplates.js          # Editorial Light welcome & reset password HTML/text templates
│       ├── geminiService.js           # Schemas, Vision OCR, topic packs, notes, Mermaid repair
│       ├── getFrontendUrl.js          # Dynamic environment-aware origin resolver
│       ├── pdfParser.js               # Per-page PDF extraction wrapper (pdf-parse v2)
│       ├── sendEmail.js               # Brevo / Resend HTTPS + pooled SMTP fallback
│       └── textChunker.js             # Page-aware chunking & hyphenation-aware retrieval
└── frontend/
    ├── README.md                      # Frontend-specific reference
    ├── .env.example                   # Frontend environment template
    ├── index.html                     # Google Fonts & no-flash dark theme boot script
    ├── package.json
    ├── vite.config.js
    ├── eslint.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── App.jsx                    # Route table with React.lazy + Suspense
        ├── main.jsx                   # Root render, ThemeProvider, AuthProvider, Toaster
        ├── index.css                  # Tailwind v4 tokens, Light/Dark themes, @media print
        ├── context/
        │   ├── AuthContext.jsx        # Auth state persisted in localStorage
        │   └── ThemeContext.jsx       # Light/Dark theme state persisted in localStorage
        ├── components/
        │   ├── ai/
        │   │   ├── AIActions.jsx      # Summary, Concept Explainer & Saved History panel
        │   │   ├── ChatInterface.jsx  # Document Q&A chat with Page/Photo citations
        │   │   ├── FlashcardTab.jsx   # Chapter & difficulty-scoped flashcard tab
        │   │   ├── MermaidDiagram.jsx # Lazy theme-aware Mermaid renderer & zoom modal
        │   │   ├── QuizTab.jsx        # Chapter & difficulty-scoped quiz tab
        │   │   └── StudyNotesTab.jsx  # Two-pass chapter notes reader & batch generator
        │   ├── auth/
        │   │   ├── AuthLayout.jsx     # Desktop split editorial brand panel + theme toggle
        │   │   └── ProtectedRoute.jsx
        │   ├── common/
        │   │   ├── EmptyState.jsx
        │   │   ├── ExportMenu.jsx     # Portal-rendered PDF / HTML / Markdown export menu
        │   │   ├── MarkdownRenderer.jsx # GFM table normalizer + syntax highlighting
        │   │   ├── Modal.jsx          # Portal-based accessible modal
        │   │   ├── PageHeader.jsx
        │   │   └── Spinner.jsx
        │   ├── documents/
        │   │   ├── CreateStudySetModal.jsx # Unified 3-tab modal (PDF | Photos | Topic)
        │   │   └── ImageGalleryViewer.jsx  # Note photo viewer with thumbnail strip
        │   └── layout/
        │       ├── AppLayout.jsx
        │       ├── BottomNav.jsx      # Fixed mobile tab bar
        │       ├── Header.jsx
        │       └── Sidebar.jsx
        ├── pages/
        │   ├── Auth/
        │   │   ├── ForgotPasswordPage.jsx
        │   │   ├── LoginPage.jsx
        │   │   ├── RegisterPage.jsx
        │   │   └── ResetPasswordPage.jsx
        │   ├── Dashboard/
        │   │   └── DashboardPage.jsx
        │   ├── Documents/
        │   │   ├── DocumentDetailPage.jsx
        │   │   └── DocumentListPage.jsx
        │   ├── Flashcards/
        │   │   ├── FlashcardPage.jsx
        │   │   └── FlashcardsListPage.jsx
        │   ├── Profile/
        │   │   └── ProfilePage.jsx
        │   ├── Quizzes/
        │   │   ├── QuizResultPage.jsx
        │   │   ├── QuizTakePage.jsx
        │   │   └── QuizzesListPage.jsx
        │   └── NotFoundPage.jsx
        ├── services/
        │   ├── aiService.js
        │   ├── authService.js
        │   ├── documentService.js
        │   ├── flashcardService.js
        │   ├── progressService.js
        │   └── quizService.js
        └── utils/
            ├── apiPaths.js            # Centralized endpoint definitions
            ├── axiosInstance.js       # Base client, interceptors, 150s timeout
            ├── exportStudyNotes.js    # Markdown, offline HTML booklet, iframe PDF print
            ├── mermaidHelper.js       # Shared lazy Mermaid config, sanitizer, walkthrough cleanup
            └── passwordValidation.js  # Shared strong-password rules and checklist helper
```

---

## API Reference

All endpoints except public auth routes require `Authorization: Bearer <token>`.

### Auth (`/api/auth`)
| Method | Endpoint | Access | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/register` | Public | Yes | Create account immediately (`201`) and send welcome email in the background |
| `POST` | `/login` | Public | Yes | Authenticate user and return `{ data: { user, token } }` |
| `POST` | `/forgot-password` | Public | Yes | Send password reset email with 15-minute token |
| `POST` | `/reset-password/:token` | Public | Yes | Reset password using valid token |
| `GET` | `/profile` | Private | No | Fetch current user profile |
| `PUT` | `/profile` | Private | No | Update username or email |
| `POST` | `/change-password` | Private | No | Change password for authenticated user |

### Documents / Study Sets (`/api/documents`)
| Method | Endpoint | Access | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/upload` | Private | No | Upload PDF (`multipart/form-data`: `title`, `file`) to Cloudinary and queue extraction |
| `POST` | `/upload-images` | Private | Yes | Upload up to 10 note photos (`images[]`, `title`) and queue batched Vision OCR |
| `POST` | `/create-topic` | Private | Yes | Create a structured Topic study pack (`title`, `level`, `moduleCount`, `focusNotes`) |
| `GET` | `/` | Private | No | List all study sets with `sourceType`, `thumbnailUrl`, flashcard, and quiz counts |
| `GET` | `/:id` | Private | No | Retrieve single study set with text, chunks, and live tab counts (`aiActionCount`, etc.) |
| `DELETE` | `/:id` | Private | No | Delete study set, Cloudinary PDF/images, and all related records |

### AI (`/api/ai`)
| Method | Endpoint | Access | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/generate-outline` | Private | Yes | Pass 1: Detect chapters and page ranges (`documentId`, `force`) |
| `POST` | `/generate-chapter-note` | Private | Yes | Pass 2: Generate or fetch cached chapter notes + diagrams (`documentId`, `chapterIndex`, `depth`, `force`) |
| `GET` | `/study-notes/:documentId` | Private | No | Retrieve chapter outline, source metadata, and all cached study notes |
| `DELETE` | `/study-notes/:noteId` | Private | No | Delete a cached chapter study note |
| `POST` | `/generate-flashcards` | Private | Yes | Generate flashcards (`documentId`, `count`, optional `chapterIndex`, `difficulty`) |
| `POST` | `/generate-quiz` | Private | Yes | Generate MCQ quiz (`documentId`, `numQuestions`, `title`, optional `chapterIndex`, `difficulty`) |
| `POST` | `/generate-summary` | Private | Yes | Generate structured summary (`documentId`) and save to `AIAction` history |
| `POST` | `/explain-concept` | Private | Yes | Explain a topic (`documentId`, `concept`) with citations and save to `AIAction` history |
| `GET` | `/actions-history/:documentId` | Private | No | Fetch saved summaries and concept explanations (optional `?type=summary\|explain`) |
| `DELETE` | `/actions-history/:actionId` | Private | No | Delete a single saved AI Action entry |
| `POST` | `/chat` | Private | Yes | Ask a context-aware question (`documentId`, `question`); returns `relevantPages` |
| `GET` | `/chat-history/:documentId` | Private | No | Retrieve persisted chat history for a document |

### Flashcards (`/api/flashcards`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Private | List all flashcard sets for the user |
| `GET` | `/:documentId` | Private | List flashcard sets for a specific document |
| `POST` | `/:cardId/review` | Private | Increment review count and update `lastReviewed` |
| `PUT` | `/:cardId/star` | Private | Toggle starred state on a card |
| `DELETE` | `/:id` | Private | Delete a flashcard set |

### Quizzes (`/api/quizzes`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Private | List all quizzes for the user |
| `GET` | `/:documentId` | Private | List quizzes for a specific document |
| `GET` | `/quiz/:id` | Private | Fetch a single quiz by ID |
| `POST` | `/:id/submit` | Private | Submit quiz answers and calculate normalized score |
| `GET` | `/:id/results` | Private | Fetch graded quiz results with explanations |
| `DELETE` | `/:id` | Private | Delete a quiz |

### Progress (`/api/progress`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard` | Private | Fetch overview stats, study streak, `totalStudyNotes`, 70-day `heatmap[]`, and recent activity |

---

## Environment Variables

Templates are provided at [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example).

### Backend (`backend/.env`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | Server port (defaults to `8000`) |
| `NODE_ENV` | Yes | `development` or `production` |
| `MONGO_URI` | Yes | MongoDB Atlas connection string |
| `MONGO_DB_NAME` | No | Database name (defaults to `ai_learning_assistant`) |
| `JWT_SECRET` | Yes | Secret key used to sign JWT tokens |
| `JWT_EXPIRE` | No | Token lifetime (defaults to `7d`) |
| `GEMINI_API_KEY` | Yes | Google Gemini API key |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |
| `FRONTEND_URL` | Prod | Allowed frontend origin(s), comma-separated (used for CORS and email links) |
| `BREVO_API_KEY` | Prod (rec.) | Brevo transactional API key (`xkeysib-...`) for HTTPS email delivery on port `443` |
| `RESEND_API_KEY` | Optional | Alternative HTTPS email provider key |
| `EMAIL_FROM` | Yes (prod) | Verified sender display & email (e.g., `AI Learning Assistant <you@gmail.com>`) |
| `EMAIL_SERVICE` | No | SMTP provider fallback for local dev (defaults to `gmail`) |
| `EMAIL_USER` | Local fallback | Gmail address for local SMTP fallback |
| `EMAIL_PASS` | Local fallback | 16-character Gmail App Password for local SMTP fallback |
| `MAX_FILE_SIZE` | No | Max PDF size in bytes (defaults to `10485760` / 10 MB) |

> In Cloudinary, enable **Settings -> Security -> Allow delivery of PDF and ZIP files** so uploaded PDFs render inline in the browser viewer.

### Frontend (`frontend/.env`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | Yes | Backend API base URL (no trailing slash) |

---

## Local Development

### Prerequisites
- Node.js 20+
- MongoDB Atlas cluster (or local MongoDB)
- Google Gemini API key
- Cloudinary account (free tier)
- Optional: Brevo account (free tier) for testing HTTPS emails locally

### Setup
```bash
# 1. Clone the repository
git clone https://github.com/PrabhatKrRanjan/Ai-Learning-Assistant.git
cd Ai-Learning-Assistant

# 2. Install workspace dependencies
npm install --workspaces

# 3. Configure environment files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Fill in your keys in backend/.env and frontend/.env

# 4. Run backend and frontend in separate terminals
npm run dev:server
npm run dev:client
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`

### Root Scripts
| Script | Description |
| :--- | :--- |
| `npm run dev:client` | Start Vite frontend dev server |
| `npm run dev:server` | Start Express backend with Nodemon |
| `npm run build` | Build production frontend bundle (`frontend/dist`) |
| `npm run lint` | Run ESLint across the frontend |

---

## Deployment

### Backend — Render
- **Root Directory**: `backend`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Environment Variables**: All keys from `backend/.env.example`, with `NODE_ENV=production`, `FRONTEND_URL=https://ai-learning-assistant.pages.dev`, `BREVO_API_KEY` (`xkeysib-...` restricted to **Transactional email: All**), and `EMAIL_FROM`. Leave IP blocking disabled in Brevo because Render free tier uses dynamic outbound IPs.
- Ensure MongoDB Atlas Network Access allows connections from Render.

### Frontend — Cloudflare Pages
- **Framework Preset**: `React (Vite)`
- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Build Output Directory**: `dist`
- **Environment Variable**: `VITE_API_URL=https://ai-learning-assistant-ozk1.onrender.com`

---

## Security and Performance

- **Rate Limiting**: `express-rate-limit` (using `ipKeyGenerator` for IPv6 safety) enforces 30 AI requests / 15 min per user on Gemini endpoints (including image OCR and topic creation) and 20 requests / 15 min per IP on public auth routes.
- **CORS Allowlist**: Production restricts origins strictly to the comma-separated `FRONTEND_URL` list; development permits local origins.
- **Password & Token Safety**: Passwords use `bcrypt` hashing and enforce 8+ chars with a letter, digit, and special character on registration/reset/change; reset tokens are generated with `crypto.randomBytes(32)` and stored as SHA-256 hashes with a 15-minute expiration.
- **XSS Hardening**: Mermaid renders with `securityLevel: 'strict'`, HTML emails and exported offline booklets escape all user/LLM text, and Markdown disables raw HTML injection.
- **Route-Level & Library Code Splitting**: All route pages are loaded via `React.lazy` and `Suspense`, keeping the initial JavaScript bundle at ~264 KB (~85 KB gzipped) while isolating `mermaid` and Markdown/syntax-highlighting chunks cleanly to `DocumentDetailPage`.
- **Cold-Start Resilience**: Axios client timeout is configured to 150 seconds to handle free-tier Render wake-up delays cleanly.

---

## Engineering Trade-offs and Roadmap

Current architectural decisions intentionally balance zero-cost hosting with clean maintainability:

- **HTTPS Transactional API vs. SMTP**: Render free tier blocks outbound ports `25`/`465`/`587`; routing emails over Brevo/Resend port `443` eliminates hangs while keeping Gmail SMTP as a zero-config local fallback.
- **Keyword Chunk Retrieval vs. Vector RAG**: Chat and concept explanations score page/photo-tagged chunks in MongoDB with zero embedding cost or external vector DB latency. A future multi-document workspace can swap in embeddings (e.g., Atlas Vector Search or `pgvector`).
- **Synchronous AI Calls vs. Background Queues**: Study-note generation runs inline inside HTTP requests with caching and transient `503` retries. Scaling to 300+ page books can move outline and chapter jobs to a queue (e.g., BullMQ / Inngest) with polling or SSE progress.
- **In-Memory Rate Limiting**: `express-rate-limit` runs in-memory on a single Render instance; multi-instance deployments should swap to a Redis store.
- **Future Enhancements**: Automated unit/integration tests (`normalizeChapters`, `isMermaidComplete`, `sanitizeMermaidCode`, auth, and quiz grading) with GitHub Actions CI, spaced-repetition scheduling (SM-2) for flashcards, and email verification/OTP on signup.

---

## Author

**Prabhat Kumar Ranjan**  
GitHub: [@PrabhatKrRanjan](https://github.com/PrabhatKrRanjan)
