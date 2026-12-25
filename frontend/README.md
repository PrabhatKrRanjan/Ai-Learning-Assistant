# Frontend — AI Learning Assistant

Single-page application built with React 19, Vite 8, React Router v7, Tailwind CSS v4, and Axios. Deployed on Cloudflare Pages.

For full project overview, architecture, and deployment instructions, see the [root README](../README.md).

## Scripts

```bash
npm run dev       # Start Vite dev server
npm run build     # Build production bundle into dist/
npm run preview   # Preview production build locally
npm run lint      # Run ESLint
```

## Environment Setup

Copy `.env.example` to `.env` and set your backend URL (no trailing slash):

```bash
cp .env.example .env
```

```env
VITE_API_URL=http://localhost:8000
```

## Route Map

All route pages are lazy-loaded via `React.lazy` and `Suspense` in `src/App.jsx`.

| Path | Page | Access |
| :--- | :--- | :--- |
| `/login` | `LoginPage` | Public |
| `/register` | `RegisterPage` | Public |
| `/forgot-password` | `ForgotPasswordPage` | Public |
| `/reset-password/:token` | `ResetPasswordPage` | Public |
| `/dashboard` | `DashboardPage` | Protected |
| `/documents` | `DocumentListPage` | Protected |
| `/documents/:id` | `DocumentDetailPage` | Protected |
| `/flashcards` | `FlashcardsListPage` | Protected |
| `/documents/:id/flashcards` | `FlashcardPage` | Protected |
| `/quizzes` | `QuizzesListPage` | Protected |
| `/quizzes/:quizId` | `QuizTakePage` | Protected |
| `/quizzes/:quizId/results` | `QuizResultPage` | Protected |
| `/profile` | `ProfilePage` | Protected |
| `*` | `NotFoundPage` | Public |

## Folder Summary

- `src/components/ai/` — Document workspace tabs (two-pass study notes, lazy Mermaid renderer, chat with page citations, AI actions, flashcards, quizzes)
- `src/components/auth/` — Route protection (`ProtectedRoute`)
- `src/components/common/` — Shared UI primitives (`Modal` via `createPortal`, `ExportMenu`, `EmptyState`, `PageHeader`, `MarkdownRenderer`, `Spinner`)
- `src/components/layout/` — App shell (`AppLayout`, `Header`, `Sidebar`)
- `src/context/` — Auth state (`AuthContext`)
- `src/pages/` — Route-level views grouped by feature
- `src/services/` — Thin domain API modules wrapping `axiosInstance`
- `src/utils/` — Centralized `apiPaths.js`, configured `axiosInstance.js` (150s timeout for cold starts), `mermaidHelper.js`, `exportStudyNotes.js` (Markdown, offline HTML booklet, iframe PDF print bridge), and `passwordValidation.js`
