# AI Learning Assistant

A full-stack MERN application that turns uploaded PDF study material into interactive learning tools using Google Gemini. Users can upload PDFs, read extracted text alongside the original document, ask context-aware questions in chat, generate structured summaries, explain specific concepts, study flashcards with progress tracking, and take auto-graded multiple-choice quizzes.

**Live Application:** https://ai-learning-assistant.pages.dev  
**API Base URL:** https://ai-learning-assistant-ozk1.onrender.com

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Deployment](#deployment)
- [Security and Performance](#security-and-performance)
- [Author](#author)

---

## Overview

The application is structured as an npm workspace monorepo with a React (Vite) frontend deployed on **Cloudflare Pages** and a Node.js / Express backend deployed on **Render**. Documents are uploaded to **Cloudinary** for persistent cloud storage, while text extraction, chunking, chat history, flashcards, quizzes, and user accounts are stored in **MongoDB Atlas**.

---

## Features

### Authentication and Account Management
- User registration and login with JWT authentication and `bcrypt` password hashing.
- Protected client routes with automatic session persistence and 401 expiry handling.
- Profile management (update username/email) and authenticated password change.
- Forgot / reset password flow using SHA-256 hashed, time-limited tokens (15-minute expiry) delivered via Nodemailer (Gmail SMTP). Reset links resolve dynamically from the request origin and production allowlist.

### Document Management
- PDF upload (up to 10 MB) validated by Multer and stored persistently in Cloudinary.
- Asynchronous background text extraction (`pdf-parse`) and overlapping word-based chunking (500 words per chunk, 50-word overlap) with automatic status polling (`processing` -> `ready` / `failed`).
- Side-by-side PDF viewer and extracted text view on the document workspace page.
- Cascade deletion that removes the document from MongoDB, deletes the PDF from Cloudinary, and cleans up associated flashcards, quizzes, and chat history.

### AI Study Tools (Google Gemini `gemini-2.5-flash`)
- **Document Chat**: Context-aware Q&A backed by keyword-scored chunk retrieval (top 3 relevant chunks) with persisted conversation history and Markdown/syntax-highlighted rendering.
- **Document Summary**: Structured summary highlighting key ideas and takeaways.
- **Concept Explainer**: Plain-language explanations with examples for any topic inside the document.
- **Flashcard Generation**: Uses Gemini structured JSON output (`responseSchema`) to generate questions, answers, and difficulty levels (`easy`, `medium`, `hard`).
- **Quiz Generation**: Uses Gemini structured JSON output (`responseSchema`) to produce 4-option multiple-choice questions with explanations and difficulty ratings.

### Study Workflows and Analytics
- **Flashcards**: Browse all sets across documents, study with an interactive flip-card viewer, star favorites, and track review counts.
- **Quizzes**: Dedicated `/quizzes` page with `All` / `Completed` / `Pending` filters, step-by-step quiz taking, automatic grading with normalized answer matching, and detailed per-question result reviews with explanations.
- **Dashboard**: Overview metrics (total documents, flashcards, quizzes, average quiz score, reviewed/starred cards, and activity-based study streak), clickable navigation cards, and a unified recent activity feed.

---

## Architecture

```mermaid
flowchart LR
    User["Browser (User)"] --> FE["Cloudflare Pages<br/>React 19 + Vite"]
    FE -->|"REST API (JWT + CORS)"| BE["Render<br/>Express 5 API"]
    BE --> DB["MongoDB Atlas<br/>ai_learning_assistant"]
    BE --> CLD["Cloudinary<br/>PDF Storage"]
    BE --> GEM["Google Gemini API<br/>gemini-2.5-flash"]
    BE --> SMTP["Gmail SMTP<br/>Nodemailer"]
```

### Processing Flow
1. A user uploads a PDF via `POST /api/documents/upload`.
2. The backend uploads the PDF to Cloudinary, creates the MongoDB record with `status: "processing"`, and returns `201` immediately.
3. In the background, `pdf-parse` extracts the text, `textChunker` splits it into overlapping chunks, the record updates to `status: "ready"`, and the temporary local file is deleted.
4. All AI endpoints read the extracted text/chunks directly from MongoDB and enforce per-user rate limits.

---

## Tech Stack

### Frontend
- React 19, Vite 8, React Router v7
- Tailwind CSS v4 (`Urbanist` typography)
- Axios (interceptors for JWT attachment and 401 handling)
- `lucide-react`, `react-hot-toast`, `moment`
- `react-markdown`, `remark-gfm`, `react-syntax-highlighter`

### Backend
- Node.js (ESM), Express 5
- MongoDB & Mongoose 9
- Google GenAI SDK (`@google/genai`) with structured JSON output
- Cloudinary (`cloudinary`) for PDF storage
- Multer & `pdf-parse` v2 for upload handling and text extraction
- JWT (`jsonwebtoken`), `bcrypt`, `express-validator`, `express-rate-limit`, `nodemailer`

---

## Project Structure

```text
Ai-Learning-Assistant/
├── package.json                       # Monorepo workspace scripts
├── README.md                          # Project documentation
├── backend/
│   ├── README.md                      # Backend-specific reference
│   ├── .env.example                   # Required backend env template
│   ├── package.json
│   ├── server.js                      # Express app, CORS allowlist, routes, error handler
│   ├── config/
│   │   ├── cloudinary.js              # Cloudinary client configuration
│   │   ├── db.js                      # MongoDB Atlas connection (explicit dbName)
│   │   └── multer.js                  # PDF upload filter and temp disk storage
│   ├── controllers/
│   │   ├── aiController.js            # Summary, chat, concept explainer, AI generation
│   │   ├── authControllers.js         # Auth, profile, password change/reset
│   │   ├── documentControllers.js     # Upload, list, detail, background parse, delete
│   │   ├── flashcardControllers.js    # Sets CRUD, review, star toggle
│   │   ├── progressController.js      # Dashboard metrics and recent activity
│   │   └── quizControllers.js         # List all/by doc, take, submit, results, delete
│   ├── middleware/
│   │   ├── auth.js                    # JWT bearer authentication guard
│   │   ├── errorHandler.js            # Centralized error response formatting
│   │   └── rateLimiter.js             # AI quota & auth brute-force rate limiters
│   ├── models/
│   │   ├── ChatHistory.js
│   │   ├── Document.js
│   │   ├── Flashcard.js
│   │   ├── Quiz.js
│   │   └── User.js
│   ├── routes/
│   │   ├── aiRoutes.js
│   │   ├── authRoutes.js
│   │   ├── documentRoutes.js
│   │   ├── flashcardRoutes.js
│   │   ├── progressRoutes.js
│   │   └── quizRoutes.js
│   └── utils/
│       ├── geminiService.js           # Gemini prompts and JSON schema responses
│       ├── getFrontendUrl.js          # Dynamic environment-aware origin resolver
│       ├── pdfParser.js               # PDF text extraction wrapper
│       ├── sendEmail.js               # Nodemailer transport (dev console fallback)
│       └── textChunker.js             # Chunking and keyword-based retrieval
└── frontend/
    ├── README.md                      # Frontend-specific reference
    ├── .env.example                   # Required frontend env template
    ├── package.json
    ├── vite.config.js
    ├── eslint.config.js
    └── src/
        ├── App.jsx                    # Route table with React.lazy + Suspense
        ├── main.jsx                   # Root render, AuthProvider, Toaster
        ├── index.css                  # Tailwind v4 theme and font config
        ├── context/
        │   └── AuthContext.jsx        # Auth state persisted in localStorage
        ├── components/
        │   ├── ai/
        │   │   ├── AIActions.jsx      # Summary and concept explanation UI
        │   │   ├── ChatInterface.jsx  # Document Q&A chat UI
        │   │   ├── FlashcardTab.jsx   # Document flashcard sets tab
        │   │   └── QuizTab.jsx        # Document quizzes tab
        │   ├── auth/
        │   │   └── ProtectedRoute.jsx
        │   ├── common/
        │   │   ├── EmptyState.jsx
        │   │   ├── MarkdownRenderer.jsx
        │   │   ├── Modal.jsx
        │   │   ├── PageHeader.jsx
        │   │   └── Spinner.jsx
        │   └── layout/
        │       ├── AppLayout.jsx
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
            └── axiosInstance.js       # Base client, interceptors, 2.5m timeout
```

---

## API Reference

All endpoints except public auth routes require `Authorization: Bearer <token>`.

### Auth (`/api/auth`)
| Method | Endpoint | Access | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/register` | Public | Yes | Register a new user |
| `POST` | `/login` | Public | Yes | Authenticate user and return `{ data: { user, token } }` |
| `POST` | `/forgot-password` | Public | Yes | Send password reset email with 15-minute token |
| `POST` | `/reset-password/:token` | Public | Yes | Reset password using valid token |
| `GET` | `/profile` | Private | No | Fetch current user profile |
| `PUT` | `/profile` | Private | No | Update username or email |
| `POST` | `/change-password` | Private | No | Change password for authenticated user |

### Documents (`/api/documents`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/upload` | Private | Upload PDF (`multipart/form-data`: `title`, `file`) to Cloudinary and queue extraction |
| `GET` | `/` | Private | List all user documents with flashcard and quiz counts |
| `GET` | `/:id` | Private | Retrieve single document with extracted text and chunks |
| `DELETE` | `/:id` | Private | Delete document, Cloudinary PDF, and related records |

### AI (`/api/ai`)
| Method | Endpoint | Access | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/generate-flashcards` | Private | Yes | Generate flashcards from document (`documentId`, `count`) |
| `POST` | `/generate-quiz` | Private | Yes | Generate MCQ quiz (`documentId`, `numQuestions`, `title`) |
| `POST` | `/generate-summary` | Private | Yes | Generate structured summary (`documentId`) |
| `POST` | `/chat` | Private | Yes | Ask a context-aware question (`documentId`, `question`) |
| `POST` | `/explain-concept` | Private | Yes | Explain a topic from document (`documentId`, `concept`) |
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
| `POST` | `/:id/submit` | Private | Submit quiz answers and calculate score |
| `GET` | `/:id/results` | Private | Fetch graded quiz results with explanations |
| `DELETE` | `/:id` | Private | Delete a quiz |

### Progress (`/api/progress`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard` | Private | Fetch overview stats, study streak, and recent activity |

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
| `FRONTEND_URL` | Prod | Allowed frontend origin(s), comma-separated (used for CORS and reset links) |
| `EMAIL_SERVICE` | No | Mail service provider (defaults to `gmail`) |
| `EMAIL_USER` | Yes (prod) | Sender Gmail address |
| `EMAIL_PASS` | Yes (prod) | 16-character Gmail App Password |
| `EMAIL_FROM` | No | Display sender (e.g., `AI Learning Assistant <you@gmail.com>`) |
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
- **Environment Variables**: All keys from `backend/.env.example`, with `NODE_ENV=production` and `FRONTEND_URL=https://ai-learning-assistant.pages.dev`.
- Ensure MongoDB Atlas Network Access allows connections from Render.

### Frontend — Cloudflare Pages
- **Framework Preset**: `React (Vite)`
- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Build Output Directory**: `dist`
- **Environment Variable**: `VITE_API_URL=https://ai-learning-assistant-ozk1.onrender.com`

---

## Security and Performance

- **Rate Limiting**: `express-rate-limit` enforces 30 AI requests / 15 min per user on Gemini endpoints and 20 requests / 15 min per IP on public auth routes.
- **CORS Allowlist**: Production restricts origins strictly to the comma-separated `FRONTEND_URL` list; development permits any local origin.
- **Password & Token Safety**: Passwords use `bcrypt` hashing; reset tokens are generated with `crypto.randomBytes(32)` and stored as SHA-256 hashes with a 15-minute expiration.
- **Route-Level Code Splitting**: All 13 frontend pages are loaded via `React.lazy` and `Suspense`, keeping the initial JavaScript bundle at ~259 KB (~84 KB gzipped) while loading Markdown/syntax-highlighting libraries only on `DocumentDetailPage`.
- **Cold-Start Resilience**: Axios client timeout is configured to 150 seconds to handle free-tier Render wake-up delays cleanly.

---

## Author

**Prabhat Kumar Ranjan**  
GitHub: [@PrabhatKrRanjan](https://github.com/PrabhatKrRanjan)
